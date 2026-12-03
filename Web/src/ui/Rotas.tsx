import { ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { REDE, SEGMENTOS } from '../motor/dados'
import { CRITERIOS, Criterio, NOME_MODAL, No } from '../motor/grafo'
import { Metodo, PRESETS, RotaAvaliada, normalizar } from '../motor/pareto'
import { Rota, Trecho, distanciaRota, modais, paradas, transbordos } from '../motor/rota'
import { Folha, CaixaAcao, Interruptor } from './Folha'
import { Icone, IconeModal, NomeIcone, PinoDestino } from './Icone'
import { Mapa } from './Mapa'
import { Triangulo } from './Triangulo'
import { co2, codigo, corLinha, hora, minutos, numero, reais } from './formato'
import type { Planejador } from './planejador'

const NOME_CRITERIO: Record<Criterio, string> = { tempo: 'Tempo', custo: 'Custo', co2: 'CO₂' }
const NOME_METODO: Record<Metodo, string> = { somaPonderada: 'Soma ponderada', tchebycheff: 'Tchebycheff' }

// ---------------------------------------------------------------- painel (três alturas, como no Apple Maps)

type Detente = 'compacto' | 'medio' | 'expandido'
const DETENTES: Detente[] = ['compacto', 'medio', 'expandido']
const alturaDetente = (d: Detente, total: number) => (d === 'compacto' ? 128 : d === 'medio' ? total * 0.47 : total * 0.86)
/** barra de abas (62) + margem inferior (10) + folga (6) */
const BASE_ABAS = 78

function PainelInferior({ detente, mudar, total, children }: { detente: Detente; mudar: (d: Detente) => void; total: number; children: ReactNode }) {
  const [arrasto, setArrasto] = useState<number | null>(null)
  const toque = useRef<{ y0: number; y: number; t: number; v: number } | null>(null)
  const base = alturaDetente(detente, total)
  const altura = Math.min(total * 0.92, Math.max(96, base - (arrasto ?? 0)))

  const soltar = (y: number) => {
    const t = toque.current
    toque.current = null
    setArrasto(null)
    if (!t) return
    const dy = y - t.y0
    if (Math.abs(dy) < 5) {
      mudar(detente === 'compacto' ? 'medio' : detente === 'medio' ? 'expandido' : 'compacto')
      return
    }
    const previsto = base - (dy + t.v * 180)
    mudar(DETENTES.reduce((m, d) => (Math.abs(alturaDetente(d, total) - previsto) < Math.abs(alturaDetente(m, total) - previsto) ? d : m)))
  }

  return (
    <section className={`painel-inferior vidro ${arrasto !== null ? 'arrastando' : ''}`} style={{ height: altura }}>
      <div className="painel-alca" role="button" tabIndex={0} aria-label="Ajustar painel"
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mudar(detente === 'compacto' ? 'medio' : detente === 'medio' ? 'expandido' : 'compacto') } }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); toque.current = { y0: e.clientY, y: e.clientY, t: performance.now(), v: 0 }; setArrasto(0) }}
        onPointerMove={e => {
          const t = toque.current
          if (!t) return
          const agora = performance.now()
          const v = (e.clientY - t.y) / Math.max(1, agora - t.t)
          toque.current = { ...t, y: e.clientY, t: agora, v: 0.7 * v + 0.3 * t.v }
          setArrasto(e.clientY - t.y0)
        }}
        onPointerUp={e => soltar(e.clientY)}
        onPointerCancel={e => soltar(e.clientY)}>
        <span />
      </div>
      <div className="painel-conteudo">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------- tela

