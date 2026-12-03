import { useEffect, useMemo, useRef, useState } from 'react'
import { QUADRO2 } from '../motor/dados'
import { CENARIO_PADRAO, Custos, Grafo } from '../motor/grafo'
import { ResultadoBusca, aEstrela, analisarHeuristica, dijkstra, somaPonderadaPorAresta } from '../motor/busca'
import { PROJETO, Preferencias, classificar, pareto } from '../motor/pareto'
import { Rota, modais, resumo } from '../motor/rota'
import { PontoBenchmark, TAMANHOS_LAB, referenciaTeorica } from '../motor/sintetico'
import { Cartao, Metrica } from './Cartao'
import { BarrasAgrupadas, Dispersao, Faixas, Legenda, LinhasLog } from './Graficos'
import { Icone } from './Icone'
import { co2, codigo, minutos, numero, reais } from './formato'
import type { Planejador } from './planejador'

type Conjunto = 'quadro2' | 'rmr'
const NOME_CONJUNTO: Record<Conjunto, string> = { quadro2: 'Quadro 2 (Etapa 2)', rmr: 'Rede RMR' }
const DESCRICAO: Record<Conjunto, string> = {
  quadro2: 'Recorte de 6 nós e 6 arestas usado pelo grupo na Etapa 2, sem alterações.',
  rmr: 'Olinda → Recife → Jaboatão: metrô (Linhas Centro e Sul), BRT Norte-Sul, corredores de ônibus, bicicleta compartilhada, aplicativo e caminhada, com transbordo integrado nos terminais do SEI.',
}

/** Formato.duracao do app: µs abaixo de 1 ms, senão ms com 2 casas. */
const duracao = (ms: number) => (ms < 1 ? `${numero(ms * 1000, 0)} µs` : `${numero(ms, 2)} ms`)

/**
 * O relógio do navegador é arredondado (proteção de privacidade), então cada busca é repetida
 * por alguns milissegundos e o tempo mostrado é a média por execução.
 */
function cronometrar(f: () => unknown) {
  let n = 0
  const inicio = performance.now()
  do { f(); n++ } while (performance.now() - inicio < 4 && n < 5000)
  return (performance.now() - inicio) / n
}

function calcular(conjunto: Conjunto, pl: Planejador) {
  const g: Grafo = conjunto === 'quadro2' ? QUADRO2.aplicando(CENARIO_PADRAO) : pl.grafo
  const o = conjunto === 'quadro2' ? g.id('Igreja_Se')! : pl.origem
  const d = conjunto === 'quadro2' ? g.id('Igrejinha_Piedade')! : pl.destino
  // No Quadro 2 usamos sempre os pesos do projeto, para o confronto com a Etapa 2.
  const pesos = conjunto === 'quadro2' ? PROJETO : pl.pesos
  const execucoes: (() => ResultadoBusca)[] = [
    () => dijkstra(g, o, d, 'tempo'), () => dijkstra(g, o, d, 'custo'), () => dijkstra(g, o, d, 'co2'),
    () => aEstrela(g, o, d, 25), () => aEstrela(g, o, d), () => somaPonderadaPorAresta(g, o, d, pesos),
  ]
  const algoritmos = execucoes.map(f => {
    const r = f()
    return { ...r, metricas: { ...r.metricas, duracaoMs: cronometrar(f) } }
  })
  const p = pareto(g, o, d)
  const msPareto = cronometrar(() => pareto(g, o, d))
  const ranking = classificar(p.rotas, pesos, pl.metodo)

  // α de 0 a 1, β:γ mantidos na proporção 3:2 do projeto; a virada é refinada por bisseção
  const recomendada = (a: number) => {
    const q: Preferencias = { alfa: a, beta: (1 - a) * 0.6, gama: (1 - a) * 0.4 }
    const r = classificar(p.rotas, q, pl.metodo)[0]
    return r ? resumo(r.rota) : '—'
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
    g, o, d, algoritmos, p, msPareto, ranking, faixas,
    h25: analisarHeuristica(g, d, 25),
    vmax: g.velocidadeMaximaKmh,
    rastreio: dijkstra(g, o, d, 'tempo', true),
    somaPorAresta: algoritmos[5],
    /** Nome legível de um nó (plataformas mostram "linha @ parada"). */
    nome: (id: number) => {
      const n = g.nos[id]
      return n.linha ? `${codigo(n.linha) ?? n.linha} @ ${n.nome}` : n.nome
    },
  }
}
type Analise = ReturnType<typeof calcular>

