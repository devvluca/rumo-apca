import { Aresta, Custos, Grafo, Modal, No, ZERO, custosDe, ehTransportePublico, NOME_MODAL, soma } from './grafo'

export interface Trecho {
  id: number
  modal: Modal
  linha?: string
  origem: No
  destino: No
  arestas: Aresta[]
  pontos: No[]
  custos: Custos
  espera: number
  distanciaKm: number
}

export interface Rota {
  id: string
  arestas: Aresta[]
  custos: Custos
  trechos: Trecho[]
  origem: No
  destino: No
}

export function criarRota(arestas: Aresta[], g: Grafo): Rota | null {
  if (!arestas.length) return null
  return {
    id: arestas.map(a => a.id).join('-'),
    arestas,
    custos: arestas.reduce((s, a) => soma(s, custosDe(a)), ZERO),
    trechos: agrupar(arestas, g),
    origem: g.nos[arestas[0].o],
    destino: g.nos[arestas[arestas.length - 1].d],
  }
}

export const modais = (r: Rota) => r.trechos.map(t => t.modal).filter(m => m !== 'transbordo')
export const transbordos = (r: Rota) => Math.max(0, r.trechos.filter(t => ehTransportePublico(t.modal)).length - 1)
export const resumo = (r: Rota) => modais(r).map(m => NOME_MODAL[m]).join(' → ')
export const distanciaRota = (r: Rota) => r.trechos.reduce((s, t) => s + t.distanciaKm, 0)
export const paradas = (t: Trecho) => Math.max(0, t.pontos.length - 1)

/** Rotas "iguais" para o usuário: mesmos modais e linhas. */
export const assinatura = (r: Rota) =>
  r.trechos
    .filter(t => t.modal !== 'transbordo' && !(t.modal === 'caminhada' && t.custos.tempo < 0.5))
    .map(t => `${t.modal}:${t.linha ?? ''}`)
    .join('>')

function agrupar(arestas: Aresta[], g: Grafo): Trecho[] {
  const trechos: Trecho[] = []
  let atual: Aresta[] = []
  let espera = 0
  const ruaDe = (id: number) => {
    const n = g.nos[id]
    return n.rua !== undefined ? g.nos[n.rua] : n
  }
  const fechar = () => {
    if (!atual.length) return
    const p = atual[0], u = atual[atual.length - 1]
    const pontos = [ruaDe(p.o), ...atual.map(a => ruaDe(a.d))]
    const dedup: No[] = []
    for (const n of pontos) if (dedup[dedup.length - 1]?.id !== n.id) dedup.push(n)
    trechos.push({
      id: trechos.length, modal: p.modal, linha: p.linha ?? u.linha,
      origem: ruaDe(p.o), destino: ruaDe(u.d), arestas: atual, pontos: dedup,
      custos: atual.reduce((s, a) => soma(s, custosDe(a)), ZERO), espera,
      distanciaKm: atual.reduce((s, a) => s + a.km, 0),
    })
    atual = []
    espera = 0
  }
  for (const a of arestas) {
    const ultimo = atual[atual.length - 1]
    switch (a.tipo) {
      case 'embarque':
        fechar(); atual = [a]; espera = a.t; break
      case 'viagem':
        if (ultimo && ultimo.linha !== undefined && ultimo.linha === a.linha) atual.push(a)
        else if (ultimo && ultimo.modal === a.modal && (a.modal === 'caminhada' || a.modal === 'bicicleta')) atual.push(a)
        else { fechar(); atual = [a] }
        break
      case 'desembarque':
        atual.push(a); fechar(); break
      case 'transbordo':
        fechar(); atual = [a]; fechar(); break
      case 'caminhada':
        if (ultimo && ultimo.modal === 'caminhada') atual.push(a)
        else { fechar(); atual = [a] }
        break
      case 'direta':
        fechar(); atual = [a]; fechar(); break
    }
  }
  fechar()
  return trechos.filter(t => !t.arestas.every(a => a.tipo === 'desembarque')).map((t, i) => ({ ...t, id: i }))
}