export function TelaRotas({ pl, largo, alturaTela }: { pl: Planejador; largo: boolean; alturaTela: number }) {
  const [detente, setDetente] = useState<Detente>('medio')
  const [detalhe, setDetalhe] = useState(false)
  const [buscando, setBuscando] = useState<'origem' | 'destino' | null>(null)
  const [prioridade, setPrioridade] = useState(false)
  const [cenario, setCenario] = useState(false)
  const topo = useRef<HTMLDivElement>(null)
  const [alturaTopo, setAlturaTopo] = useState(180)
  useLayoutEffect(() => {
    if (!topo.current) return
    const ro = new ResizeObserver(([e]) => setAlturaTopo(e.target.getBoundingClientRect().bottom))
    ro.observe(topo.current)
    return () => ro.disconnect()
  }, [largo])

  const total = alturaTela - BASE_ABAS
  const aberta = detalhe ? pl.selecionada : null
  const abrir = (id: string) => {
    pl.setSelecionadaId(id)
    setDetalhe(true)
    if (detente === 'compacto') setDetente('medio')
  }

  // espaço livre para enquadrar a rota: [topo, direita, baixo, esquerda]
  let folga: [number, number, number, number]
  if (largo) folga = [50, 50, 110, 16 + 420 + 40]
  else {
    const t = alturaTopo + 18
    const b = Math.min(alturaDetente(detente, total) + BASE_ABAS + 18, Math.max(40, alturaTela - t - 140))
    folga = [t, 24, b, 24]
  }

  const conteudo = aberta
    ? <Detalhe key="detalhe" pl={pl} av={aberta} voltar={() => setDetalhe(false)} />
    : <Lista key="lista" pl={pl} abrir={abrir} />

  return (
    <div className="tela-rotas">
      <Mapa rota={pl.selecionada?.rota ?? null} origem={REDE.nos[pl.origem]} destino={REDE.nos[pl.destino]} folga={folga} />
      {largo ? (
        <aside className="lateral vidro">
          <div className="lateral-topo">
            <CartaoBusca pl={pl} buscar={setBuscando} />
            <BarraChips pl={pl} abrirPrioridade={() => setPrioridade(true)} abrirCenario={() => setCenario(true)} />
          </div>
          {conteudo}
        </aside>
      ) : (
        <>
          <div className="sobre-mapa" ref={topo}>
            <CartaoBusca pl={pl} buscar={setBuscando} />
            <BarraChips pl={pl} abrirPrioridade={() => setPrioridade(true)} abrirCenario={() => setCenario(true)} />
          </div>
          <PainelInferior detente={detente} mudar={setDetente} total={total}>{conteudo}</PainelInferior>
        </>
      )}
      <BuscaLocal pl={pl} campo={buscando} fechar={() => setBuscando(null)} />
      <Condicoes pl={pl} aberta={cenario} fechar={() => setCenario(false)} />
      <PrioridadeFolha pl={pl} aberta={prioridade} fechar={() => setPrioridade(false)} />
    </div>
  )
}

// ---------------------------------------------------------------- busca

function CartaoBusca({ pl, buscar }: { pl: Planejador; buscar: (c: 'origem' | 'destino') => void }) {
  const linha = (campo: 'origem' | 'destino', n: No) => (
    <button className="busca-linha" onClick={() => buscar(campo)} aria-label={`${campo === 'origem' ? 'Origem' : 'Destino'}: ${n.nome}`}>
      <span className="busca-marca">
        {campo === 'origem' ? <span className="marca-origem" /> : <Icone nome="pin" tamanho={15} cor="var(--destino)" />}
      </span>
      <span className="busca-texto">
        <small>{[campo === 'origem' ? 'De' : 'Para', n.municipio].filter(Boolean).join(' · ')}</small>
        <strong>{n.nome}</strong>
      </span>
    </button>
  )
  return (
    <div className="cartao-busca">
      <div className="busca-campos vidro">
        {linha('origem', REDE.nos[pl.origem])}
        <div className="busca-divisor"><span className="busca-pontos"><i /><i /><i /></span><hr /></div>
        {linha('destino', REDE.nos[pl.destino])}
      </div>
      <button className="botao-vidro redondo botao-inverter" onClick={pl.inverter} aria-label="Inverter origem e destino">
        <Icone nome="inverter" tamanho={20} />
      </button>
    </div>
  )
}

