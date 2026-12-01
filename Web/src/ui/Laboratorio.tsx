import { useMemo, useState } from 'react'
import { QUADRO2, REDE } from '../motor/dados'
import { Grafo, CENARIO_PADRAO } from '../motor/grafo'
import { ResultadoBusca, aEstrela, analisarHeuristica, dijkstra, somaPonderadaPorAresta } from '../motor/busca'
import { PROJETO, Preferencias, classificar, pareto } from '../motor/pareto'
import { resumo } from '../motor/rota'
import { co2, minutos, numero, reais } from './formato'
import type { Planejador } from './planejador'

// o navegador arredonda performance.now() (proteção de privacidade), então tempos muito curtos viram "< 0,1 ms"
const duracao = (ms: number) => (ms < 0.1 ? '< 0,1 ms' : `${numero(ms, 2)} ms`)
import csv from '../dados/escalabilidade.csv?raw'

type Conjunto = 'quadro2' | 'rmr'

function calcular(conjunto: Conjunto, pl: Planejador) {
  const g: Grafo = conjunto === 'quadro2' ? QUADRO2.aplicando(CENARIO_PADRAO) : pl.grafo
  const o = conjunto === 'quadro2' ? g.id('Igreja_Se')! : pl.origem
  const d = conjunto === 'quadro2' ? g.id('Igrejinha_Piedade')! : pl.destino
  const algoritmos: ResultadoBusca[] = [
    dijkstra(g, o, d, 'tempo'), dijkstra(g, o, d, 'custo'), dijkstra(g, o, d, 'co2'),
    ...(conjunto === 'quadro2' ? [aEstrela(g, o, d, 25)] : []),
    aEstrela(g, o, d),
    somaPonderadaPorAresta(g, o, d, PROJETO),
  ]
  const p = pareto(g, o, d)
  const ranking = classificar(p.rotas, pl.pesos, pl.metodo)
  // sensibilidade: α de 0 a 1 com β:γ = 3:2; a virada é refinada por bisseção
  const recomendada = (a: number) => {
    const pesos: Preferencias = { alfa: a, beta: (1 - a) * 0.6, gama: (1 - a) * 0.4 }
    return classificar(p.rotas, pesos, pl.metodo)[0] ? resumo(classificar(p.rotas, pesos, pl.metodo)[0].rota) : '—'
  }
  const faixas: { inicio: number; fim: number; rota: string }[] = []
  const passo = 0.025
  for (let a = 0; a < 1 - 1e-9; a += passo) {
    const nome = recomendada(a)
    const ultima = faixas[faixas.length - 1]
    if (ultima && ultima.rota === nome) ultima.fim = a + passo
    else if (ultima) {
      let lo = a - passo, hi = a
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (recomendada(m) === ultima.rota) lo = m; else hi = m }
      ultima.fim = hi
      faixas.push({ inicio: hi, fim: a + passo, rota: nome })
    } else faixas.push({ inicio: a, fim: a + passo, rota: nome })
  }
  return {
    g, o, d, algoritmos, p, ranking, faixas,
    h25: analisarHeuristica(g, d, 25),
    hAdm: analisarHeuristica(g, d, g.velocidadeMaximaKmh),
    rastreio: dijkstra(g, o, d, 'tempo', true),
  }
}

