import { ReactNode } from 'react'
import { Icone, NomeIcone } from './Icone'

/** Cartão das páginas (secondarySystemGroupedBackground, cantos de 26 pt). */
export function Cartao({ titulo, icone, children }: { titulo?: string; icone?: NomeIcone; children: ReactNode }) {
  return (
    <section className="cartao">
      {titulo && <h3>{icone && <Icone nome={icone} tamanho={19} />}{titulo}</h3>}
      {children}
    </section>
  )
}

export function Metrica({ valor, legenda, icone, cor = 'var(--rotulo)' }: { valor: string; legenda: string; icone?: NomeIcone; cor?: string }) {
  return (
    <div className="metrica">
      <span className="metrica-legenda">{icone && <Icone nome={icone} tamanho={12} cor={cor} />}{legenda}</span>
      <span className="metrica-valor">{valor}</span>
    </div>
  )
}
