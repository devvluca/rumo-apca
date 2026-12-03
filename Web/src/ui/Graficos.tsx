import { useLayoutEffect, useRef, useState } from 'react'
import { numero } from './formato'

/** Gráficos em SVG no estilo do Swift Charts: grade clara, eixo Y à direita, rótulos pequenos. */

function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function marcas(max: number, n = 5) {
  if (max <= 0) return [0]
  const bruto = max / n
  const p = 10 ** Math.floor(Math.log10(bruto))
  const passo = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= bruto) ?? bruto
  const out: number[] = []
  // a última marca cobre o máximo, para nenhuma barra passar do topo do gráfico
  for (let v = 0; ; v += passo) { out.push(+v.toFixed(10)); if (v >= max - 1e-9) break }
  return out
}
const fmt = (v: number) => (Math.abs(v) >= 1000 ? numero(v, 0) : Number.isInteger(v) ? String(v) : numero(v, v < 1 ? 2 : 1))

const M = { esq: 6, dir: 44, topo: 22, base: 34 }

export function Dispersao({ pontos, xMax, yMax, xRotulo, yRotulo, altura = 220 }: {
  pontos: { x: number; y: number; r: number; cor: string; rotulo?: string; rotuloCor?: string; destaque?: boolean }[]
  xMax: number; yMax: number; xRotulo: string; yRotulo: string; altura?: number
}) {
  const [ref, w] = useLargura()
  const iw = w - M.esq - M.dir, ih = altura - M.topo - M.base
  const X = (v: number) => M.esq + (v / xMax) * iw
  const Y = (v: number) => M.topo + ih - (v / yMax) * ih
  const xm = marcas(xMax).filter(v => v <= xMax), ym = marcas(yMax).filter(v => v <= yMax)
  const ordenados = [...pontos].sort((a, b) => Number(!!a.destaque) - Number(!!b.destaque))
  return (
    <div ref={ref} className="grafico">
      <svg width={w} height={altura} role="img" aria-label={`Gráfico de ${yRotulo} por ${xRotulo}`}>
        <Grade xs={xm.map(X)} ys={ym.map(Y)} x0={M.esq} x1={M.esq + iw} y0={M.topo} y1={M.topo + ih} />
        {ym.map(v => <text key={v} x={M.esq + iw + 6} y={Y(v) + 3} className="g-eixo">{fmt(v)}</text>)}
        {xm.map(v => <text key={v} x={X(v)} y={M.topo + ih + 14} textAnchor="middle" className="g-eixo">{fmt(v)}</text>)}
        <text x={M.esq + iw} y={altura - 4} textAnchor="end" className="g-titulo">{xRotulo}</text>
        <text x={M.esq + iw + M.dir - 2} y={12} textAnchor="end" className="g-titulo">{yRotulo}</text>
        {ordenados.map((p, i) => (
          <g key={i}>
            <circle cx={X(p.x)} cy={Y(p.y)} r={p.r} fill={p.cor} />
            {p.rotulo && <text x={X(p.x)} y={Y(p.y) - p.r - 4} textAnchor="middle" className={`g-rotulo ${p.destaque ? 'forte' : ''}`} fill={p.rotuloCor ?? 'var(--rotulo-2)'}>{p.rotulo}</text>}
          </g>
        ))}
      </svg>
    </div>
  )
}

function Grade({ xs, ys, x0, x1, y0, y1 }: { xs: number[]; ys: number[]; x0: number; x1: number; y0: number; y1: number }) {
  return (
    <g className="g-grade">
      {ys.map((y, i) => <line key={`y${i}`} x1={x0} x2={x1} y1={y} y2={y} />)}
      {xs.map((x, i) => <line key={`x${i}`} x1={x} x2={x} y1={y0} y2={y1} />)}
    </g>
  )
}

export const PALETA = ['var(--azul)', 'var(--verde)', 'var(--laranja)', '#af52de', 'var(--vermelho)', '#5ac8fa', 'var(--amarelo)']

export function Faixas({ faixas, rotulo }: { faixas: { inicio: number; fim: number; rota: string }[]; rotulo: string }) {
  const [ref, w] = useLargura()
  const rotas = [...new Set(faixas.map(f => f.rota))]
  const linha = 44
  const altura = Math.max(2, rotas.length) * linha + 30
  const iw = w - 12, ih = rotas.length * linha
  const X = (v: number) => 6 + v * iw
  const xm = [0, 0.2, 0.4, 0.6, 0.8, 1]
  return (
    <div ref={ref} className="grafico">
      <svg width={w} height={altura} role="img" aria-label="Rota recomendada para cada peso α do tempo">
        <Grade xs={xm.map(X)} ys={[]} x0={6} x1={6 + iw} y0={0} y1={ih} />
        <line x1={X(0.5)} x2={X(0.5)} y1={0} y2={ih} className="g-meio" />
        {faixas.map((f, i) => {
          const j = rotas.indexOf(f.rota)
          const y = j * linha
          return (
            <g key={i}>
              <rect x={X(f.inicio)} y={y + 20} width={Math.max(4, X(f.fim) - X(f.inicio))} height={18} rx={9} fill={PALETA[j % PALETA.length]} />
            </g>
          )
        })}
        {rotas.map((r, j) => <text key={r} x={8} y={j * linha + 14} className="g-rotulo" fill={PALETA[j % PALETA.length]}>{r}</text>)}
        {xm.map(v => <text key={v} x={X(v)} y={ih + 14} textAnchor="middle" className="g-eixo">{fmt(v)}</text>)}
        <text x={6 + iw} y={altura - 2} textAnchor="end" className="g-titulo">{rotulo}</text>
      </svg>
    </div>
  )
}