export function Laboratorio({ pl }: { pl: Planejador }) {
  const [conjunto, setConjunto] = useState<Conjunto>('quadro2')
  const a = useMemo(() => calcular(conjunto, pl), [conjunto, pl.grafo, pl.origem, pl.destino, pl.pesos, pl.metodo])
  const nome = (n: number) => a.g.nos[n].nome

  return (
    <div className="pagina">
      <h1>Laboratório</h1>
      <p className="ajuda">
        Aqui o app mostra o que acontece por trás da recomendação: roda os algoritmos ao vivo, no seu navegador,
        e reproduz os números do artigo.
      </p>
      <div className="segmentado">
        <button className={conjunto === 'quadro2' ? 'ativo' : ''} onClick={() => setConjunto('quadro2')}>Quadro 2 (Etapa 2)</button>
        <button className={conjunto === 'rmr' ? 'ativo' : ''} onClick={() => setConjunto('rmr')}>Rede RMR</button>
      </div>

      <section className="cartao">
        <h3>{conjunto === 'quadro2' ? 'Quadro 2 · Etapa 2' : 'Rede RMR expandida'}</h3>
        <p className="ajuda">
          {conjunto === 'quadro2'
            ? 'Recorte de 6 nós e 6 arestas usado pelo grupo na Etapa 2, sem alterações.'
            : 'Rede com linhas de ônibus, BRT, metrô, bicicleta na orla, aplicativo e caminhada. Usa a origem, o destino e as condições escolhidas na aba Rotas.'}
        </p>
        <div className="pesos">
          <div className="peso"><strong>{a.g.V}</strong><small>|V| nós</small></div>
          <div className="peso"><strong>{a.g.E}</strong><small>|E| arestas</small></div>
          <div className="peso"><strong>{a.p.rotas.length}</strong><small>rotas de Pareto</small></div>
        </div>
        <p className="secundario">{nome(a.o)} → {nome(a.d)}</p>
      </section>

      {conjunto === 'quadro2' && <Achados a={a} />}

      <section className="cartao">
        <h3>Algoritmos lado a lado</h3>
        {a.algoritmos.map(r => (
          <div key={r.algoritmo} className="algoritmo">
            <div className="cartao-linha"><strong>{r.algoritmo}</strong><span className="secundario">{duracao(r.metricas.duracaoMs)}</span></div>
            {r.rota ? (
              <>
                <div>{resumo(r.rota)}</div>
                <small className="secundario">{minutos(r.rota.custos.tempo)} · {reais(r.rota.custos.custo)} · {co2(r.rota.custos.co2)}</small>
              </>
            ) : <small>Sem caminho</small>}
            <small className="secundario">{r.metricas.nosExpandidos} nós expandidos · {r.metricas.relaxamentos} arestas examinadas · {r.metricas.insercoesFila + r.metricas.remocoesFila} operações de heap</small>
          </div>
        ))}
        {a.ranking[0] && (
          <div className="algoritmo destaque">
            <div className="cartao-linha"><strong>Pareto + {pl.metodo === 'somaPonderada' ? 'soma ponderada' : 'Tchebycheff'} por rota</strong><span className="secundario">{duracao(a.p.metricas.duracaoMs)}</span></div>
            <div>{resumo(a.ranking[0].rota)}</div>
            <small className="secundario">{minutos(a.ranking[0].rota.custos.tempo)} · {reais(a.ranking[0].rota.custos.custo)} · {co2(a.ranking[0].rota.custos.co2)}</small>
            <small className="secundario">{a.p.rotas.length} rotas não dominadas · {a.p.metricas.rotulos} rótulos · {a.p.metricas.nosExpandidos} rótulos permanentes</small>
          </div>
        )}
      </section>

      <Fronteira a={a} />

      <section className="cartao">
        <h3>Sensibilidade ao peso do tempo (α)</h3>
        <div className="sensibilidade">
          {a.faixas.map(f => (
            <div key={f.inicio} className="faixa" style={{ left: `${f.inicio * 100}%`, width: `${(f.fim - f.inicio) * 100}%` }} title={f.rota}>
              <span>{f.rota}</span>
            </div>
          ))}
          <div className="marca-05" />
        </div>
        <div className="eixo"><span>α = 0</span><span>0,5</span><span>1</span></div>
        {a.faixas.length > 1 && (
          <p className="ajuda">A recomendação muda em α ≈ {numero(a.faixas[1].inicio, 2)}, com β : γ fixos em 3 : 2.</p>
        )}
      </section>

      <section className="cartao">
        <h3>Heurística do A*</h3>
        <div className={`linha-check ${a.h25.admissivel ? 'ok' : 'falha'}`}>
          <strong>h(n) = distância ÷ 25 km/h (Etapa 2)</strong>
          <small>{a.h25.admissivel ? 'Nunca superestima.' : `Superestima em ${a.h25.violacoes.length} nó(s). Pior caso: ${nome(a.h25.violacoes[0].no)}, h = ${numero(a.h25.violacoes[0].estimativa)} min > real ${numero(a.h25.violacoes[0].real)} min.`}</small>
        </div>
        <div className={`linha-check ${a.hAdm.admissivel ? 'ok' : 'falha'}`}>
          <strong>h(n) = distância ÷ {numero(a.g.velocidadeMaximaKmh)} km/h</strong>
          <small>Maior velocidade em linha reta de qualquer aresta: nunca superestima e é consistente.</small>
        </div>
      </section>

      <section className="cartao">
        <h3>Execução rastreada · Dijkstra (tempo)</h3>
        <ol className="rastreio">
          {a.rastreio.passos.filter(p => !p.descartado).slice(0, 12).map((p, i) => (
            <li key={i}>
              <div className="cartao-linha"><strong>extrai {nome(p.noExtraido)}</strong><span>d = {numero(p.distancia)}</span></div>
              {p.atualizacoes.length > 0 && <small>atualiza: {p.atualizacoes.map(u => `${nome(u.no)} = ${numero(u.distancia)}`).join('; ')}</small>}
              <code>fila: {p.filaDepois.slice(0, 4).map(f => `(${numero(f.prioridade)}, ${nome(f.no)})`).join(' ') || 'vazia'}</code>
            </li>
          ))}
        </ol>
        {a.rastreio.passos.filter(p => !p.descartado).length > 12 && <p className="ajuda">Mostrando os 12 primeiros passos.</p>}
      </section>

      <Escalabilidade />
    </div>
  )
}

