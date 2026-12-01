import { useRef } from 'react'
import { PROJETO, Preferencias, normalizar } from '../motor/pareto'

const W = 300, H = 250
// vértices: Tempo (topo), Custo (esquerda), CO₂ (direita)
const lado = Math.min(W, H / 0.866) * 0.8
const altura = lado * 0.866
const A = { x: W / 2, y: (H - altura) / 2 + 4 }
const B = { x: W / 2 - lado / 2, y: A.y + altura }
const C = { x: W / 2 + lado / 2, y: A.y + altura }

/** Coordenadas baricêntricas do ponto = pesos (α, β, γ), arredondados a 5%. */
function baricentrico(px: number, py: number): Preferencias {
  const det = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y)
  let l1 = ((B.y - C.y) * (px - C.x) + (C.x - B.x) * (py - C.y)) / det
  let l2 = ((C.y - A.y) * (px - C.x) + (A.x - C.x) * (py - C.y)) / det
  let l3 = 1 - l1 - l2
  l1 = Math.max(0, l1); l2 = Math.max(0, l2); l3 = Math.max(0, l3)
  const s = l1 + l2 + l3
  const r = (x: number) => Math.round((x / s) * 20) / 20
  const p = { alfa: r(l1), beta: r(l2), gama: r(l3) }
  return p.alfa + p.beta + p.gama === 0 ? PROJETO : p
}

export function Triangulo({ pesos, mudar }: { pesos: Preferencias; mudar: (p: Preferencias) => void }) {
  const ref = useRef<SVGSVGElement>(null)
  const p = normalizar(pesos)
  const x = A.x * p.alfa + B.x * p.beta + C.x * p.gama
  const y = A.y * p.alfa + B.y * p.beta + C.y * p.gama

  const mover = (e: React.PointerEvent) => {
    const svg = ref.current
    if (!svg) return
    const r = svg.getBoundingClientRect()
    mudar(baricentrico(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H))
  }
  const tri = `${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}`
  const meio = (u: { x: number; y: number }, v: { x: number; y: number }) => ({ x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 })
  const grad = (id: string, de: { x: number; y: number }, ate: { x: number; y: number }, cor: string) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={de.x} y1={de.y} x2={ate.x} y2={ate.y}>
      <stop offset="0" stopColor={cor} stopOpacity="0.55" /><stop offset="1" stopColor={cor} stopOpacity="0" />
    </linearGradient>
  )
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H + 26}`} className="triangulo" role="slider"
      aria-label={`Pesos: tempo ${Math.round(p.alfa * 100)}%, custo ${Math.round(p.beta * 100)}%, CO₂ ${Math.round(p.gama * 100)}%`}
      aria-valuenow={Math.round(p.alfa * 100)}
      onPointerDown={e => { (e.target as Element).setPointerCapture?.(e.pointerId); mover(e) }}
      onPointerMove={e => { if (e.buttons) mover(e) }}>
      <defs>
        {grad('gT', A, meio(B, C), '#f08a24')}
        {grad('gC', B, meio(A, C), '#0a7aff')}
        {grad('gE', C, meio(A, B), '#28a55f')}
      </defs>
      <polygon points={tri} fill="url(#gT)" />
      <polygon points={tri} fill="url(#gC)" />
      <polygon points={tri} fill="url(#gE)" />
      <polygon points={tri} fill="none" stroke="rgba(120,120,128,.45)" strokeWidth="1" />
      <text x={A.x} y={A.y - 8} textAnchor="middle" className="tri-rotulo" fill="#d4700f">Tempo</text>
      <text x={B.x} y={B.y + 20} textAnchor="middle" className="tri-rotulo" fill="#0a63d1">Custo</text>
      <text x={C.x} y={C.y + 20} textAnchor="middle" className="tri-rotulo" fill="#1f8a4c">CO₂</text>
      <circle cx={x} cy={y} r="14" fill="#fff" style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.25))' }} />
      <circle cx={x} cy={y} r="8" fill="#0b8f6a" />
    </svg>
  )
}
