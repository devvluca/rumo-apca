import { Modal } from '../motor/grafo'

// Ícones no estilo Material Symbols (Apache 2.0).
const P = {
  andar: 'M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7',
  onibus: 'M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z',
  metro: 'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  carro: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
  bike: 'M15.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM5 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5zm5.8-10l2.4-2.4.8.8c1.3 1.3 3 2.1 5.1 2.1V9c-1.5 0-2.7-.6-3.6-1.5l-1.9-1.9c-.5-.4-1-.6-1.6-.6s-1.1.2-1.4.6L7.8 8.4c-.4.4-.6.9-.6 1.4 0 .6.2 1.1.6 1.4L11 14v5h2v-6.2l-2.2-2.3zM19 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5z',
  troca: 'M6.99 11L3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z',
  relogio: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  ajustes: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
  nuvem: 'M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z',
  alerta: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  inverter: 'M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z',
  voltar: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  agua: 'M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z',
  folha: 'M6.05 8.05c-2.73 2.73-2.73 7.15-.02 9.88 1.47-3.4 4.09-6.24 7.37-7.93-2.78 2.35-4.73 5.63-5.39 9.36 2.6 1.23 5.8.78 7.95-1.37C19.43 14.51 20 4 20 4S9.49 4.57 6.05 8.05z',
  cartao: 'M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z',
  selo: 'M23 12l-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69 3.1 5.5l.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69L23 12zm-12.91 4.72l-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48-7.33 7.35z',
  rapido: 'M13 2.05v2.02c3.95.49 7 3.85 7 7.93 0 3.21-1.92 6-4.72 7.28L13 17v5h5l-1.22-1.22C19.91 19.07 22 15.76 22 12c0-5.18-3.95-9.45-9-9.95zM11 2c-1.95.2-3.8.96-5.32 2.21L7.1 5.63A8.195 8.195 0 0 1 11 4V2zM4.2 5.68C2.96 7.2 2.2 9.05 2 11h2c.19-1.42.75-2.77 1.64-3.9L4.2 5.68zM6 12c0 1.64.59 3.13 1.56 4.31l1.42-1.42C8.37 14.12 8 13.11 8 12c0-1.11.37-2.12.98-2.89L7.56 7.69C6.59 8.87 6 10.36 6 12zm-2 1H2c.2 1.95.97 3.8 2.21 5.32l1.43-1.43A8.002 8.002 0 0 1 4 13zm1.68 6.8a9.951 9.951 0 0 0 5.32 2.2v-2.02a7.98 7.98 0 0 1-3.9-1.62l-1.42 1.44z',
  dinheiro: 'M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z',
  lab: 'M19.8 18.4 14 10.67V6.5l1.35-1.69c.26-.33.03-.81-.39-.81H9.04c-.42 0-.65.48-.39.81L10 6.5v4.17L4.2 18.4c-.49.66-.02 1.6.8 1.6h14c.82 0 1.29-.94.8-1.6z',
  info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
  rotas: 'M19 15.18V7c0-2.21-1.79-4-4-4s-4 1.79-4 4v10c0 1.1-.9 2-2 2s-2-.9-2-2V8.82C8.16 8.4 9 7.3 9 6c0-1.66-1.34-3-3-3S3 4.34 3 6c0 1.3.84 2.4 2 2.82V17c0 2.21 1.79 4 4 4s4-1.79 4-4V7c0-1.1.9-2 2-2s2 .9 2 2v8.18A2.996 2.996 0 0 0 18 21a2.996 2.996 0 0 0 1-5.82z',
  github: 'M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3',
} as const