function Achados({ a }: { a: ReturnType<typeof calcular> }) {
  const djT = a.algoritmos[0]
  const v = a.h25.violacoes.find(x => a.g.nos[x.no].chave === 'Igreja_Se') ?? a.h25.violacoes[0]
  const soma = a.algoritmos.find(r => r.algoritmo.startsWith('Soma'))!
  const pts = a.ranking
  const itens = [
    { cor: '#eb333d', t: `Dijkstra por tempo escolhe ${djT.rota ? resumo(djT.rota) : '—'} (${minutos(djT.valorOtimizado)})`,
      d: 'O Quadro 4 diz que Dijkstra e A* recomendam Ônibus → Metrô → Metrô → Ônibus. Com os pesos do próprio Quadro 2, o destino sai da fila com 35 min, pela aresta de aplicativo, antes de a Estação Joana Bezerra (37 min) ser expandida.' },
    { cor: '#f08a24', t: 'A rota multimodal soma 82 min, não 80', d: '15 + 22 + 20 + 25 = 82 minutos, R$ 14,00 e 525 g.' },
    { cor: '#f08a24', t: 'A heurística de 25 km/h não é admissível',
      d: v ? `h(Igreja da Sé) = ${numero(v.estimativa)} min, mas o caminho real mais rápido leva ${numero(v.real)} min. Usando a maior velocidade do grafo (${numero(a.g.velocidadeMaximaKmh)} km/h), h nunca superestima e o A* volta a garantir o ótimo.` : '' },
    { cor: '#f08a24', t: 'Os limites por aresta distorcem os pesos',
      d: `A Etapa 2 divide cada aresta por limites de um trecho só (40 min, R$ 45, 3.300 g). Como a soma é linear, é o mesmo que dividir os totais da rota por esses limites, e o tempo da multimodal (82 min) passa do dobro de 40: o tempo pesa cerca de 2× mais do que o α indica. O aplicativo fica com ${numero(soma.valorOtimizado, 3)}.` },
    ...(pts.length > 1 ? [{ cor: '#28a55f', t: 'Correção: Pareto + pesos sobre a rota inteira',
      d: `Primeiro encontramos todas as rotas não dominadas e só depois aplicamos α, β e γ aos totais, divididos pelo maior valor entre as rotas. Resultado: ${resumo(pts[0].rota)} (${numero(pts[0].pontuacao, 3)}) vence ${resumo(pts[1].rota)} (${numero(pts[1].pontuacao, 3)}).` }] : []),
  ]
  return (
    <section className="cartao">
      <h3>Achados sobre a Etapa 2</h3>
      <ol className="achados">
        {itens.map((x, i) => (
          <li key={i}><span className="numero" style={{ background: x.cor }}>{i + 1}</span><div><strong>{x.t}</strong><p>{x.d}</p></div></li>
        ))}
      </ol>
    </section>
  )
}

