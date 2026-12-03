import { useLayoutEffect, useRef, useState } from 'react'
import { PROJETO, Preferencias, normalizar } from '../motor/pareto'
import { Icone, NomeIcone } from './Icone'

type P = { x: number; y: number }

/** Vértices: Tempo (topo), Custo (esquerda), CO₂ (direita), como no TrianguloPesos do app. */
function vertices(w: number, h: number): [P, P, P] {
  const lado = Math.min(w, h / 0.866) * 0.86
  const altura = lado * 0.866
  const topo = { x: w / 2, y: (h - altura) / 2 + 6 }
  return [topo, { x: w / 2 - lado / 2, y: topo.y + altura }, { x: w / 2 + lado / 2, y: topo.y + altura }]
}

/** Coordenadas baricêntricas do ponto = pesos (α, β, γ), arredondados a 5%. */
function baricentrico(p: P, [a, b, c]: [P, P, P]): Preferencias {
  const det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y)
  let l1 = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / det
  let l2 = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / det
  let l3 = 1 - l1 - l2
  l1 = Math.max(0, l1); l2 = Math.max(0, l2); l3 = Math.max(0, l3)
  const s = l1 + l2 + l3
  const r = (x: number) => Math.round((x / s) * 20) / 20
  const pr = { alfa: r(l1), beta: r(l2), gama: r(l3) }
  return pr.alfa + pr.beta + pr.gama === 0 ? PROJETO : pr
}

export function Triangulo({ pesos, mudar }: { pesos: Preferencias; mudar: (p: Preferencias) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  const h = 250
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const v = vertices(w, h)
  const [A, B, C] = v
  const p = normalizar(pesos)
  const ponto = { x: A.x * p.alfa + B.x * p.beta + C.x * p.gama, y: A.y * p.alfa + B.y * p.beta + C.y * p.gama }

  const mover = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    mudar(baricentrico({ x: e.clientX - r.left, y: e.clientY - r.top }, v))
  }
  const tri = `${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`
  const meio = (u: P, q: P) => ({ x: (u.x + q.x) / 2, y: (u.y + q.y) / 2 })
  const grad = (id: string, de: P, ate: P, cor: string) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={de.x} y1={de.y} x2={ate.x} y2={ate.y}>
      <stop offset="0" stopColor={cor} stopOpacity="0.5" /><stop offset="1" stopColor={cor} stopOpacity="0" />
    </linearGradient>
  )
  const rotulo = (t: string, icone: NomeIcone, cor: string, x: number, y: number) => (
    <span className="tri-rotulo" style={{ left: x, top: y, color: cor }}><Icone nome={icone} tamanho={13} />{t}</span>
  )
  const pct = (x: number) => Math.round(x * 100)

  return (
    <div ref={ref} className="triangulo" role="slider" tabIndex={0}
      aria-label={`Pesos: tempo ${pct(p.alfa)}%, custo ${pct(p.beta)}%, CO₂ ${pct(p.gama)}%`}
      aria-valuenow={pct(p.alfa)} aria-valuemin={0} aria-valuemax={100}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); mover(e) }}
      onPointerMove={e => { if (e.buttons) mover(e) }}>
      <svg width={w} height={h} aria-hidden="true">
        <defs>
          {grad('gT', A, meio(B, C), 'var(--laranja)')}
          {grad('gC', B, meio(A, C), 'var(--azul)')}
          {grad('gE', C, meio(A, B), 'var(--verde)')}
          <filter id="sombraPonto" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodOpacity="0.25" />
          </filter>
        </defs>
        <polygon points={tri} fill="url(#gT)" />
        <polygon points={tri} fill="url(#gC)" />
        <polygon points={tri} fill="url(#gE)" />
        <polygon points={tri} fill="none" stroke="var(--rotulo-3)" strokeWidth="1" />
        <circle cx={ponto.x} cy={ponto.y} r="15" fill="#fff" filter="url(#sombraPonto)" />
        <circle cx={ponto.x} cy={ponto.y} r="8" fill="var(--acento)" />
      </svg>
      {rotulo('Tempo', 'relogio', 'var(--laranja)', A.x, A.y - 18)}
      {rotulo('Custo', 'cartao', 'var(--azul)', B.x + 6, B.y + 20)}
      {rotulo('CO₂', 'folha', 'var(--verde)', C.x - 6, C.y + 20)}
    </div>
  )
}