function BarraChips({ pl, abrirPrioridade, abrirCenario }: { pl: Planejador; abrirPrioridade: () => void; abrirCenario: () => void }) {
  const chip = (icone: NomeIcone, texto: string | null, tinta: string | null, acao: () => void, rotulo?: string) => (
    <button className={`botao-vidro ${texto ? '' : 'so-icone'} ${tinta ? 'tinta' : ''}`} onClick={acao}
      style={tinta ? ({ '--tinta': tinta } as React.CSSProperties) : undefined} aria-label={rotulo}>
      <Icone nome={icone} tamanho={17} cor={tinta ?? 'currentColor'} />
      {texto}
    </button>
  )
  const n = pl.interdicoes
  return (
    <div className="chips">
      {chip(pl.pico ? 'relogioAlerta' : 'relogio',
        (pl.usarHorarioAtual ? 'Agora' : hora(pl.partida)) + (pl.pico ? ' · Pico' : ''),
        pl.pico ? 'var(--laranja)' : null, abrirCenario)}
      {chip('ajustes', pl.nomePreferencia, null, abrirPrioridade)}
      {chip(pl.chuva ? 'chuva' : 'solNuvem', pl.chuva ? 'Chuva forte' : null, pl.chuva ? 'var(--azul)' : null, abrirCenario,
        pl.chuva ? undefined : 'Condições do tempo: sem chuva')}
      {n > 0 && chip('alerta', `${n} ${n === 1 ? 'interdição' : 'interdições'}`, 'var(--vermelho)', abrirCenario)}
    </div>
  )
}

// ---------------------------------------------------------------- folha: partida / destino

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function BuscaLocal({ pl, campo, fechar }: { pl: Planejador; campo: 'origem' | 'destino' | null; fechar: () => void }) {
  const [texto, setTexto] = useState('')
  const q = semAcento(texto.trim())
  const todos = REDE.nos.filter(n => n.tipo !== 'plataforma' && n.tipo !== 'bicicletario'
    && (!q || semAcento(n.nome).includes(q) || semAcento(n.municipio ?? '').includes(q)))
  const grupos: [string, NomeIcone, string, No[]][] = ([
    ['Lugares', 'estrela', 'var(--acento)', todos.filter(n => n.tipo === 'local')],
    ['Terminais', 'predio', 'var(--indigo)', todos.filter(n => n.tipo === 'terminal')],
    ['Estações', 'metro', '#ff6b1a', todos.filter(n => n.tipo === 'estacao')],
    ['Paradas', 'onibus', '#0a7aff', todos.filter(n => n.tipo === 'parada')],
  ] as [string, NomeIcone, string, No[]][]).filter(g => g[3].length)
  const atual = campo === 'origem' ? pl.origem : pl.destino
  const escolher = (id: number) => {
    if (campo === 'origem') pl.setOrigem(id); else pl.setDestino(id)
    setTexto('')
    fechar()
  }
  return (
    <Folha titulo={campo === 'origem' ? 'Partida' : 'Destino'} aberta={campo !== null} fechar={() => { setTexto(''); fechar() }}
      botao="fechar" alturas={['grande']}>
      <label className="campo-busca">
        <Icone nome="busca" tamanho={17} />
        <input type="search" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Buscar lugar, estação ou parada"
          aria-label="Buscar lugar, estação ou parada" autoComplete="off" />
      </label>
      {grupos.map(([titulo, icone, cor, nos]) => (
        <section className="grupo" key={titulo}>
          <h3 className="grupo-titulo">{titulo}</h3>
          <div className="grupo-linhas">
            {nos.map(n => (
              <button key={n.id} className="linha lugar" onClick={() => escolher(n.id)}>
                <span className="icone-lugar" style={{ '--c': cor } as React.CSSProperties}><Icone nome={icone} tamanho={16} /></span>
                <span className="lugar-texto">
                  <strong>{n.nome}</strong>
                  <small>{[n.municipio, n.integrado ? '· Terminal integrado' : null].filter(Boolean).join(' ')}</small>
                </span>
                {atual === n.id && <Icone nome="check" tamanho={18} cor="var(--acento)" />}
              </button>
            ))}
          </div>
        </section>
      ))}
      {!grupos.length && <div className="vazio"><Icone nome="busca" tamanho={40} /><strong>Nenhum resultado</strong><p>Nada encontrado para “{texto}”.</p></div>}
    </Folha>
  )
}

// ---------------------------------------------------------------- folha: condições