function Fronteira({ a }: { a: ReturnType<typeof calcular> }) {
  const rotas = a.p.rotas
  if (!rotas.length) return null
  const W = 320, H = 200, m = 34
  const tMax = Math.max(...rotas.map(r => r.custos.tempo)) * 1.08
  const eMax = Math.max(...rotas.map(r => r.custos.co2)) * 1.1
  const cMax = Math.max(...rotas.map(r => r.custos.custo))
  const x = (t: number) => m + (t / tMax) * (W - m - 8)
  const y = (e: number) => H - m + 8 - (e / eMax) * (H - m)
  const rec = a.ranking[0]?.rota.id
  return (
    <section className="cartao">
      <h3>Fronteira de Pareto</h3>
      <svg viewBox={`0 0 ${W} ${H + 10}`} className="grafico">
        <line x1={m} y1={H - m + 8} x2={W - 4} y2={H - m + 8} stroke="currentColor" opacity=".25" />
        <line x1={m} y1={4} x2={m} y2={H - m + 8} stroke="currentColor" opacity=".25" />
        {rotas.map(r => (
          <circle key={r.id} cx={x(r.custos.tempo)} cy={y(r.custos.co2)} r={3 + (r.custos.custo / (cMax || 1)) * 7}
            fill={r.id === rec ? '#0b8f6a' : 'rgba(142,142,147,.45)'} stroke={r.id === rec ? '#fff' : 'none'} strokeWidth="2" />
        ))}
        <text x={W / 2} y={H + 6} textAnchor="middle" className="eixo-texto">tempo (min) →</text>
        <text x={10} y={H / 2} textAnchor="middle" className="eixo-texto" transform={`rotate(-90 10 ${H / 2})`}>CO₂ (g) →</text>
      </svg>
      <p className="ajuda">Cada ponto é uma rota em que nenhuma outra é melhor em tempo, custo e CO₂ ao mesmo tempo; o tamanho é o custo. Em verde, a recomendada.</p>
    </section>
  )
}

function Escalabilidade() {
  const linhas = csv.trim().split('\n').slice(1).map(l => l.split(','))
  const dados = linhas.map(([alg, V, , ms, nos]) => ({ alg, V: Number(V), ms: Number(ms), nos: Number(nos) }))
  const W = 320, H = 190, m = 36
  const xs = dados.map(d => d.V), ys = dados.map(d => d.ms)
  const lx = (v: number) => Math.log10(v), [x0, x1] = [lx(Math.min(...xs)), lx(Math.max(...xs))], [y0, y1] = [lx(Math.min(...ys)), lx(Math.max(...ys))]
  const X = (v: number) => m + ((lx(v) - x0) / (x1 - x0)) * (W - m - 10)
  const Y = (v: number) => H - m + ((y0 - lx(v)) / (y1 - y0)) * (H - m - 10) + 0
  const serie = (alg: string, cor: string) => {
    const pts = dados.filter(d => d.alg === alg)
    return <polyline points={pts.map(d => `${X(d.V)},${Y(d.ms)}`).join(' ')} fill="none" stroke={cor} strokeWidth="2.5" />
  }
  const ultimo = (alg: string) => dados.filter(d => d.alg === alg).slice(-1)[0]
  return (
    <section className="cartao">
      <h3>Escalabilidade (redes sintéticas)</h3>
      <svg viewBox={`0 0 ${W} ${H + 12}`} className="grafico">
        <line x1={m} y1={H - m} x2={W - 4} y2={H - m} stroke="currentColor" opacity=".25" />
        {serie('Dijkstra', '#8e8e93')}
        {serie('A*', '#0a7aff')}
        <text x={m} y={H - m + 16} className="eixo-texto">100 nós</text>
        <text x={W - 6} y={H - m + 16} textAnchor="end" className="eixo-texto">50 mil nós</text>
        <text x={W / 2} y={H + 8} textAnchor="middle" className="eixo-texto">escalas logarítmicas</text>
      </svg>
      <div className="legenda">
        <span><i style={{ background: '#8e8e93' }} /> Dijkstra: {numero(ultimo('Dijkstra').ms, 2)} ms · {numero(ultimo('Dijkstra').nos, 0)} nós</span>
        <span><i style={{ background: '#0a7aff' }} /> A*: {numero(ultimo('A*').ms, 2)} ms · {numero(ultimo('A*').nos, 0)} nós</span>
      </div>
      <p className="ajuda">Medido com o rumo-bench (modo release), 20 consultas aleatórias por tamanho. A rede fica 10× maior entre 5 mil e 50 mil nós e o tempo do Dijkstra cresce cerca de 20×, perto do (|V| + |E|) log |V| previsto.</p>
    </section>
  )
}
