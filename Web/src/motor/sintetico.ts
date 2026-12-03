import { Aresta, Grafo, Modal, No } from './grafo'
import { aEstrela, dijkstra, ResultadoBusca } from './busca'

/** SplitMix64, o mesmo gerador do RumoCore (mesma semente, mesma sequência de 64 bits). */
export class GeradorAleatorio {
  private estado: bigint
  constructor(semente: bigint) { this.estado = BigInt.asUintN(64, semente) }
  proximo(): bigint {
    const M = 0xffffffffffffffffn
    this.estado = (this.estado + 0x9e3779b97f4a7c15n) & M
    let z = this.estado
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & M
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & M
    return z ^ (z >> 31n)
  }
  /** Double em [0, 1) com 53 bits, como o Double.random do Swift. */
  real(): number { return Number(this.proximo() >> 11n) / 2 ** 53 }
  inteiro(n: number): number { return Math.min(n - 1, Math.floor(this.real() * n)) }
}

// Parâmetros do RumoCore (Dados/Parametros.swift)
const VEL_ONIBUS = 18, VEL_CAMINHADA = 4.8, VEL_METRO = 32
const SINU_VIARIA = 1.25, SINU_CAMINHADA = 1.3, SINU_METRO = 1.08
const CO2_ONIBUS = 40, CO2_METRO = 7

/**
 * Rede multimodal sintética (porte do GeradorSintetico.swift): pontos espalhados numa área
 * proporcional a |V| (~4 por km²), ligados aos 4 vizinhos mais próximos por ônibus e caminhada,
 * mais linhas de metrô atravessando a área.
 */
export function redeSintetica(n: number, semente = 42n): Grafo {
  const rng = new GeradorAleatorio(semente + BigInt(n))
  const lado = Math.max(2, Math.sqrt(n / 4))
  const lat0 = -8.0, lon0 = -34.9
  const kmLat = 110.574, kmLon = 111.32 * Math.cos((lat0 * Math.PI) / 180)

  const xs = new Float64Array(n), ys = new Float64Array(n)
  const nos: No[] = []
  for (let i = 0; i < n; i++) {
    const x = rng.real() * lado, y = rng.real() * lado
    xs[i] = x; ys[i] = y
    nos.push({ id: i, chave: `n${i}`, nome: `Ponto ${i}`, tipo: 'parada', lat: lat0 - y / kmLat, lon: lon0 + x / kmLon, integrado: false })
  }

  const colunas = Math.floor(lado) + 1
  const baldes: number[][] = Array.from({ length: colunas * colunas }, () => [])
  const cel = (v: number) => Math.min(colunas - 1, Math.floor(v))
  for (let i = 0; i < n; i++) baldes[cel(ys[i]) * colunas + cel(xs[i])].push(i)

  const arestas: Aresta[] = []
  const ligar = (a: number, b: number, modal: Modal, vel: number, sinu: number, custo: number, co2km: number) => {
    const km = Math.hypot(xs[a] - xs[b], ys[a] - ys[b]) * sinu
    arestas.push({ id: arestas.length, o: a, d: b, modal, tipo: 'viagem', t: (km / vel) * 60, c: custo, e: km * co2km, km })
  }

  const k = 4
  for (let i = 0; i < n; i++) {
    const cx = cel(xs[i]), cy = cel(ys[i])
    let cand: [number, number][] = []
    for (let raio = 1; cand.length < k + 1 && raio <= colunas; raio++) {
      cand = []
      for (let yy = Math.max(0, cy - raio); yy <= Math.min(colunas - 1, cy + raio); yy++)
        for (let xx = Math.max(0, cx - raio); xx <= Math.min(colunas - 1, cx + raio); xx++)
          for (const j of baldes[yy * colunas + xx])
            if (j !== i) cand.push([j, (xs[i] - xs[j]) ** 2 + (ys[i] - ys[j]) ** 2])
    }
    cand.sort((p, q) => p[1] - q[1])
    for (const [j] of cand.slice(0, k)) {
      ligar(i, j, 'onibus', VEL_ONIBUS, SINU_VIARIA, 0.9, CO2_ONIBUS)
      ligar(i, j, 'caminhada', VEL_CAMINHADA, SINU_CAMINHADA, 0, 0)
    }
  }

  const linhas = Math.max(1, Math.floor(lado / 8))
  for (let l = 0; l < linhas; l++) {
    const horiz = l % 2 === 0
    const pos = (lado * (Math.floor(l / 2) + 0.5)) / Math.max(1, Math.floor((linhas + 1) / 2))
    const eixo = horiz ? ys : xs, longo = horiz ? xs : ys
    const est: number[] = []
    for (let i = 0; i < n; i++) if (Math.abs(eixo[i] - pos) < 0.25) est.push(i)
    est.sort((a, b) => longo[a] - longo[b])
    const f: number[] = []
    for (const e of est) if (!f.length || longo[e] - longo[f[f.length - 1]] >= 1.2) f.push(e)
    for (let i = 0; i < f.length - 1; i++) {
      ligar(f[i], f[i + 1], 'metro', VEL_METRO, SINU_METRO, 0.5, CO2_METRO)
      ligar(f[i + 1], f[i], 'metro', VEL_METRO, SINU_METRO, 0.5, CO2_METRO)
    }
  }
  return new Grafo({ nome: `Sintético ${n}`, nos, arestas })
}

export interface PontoBenchmark {
  algoritmo: 'Dijkstra' | 'A*'
  V: number
  E: number
  tempoMedioMs: number
  nosExpandidosMedio: number
  operacoesFilaMedio: number
}
export const referenciaTeorica = (p: PontoBenchmark) => (p.V + p.E) * Math.log2(Math.max(p.V, 2))

/**
 * Mede Dijkstra e A* (critério tempo) numa rede sintética de n nós.
 * O relógio do navegador é arredondado, então cada algoritmo repete as consultas
 * até somar pelo menos 40 ms e o tempo médio vem do total.
 */
export function medirTamanho(n: number, consultas = 10, semente = 7n): PontoBenchmark[] {
  const g = redeSintetica(n, semente)
  const rng = new GeradorAleatorio(semente ^ 0xabcdefn)
  const pares = Array.from({ length: consultas }, () => [rng.inteiro(n), rng.inteiro(n)] as const)
  const vmax = g.velocidadeMaximaKmh
  const medir = (algoritmo: 'Dijkstra' | 'A*', f: (o: number, d: number) => ResultadoBusca): PontoBenchmark => {
    let exp = 0, ops = 0
    for (const [o, d] of pares) {
      const r = f(o, d)
      exp += r.metricas.nosExpandidos
      ops += r.metricas.insercoesFila + r.metricas.remocoesFila
    }
    let rodadas = 0
    const inicio = performance.now()
    do {
      for (const [o, d] of pares) f(o, d)
      rodadas++
    } while (performance.now() - inicio < 40)
    const total = performance.now() - inicio
    return { algoritmo, V: g.V, E: g.E, tempoMedioMs: total / (rodadas * pares.length), nosExpandidosMedio: exp / pares.length, operacoesFilaMedio: ops / pares.length }
  }
  return [medir('Dijkstra', (o, d) => dijkstra(g, o, d, 'tempo')), medir('A*', (o, d) => aEstrela(g, o, d, vmax))]
}

export const TAMANHOS_LAB = [100, 500, 1_000, 2_000, 5_000, 10_000, 20_000]