export function Laboratorio({ pl }: { pl: Planejador }) {
  const [conjunto, setConjunto] = useState<Conjunto>('quadro2')
  const a = useMemo(() => calcular(conjunto, pl), [conjunto, pl.grafo, pl.origem, pl.destino, pl.pesos, pl.metodo])

  return (
    <div className="pagina">
      <h1 className="titulo-grande">Laboratório</h1>
      <div className="segmentado" role="radiogroup" aria-label="Conjunto de dados">
        {(['quadro2', 'rmr'] as Conjunto[]).map(c => (
          <button key={c} role="radio" aria-checked={conjunto === c} className={conjunto === c ? 'ativo' : ''} onClick={() => setConjunto(c)}>{NOME_CONJUNTO[c]}</button>
        ))}
      </div>

      <Cartao>
        <div className="lab-cabecalho">
          <h2>{a.g.nome}</h2>
          <p className="nota-13">{DESCRICAO[conjunto]}</p>
          <div className="metricas-lab">
            <Metrica valor={String(a.g.V)} legenda="|V| nós" icone="grafo" cor="var(--acento)" />
            <Metrica valor={String(a.g.E)} legenda="|E| arestas" icone="rotas" cor="var(--acento)" />
            <Metrica valor={String(a.p.rotas.length)} legenda="Pareto" icone="dispersao" cor="var(--acento)" />
          </div>
          <p className="rotulo-rota"><Icone nome="caminho" tamanho={15} /> {a.nome(a.o)} → {a.nome(a.d)}</p>
        </div>
      </Cartao>

      {conjunto === 'quadro2' && <Achados a={a} />}
      <Algoritmos a={a} pl={pl} />
      <Fronteira a={a} />
      <Sensibilidade a={a} />
      <Heuristica a={a} />
      <Rastreio a={a} />
      <Escalabilidade />
    </div>
  )
}

function Achados({ a }: { a: Analise }) {
  const dTempo = a.algoritmos[0].rota
  const soApp = (r: Rota) => modais(r).length === 1 && modais(r)[0] === 'aplicativo'
  const multimodal = a.p.rotas.find(r => !soApp(r))
  const app = a.p.rotas.find(soApp)
  const v = a.h25.violacoes.find(x => x.no === a.o)
  const [melhor, segunda] = a.ranking
  const itens: [string, string, string][] = [
    [`Dijkstra por tempo escolhe ${dTempo ? resumo(dTempo) : '—'} (${minutos(dTempo?.custos.tempo ?? 0)})`,
      'O Quadro 4 diz que Dijkstra e A* recomendam Ônibus → Metrô → Metrô → Ônibus. Com os pesos do próprio Quadro 2, a aresta direta de aplicativo (35 min) chega antes: a fila de prioridade retira o destino com 35 min antes de a Estação Joana Bezerra (37 min) ser expandida.',
      'var(--vermelho)'],
  ]
  if (multimodal) itens.push([`A rota multimodal soma ${Math.round(multimodal.custos.tempo)} min, não 80 min`,
    `15 + 22 + 20 + 25 = 82 minutos, ${reais(multimodal.custos.custo)} e ${co2(multimodal.custos.co2)}.`, 'var(--laranja)'])
  if (v) itens.push(['A heurística de 25 km/h não é admissível',
    `h(Igreja da Sé) = ${numero(v.estimativa)} min, mas o caminho real mais rápido leva ${numero(v.real)} min: a heurística superestima. Usando a maior velocidade do grafo (${numero(a.vmax)} km/h), h nunca superestima e o A* volta a garantir o ótimo.`,
    'var(--laranja)'])
  if (app) itens.push(['Os limites por aresta distorcem os pesos',
    `A Etapa 2 divide cada aresta por limites de um trecho só (40 min, R$ 45, 3.300 g). Como a soma é linear, é o mesmo que dividir os totais da rota por esses limites, e o tempo da rota multimodal (82 min) passa do dobro de 40: o tempo pesa cerca de 2× mais do que o α indica. O aplicativo fica com ${numero(a.somaPorAresta.valorOtimizado, 3)}, e por isso o código da Etapa 2 também escolhe ${resumo(app).toLowerCase()}.`,
    'var(--laranja)'])
  if (melhor && segunda) itens.push(['Correção: Pareto + pesos sobre a rota inteira',
    `Primeiro encontramos todas as rotas não dominadas e só depois aplicamos α, β, γ aos totais. Resultado: ${resumo(melhor.rota)} (${numero(melhor.pontuacao, 3)}) vence ${resumo(segunda.rota)} (${numero(segunda.pontuacao, 3)}), como o grupo pretendia.`,
    'var(--verde)'])
  return (
    <Cartao titulo="Achados sobre a Etapa 2" icone="lupaAlerta">
      <ol className="achados">
        {itens.map(([t, d, c], i) => (
          <li key={i}>
            <span className="numero-achado" style={{ '--c': c } as React.CSSProperties}>{i + 1}</span>
            <div><strong>{t}</strong><p>{d}</p></div>
          </li>
        ))}
      </ol>
    </Cartao>
  )
}

