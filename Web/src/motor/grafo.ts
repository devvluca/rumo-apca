// Porte do RumoCore (Swift) para TypeScript.
// Os dados vêm do próprio motor em Swift (src/dados/*.json), então o grafo é o mesmo do app.

export type Modal = 'caminhada' | 'bicicleta' | 'onibus' | 'brt' | 'metro' | 'aplicativo' | 'transbordo'
export type TipoNo = 'local' | 'parada' | 'estacao' | 'terminal' | 'bicicletario' | 'plataforma'
export type TipoAresta = 'viagem' | 'embarque' | 'desembarque' | 'transbordo' | 'caminhada' | 'direta'
export type Criterio = 'tempo' | 'custo' | 'co2'
export const CRITERIOS: Criterio[] = ['tempo', 'custo', 'co2']

export const NOME_MODAL: Record<Modal, string> = {
  caminhada: 'A pé', bicicleta: 'Bicicleta', onibus: 'Ônibus', brt: 'BRT',
  metro: 'Metrô', aplicativo: 'Aplicativo', transbordo: 'Transbordo',
}
export const ehTransportePublico = (m: Modal) => m === 'onibus' || m === 'brt' || m === 'metro'

export interface Custos { tempo: number; custo: number; co2: number }
export const ZERO: Custos = { tempo: 0, custo: 0, co2: 0 }
export const soma = (a: Custos, b: Custos): Custos => ({ tempo: a.tempo + b.tempo, custo: a.custo + b.custo, co2: a.co2 + b.co2 })
/** Não é pior em nenhum critério (inclui igualdade). */
export function dominaOuIguala(a: Custos, b: Custos) {
  const eps = 1e-9
  return a.tempo <= b.tempo + eps && a.custo <= b.custo + eps && a.co2 <= b.co2 + eps
}
export const iguais = (a: Custos, b: Custos) => a.tempo === b.tempo && a.custo === b.custo && a.co2 === b.co2
export const domina = (a: Custos, b: Custos) => dominaOuIguala(a, b) && !iguais(a, b)

export interface No {
  id: number; chave: string; nome: string; tipo: TipoNo
  lat: number; lon: number; linha?: string; rua?: number; municipio?: string; integrado: boolean
}

export interface Aresta {
  id: number; o: number; d: number; modal: Modal; tipo: TipoAresta
  t: number; c: number; e: number; km: number; linha?: string; seg?: string
  bloqueada?: boolean
}
export const custosDe = (a: Aresta): Custos => ({ tempo: a.t, custo: a.c, co2: a.e })

/** Distância em linha reta (km), fórmula equirretangular, igual ao Swift. */
export function distanciaKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const latMedia = ((a.lat + b.lat) / 2) * Math.PI / 180
  const dx = (b.lon - a.lon) * 111.320 * Math.cos(latMedia)
  const dy = (b.lat - a.lat) * 110.574
  return Math.sqrt(dx * dx + dy * dy)
}

export interface DadosGrafo { nome: string; nos: No[]; arestas: Aresta[] }

export class Grafo {
  readonly nome: string
  readonly nos: No[]
  readonly arestas: Aresta[]
  readonly adjacencia: number[][]
  readonly adjacenciaReversa: number[][]
  private readonly porChave = new Map<string, number>()

  constructor(d: DadosGrafo) {
    this.nome = d.nome
    this.nos = d.nos
    this.arestas = d.arestas
    this.adjacencia = d.nos.map(() => [])
    this.adjacenciaReversa = d.nos.map(() => [])
    for (const a of d.arestas) {
      this.adjacencia[a.o].push(a.id)
      this.adjacenciaReversa[a.d].push(a.id)
    }
    for (const n of d.nos) this.porChave.set(n.chave, n.id)
  }

  get V() { return this.nos.length }
  get E() { return this.arestas.length }
  id(chave: string) { return this.porChave.get(chave) }

  get locais() {
    const l = this.nos.filter(n => n.tipo === 'local')
    return l.length ? l : this.nos.filter(n => n.tipo !== 'plataforma')
  }

  /** Maior velocidade em linha reta de qualquer aresta: torna h(n) admissível. */
  get velocidadeMaximaKmh() {
    let v = 0
    for (const a of this.arestas) {
      if (a.t > 0.001 && !a.bloqueada) {
        const d = distanciaKm(this.nos[a.o], this.nos[a.d])
        v = Math.max(v, (d / a.t) * 60)
      }
    }
    return Math.max(v, 1)
  }

  aplicando(c: Cenario): Grafo {
    const novas = this.arestas.map(a => {
      const n: Aresta = { ...a, t: a.t * fatorTempo(c, a) }
      if (a.modal === 'aplicativo' && c.pico) n.c = a.c * 1.25
      n.bloqueada = bloqueia(c, a)
      return n
    })
    return new Grafo({ nome: this.nome, nos: this.nos, arestas: novas })
  }
}

// ---------------------------------------------------------------- cenário

export interface Cenario {
  pico: boolean
  chuvaForte: boolean
  segmentos: string[]
  arestas: number[]
}
export const CENARIO_PADRAO: Cenario = { pico: false, chuvaForte: false, segmentos: [], arestas: [] }

function fatorTempo(c: Cenario, a: Aresta) {
  let f = 1
  const viario = a.modal === 'onibus' || a.modal === 'aplicativo' || a.modal === 'brt'
  const emMovimento = a.tipo === 'viagem' || a.tipo === 'direta'
  if (c.pico && emMovimento) {
    if (a.modal === 'onibus') f *= 1.40
    else if (a.modal === 'aplicativo') f *= 1.45
    else if (a.modal === 'brt') f *= 1.15
  }
  if (c.chuvaForte) {
    if (viario && emMovimento) f *= 1.25
    if (a.modal === 'caminhada') f *= 1.30
  }
  return f
}

function bloqueia(c: Cenario, a: Aresta) {
  if (c.arestas.includes(a.id)) return true
  if (a.seg && c.segmentos.includes(a.seg)) return true
  if (c.chuvaForte && a.modal === 'bicicleta') return true
  return false
}

/** Dias úteis, 6h–9h e 17h–19h30. */
export function ehPico(d: Date) {
  const dia = d.getDay()
  const m = d.getHours() * 60 + d.getMinutes()
  const util = dia >= 1 && dia <= 5
  return util && ((m >= 360 && m < 540) || (m >= 1020 && m < 1170))
}