const T = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** Ícones desenhados à mão (estilo SF Symbols) para o que o Material não cobre bem. */
const J = {
  busca: <g {...T}><circle cx="10.5" cy="10.5" r="6.2" /><path d="M15.2 15.2 20.5 20.5" /></g>,
  fechar: <g {...T} strokeWidth={2.6}><path d="M6 6l12 12M18 6 6 18" /></g>,
  check: <g {...T} strokeWidth={2.8}><path d="M4.5 12.5l5 5L19.5 7" /></g>,
  estrela: <path fill="currentColor" d="M12 2.6l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />,
  pin: <path fill="currentColor" fillRule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 4.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z" />,
  predio: <g fill="currentColor"><path d="M12 2.5 21 7v2H3V7z" /><rect x="4.5" y="10.5" width="2.6" height="7" rx=".6" /><rect x="10.7" y="10.5" width="2.6" height="7" rx=".6" /><rect x="16.9" y="10.5" width="2.6" height="7" rx=".6" /><rect x="3" y="19" width="18" height="2.6" rx=".8" /></g>,
  solNuvem: <g><g {...T} strokeWidth={1.8}><circle cx="9" cy="8.5" r="3.2" /><path d="M9 2.5v1.3M3 8.5h1.3M4.8 4.3l.9.9M13.2 4.3l-.9.9" /></g><path fill="currentColor" d="M9.5 20.5h8.8a3.6 3.6 0 0 0 .5-7.15 5.3 5.3 0 0 0-10.1-.9A4.1 4.1 0 0 0 9.5 20.5z" /></g>,
  chuva: <g><path fill="currentColor" d="M7.5 15h10a3.8 3.8 0 0 0 .6-7.55A5.7 5.7 0 0 0 7.1 6.6 4.2 4.2 0 0 0 7.5 15z" /><g {...T} strokeWidth={2}><path d="M8 17.5l-1.2 3M12 17.5l-1.2 3M16 17.5l-1.2 3" /></g></g>,
  relogioAlerta: <g><g {...T} strokeWidth={2}><circle cx="11" cy="12" r="8" /><path d="M11 7.5V12l3 2" /></g><circle cx="19" cy="5.5" r="4.2" fill="currentColor" /><path d="M19 3.3v2.6M19 7.4v.2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></g>,
  balanca: <g {...T} strokeWidth={1.9}><path d="M12 4v16M7 20h10M5 7h14M12 4.5" /><path d="M5 7l-2.6 6a2.8 2.8 0 0 0 5.2 0zM19 7l-2.6 6a2.8 2.8 0 0 0 5.2 0z" /></g>,
  ideia: <g {...T} strokeWidth={2}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></g>,
  funcao: <text x="12" y="18" textAnchor="middle" fontSize="18" fontStyle="italic" fontFamily="Georgia, serif" fill="currentColor">ƒ</text>,
  cpu: <g><rect x="6" y="6" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" /><rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="currentColor" /><g {...T} strokeWidth={1.8}><path d="M9 2.5V5M15 2.5V5M9 19v2.5M15 19v2.5M2.5 9H5M2.5 15H5M19 9h2.5M19 15h2.5" /></g></g>,
  dispersao: <g fill="currentColor"><circle cx="6" cy="16" r="2.2" /><circle cx="10.5" cy="9" r="2.2" /><circle cx="15" cy="13.5" r="2.2" /><circle cx="18.5" cy="6" r="2.2" /><path d="M2.5 21.5h19" stroke="currentColor" strokeWidth="1.6" /></g>,
  escudo: <g><path d="M12 2.5 4.5 5.5v6c0 4.6 3.2 8.3 7.5 10 4.3-1.7 7.5-5.4 7.5-10v-6z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8.6 12.2l2.4 2.4 4.6-4.8" {...T} strokeWidth={2} /></g>,
  listaNumerada: <g><g {...T} strokeWidth={2}><path d="M10 6h10M10 12h10M10 18h10" /></g><g fill="currentColor" fontSize="6.5" fontWeight="700" fontFamily="-apple-system, sans-serif"><text x="3" y="8.3">1</text><text x="3" y="14.3">2</text><text x="3" y="20.3">3</text></g></g>,
  graficoSobe: <g {...T} strokeWidth={2.1}><path d="M3 20.5h18M3 3.5v17" /><path d="M6.5 15.5l4-4.5 3 2.5 6-6.5" /><path d="M15.5 7h4v4" /></g>,
  mapa: <g {...T} strokeWidth={1.9}><path d="M3 6.2 8.7 4l6.6 2.4L21 4.2v13.6L15.3 20l-6.6-2.4L3 19.8z" /><path d="M8.7 4v13.6M15.3 6.4V20" /></g>,
  grafo: <g><g {...T} strokeWidth={1.8}><path d="M6.5 17.5 12 6.5l5.5 11zM6.5 17.5h11" strokeDasharray="0.5 3" /></g><g fill="currentColor"><circle cx="12" cy="6" r="2.8" /><circle cx="6" cy="18" r="2.8" /><circle cx="18" cy="18" r="2.8" /></g></g>,
  pessoas: <g fill="currentColor"><circle cx="12" cy="7.5" r="3.2" /><path d="M5.8 19.5c0-3.4 2.8-5.8 6.2-5.8s6.2 2.4 6.2 5.8z" /><circle cx="5" cy="9.5" r="2.3" opacity=".75" /><circle cx="19" cy="9.5" r="2.3" opacity=".75" /><path d="M.8 18.5c0-2.5 1.8-4.2 4.2-4.2 1 0 1.8.3 2.5.7-1.3 1-2.2 2.4-2.5 3.5zM23.2 18.5c0-2.5-1.8-4.2-4.2-4.2-1 0-1.8.3-2.5.7 1.3 1 2.2 2.4 2.5 3.5z" opacity=".75" /></g>,
  lupaAlerta: <g><g {...T} strokeWidth={2}><circle cx="10.5" cy="10.5" r="6.8" /><path d="M15.6 15.6 21 21" /></g><path d="M10.5 6.8v4.4M10.5 13.8v.1" {...T} strokeWidth={2.2} /></g>,
  folhaCirculo: <g><circle cx="12" cy="12" r="10" fill="currentColor" /><path fill="#fff" d="M8.2 15.9c-1.4-1.6-1.3-4 .3-5.5 1.8-1.8 7.5-2.1 7.5-2.1s-.3 5.7-2.1 7.5c-1.3 1.3-3.3 1.5-4.8.6.6-1.9 1.8-3.4 3.4-4.4-1.9.9-3.3 2.3-4.3 3.9z" /></g>,
  recarregar: <g {...T} strokeWidth={2.2}><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M18.5 3.5v4h-4" /></g>,
  seta: <g {...T} strokeWidth={2.4}><path d="M9.5 6l6 6-6 6" /></g>,
  maisMenos: <g {...T} strokeWidth={2}><path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5" /></g>,
  ponto: <g><circle cx="12" cy="12" r="8" fill="currentColor" /></g>,
  caminho: <g><g {...T} strokeWidth={2}><path d="M6 18c4.5 0 3-12 12-12" strokeDasharray="0.5 3.2" /></g><circle cx="6" cy="18" r="2.6" fill="currentColor" /><circle cx="18" cy="6" r="2.6" fill="currentColor" /></g>,
} as const