function LinhaCustos({ c }: { c: Custos }) {
  return (
    <div className="custos-lab">
      <span><Icone nome="relogio" tamanho={12} />{minutos(c.tempo)}</span>
      <span><Icone nome="cartao" tamanho={12} />{reais(c.custo)}</span>
      <span><Icone nome="folha" tamanho={12} />{co2(c.co2)}</span>
    </div>
  )
}

function Algoritmos({ a, pl }: { a: Analise; pl: Planejador }) {
  return (
    <Cartao titulo="Algoritmos lado a lado" icone="cpu">
      <div className="algoritmos">
        {a.algoritmos.map(r => (
          <div key={r.algoritmo} className="algoritmo">
            <div className="algoritmo-topo"><strong>{r.algoritmo}</strong><span>{duracao(r.metricas.duracaoMs)}</span></div>
            {r.rota ? <><p>{resumo(r.rota)}</p><LinhaCustos c={r.rota.custos} /></> : <p className="secundario">Sem caminho</p>}
            <small>{r.metricas.nosExpandidos} nós expandidos · {r.metricas.relaxamentos} arestas examinadas · {r.metricas.insercoesFila + r.metricas.remocoesFila} operações de heap</small>
          </div>
        ))}
        <div className="algoritmo">
          <div className="algoritmo-topo"><strong>Pareto + {pl.metodo === 'somaPonderada' ? 'soma ponderada' : 'tchebycheff'} por rota</strong><span>{duracao(a.msPareto)}</span></div>
          {a.ranking[0] && <><p>{resumo(a.ranking[0].rota)}</p><LinhaCustos c={a.ranking[0].rota.custos} /></>}
          <small>{a.p.rotas.length} rotas não dominadas · {a.p.metricas.rotulos} rótulos · {a.p.metricas.nosExpandidos} rótulos permanentes</small>
        </div>
      </div>
    </Cartao>
  )
}

