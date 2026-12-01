import { CRITERIOS, Criterio, Custos, Grafo, ZERO, custosDe, domina, dominaOuIguala, soma } from './grafo'
import { FilaDePrioridade } from './fila'
import { Rota, assinatura, criarRota } from './rota'
import type { Metricas } from './busca'

export interface Preferencias { alfa: number; beta: number; gama: number }
export const PRESETS: { nome: string; p: Preferencias }[] = [
  { nome: 'Equilibrada', p: { alfa: 0.5, beta: 0.3, gama: 0.2 } },
  { nome: 'Rápida', p: { alfa: 0.8, beta: 0.1, gama: 0.1 } },
  { nome: 'Econômica', p: { alfa: 0.2, beta: 0.7, gama: 0.1 } },
  { nome: 'Sustentável', p: { alfa: 0.2, beta: 0.1, gama: 0.7 } },
]
export const PROJETO = PRESETS[0].p

export function normalizar(p: Preferencias): Preferencias {
  const s = p.alfa + p.beta + p.gama
  return s > 0 ? { alfa: p.alfa / s, beta: p.beta / s, gama: p.gama / s } : PROJETO
}
export const valor = (c: Custos, k: Criterio) => c[k]

// ---------------------------------------------------------------- Pareto (Martins)

export interface ResultadoPareto { rotas: Rota[]; metricas: Metricas; truncado: boolean }

interface Rotulo { custos: Custos; no: number; aresta: number | null; anterior: number | null }
interface ItemPareto { custos: Custos; rotulo: number }
const menorLex = (a: ItemPareto, b: ItemPareto) => {
  if (a.custos.tempo !== b.custos.tempo) return a.custos.tempo < b.custos.tempo
  if (a.custos.custo !== b.custos.custo) return a.custos.custo < b.custos.custo
  if (a.custos.co2 !== b.custos.co2) return a.custos.co2 < b.custos.co2
  return a.rotulo < b.rotulo
}

/** Todas as rotas não dominadas em (tempo, custo, CO₂), somando cada critério na rota inteira. */
export function pareto(g: Grafo, origem: number, destino: number, limiteRotulos = 400_000): ResultadoPareto {
  const inicio = performance.now()
  const m: Metricas = { nosExpandidos: 0, relaxamentos: 0, atualizacoes: 0, insercoesFila: 0, remocoesFila: 0, maiorFila: 0, rotulos: 0, duracaoMs: 0 }
  const rotulos: Rotulo[] = [{ custos: ZERO, no: origem, aresta: null, anterior: null }]
  const permanentes: number[][] = g.nos.map(() => [])
  const fila = new FilaDePrioridade<ItemPareto>(menorLex)
  fila.inserir({ custos: ZERO, rotulo: 0 })
  let truncado = false
  const dominado = (c: Custos, no: number) => {
    for (const r of permanentes[no]) if (dominaOuIguala(rotulos[r].custos, c)) return true
    return false
  }

  for (let item = fila.removerMinimo(); item; item = fila.removerMinimo()) {
    const l = rotulos[item.rotulo]
    if (dominado(l.custos, l.no) || (l.no !== destino && dominado(l.custos, destino))) continue
    permanentes[l.no].push(item.rotulo)
    m.nosExpandidos++
    if (l.no === destino) continue
    for (const eid of g.adjacencia[l.no]) {
      const a = g.arestas[eid]
      if (a.bloqueada) continue
      m.relaxamentos++
      const c = soma(l.custos, custosDe(a))
      if (dominado(c, a.d) || dominado(c, destino)) continue
      rotulos.push({ custos: c, no: a.d, aresta: eid, anterior: item.rotulo })
      m.atualizacoes++
      fila.inserir({ custos: c, rotulo: rotulos.length - 1 })
    }
    if (rotulos.length > limiteRotulos) { truncado = true; break }
  }

  m.rotulos = rotulos.length
  m.insercoesFila = fila.insercoes
  m.remocoesFila = fila.remocoes
  m.maiorFila = fila.maiorTamanho
  m.duracaoMs = performance.now() - inicio

  const rotas: Rota[] = []
  for (const idx of permanentes[destino]) {
    const arestas = []
    let atual: number | null = idx
    while (atual !== null && rotulos[atual].aresta !== null) {
      arestas.push(g.arestas[rotulos[atual].aresta!])
      atual = rotulos[atual].anterior
    }
    const r = criarRota(arestas.reverse(), g)
    if (r) rotas.push(r)
  }
  return { rotas, metricas: m, truncado }
}

// ---------------------------------------------------------------- escolha

export type Metodo = 'somaPonderada' | 'tchebycheff'
export interface RotaAvaliada { rota: Rota; normalizado: Custos; pontuacao: number }

