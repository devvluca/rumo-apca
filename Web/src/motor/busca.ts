import { Aresta, Criterio, Grafo, Modal, custosDe, distanciaKm } from './grafo'
import { FilaDePrioridade } from './fila'
import { Rota, criarRota } from './rota'
import { Preferencias, normalizar } from './pareto'

/** Contadores de operações (modelo RAM), como no Swift. */
export interface Metricas {
  nosExpandidos: number
  relaxamentos: number
  atualizacoes: number
  insercoesFila: number
  remocoesFila: number
  maiorFila: number
  rotulos: number
  duracaoMs: number
}
export const novasMetricas = (): Metricas => ({
  nosExpandidos: 0, relaxamentos: 0, atualizacoes: 0, insercoesFila: 0,
  remocoesFila: 0, maiorFila: 0, rotulos: 0, duracaoMs: 0,
})

export interface PassoRastreado {
  noExtraido: number
  distancia: number
  descartado: boolean
  atualizacoes: { no: number; distancia: number; modal: Modal }[]
  filaDepois: { no: number; prioridade: number }[]
}

export interface ResultadoBusca {
  algoritmo: string
  rota: Rota | null
  valorOtimizado: number
  metricas: Metricas
  passos: PassoRastreado[]
}

interface ItemBusca { prioridade: number; g: number; no: number }
const menorItem = (a: ItemBusca, b: ItemBusca) =>
  a.prioridade !== b.prioridade ? a.prioridade < b.prioridade : a.no < b.no

const pesoCriterio = (c: Criterio) => (a: Aresta) => (c === 'tempo' ? a.t : c === 'custo' ? a.c : a.e)
const NOME_CRITERIO: Record<Criterio, string> = { tempo: 'tempo', custo: 'custo', co2: 'co₂' }

export function dijkstra(g: Grafo, origem: number, destino: number, criterio: Criterio, rastrear = false) {
  return melhorPrimeiro(g, origem, destino, `Dijkstra (${NOME_CRITERIO[criterio]})`, pesoCriterio(criterio), () => 0, rastrear)
}

/** A* por tempo; h(n) = distância em linha reta ÷ velocidade (padrão: a maior do grafo, admissível). */
export function aEstrela(g: Grafo, origem: number, destino: number, velocidadeKmh?: number, rastrear = false) {
  const v = velocidadeKmh ?? g.velocidadeMaximaKmh
  const alvo = g.nos[destino]
  const h = (n: number) => (distanciaKm(g.nos[n], alvo) / v) * 60
  const nome = velocidadeKmh === undefined ? `A* (h admissível, ${Math.round(v)} km/h)` : `A* (h a ${Math.round(v)} km/h)`
  return melhorPrimeiro(g, origem, destino, nome, a => a.t, h, rastrear)
}

export const LIMITES_ETAPA2 = { tempo: 40, custo: 45, co2: 3300 }

/** Método da Etapa 2: cada ARESTA é normalizada por limites fixos e ponderada antes da busca. */
export function somaPonderadaPorAresta(g: Grafo, origem: number, destino: number, pesos: Preferencias) {
  const p = normalizar(pesos)
  return melhorPrimeiro(g, origem, destino, 'Soma ponderada por aresta (Etapa 2)',
    a => p.alfa * (a.t / LIMITES_ETAPA2.tempo) + p.beta * (a.c / LIMITES_ETAPA2.custo) + p.gama * (a.e / LIMITES_ETAPA2.co2),
    () => 0)
}

