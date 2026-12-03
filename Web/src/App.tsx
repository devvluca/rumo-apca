import { useEffect, useState } from 'react'
import { TelaRotas } from './ui/Rotas'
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

function useJanela() {
  const ler = () => ({ largo: window.innerWidth >= 900, altura: window.innerHeight })
  const [j, setJ] = useState(ler)
  useEffect(() => {
    const f = () => setJ(ler())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return j
}

export default function App() {
  const pl = usePlanejador()
  const [aba, setAba] = useState<Aba>('rotas')
  const { largo, altura } = useJanela()

  return (
    <div className={`app aba-${aba}`}>
      {aba === 'rotas' && <TelaRotas pl={pl} largo={largo} alturaTela={altura} />}
      {aba !== 'rotas' && (
        <main className="conteudo">
          {aba === 'lab' && <Laboratorio pl={pl} />}
          {aba === 'projeto' && <Projeto />}
        </main>
      )}
      <nav className="abas vidro" aria-label="Seções">
        {ABAS.map(a => (
          <button key={a.id} className={aba === a.id ? 'ativa' : ''} onClick={() => { setAba(a.id); window.scrollTo(0, 0) }}
            aria-current={aba === a.id ? 'page' : undefined}>
            <Icone nome={a.icone} tamanho={24} />
            <span>{a.nome}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