/** Ordena as rotas da melhor para a pior segundo as preferências. */
export function classificar(rotas: Rota[], pesos: Preferencias, metodo: Metodo = 'somaPonderada'): RotaAvaliada[] {
  if (!rotas.length) return []
  const p = normalizar(pesos)
  const faixa = (k: Criterio) => {
    const v = rotas.map(r => r.custos[k])
    return [Math.min(...v), Math.max(...v)]
  }
  const [tMin, tMax] = faixa('tempo'), [cMin, cMax] = faixa('custo'), [eMin, eMax] = faixa('co2')
  const minMax = (v: number, lo: number, hi: number) => (hi - lo < 1e-9 ? 0 : (v - lo) / (hi - lo))
  // proporção do pior valor do conjunto: preserva as razões entre as rotas
  const razao = (v: number, hi: number) => (hi < 1e-9 ? 0 : v / hi)

  return rotas
    .map(r => {
      let nc: Custos, pontuacao: number
      if (metodo === 'somaPonderada') {
        nc = { tempo: razao(r.custos.tempo, tMax), custo: razao(r.custos.custo, cMax), co2: razao(r.custos.co2, eMax) }
        pontuacao = p.alfa * nc.tempo + p.beta * nc.custo + p.gama * nc.co2
      } else {
        nc = { tempo: minMax(r.custos.tempo, tMin, tMax), custo: minMax(r.custos.custo, cMin, cMax), co2: minMax(r.custos.co2, eMin, eMax) }
        const s = p.alfa * nc.tempo + p.beta * nc.custo + p.gama * nc.co2
        pontuacao = Math.max(p.alfa * nc.tempo, p.beta * nc.custo, p.gama * nc.co2) + 0.01 * s
      }
      return { rota: r, normalizado: nc, pontuacao }
    })
    .sort((a, b) => (a.pontuacao !== b.pontuacao ? a.pontuacao - b.pontuacao : a.rota.custos.tempo - b.rota.custos.tempo))
}

/** Reduz a fronteira para exibição: uma rota por combinação de modais/linhas, bem espalhadas. */
export function paraExibicao(rotas: Rota[], maximo = 7, obrigatorias: Rota[] = []): Rota[] {
  const porAssinatura = new Map<string, Rota>()
  for (const r of rotas) {
    const k = assinatura(r)
    const atual = porAssinatura.get(k)
    if (!atual || r.custos.tempo < atual.custos.tempo || (r.custos.tempo === atual.custos.tempo && r.custos.custo < atual.custos.custo)) {
      porAssinatura.set(k, r)
    }
  }
  for (const r of obrigatorias) porAssinatura.set(assinatura(r), r)
  const fixas = new Set(obrigatorias.map(r => r.id))
  let lista = [...porAssinatura.values()]
  lista = lista.filter(r => fixas.has(r.id) || !lista.some(o => domina(o.custos, r.custos)))
  if (!lista.length) return []
  const maisRapida = Math.min(...lista.map(r => r.custos.tempo))
  lista = lista.filter(r => fixas.has(r.id) || r.custos.tempo <= maisRapida * 3 + 20)
  lista.sort((a, b) => a.custos.tempo - b.custos.tempo)
  if (lista.length <= maximo) return lista

  const lo = { tempo: Infinity, custo: Infinity, co2: Infinity }
  const hi = { tempo: -Infinity, custo: -Infinity, co2: -Infinity }
  for (const r of lista) for (const k of CRITERIOS) { lo[k] = Math.min(lo[k], r.custos[k]); hi[k] = Math.max(hi[k], r.custos[k]) }
  const n = (r: Rota, k: Criterio) => (hi[k] - lo[k] < 1e-9 ? 0 : (r.custos[k] - lo[k]) / (hi[k] - lo[k]))
  const dist = (a: Rota, b: Rota) => Math.sqrt(CRITERIOS.reduce((s, k) => s + (n(a, k) - n(b, k)) ** 2, 0))

  const escolhidas = lista.filter(r => fixas.has(r.id))
  for (const k of CRITERIOS) {
    const r = lista.reduce((m, x) => (x.custos[k] < m.custos[k] ? x : m))
    if (!escolhidas.includes(r)) escolhidas.push(r)
  }
  while (escolhidas.length < maximo) {
    const candidatas = lista.filter(r => !escolhidas.includes(r))
    if (!candidatas.length) break
    const longe = (r: Rota) => Math.min(...escolhidas.map(e => dist(r, e)))
    escolhidas.push(candidatas.reduce((m, x) => (longe(x) > longe(m) ? x : m)))
  }
  return escolhidas.sort((a, b) => a.custos.tempo - b.custos.tempo)
}
