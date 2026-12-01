import { useState } from 'react'
import { createPortal } from 'react-dom'
import { REDE } from '../motor/dados'
import { CRITERIOS, Criterio, NOME_MODAL } from '../motor/grafo'
import { PRESETS, RotaAvaliada, normalizar } from '../motor/pareto'
import { Rota, Trecho, distanciaRota, modais, paradas, transbordos } from '../motor/rota'
import { Icone, IconeModal } from './Icone'
import { Triangulo } from './Triangulo'
import { co2, codigo, corLinha, hora, minutos, numero, reais } from './formato'
import type { Planejador } from './planejador'

const NOME_CRITERIO: Record<Criterio, string> = { tempo: 'Tempo', custo: 'Custo', co2: 'CO₂' }

export function PainelRotas({ pl }: { pl: Planejador }) {
  const [detalhe, setDetalhe] = useState<string | null>(null)
  const [prioridade, setPrioridade] = useState(false)
  const aberta = pl.exibidas.find(r => r.rota.id === detalhe)

  return (
    <div className="painel-conteudo">
      <Busca pl={pl} />
      <Chips pl={pl} abrirPrioridade={() => setPrioridade(v => !v)} prioridadeAberta={prioridade} />
      {prioridade && <Prioridade pl={pl} fechar={() => setPrioridade(false)} />}
      {aberta ? (
        <Detalhe pl={pl} av={aberta} voltar={() => setDetalhe(null)} />
      ) : (
        <Lista pl={pl} abrir={id => { pl.setSelecionadaId(id); setDetalhe(id) }} />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- busca

function Busca({ pl }: { pl: Planejador }) {
  const locais = REDE.locais
  const campo = (rotulo: string, valor: number, mudar: (v: number) => void, marcador: JSX.Element) => {
    const n = REDE.nos[valor]
    return (
      <label className="campo">
        <span className="campo-marcador">{marcador}</span>
        <span className="campo-texto">
          <small>{rotulo} · {n.municipio}</small>
          <select value={valor} onChange={e => mudar(Number(e.target.value))} aria-label={rotulo}>
            {locais.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}
          </select>
        </span>
      </label>
    )
  }
  return (
    <div className="busca">
      <div className="busca-cartao">
        {campo('De', pl.origem, pl.setOrigem, <span className="ponto-origem" />)}
        <div className="busca-divisor" />
        {campo('Para', pl.destino, pl.setDestino, <span className="ponto-destino" />)}
      </div>
      <button className="botao-redondo" onClick={pl.inverter} aria-label="Inverter origem e destino">
        <Icone nome="inverter" tamanho={22} />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------- chips

function Chips({ pl, abrirPrioridade, prioridadeAberta }: { pl: Planejador; abrirPrioridade: () => void; prioridadeAberta: boolean }) {
  return (
    <div className="chips">
      <button className={`chip ${pl.pico ? 'chip-laranja' : ''}`} onClick={() => pl.setPico(!pl.pico)}
        title="Alterna entre horário de pico e fora de pico">
        <Icone nome="relogio" tamanho={16} /> {pl.pico ? 'Horário de pico' : 'Fora de pico'}
      </button>
      <button className={`chip ${prioridadeAberta ? 'chip-ativo' : ''}`} onClick={abrirPrioridade}>
        <Icone nome="ajustes" tamanho={16} /> {pl.nomePreferencia}
      </button>
      <button className={`chip ${pl.chuva ? 'chip-azul' : ''}`} onClick={() => pl.setChuva(!pl.chuva)}>
        <Icone nome="nuvem" tamanho={16} /> {pl.chuva ? 'Chuva forte' : 'Sem chuva'}
      </button>
      {pl.interdicoes > 0 && (
        <button className="chip chip-vermelho" onClick={pl.limparInterdicoes} title="Remover interdições">
          <Icone nome="alerta" tamanho={16} /> {pl.interdicoes} {pl.interdicoes === 1 ? 'interdição' : 'interdições'} ✕
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- prioridade

function Prioridade({ pl, fechar }: { pl: Planejador; fechar: () => void }) {
  const p = normalizar(pl.pesos)
  return (
    <section className="cartao prioridade">
      <div className="cartao-topo">
        <h3>Prioridade</h3>
        <button className="link" onClick={fechar}>OK</button>
      </div>
      <p className="ajuda">Arraste o ponto: a posição dentro do triângulo define os pesos α (tempo), β (custo) e γ (CO₂).</p>
      <Triangulo pesos={pl.pesos} mudar={pl.setPesos} />
      <div className="pesos">
        {([['Tempo · α', p.alfa, '#f08a24'], ['Custo · β', p.beta, '#0a7aff'], ['CO₂ · γ', p.gama, '#28a55f']] as const).map(([n, v, c]) => (
          <div key={n} className="peso"><strong style={{ color: c }}>{Math.round(v * 100)}%</strong><small>{n}</small></div>
        ))}
      </div>
      <div className="presets">
        {PRESETS.map(x => <button key={x.nome} className="chip" onClick={() => pl.setPesos(x.p)}>{x.nome}</button>)}
      </div>
      <div className="segmentado">
        <button className={pl.metodo === 'somaPonderada' ? 'ativo' : ''} onClick={() => pl.setMetodo('somaPonderada')}>Soma ponderada</button>
        <button className={pl.metodo === 'tchebycheff' ? 'ativo' : ''} onClick={() => pl.setMetodo('tchebycheff')}>Tchebycheff</button>
      </div>
      <p className="ajuda">
        {pl.metodo === 'somaPonderada'
          ? 'Soma ponderada dos totais da rota, cada critério dividido pelo maior valor entre as opções (α·tempo + β·custo + γ·CO₂).'
          : 'Tchebycheff minimiza o pior critério ponderado. Também alcança rotas equilibradas em partes côncavas da fronteira, que a soma ponderada não escolhe.'}
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- lista

function Lista({ pl, abrir }: { pl: Planejador; abrir: (id: string) => void }) {
  if (!pl.pareto) return <p className="aviso">Origem e destino são o mesmo lugar.</p>
  if (!pl.exibidas.length) return <p className="aviso">Nenhuma rota disponível neste cenário. Remova as interdições.</p>
  return (
    <>
      <div className="lista-topo">
        <h2>Rotas</h2>
        <small>{pl.pareto.rotas.length} rotas na fronteira de Pareto · {pl.exibidas.length} em destaque</small>
      </div>
      <div className="lista">
        {pl.exibidas.map(av => (
          <CartaoRota key={av.rota.id} pl={pl} av={av} onClick={() => abrir(av.rota.id)} />
        ))}
      </div>
      <p className="rodape-lista">
        Fronteira de Pareto em tempo, custo e CO₂ · calculada em {numero(pl.ms, 1)} ms no seu navegador
      </p>
    </>
  )
}

function Selos({ pl, av }: { pl: Planejador; av: RotaAvaliada }) {
  const id = av.rota.id
  const s: [string, string, 'selo' | 'rapido' | 'dinheiro' | 'folha'][] = []
  if (id === pl.recomendada?.rota.id) s.push(['Recomendada', 'verde', 'selo'])
  if (id === pl.maisRapidaId) s.push(['Mais rápida', 'laranja', 'rapido'])
  if (id === pl.maisBarataId) s.push(['Mais barata', 'azul', 'dinheiro'])
  if (id === pl.menorCO2Id) s.push(['Menor CO₂', 'verde-claro', 'folha'])
  if (!s.length) return null
  return (
    <div className="selos">
      {s.map(([t, c, i]) => <span key={t} className={`selo selo-${c}`}><Icone nome={i} tamanho={14} /> {t}</span>)}
    </div>
  )
}

function CartaoRota({ pl, av, onClick }: { pl: Planejador; av: RotaAvaliada; onClick: () => void }) {
  const r = av.rota
  const sel = pl.selecionada?.rota.id === r.id
  const reducao = pl.co2Aplicativo && !(modais(r).length === 1 && modais(r)[0] === 'aplicativo')
    ? (1 - r.custos.co2 / pl.co2Aplicativo) * 100 : 0
  return (
    <button className={`cartao cartao-rota ${sel ? 'selecionada' : ''}`} onClick={onClick}>
      <Selos pl={pl} av={av} />
      <div className="cartao-linha">
        <span className="tempo-grande">{minutos(r.custos.tempo)}</span>
        <span className="secundario">{numero(distanciaRota(r), 1)} km</span>
      </div>
      <Sequencia rota={r} />
      <div className="metricas-linha">
        <span><Icone nome="cartao" tamanho={15} /> {reais(r.custos.custo)}</span>
        <span><Icone nome="folha" tamanho={15} /> {co2(r.custos.co2)}</span>
        {transbordos(r) > 0 && <span><Icone nome="troca" tamanho={15} /> {transbordos(r)}</span>}
        {reducao >= 5 && <span className="reducao">−{Math.round(reducao)}% CO₂</span>}
      </div>
    </button>
  )
}

export function Sequencia({ rota }: { rota: Rota }) {
  const trechos = rota.trechos.filter(t => t.modal !== 'transbordo')
  return (
    <div className="sequencia">
      {trechos.map((t, i) => (
        <span key={t.id} className="sequencia-item">
          {i > 0 && <span className="seta">›</span>}
          {t.modal === 'caminhada' ? (
            <span className="pe"><IconeModal modal="caminhada" tamanho={15} />{Math.max(1, Math.round(t.custos.tempo))}</span>
          ) : (
            <span className="pilula" style={{ background: corLinha(t.linha, t.modal) }}>
              <IconeModal modal={t.modal} tamanho={15} cor="#fff" />
              {codigo(t.linha) ?? (t.modal === 'aplicativo' ? '' : NOME_MODAL[t.modal])}
            </span>
          )}
        </span>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- detalhe

function Detalhe({ pl, av, voltar }: { pl: Planejador; av: RotaAvaliada; voltar: () => void }) {
  const r = av.rota
  const [confirmar, setConfirmar] = useState<Trecho | null>(null)
  const valores = (k: Criterio) => pl.ranking.map(x => x.rota.custos[k])
  const barra = (k: Criterio) => {
    const v = valores(k), lo = Math.min(...v), hi = Math.max(...v)
    return hi - lo < 1e-9 ? 0 : (r.custos[k] - lo) / (hi - lo)
  }
  const p = normalizar(pl.pesos)
  const partida = Date.now()
  const relogio = (min: number) => hora(new Date(partida + min * 60000))
  let decorrido = 0
  return (
    <div className="detalhe">
      <div className="detalhe-topo">
        <button className="chip" onClick={voltar}><Icone nome="voltar" tamanho={18} /> Rotas</button>
        {r.id === pl.recomendada?.rota.id && <span className="selo selo-verde"><Icone nome="selo" tamanho={14} /> Recomendada</span>}
      </div>

      <section className="cartao">
        <div className="cartao-linha">
          <span className="tempo-enorme">{minutos(r.custos.tempo)}</span>
          <span className="secundario">{numero(distanciaRota(r), 1)} km</span>
        </div>
        <div className="barras">
          {CRITERIOS.map(k => (
            <div key={k} className="barra">
              <strong>{k === 'tempo' ? minutos(r.custos.tempo) : k === 'custo' ? reais(r.custos.custo) : co2(r.custos.co2)}</strong>
              <small>{NOME_CRITERIO[k]}</small>
              <div className="trilho"><div className="preenchido" style={{ width: `${Math.max(4, barra(k) * 100)}%` }} /></div>
            </div>
          ))}
        </div>
      </section>

      <section className="cartao itinerario">
        <Ponto cor="#0b8f6a" titulo={r.origem.nome} subtitulo={`Saída ${relogio(0)}`} />
        {r.trechos.map(t => {
          const inicio = decorrido
          decorrido += t.custos.tempo
          return <LinhaTrecho key={t.id} t={t} embarque={relogio(inicio)} interditar={() => setConfirmar(t)} />
        })}
        <Ponto cor="#eb333d" titulo={r.destino.nome} subtitulo={`Chegada ${relogio(r.custos.tempo)}`} />
      </section>

      {confirmar && createPortal(
        <div className="dialogo-fundo" onClick={() => setConfirmar(null)}>
        <section className="cartao confirmar" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
          <strong>Simular alagamento</strong>
          <p>Interdita o trecho de {NOME_MODAL[confirmar.modal].toLowerCase()} entre {confirmar.origem.nome} e {confirmar.destino.nome} e recalcula a fronteira de Pareto do zero.</p>
          <div className="confirmar-botoes">
            <button className="botao-perigo" onClick={() => { pl.interditar(confirmar); setConfirmar(null); voltar() }}>Interditar e recalcular</button>
            <button className="chip" onClick={() => setConfirmar(null)}>Cancelar</button>
          </div>
        </section>
        </div>,
        document.body,
      )}

      <section className="cartao">
        <h3>Como o Rumo escolheu</h3>
        <p className="ajuda">
          A busca de Pareto encontrou {pl.pareto?.rotas.length ?? 0} rotas em que nenhuma é pior que outra em tudo ao mesmo tempo.
          Entre elas, o método {pl.metodo === 'somaPonderada' ? 'soma ponderada' : 'Tchebycheff'} com α = {numero(p.alfa, 2)},
          β = {numero(p.beta, 2)} e γ = {numero(p.gama, 2)} deu {numero(av.pontuacao, 3)} pontos a esta rota (menor é melhor).
        </p>
        <div className="pesos">
          {CRITERIOS.map(k => <div key={k} className="peso"><strong>{numero(av.normalizado[k], 2)}</strong><small>{NOME_CRITERIO[k]} normalizado</small></div>)}
        </div>
      </section>
    </div>
  )
}

function Ponto({ cor, titulo, subtitulo }: { cor: string; titulo: string; subtitulo: string }) {
  return (
    <div className="ponto">
      <span className="ponto-bola" style={{ background: cor }} />
      <div><strong>{titulo}</strong><small>{subtitulo}</small></div>
    </div>
  )
}

function LinhaTrecho({ t, embarque, interditar }: { t: Trecho; embarque: string; interditar: () => void }) {
  const cor = corLinha(t.linha, t.modal)
  const tracejado = t.modal === 'caminhada' || t.modal === 'transbordo'
  const titulo = t.modal === 'caminhada' ? `Caminhe até ${t.destino.nome}`
    : t.modal === 'transbordo' ? 'Transbordo integrado'
    : t.modal === 'aplicativo' ? `Aplicativo até ${t.destino.nome}`
    : codigo(t.linha) && t.modal !== 'metro' ? `${codigo(t.linha)} · ${t.linha}` : t.linha ?? NOME_MODAL[t.modal]
  let sub: string
  if (t.modal === 'caminhada') sub = `${numero(t.distanciaKm, 1)} km a pé`
  else if (t.modal === 'transbordo') sub = `${t.origem.nome} · sem nova tarifa (SEI) · espera ~${minutos(t.custos.tempo)}`
  else if (t.modal === 'aplicativo') sub = `${numero(t.distanciaKm, 1)} km · ${reais(t.custos.custo)} · ${co2(t.custos.co2)} · inclui ~4 min de espera`
  else {
    const partes = [`Embarque ${embarque} em ${t.origem.nome}`]
    if (t.espera > 0) partes.push(`espera ~${minutos(t.espera)}`)
    partes.push(`${paradas(t)} ${paradas(t) === 1 ? 'parada' : 'paradas'} até ${t.destino.nome}`)
    partes.push(t.custos.custo > 0 ? reais(t.custos.custo) : 'integrado, sem nova tarifa')
    sub = partes.join(' · ')
  }
  const podeInterditar = t.modal === 'onibus' || t.modal === 'brt' || t.modal === 'aplicativo'
  return (
    <div className="trecho">
      <div className="trilho-vertical">
        <span className={tracejado ? 'trilho-tracejado' : 'trilho-cheio'} style={tracejado ? undefined : { background: cor }} />
      </div>
      <div className="trecho-texto">
        <div className="trecho-titulo">
          <IconeModal modal={t.modal} tamanho={16} cor={t.modal === 'caminhada' ? '#8e8e93' : cor} />
          <strong>{titulo}</strong>
          <span className="secundario">{minutos(t.custos.tempo)}</span>
        </div>
        <small>{sub}</small>
        {podeInterditar && (
          <button className="link link-azul" onClick={interditar}><Icone nome="agua" tamanho={14} /> Simular alagamento aqui</button>
        )}
      </div>
    </div>
  )
}
