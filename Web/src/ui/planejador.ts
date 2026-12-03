import { useEffect, useMemo, useState } from 'react'
import { REDE } from '../motor/dados'
import { Cenario, ehPico } from '../motor/grafo'
import { Metodo, PRESETS, PROJETO, Preferencias, RotaAvaliada, classificar, normalizar, paraExibicao, pareto } from '../motor/pareto'
import { Trecho, modais } from '../motor/rota'

/** Estado da aba Rotas (equivalente ao Planejador.swift do app). */
export function usePlanejador() {
  const [origem, setOrigem] = useState(REDE.id('se')!)
  const [destino, setDestino] = useState(REDE.id('piedade')!)
  const [usarHorarioAtual, setUsarHorarioAtual] = useState(true)
  const [partida, setPartida] = useState(() => new Date())
  // "agora" anda sozinho: atualiza a cada 30 s para a faixa horária e os horários de chegada
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const horarioEfetivo = usarHorarioAtual ? agora : partida
  const pico = ehPico(horarioEfetivo)
  const [chuva, setChuva] = useState(false)
  const [segmentos, setSegmentos] = useState<string[]>([])
  const [arestas, setArestas] = useState<number[]>([])
  const [pesos, setPesos] = useState<Preferencias>(PROJETO)
  const [metodo, setMetodo] = useState<Metodo>('somaPonderada')
  const [selecionadaId, setSelecionadaId] = useState<string | null>(null)

  const cenario: Cenario = useMemo(() => ({ pico, chuvaForte: chuva, segmentos, arestas }), [pico, chuva, segmentos, arestas])
  const grafo = useMemo(() => REDE.aplicando(cenario), [cenario])

  const calculo = useMemo(() => {
    if (origem === destino) return null
    const inicio = performance.now()
    const p = pareto(grafo, origem, destino)
    return { pareto: p, ms: performance.now() - inicio }
  }, [grafo, origem, destino])

  const ranking: RotaAvaliada[] = useMemo(
    () => (calculo ? classificar(calculo.pareto.rotas, pesos, metodo) : []),
    [calculo, pesos, metodo],
  )
  const exibidas = useMemo(() => {
    if (!calculo || !ranking.length) return []
    const ids = new Set(paraExibicao(calculo.pareto.rotas, 7, [ranking[0].rota]).map(r => r.id))
    return ranking.filter(r => ids.has(r.rota.id))
  }, [calculo, ranking])

  const recomendada = ranking[0] ?? null
  const selecionada = exibidas.find(r => r.rota.id === selecionadaId) ?? recomendada
  const menorPor = (k: 'tempo' | 'custo' | 'co2') =>
    exibidas.length ? exibidas.reduce((m, r) => (r.rota.custos[k] < m.rota.custos[k] ? r : m)).rota.id : null
  const co2Aplicativo =
    ranking.find(r => modais(r.rota).length === 1 && modais(r.rota)[0] === 'aplicativo')?.rota.custos.co2 ??
    (ranking.length ? Math.max(...ranking.map(r => r.rota.custos.co2)) : null)

  const p = normalizar(pesos)
  const preset = PRESETS.find(x => {
    const q = normalizar(x.p)
    return Math.abs(q.alfa - p.alfa) < 1e-9 && Math.abs(q.beta - p.beta) < 1e-9 && Math.abs(q.gama - p.gama) < 1e-9
  })
  const nomePreferencia = preset?.nome ?? `Foco em ${p.alfa >= p.beta && p.alfa >= p.gama ? 'tempo' : p.beta >= p.gama ? 'custo' : 'CO₂'}`

  /** Simula um alagamento nos trechos viários de um trecho da rota e recalcula do zero. */
  function interditar(t: Trecho) {
    const viagens = t.arestas.filter(a => a.tipo === 'viagem' || a.tipo === 'direta')
    const segs = [...new Set(viagens.map(a => a.seg).filter((s): s is string => !!s))]
    if (segs.length) setSegmentos(s => [...new Set([...s, ...segs])])
    else setArestas(a => [...new Set([...a, ...viagens.map(v => v.id)])])
    setSelecionadaId(null)
  }

  const chegada = (minutosDeViagem: number) => new Date(horarioEfetivo.getTime() + minutosDeViagem * 60_000)

  return {
    grafo, origem, destino, pico, chuva, segmentos, arestas, pesos, metodo,
    usarHorarioAtual, setUsarHorarioAtual, partida, setPartida, horarioEfetivo, chegada,
    alternarSegmento: (seg: string) => setSegmentos(s => (s.includes(seg) ? s.filter(x => x !== seg) : [...s, seg])),
    setOrigem: (v: number) => { setOrigem(v); setSelecionadaId(null) },
    setDestino: (v: number) => { setDestino(v); setSelecionadaId(null) },
    inverter: () => { setOrigem(destino); setDestino(origem); setSelecionadaId(null) },
    setChuva, setPesos, setMetodo, setSelecionadaId, interditar,
    limparInterdicoes: () => { setSegmentos([]); setArestas([]) },
    pareto: calculo?.pareto ?? null, ms: calculo?.ms ?? 0,
    ranking, exibidas, recomendada, selecionada,
    maisRapidaId: menorPor('tempo'), maisBarataId: menorPor('custo'), menorCO2Id: menorPor('co2'),
    co2Aplicativo, nomePreferencia,
    interdicoes: segmentos.length + (arestas.length ? 1 : 0),
  }
}
export type Planejador = ReturnType<typeof usePlanejador>