export interface Serie { nome: string; cor: string; pontos: [number, number][] }

export function LinhasLog({ series, xRotulo, yRotulo, altura = 200 }: { series: Serie[]; xRotulo: string; yRotulo: string; altura?: number }) {
  const [ref, w] = useLargura()
  const todos = series.flatMap(s => s.pontos)
  const lg = Math.log10
  const x0 = Math.floor(lg(Math.min(...todos.map(p => p[0])))), x1 = Math.ceil(lg(Math.max(...todos.map(p => p[0]))))
  const y0 = Math.floor(lg(Math.min(...todos.map(p => p[1])))), y1 = Math.ceil(lg(Math.max(...todos.map(p => p[1]))))
  const iw = w - M.esq - M.dir, ih = altura - M.topo - M.base
  const X = (v: number) => M.esq + ((lg(v) - x0) / Math.max(1, x1 - x0)) * iw
  const Y = (v: number) => M.topo + ih - ((lg(v) - y0) / Math.max(1, y1 - y0)) * ih
  const dec = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => 10 ** (a + i))
  const xm = dec(x0, x1), ym = dec(y0, y1)
  const fmtLog = (v: number) => (v >= 1000 ? `${v / 1000} mil` : v >= 1 ? String(v) : numero(v, Math.max(0, -Math.floor(lg(v)))))
  return (
    <div ref={ref} className="grafico">
      <svg width={w} height={altura} role="img" aria-label={`${yRotulo} por ${xRotulo}`}>
        <Grade xs={xm.map(X)} ys={ym.map(Y)} x0={M.esq} x1={M.esq + iw} y0={M.topo} y1={M.topo + ih} />
        {ym.map(v => <text key={v} x={M.esq + iw + 6} y={Y(v) + 3} className="g-eixo">{fmtLog(v)}</text>)}
        {xm.map(v => <text key={v} x={X(v)} y={M.topo + ih + 14} textAnchor="middle" className="g-eixo">{fmtLog(v)}</text>)}
        <text x={M.esq + iw} y={altura - 4} textAnchor="end" className="g-titulo">{xRotulo}</text>
        <text x={M.esq + iw + M.dir - 2} y={12} textAnchor="end" className="g-titulo">{yRotulo}</text>
        {series.map((s, i) => (
          <g key={s.nome}>
            <polyline points={s.pontos.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')} fill="none" stroke={s.cor} strokeWidth="2" strokeLinejoin="round" />
            {s.pontos.map((p, j) => i === 0
              ? <circle key={j} cx={X(p[0])} cy={Y(p[1])} r="4" fill={s.cor} />
              : <rect key={j} x={X(p[0]) - 3.5} y={Y(p[1]) - 3.5} width="7" height="7" fill={s.cor} />)}
          </g>
        ))}
      </svg>
    </div>
  )
}

export function BarrasAgrupadas({ categorias, series, yRotulo, altura = 180 }: {
  categorias: string[]; series: { nome: string; cor: string; valores: number[] }[]; yRotulo: string; altura?: number
}) {
  const [ref, w] = useLargura()
  const max = Math.max(...series.flatMap(s => s.valores))
  const ym = marcas(max * 1.05, 4)
  const yMax = ym[ym.length - 1] || 1
  const iw = w - M.esq - M.dir, ih = altura - M.topo - M.base
  const Y = (v: number) => M.topo + ih - (v / yMax) * ih
  const larg = iw / categorias.length
  const barra = Math.min(16, (larg * 0.7) / series.length)
  return (
    <div ref={ref} className="grafico">
      <svg width={w} height={altura} role="img" aria-label={yRotulo}>
        <Grade xs={[]} ys={ym.map(Y)} x0={M.esq} x1={M.esq + iw} y0={M.topo} y1={M.topo + ih} />
        {ym.map(v => <text key={v} x={M.esq + iw + 6} y={Y(v) + 3} className="g-eixo">{fmt(v)}</text>)}
        {categorias.map((c, i) => {
          const cx = M.esq + larg * (i + 0.5)
          return (
            <g key={c}>
              {series.map((s, j) => {
                const x = cx - (series.length * barra) / 2 + j * barra
                return <rect key={s.nome} x={x + 0.5} y={Y(s.valores[i])} width={barra - 1} height={Math.max(0.5, M.topo + ih - Y(s.valores[i]))} rx="2" fill={s.cor} />
              })}
              <text x={cx} y={M.topo + ih + 14} textAnchor="middle" className="g-eixo">{c}</text>
            </g>
          )
        })}
        <text x={M.esq + iw + M.dir - 2} y={12} textAnchor="end" className="g-titulo">{yRotulo}</text>
      </svg>
    </div>
  )
}

export function Legenda({ itens }: { itens: { nome: string; cor: string; forma?: 'circulo' | 'quadrado' }[] }) {
  return (
    <div className="g-legenda">
      {itens.map(i => (
        <span key={i.nome}><i style={{ background: i.cor, borderRadius: i.forma === 'quadrado' ? 1 : 99 }} />{i.nome}</span>
      ))}
    </div>
  )
}
