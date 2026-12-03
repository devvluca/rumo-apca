import { ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from './Icone'

/**
 * Folha que sobe de baixo (equivalente ao `.sheet` do SwiftUI).
 * No celular tem alça e duas alturas (média e grande); no computador vira um diálogo centralizado.
 */
export function Folha({ titulo, aberta, fechar, children, botao = 'ok', alturas = ['media', 'grande'], fundo = 'agrupado' }: {
  titulo: string
  aberta: boolean
  fechar: () => void
  children: ReactNode
  botao?: 'ok' | 'fechar'
  alturas?: ('media' | 'grande')[]
  fundo?: 'agrupado' | 'simples'
}) {
  const [altura, setAltura] = useState(alturas[0])
  const [arrasto, setArrasto] = useState(0)
  const inicio = useRef<number | null>(null)

  useEffect(() => {
    if (!aberta) return
    setAltura(alturas[0])
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    window.addEventListener('keydown', tecla)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes }
  }, [aberta])

  if (!aberta) return null

  const soltar = () => {
    if (inicio.current === null) return
    inicio.current = null
    if (arrasto < -50 && alturas.includes('grande')) setAltura('grande')
    else if (arrasto > 90) {
      if (altura === 'grande' && alturas.includes('media')) setAltura('media')
      else fechar()
    }
    setArrasto(0)
  }

  return createPortal(
    <div className="folha-fundo" onClick={fechar}>
      <div
        className={`folha folha-${altura} folha-${fundo} ${inicio.current !== null ? 'arrastando' : ''}`}
        role="dialog" aria-modal="true" aria-label={titulo}
        style={arrasto > 0 ? { transform: `translateY(${arrasto}px)` } : undefined}
        onClick={e => e.stopPropagation()}>
        <div className="folha-pega"
          onPointerDown={e => {
            // clique nos botões (✓ / ✕) não começa arrasto: a captura do ponteiro engoliria o clique
            if ((e.target as Element).closest('button')) return
            inicio.current = e.clientY
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={e => { if (inicio.current !== null) setArrasto(e.clientY - inicio.current) }}
          onPointerUp={soltar} onPointerCancel={soltar}>
          <div className="folha-alca" />
          <header className="folha-topo">
            {botao === 'fechar'
              ? <button className="botao-vidro redondo" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tamanho={18} /></button>
              : <span className="folha-espaco" />}
            <h2>{titulo}</h2>
            {botao === 'ok'
              ? <button className="botao-vidro redondo confirmar" onClick={fechar} aria-label="OK"><Icone nome="check" tamanho={20} /></button>
              : <span className="folha-espaco" />}
          </header>
        </div>
        <div className="folha-corpo">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Interruptor no estilo do iOS. */
export function Interruptor({ ligado, mudar, rotulo }: { ligado: boolean; mudar: (v: boolean) => void; rotulo: string }) {
  return (
    <span className="interruptor">
      <input type="checkbox" role="switch" checked={ligado} onChange={e => mudar(e.target.checked)} aria-label={rotulo} />
      <span aria-hidden="true" />
    </span>
  )
}

/** Caixa de ação do iOS (confirmationDialog): título, mensagem, ação destrutiva e Cancelar. */
export function CaixaAcao({ aberta, titulo, mensagem, acao, confirmar, cancelar }: {
  aberta: boolean; titulo: string; mensagem: string; acao: string; confirmar: () => void; cancelar: () => void
}) {
  if (!aberta) return null
  return createPortal(
    <div className="acao-fundo" onClick={cancelar}>
      <div className="acao-caixa" role="alertdialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()}>
        <div className="acao-grupo">
          <div className="acao-cabecalho">
            <strong>{titulo}</strong>
            <p>{mensagem}</p>
          </div>
          <button className="acao-botao destrutiva" onClick={confirmar}>{acao}</button>
        </div>
        <button className="acao-botao cancelar" onClick={cancelar} autoFocus>Cancelar</button>
      </div>
    </div>,
    document.body,
  )
}