const paraCampo = (d: Date) => {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`
}

function Condicoes({ pl, aberta, fechar }: { pl: Planejador; aberta: boolean; fechar: () => void }) {
  return (
    <Folha titulo="Condições" aberta={aberta} fechar={fechar}>
      <section className="grupo">
        <h3 className="grupo-titulo">Horário</h3>
        <div className="grupo-linhas">
          <div className="linha">
            <span className="icone-linha"><Icone nome="relogio" tamanho={20} /></span>
            <span className="rotulo">Sair agora</span>
            <Interruptor ligado={pl.usarHorarioAtual} mudar={pl.setUsarHorarioAtual} rotulo="Sair agora" />
          </div>
          {!pl.usarHorarioAtual && (
            <div className="linha sem-icone">
              <span className="rotulo">Saída</span>
              <input type="datetime-local" value={paraCampo(pl.partida)} aria-label="Data e hora de saída"
                onChange={e => { const d = new Date(e.target.value); if (!isNaN(d.getTime())) pl.setPartida(d) }} />
            </div>
          )}
          <div className="linha sem-icone">
            <span className="rotulo">Faixa horária</span>
            <span className="valor" style={pl.pico ? { color: 'var(--laranja)' } : undefined}>{pl.pico ? 'Horário de pico' : 'Fora de pico'}</span>
          </div>
        </div>
        <p className="grupo-rodape">Pico: dias úteis, 6h–9h e 17h–19h30. Ônibus +40%, aplicativo +45% (e tarifa dinâmica), BRT +15%. Metrô não muda.</p>
      </section>

      <section className="grupo">
        <div className="grupo-linhas">
          <div className="linha">
            <span className="icone-linha"><Icone nome="chuva" tamanho={20} /></span>
            <span className="rotulo">Chuva forte</span>
            <Interruptor ligado={pl.chuva} mudar={pl.setChuva} rotulo="Chuva forte" />
          </div>
        </div>
        <p className="grupo-rodape">Vias 25% mais lentas, caminhada 30% mais lenta e bicicleta indisponível.</p>
      </section>

      <section className="grupo">
        <h3 className="grupo-titulo">Alagamentos e interdições</h3>
        <div className="grupo-linhas">
          {SEGMENTOS.map(seg => (
            <div className="linha" key={seg}>
              <span className="icone-linha"><Icone nome="agua" tamanho={20} /></span>
              <span className="rotulo">{seg}</span>
              <Interruptor ligado={pl.segmentos.includes(seg)} mudar={() => pl.alternarSegmento(seg)} rotulo={`Interditar ${seg}`} />
            </div>
          ))}
          {pl.arestas.length > 0 && (
            <div className="linha sem-icone">
              <span className="rotulo">Trechos interditados no mapa</span>
              <span className="valor">{pl.arestas.length}</span>
            </div>
          )}
          {pl.interdicoes > 0 && (
            <button className="linha botao" onClick={pl.limparInterdicoes}>
              <span className="icone-linha" style={{ color: 'var(--vermelho)' }}><Icone nome="check" tamanho={18} /></span>
              <span className="rotulo">Liberar todas as vias</span>
            </button>
          )}
        </div>
        <p className="grupo-rodape">Ao interditar, o Rumo recalcula a rota do zero: O((|V| + |E|) log |V|) no Dijkstra e o mesmo custo de uma nova busca de Pareto, que leva menos de 1 ms nesta rede.</p>
      </section>
    </Folha>
  )
}

// ---------------------------------------------------------------- folha: prioridade

const ICONE_PRESET: Record<string, NomeIcone> = { Equilibrada: 'balanca', Rápida: 'rapido', Econômica: 'dinheiro', Sustentável: 'folha' }

function PrioridadeFolha({ pl, aberta, fechar }: { pl: Planejador; aberta: boolean; fechar: () => void }) {
  const p = normalizar(pl.pesos)
  const peso = (nome: string, letra: string, v: number, icone: NomeIcone, cor: string) => (
    <div className="peso" key={nome}>
      <Icone nome={icone} tamanho={18} cor={cor} />
      <strong>{Math.round(v * 100)}%</strong>
      <small>{nome} · {letra}</small>
    </div>
  )
  return (
    <Folha titulo="Prioridade" aberta={aberta} fechar={fechar}>
      <div className="prioridade">
        <Triangulo pesos={pl.pesos} mudar={pl.setPesos} />
        <div className="pesos">
          {peso('Tempo', 'α', p.alfa, 'relogio', 'var(--laranja)')}
          {peso('Custo', 'β', p.beta, 'cartao', 'var(--azul)')}
          {peso('CO₂', 'γ', p.gama, 'folha', 'var(--verde)')}
        </div>
        <div className="presets">
          {PRESETS.map(x => (
            <button key={x.nome} className="botao-vidro" onClick={() => pl.setPesos(x.p)}>
              <Icone nome={ICONE_PRESET[x.nome]} tamanho={16} /> {x.nome}
            </button>
          ))}
        </div>
        {pl.recomendada && (
          <div className="recomendacao">
            <small>Recomendação com estes pesos</small>
            <CartaoRota pl={pl} av={pl.recomendada} />
          </div>
        )}
        <div className="metodo">
          <div className="segmentado" role="radiogroup" aria-label="Método">
            {(['somaPonderada', 'tchebycheff'] as Metodo[]).map(m => (
              <button key={m} role="radio" aria-checked={pl.metodo === m} className={pl.metodo === m ? 'ativo' : ''} onClick={() => pl.setMetodo(m)}>
                {NOME_METODO[m]}
              </button>
            ))}
          </div>
          <p>
            {pl.metodo === 'somaPonderada'
              ? 'Soma ponderada dos totais da rota, cada critério dividido pelo pior valor entre as opções. É a função do projeto (α·tempo + β·custo + γ·CO₂), aplicada à rota inteira.'
              : 'Tchebycheff minimiza o pior critério ponderado. Também alcança rotas “equilibradas” em trechos côncavos da fronteira de Pareto, que a soma ponderada nunca escolhe.'}
          </p>
        </div>
      </div>
    </Folha>
  )
}

// ---------------------------------------------------------------- lista

function Lista({ pl, abrir }: { pl: Planejador; abrir: (id: string) => void }) {
  const aviso = !pl.pareto ? 'Origem e destino são o mesmo lugar.' : !pl.exibidas.length ? 'Nenhuma rota disponível neste cenário.' : null
  return (
    <div className="lista entrar-esquerda">
      <header className="lista-cabecalho">
        <h2>Rotas</h2>
        <small>{pl.pareto?.rotas.length ?? 0} rotas na fronteira de Pareto · {pl.exibidas.length} em destaque</small>
      </header>
      {aviso ? (
        <div className="vazio">
          <Icone nome="caminho" tamanho={44} />
          <strong>{aviso}</strong>
          <p>Ajuste as condições ou remova interdições.</p>
        </div>
      ) : (
        <div className="rolagem">
          <div className="lista-cartoes">
            {pl.exibidas.map(av => <CartaoRota key={av.rota.id} pl={pl} av={av} onClick={() => abrir(av.rota.id)} />)}
            <p className="rodape-lista"><Icone nome="funcao" tamanho={13} /> Fronteira de Pareto em tempo, custo e CO₂ · calculada em {numero(pl.ms, 1)} ms</p>
          </div>
        </div>
      )}
    </div>
  )
}

export function Selo({ texto, icone, cor = 'var(--acento)' }: { texto: string; icone: NomeIcone; cor?: string }) {
  return <span className="selo" style={{ '--c': cor } as React.CSSProperties}><Icone nome={icone} tamanho={12} />{texto}</span>
}

function CartaoRota({ pl, av, onClick }: { pl: Planejador; av: RotaAvaliada; onClick?: () => void }) {
  const r = av.rota
  const id = r.id
  const selos: [string, NomeIcone, string][] = []
  if (id === pl.recomendada?.rota.id) selos.push(['Recomendada', 'selo', 'var(--acento)'])
  if (id === pl.maisRapidaId) selos.push(['Mais rápida', 'rapido', 'var(--laranja)'])
  if (id === pl.maisBarataId) selos.push(['Mais barata', 'dinheiro', 'var(--azul)'])
  if (id === pl.menorCO2Id) selos.push(['Menor CO₂', 'folha', 'var(--verde)'])
  const soApp = modais(r).length === 1 && modais(r)[0] === 'aplicativo'
  const reducao = pl.co2Aplicativo && pl.co2Aplicativo > 0 && !soApp ? (1 - r.custos.co2 / pl.co2Aplicativo) * 100 : 0
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`cartao-rota ${pl.selecionada?.rota.id === id ? 'selecionada' : ''}`} onClick={onClick}>
      {selos.length > 0 && <div className="selos">{selos.map(([t, i, c]) => <Selo key={t} texto={t} icone={i} cor={c} />)}</div>}
      <div className="cartao-rota-linha">
        <span className="tempo-grande">{minutos(r.custos.tempo)}</span>
        <span className="chega">chega {hora(pl.chegada(r.custos.tempo))}</span>
      </div>
      <SequenciaTrechos rota={r} />
      <div className="metricas-linha">
        <span><Icone nome="cartao" tamanho={14} />{reais(r.custos.custo)}</span>
        <span><Icone nome="folha" tamanho={14} />{co2(r.custos.co2)}</span>
        {transbordos(r) > 0 && <span><Icone nome="troca" tamanho={14} />{transbordos(r)}</span>}
        {reducao >= 5 && <span className="reducao">−{Math.round(reducao)}% CO₂</span>}
      </div>
    </Tag>
  )
}

export function SequenciaTrechos({ rota }: { rota: Rota }) {
  const trechos = rota.trechos.filter(t => t.modal !== 'transbordo' && !(t.modal === 'caminhada' && t.custos.tempo < 1))
  return (
    <div className="sequencia">
      {trechos.map((t, i) => (
        <span key={t.id} className="sequencia-item">
          <ChipTrecho t={t} />
          {i < trechos.length - 1 && <span className="chevron"><Icone nome="seta" tamanho={11} /></span>}
        </span>
      ))}
    </div>
  )
}

function ChipTrecho({ t }: { t: Trecho }) {
  if (t.modal === 'caminhada')
    return <span className="chip-trecho pe"><IconeModal modal="caminhada" tamanho={13} />{Math.max(1, Math.round(t.custos.tempo))}</span>
  const cod = codigo(t.linha)
  return (
    <span className={`chip-trecho ${t.modal === 'aplicativo' ? 'app' : ''}`} style={t.modal === 'aplicativo' ? undefined : ({ '--c': corLinha(t.linha, t.modal) } as React.CSSProperties)}
      title={t.linha ?? NOME_MODAL[t.modal]}>
      <IconeModal modal={t.modal} tamanho={13} />{cod}
    </span>
  )
}

// ---------------------------------------------------------------- detalhe

function Detalhe({ pl, av, voltar }: { pl: Planejador; av: RotaAvaliada; voltar: () => void }) {
  const r = av.rota
  const [interditar, setInterditar] = useState<Trecho | null>(null)
  const p = normalizar(pl.pesos)
  const saida = pl.horarioEfetivo
  const barra = (k: Criterio, valor: string, icone: NomeIcone) => {
    const v = pl.ranking.map(x => x.rota.custos[k])
    const lo = Math.min(...v), hi = Math.max(...v)
    const pos = hi - lo < 1e-9 ? 0 : (r.custos[k] - lo) / (hi - lo)
    return (
      <div className="barra" key={k}>
        <div className="metrica">
          <span className="metrica-legenda"><Icone nome={icone} tamanho={12} cor="var(--acento)" />{NOME_CRITERIO[k]}</span>
          <span className="metrica-valor">{valor}</span>
        </div>
        <div className="trilho"><i style={{ width: `max(6px, ${pos * 100}%)` }} /></div>
      </div>
    )
  }
  let decorrido = 0
  return (
    <div className="detalhe entrar-direita">
      <div className="detalhe-topo">
        <button className="botao-vidro" onClick={voltar}><Icone nome="voltar" tamanho={22} /> Rotas</button>
        {r.id === pl.recomendada?.rota.id && <Selo texto="Recomendada" icone="selo" />}
      </div>
      <div className="rolagem">
        <div className="detalhe-blocos">
          <section className="bloco">
            <div className="resumo-topo">
              <span className="tempo-enorme">{minutos(r.custos.tempo)}</span>
              <div className="resumo-horario">
                <strong>{hora(saida)} → {hora(pl.chegada(r.custos.tempo))}</strong>
                <span>{numero(distanciaRota(r), 1)} km</span>
              </div>
            </div>
            <div className="barras">
              {barra('tempo', minutos(r.custos.tempo), 'relogio')}
              {barra('custo', reais(r.custos.custo), 'cartao')}
              {barra('co2', co2(r.custos.co2), 'folha')}
            </div>
          </section>

          <section className="bloco itinerario">
            <div className="parada-ponta">
              <span className="icone-ponta"><Icone nome="ponto" tamanho={18} cor="var(--acento)" /></span>
              <div><strong>{r.origem.nome}</strong><small>Saída {hora(saida)}</small></div>
            </div>
            {r.trechos.map(t => {
              const inicio = decorrido
              decorrido += t.custos.tempo
              return <LinhaTrecho key={t.id} t={t} embarque={hora(pl.chegada(inicio))} interditar={() => setInterditar(t)} />
            })}
            <div className="parada-ponta">
              <span className="icone-ponta"><PinoDestino tamanho={18} /></span>
              <div><strong>{r.destino.nome}</strong><small>Chegada {hora(pl.chegada(r.custos.tempo))}</small></div>
            </div>
          </section>

          <section className="bloco explicacao">
            <h3><Icone nome="ideia" tamanho={17} /> Como o Rumo escolheu</h3>
            <p>
              A busca de Pareto encontrou {pl.pareto?.rotas.length ?? 0} rotas em que nenhuma é pior que outra em tudo ao mesmo tempo.
              Entre elas, o método {NOME_METODO[pl.metodo].toLowerCase()} com α = {numero(p.alfa, 2)}, β = {numero(p.beta, 2)} e
              γ = {numero(p.gama, 2)} deu {numero(av.pontuacao, 3)} pontos a esta rota (menor é melhor).
            </p>
            <div className="normalizados">
              {CRITERIOS.map(k => <div key={k}><small>{NOME_CRITERIO[k]}</small><strong>{numero(av.normalizado[k], 2)}</strong></div>)}
            </div>
          </section>
        </div>
      </div>
      <CaixaAcao aberta={interditar !== null} titulo="Simular interdição"
        mensagem={interditar ? `Simula um alagamento no trecho de ${NOME_MODAL[interditar.modal].toLowerCase()} entre ${interditar.origem.nome} e ${interditar.destino.nome}. O Rumo recalcula a fronteira de Pareto do zero.` : ''}
        acao="Interditar este trecho e recalcular"
        confirmar={() => { if (interditar) pl.interditar(interditar); setInterditar(null); voltar() }}
        cancelar={() => setInterditar(null)} />
    </div>
  )
}

function LinhaTrecho({ t, embarque, interditar }: { t: Trecho; embarque: string; interditar: () => void }) {
  const cor = corLinha(t.linha, t.modal)
  const pontilhado = t.modal === 'caminhada' || t.modal === 'transbordo'
  const linha = t.linha ?? NOME_MODAL[t.modal]
  const titulo = t.modal === 'caminhada' ? `Caminhe até ${t.destino.nome}`
    : t.modal === 'transbordo' ? 'Transbordo integrado'
    : t.modal === 'aplicativo' ? `Aplicativo até ${t.destino.nome}`
    : codigo(t.linha) && t.modal !== 'metro' ? `${codigo(t.linha)} · ${linha}` : linha
  let sub: string
  if (t.modal === 'caminhada') sub = `${numero(t.distanciaKm, 1)} km a pé`
  else if (t.modal === 'transbordo') sub = `${t.origem.nome} · sem nova tarifa (SEI) · espera ~${minutos(t.custos.tempo)}`
  else if (t.modal === 'aplicativo') sub = `${numero(t.distanciaKm, 1)} km · ${reais(t.custos.custo)} · ${co2(t.custos.co2)} · inclui ~4 min de espera`
  else {
    const partes = [`Embarque ${embarque} em ${t.origem.nome}`]
    if (t.espera > 0) partes.push(`espera ~${minutos(t.espera)}`)
    partes.push(`${paradas(t)} ${paradas(t) === 1 ? 'parada' : 'paradas'} até ${t.destino.nome}`)
    if (t.custos.custo > 0) partes.push(reais(t.custos.custo))
    sub = partes.join(' · ')
  }
  const podeInterditar = t.modal === 'onibus' || t.modal === 'brt' || t.modal === 'aplicativo'
  return (
    <div className="trecho">
      <div className={`trecho-trilho ${t.modal === 'transbordo' ? 'curto' : ''}`}>
        <span className={pontilhado ? 'pontilhado' : 'cheio'} style={pontilhado ? undefined : ({ '--c': cor } as React.CSSProperties)} />
      </div>
      <div className="trecho-texto">
        <div className="trecho-titulo">
          <IconeModal modal={t.modal} tamanho={15} cor={t.modal === 'caminhada' ? 'var(--rotulo-2)' : t.modal === 'aplicativo' ? 'var(--rotulo)' : cor} />
          <strong>{titulo}</strong>
          <span>{minutos(t.custos.tempo)}</span>
        </div>
        <small>{sub}</small>
        {podeInterditar && (
          <button className="botao-alagar" onClick={interditar}><Icone nome="agua" tamanho={13} /> Simular alagamento aqui</button>
        )}
      </div>
    </div>
  )
}
