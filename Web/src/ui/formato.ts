import { Modal } from '../motor/grafo'
import { CODIGOS } from '../motor/dados'

const nf = (casas: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

export function minutos(m: number) {
  const total = Math.round(m)
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60), r = total % 60
  return r === 0 ? `${h} h` : `${h} h ${String(r).padStart(2, '0')}`
}
export const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const co2 = (g: number) => (g >= 1000 ? `${nf(1).format(g / 1000)} kg` : `${Math.round(g)} g`)
export const numero = (v: number, casas = 1) => nf(casas).format(v)
export const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

const COR_MODAL: Record<Modal, string> = {
  caminhada: '#8e8e93',
  bicicleta: '#33bd66',
  onibus: '#0a7aff',
  brt: '#5e54eb',
  metro: '#ff6b1a',
  aplicativo: '#545458',
  transbordo: '#aeaeb2',
}

/** Cor da linha (metrô diferencia Centro e Sul, como na sinalização). */
export function corLinha(linha: string | undefined, modal: Modal) {
  if (linha?.includes('Linha Centro')) return '#e6293d'
  if (linha?.includes('Linha Sul')) return '#ff8c00'
  return COR_MODAL[modal]
}

export const codigo = (linha?: string) => (linha ? CODIGOS[linha] : undefined)