/** Núcleo comum: heurística 0 → Dijkstra; heurística > 0 → A*. Remoção preguiçosa, como no Python da Etapa 2. */
export function melhorPrimeiro(g: Grafo, origem: number, destino: number, nome: string,
  peso: (a: Aresta) => number, heuristica: (n: number) => number, rastrear = false): ResultadoBusca {
  const inicio = performance.now()
  const m = novasMetricas()
  const dist = new Array<number>(g.V).fill(Infinity)
  const pred = new Array<number | null>(g.V).fill(null)
  const fila = new FilaDePrioridade<ItemBusca>(menorItem)
  const passos: PassoRastreado[] = []
  const foto = () => fila.ordenados().slice(0, 12).map(i => ({ no: i.no, prioridade: i.prioridade }))

  dist[origem] = 0
  fila.inserir({ prioridade: heuristica(origem), g: 0, no: origem })

  for (let item = fila.removerMinimo(); item; item = fila.removerMinimo()) {
    const u = item.no
    if (item.g > dist[u]) {
      if (rastrear) passos.push({ noExtraido: u, distancia: item.g, descartado: true, atualizacoes: [], filaDepois: foto() })
      continue
    }
    m.nosExpandidos++
    const atualizacoes: PassoRastreado['atualizacoes'] = []
    if (u !== destino) {
      for (const eid of g.adjacencia[u]) {
        const a = g.arestas[eid]
        if (a.bloqueada) continue
        m.relaxamentos++
        const w = peso(a)
        if (!Number.isFinite(w) || w < 0) continue
        const nd = dist[u] + w
        if (nd < dist[a.d] - 1e-12) {
          dist[a.d] = nd
          pred[a.d] = eid
          m.atualizacoes++
          fila.inserir({ prioridade: nd + heuristica(a.d), g: nd, no: a.d })
          if (rastrear) atualizacoes.push({ no: a.d, distancia: nd, modal: a.modal })
        }
      }
    }
    if (rastrear) passos.push({ noExtraido: u, distancia: dist[u], descartado: false, atualizacoes, filaDepois: foto() })
    if (u === destino) break
  }

  m.insercoesFila = fila.insercoes
  m.remocoesFila = fila.remocoes
  m.maiorFila = fila.maiorTamanho
  m.duracaoMs = performance.now() - inicio
  const caminho = reconstruir(pred, g, origem, destino)
  return { algoritmo: nome, rota: caminho ? criarRota(caminho, g) : null, valorOtimizado: dist[destino], metricas: m, passos }
}

function reconstruir(pred: (number | null)[], g: Grafo, origem: number, destino: number): Aresta[] | null {
  if (origem === destino) return null
  const caminho: Aresta[] = []
  let v = destino
  let guarda = 0
  while (v !== origem) {
    const eid = pred[v]
    if (eid === null || guarda > g.V) return null
    const a = g.arestas[eid]
    caminho.push(a)
    v = a.o
    guarda++
  }
  return caminho.reverse()
}

/** Dijkstra reverso por tempo: menor tempo de cada nó até o destino. */
export function temposAte(destino: number, g: Grafo) {
  const dist = new Array<number>(g.V).fill(Infinity)
  const fila = new FilaDePrioridade<ItemBusca>(menorItem)
  dist[destino] = 0
  fila.inserir({ prioridade: 0, g: 0, no: destino })
  for (let item = fila.removerMinimo(); item; item = fila.removerMinimo()) {
    const u = item.no
    if (item.g > dist[u]) continue
    for (const eid of g.adjacenciaReversa[u]) {
      const a = g.arestas[eid]
      if (a.bloqueada) continue
      const nd = dist[u] + a.t
      if (nd < dist[a.o]) {
        dist[a.o] = nd
        fila.inserir({ prioridade: nd, g: nd, no: a.o })
      }
    }
  }
  return dist
}

export interface AnaliseHeuristica {
  velocidadeKmh: number
  admissivel: boolean
  violacoes: { no: number; estimativa: number; real: number }[]
}

/** Compara h(n) com o tempo real mínimo até o destino em todos os nós. */
export function analisarHeuristica(g: Grafo, destino: number, velocidadeKmh: number): AnaliseHeuristica {
  const reais = temposAte(destino, g)
  const alvo = g.nos[destino]
  const v: AnaliseHeuristica['violacoes'] = []
  for (const n of g.nos) {
    if (!Number.isFinite(reais[n.id])) continue
    const h = (distanciaKm(n, alvo) / velocidadeKmh) * 60
    if (h > reais[n.id] + 1e-6) v.push({ no: n.id, estimativa: h, real: reais[n.id] })
  }
  v.sort((a, b) => b.estimativa - b.real - (a.estimativa - a.real))
  return { velocidadeKmh, admissivel: v.length === 0, violacoes: v }
}

export { custosDe }