function Fronteira({ a }: { a: Analise }) {
  const rotas = a.p.rotas
  if (!rotas.length) return null
  const rec = a.ranking[0]?.rota.id
  const cMax = Math.max(...rotas.map(r => r.custos.custo), 1)
  const pontos = rotas.map(r => {
    const destaque = r.id === rec
    const app = modais(r).length === 1 && modais(r)[0] === 'aplicativo'
    return {
      x: r.custos.tempo, y: r.custos.co2, r: 3 + Math.sqrt(r.custos.custo / cMax) * 6,
      cor: destaque ? 'var(--acento)' : 'color-mix(in srgb, var(--rotulo-2) 55%, transparent)',
      rotulo: destaque ? 'Recomendada' : app ? 'Só aplicativo' : undefined,
      rotuloCor: destaque ? 'var(--acento)' : undefined, destaque,
    }
  })
  return (
    <Cartao titulo="Fronteira de Pareto" icone="dispersao">
      <Dispersao pontos={pontos} xMax={Math.max(...rotas.map(r => r.custos.tempo)) * 1.1} yMax={Math.max(...rotas.map(r => r.custos.co2)) * 1.25}
        xRotulo="Tempo (min)" yRotulo="CO₂ (g)" />
      <p className="nota-13">Cada ponto é uma rota em que nenhuma outra é melhor em tempo, custo e CO₂ ao mesmo tempo; o tamanho é o custo. A busca soma os critérios ao longo da rota inteira, sem normalizar trecho a trecho.</p>
    </Cartao>
  )
}

function Sensibilidade({ a }: { a: Analise }) {
  const virada = a.faixas.length > 1 ? a.faixas[1].inicio : null
  const doLado = a.faixas.find(f => 0.5 >= f.inicio && 0.5 < f.fim)?.rota ?? '—'
  return (
    <Cartao titulo="Sensibilidade ao peso do tempo (α)" icone="ajustes">
      <Faixas faixas={a.faixas} rotulo="α (peso do tempo) — β:γ fixos em 3:2" />
      {virada !== null && (
        <p className="nota-13">A recomendação muda em α ≈ {numero(virada, 2)}. Com os pesos do projeto (α = 0,5) o resultado fica do lado de {doLado}.</p>
      )}
    </Cartao>
  )
}

function Heuristica({ a }: { a: Analise }) {
  return (
    <Cartao titulo="Admissibilidade da heurística do A*" icone="escudo">
      <div className="heuristica">
        <div className="heur-linha">
          <span className="heur-selo" style={{ background: a.h25.admissivel ? 'var(--verde)' : 'var(--vermelho)' }}>
            <Icone nome={a.h25.admissivel ? 'check' : 'fechar'} tamanho={14} cor="#fff" />
          </span>
          <div>
            <strong>h(n) = distância em linha reta ÷ 25 km/h</strong>
            <small>{a.h25.admissivel ? 'Admissível neste grafo' : `Superestima em ${a.h25.violacoes.length} nó(s)`}</small>
          </div>
        </div>
        {a.h25.violacoes.slice(0, 4).map(v => (
          <div key={v.no} className="violacao">
            <span>{a.nome(v.no)}</span>
            <span>h = {numero(v.estimativa)} &gt; real {numero(v.real)} min</span>
          </div>
        ))}
        <div className="heur-linha">
          <span className="heur-selo" style={{ background: 'var(--verde)' }}><Icone nome="check" tamanho={14} cor="#fff" /></span>
          <div>
            <strong>h(n) = distância ÷ {numero(a.vmax)} km/h</strong>
            <small>Maior velocidade em linha reta de qualquer aresta: nunca superestima e é consistente.</small>
          </div>
        </div>
      </div>
    </Cartao>
  )
}

function Rastreio({ a }: { a: Analise }) {
  const [completo, setCompleto] = useState(false)
  const todos = a.rastreio.passos
  const passos = completo ? todos : todos.slice(0, 8)
  return (
    <Cartao titulo="Execução rastreada · Dijkstra (tempo)" icone="listaNumerada">
      <div className="rastreio">
        {passos.map((p, i) => (
          <div key={i} className="passo">
            <div className="passo-topo">
              <span className="passo-n">{i + 1}</span>
              <strong style={p.descartado ? { textDecoration: 'line-through' } : undefined}>{p.descartado ? 'descarta' : 'extrai'} {a.nome(p.noExtraido)}</strong>
              <span className="passo-d">d = {numero(p.distancia)}</span>
            </div>
            {p.atualizacoes.length > 0 && (
              <small>atualiza: {p.atualizacoes.map(u => `${a.nome(u.no)} = ${numero(u.distancia)} (via ${a.nome(p.noExtraido)})`).join('; ')}</small>
            )}
            <code>fila: {p.filaDepois.length ? p.filaDepois.slice(0, 5).map(f => `(${numero(f.prioridade)}, ${a.nome(f.no)})`).join(' ') : 'vazia'}</code>
          </div>
        ))}
        {todos.length > 8 && (
          <button className="botao-link" onClick={() => setCompleto(c => !c)}>{completo ? 'Mostrar menos' : `Mostrar os ${todos.length} passos`}</button>
        )}
      </div>
    </Cartao>
  )
}