export type NomeIcone = keyof typeof P | keyof typeof J

export function Icone({ nome, tamanho = 18, cor = 'currentColor' }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  const j = (J as Record<string, JSX.Element>)[nome]
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, color: cor }} className="icone">
      {j ?? <path d={(P as Record<string, string>)[nome]} fill="currentColor" />}
    </svg>
  )
}

const ICONE_MODAL: Record<Modal, keyof typeof P> = {
  caminhada: 'andar', bicicleta: 'bike', onibus: 'onibus', brt: 'onibus',
  metro: 'metro', aplicativo: 'carro', transbordo: 'troca',
}
export const IconeModal = ({ modal, tamanho, cor }: { modal: Modal; tamanho?: number; cor?: string }) =>
  <Icone nome={ICONE_MODAL[modal]} tamanho={tamanho} cor={cor} />

/** SVG em texto (para os pinos do Leaflet, que recebem HTML). */
export function svgIcone(nome: keyof typeof P, tamanho: number, cor = 'currentColor') {
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[nome]}" fill="${cor}"/></svg>`
}
export const NOME_ICONE_MODAL = ICONE_MODAL

/** mappin.circle.fill: círculo vermelho com o alfinete branco. */
export function svgPinoDestino(tamanho: number) {
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="16" fill="#eb333d"/><circle cx="17" cy="17" r="16" fill="none" stroke="rgba(0,0,0,.08)"/><circle cx="17" cy="12.5" r="5.2" fill="#fff"/><rect x="15.6" y="16" width="2.8" height="10.5" rx="1.4" fill="#fff"/></svg>`
}
export const PinoDestino = ({ tamanho = 18 }: { tamanho?: number }) =>
  <span style={{ display: 'inline-flex' }} dangerouslySetInnerHTML={{ __html: svgPinoDestino(tamanho) }} />
