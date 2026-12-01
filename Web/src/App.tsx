import { useEffect, useState } from 'react'
import { Mapa } from './ui/Mapa'
import { PainelRotas } from './ui/Rotas'
import { Laboratorio } from './ui/Laboratorio'
import { Projeto } from './ui/Projeto'
import { Icone, NomeIcone } from './ui/Icone'
import { usePlanejador } from './ui/planejador'

type Aba = 'rotas' | 'lab' | 'projeto'
const ABAS: { id: Aba; nome: string; icone: NomeIcone }[] = [
  { id: 'rotas', nome: 'Rotas', icone: 'rotas' },
  { id: 'lab', nome: 'Laboratório', icone: 'lab' },
  { id: 'projeto', nome: 'Projeto', icone: 'info' },
]

function useLargo() {
  const q = '(min-width: 900px)'
  const [largo, setLargo] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setLargo(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return largo
}

export default function App() {
  const pl = usePlanejador()
  const [aba, setAba] = useState<Aba>('rotas')
  const largo = useLargo()
  // espaço que o painel ocupa sobre o mapa: [topo, direita, baixo, esquerda]
  const folga: [number, number, number, number] = largo ? [40, 40, 40, 480] : [30, 30, 30, 30]

  return (
    <div className={`app aba-${aba}`}>
      {aba === 'rotas' && (
        <div className="area-mapa">
          <Mapa rota={pl.selecionada?.rota ?? null} folga={folga} />
        </div>
      )}
      <main className={aba === 'rotas' ? 'painel' : 'conteudo'}>
        {aba === 'rotas' && <PainelRotas pl={pl} />}
        {aba === 'lab' && <Laboratorio pl={pl} />}
        {aba === 'projeto' && <Projeto />}
      </main>
      <nav className="abas" aria-label="Seções">
        {ABAS.map(a => (
          <button key={a.id} className={aba === a.id ? 'ativa' : ''} onClick={() => { setAba(a.id); window.scrollTo(0, 0) }}
            aria-current={aba === a.id ? 'page' : undefined}>
            <Icone nome={a.icone} tamanho={22} />
            <span>{a.nome}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