function Escalabilidade() {
  const [bench, setBench] = useState<PontoBenchmark[]>([])
  const [progresso, setProgresso] = useState<number | null>(null)
  const trabalhador = useRef<Worker | null>(null)
  useEffect(() => () => trabalhador.current?.terminate(), [])

  const rodar = () => {
    trabalhador.current?.terminate()
    setBench([])
    setProgresso(0)
    const w = new Worker(new URL('../motor/benchmark.worker.ts', import.meta.url), { type: 'module' })
    trabalhador.current = w
    w.onmessage = (e: MessageEvent<{ tipo: string; feitos?: number; pontos?: PontoBenchmark[] }>) => {
      if (e.data.tipo === 'progresso') {
        setProgresso(e.data.feitos!)
        setBench(b => [...b, ...e.data.pontos!])
      } else { setProgresso(null); w.terminate() }
    }
    w.postMessage('rodar')
  }

  const rodando = progresso !== null
  const pronto = !rodando && bench.length > 0
  const dj = bench.filter(p => p.algoritmo === 'Dijkstra'), ae = bench.filter(p => p.algoritmo === 'A*')
  const menor = dj.find(p => p.V === 500), maior = dj.find(p => p.V === 5000)
  return (
    <Cartao titulo="Escalabilidade (redes sintéticas)" icone="graficoSobe">
      <p className="nota-13">Redes de 100 a 20.000 pontos com ônibus, caminhada e metrô; média de 10 consultas aleatórias por tamanho. Roda agora, no seu navegador.</p>
      {!pronto ? (
        <button className="botao-proeminente" onClick={rodar} disabled={rodando}>
          {rodando && <span className="girando" aria-hidden="true" />}
          {rodando ? `Medindo… ${progresso} de ${TAMANHOS_LAB.length}` : 'Executar benchmark'}
        </button>
      ) : (
        <>
          <LinhasLog xRotulo="|V| (escala log)" yRotulo="tempo médio (ms)"
            series={[{ nome: 'Dijkstra', cor: 'var(--azul)', pontos: dj.map(p => [p.V, p.tempoMedioMs]) },
              { nome: 'A*', cor: 'var(--verde)', pontos: ae.map(p => [p.V, p.tempoMedioMs]) }]} />
          <Legenda itens={[{ nome: 'Dijkstra', cor: 'var(--azul)' }, { nome: 'A*', cor: 'var(--verde)', forma: 'quadrado' }]} />
          <BarrasAgrupadas yRotulo="nós expandidos (média)" categorias={dj.map(p => String(p.V))}
            series={[{ nome: 'Dijkstra', cor: 'var(--azul)', valores: dj.map(p => p.nosExpandidosMedio) },
              { nome: 'A*', cor: 'var(--verde)', valores: ae.map(p => p.nosExpandidosMedio) }]} />
          <Legenda itens={[{ nome: 'Dijkstra', cor: 'var(--azul)', forma: 'quadrado' }, { nome: 'A*', cor: 'var(--verde)', forma: 'quadrado' }]} />
          {menor && maior && (
            <p className="nota-13">
              De 500 para 5.000 nós (×10), o tempo do Dijkstra cresceu ×{numero(maior.tempoMedioMs / Math.max(menor.tempoMedioMs, 1e-9))} e
              a referência (|V|+|E|)·log|V| prevê ×{numero(referenciaTeorica(maior) / referenciaTeorica(menor))}: crescimento log-linear, sem explosão.
              O A* expande bem menos nós graças à heurística.
            </p>
          )}
          <button className="botao-link" onClick={rodar}><Icone nome="recarregar" tamanho={14} /> Medir de novo</button>
        </>
      )}
    </Cartao>
  )
}
