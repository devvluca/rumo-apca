import { Fragment, useEffect, useMemo, useState } from 'react'
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import type { LatLngBoundsExpression } from 'leaflet'
import { Modal, No } from '../motor/grafo'
import { Rota } from '../motor/rota'
import { corLinha } from './formato'
import { coordenadasTrecho } from './geometria'
import { NOME_ICONE_MODAL, svgIcone, svgPinoDestino } from './Icone'

type Pt = [number, number]

function useEscuro() {
  const q = '(prefers-color-scheme: dark)'
  const [escuro, setEscuro] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setEscuro(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return escuro
}

const PINO_ORIGEM = L.divIcon({ className: 'pino', html: '<div class="pino-origem"><i></i></div>', iconSize: [22, 22], iconAnchor: [11, 11] })
const PINO_DESTINO = L.divIcon({ className: 'pino pino-destino', html: svgPinoDestino(34), iconSize: [34, 34], iconAnchor: [17, 34] })
const pinosTroca = new Map<string, L.DivIcon>()
function pinoTroca(modal: Modal, cor: string) {
  const k = modal + cor
  if (!pinosTroca.has(k))
    pinosTroca.set(k, L.divIcon({
      className: 'pino',
      html: `<div class="pino-troca ${modal === 'aplicativo' ? 'app' : ''}" style="--c:${modal === 'aplicativo' ? 'var(--rotulo)' : cor}">${svgIcone(NOME_ICONE_MODAL[modal], 12)}</div>`,
      iconSize: [22, 22], iconAnchor: [11, 11],
    }))
  return pinosTroca.get(k)!
}

function Enquadrar({ pontos, chave, folga }: { pontos: Pt[]; chave: string; folga: [number, number, number, number] }) {
  const map = useMap()
  useEffect(() => {
    if (!pontos.length) return
    map.fitBounds(pontos as LatLngBoundsExpression, {
      paddingTopLeft: [folga[3], folga[0]],
      paddingBottomRight: [folga[1], folga[2]],
      maxZoom: 15,
      animate: true,
      duration: 0.6,
    })
  }, [chave, map, folga[0], folga[1], folga[2], folga[3]])
  return null
}

/**
 * Mapa da rota selecionada. Os trechos de ônibus, BRT, aplicativo e caminhada seguem o traçado
 * das ruas (OpenStreetMap); o metrô liga as estações. O cálculo continua sendo feito no grafo.
 */
export function Mapa({ rota, origem, destino, folga }: { rota: Rota | null; origem: No; destino: No; folga: [number, number, number, number] }) {
  const escuro = useEscuro()
  const trechos = useMemo(
    () => (rota?.trechos ?? []).filter(t => t.modal !== 'transbordo').map(t => ({ t, pts: coordenadasTrecho(t), cor: corLinha(t.linha, t.modal) })),
    [rota?.id],
  )
  const trocas = useMemo(() => {
    const vistos = new Set<number>()
    const out: { no: No; modal: Modal; cor: string }[] = []
    for (const { t, cor } of trechos) {
      if (t.modal === 'caminhada') continue
      const n = t.origem
      if (vistos.has(n.id) || n.id === origem.id || n.id === destino.id) continue
      vistos.add(n.id)
      out.push({ no: n, modal: t.modal, cor })
    }
    return out
  }, [trechos, origem.id, destino.id])
  const pontos: Pt[] = [[origem.lat, origem.lon], [destino.lat, destino.lon], ...trechos.flatMap(x => x.pts)]

  return (
    <MapContainer center={[-8.09, -34.89]} zoom={12} zoomControl={false} className="mapa" attributionControl>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      {trechos.map(({ t, pts, cor }) =>
        t.modal === 'caminhada' ? (
          <Polyline key={`${rota!.id}-${t.id}`} positions={pts}
            pathOptions={{ color: escuro ? '#98989d' : '#8e8e93', weight: 4, opacity: 1, dashArray: '0.5 8', lineCap: 'round' }} />
        ) : (
          <Fragment key={`${rota!.id}-${t.id}`}>
            <Polyline positions={pts} pathOptions={{ color: '#fff', weight: 9, opacity: 1, lineCap: 'round', lineJoin: 'round' }} />
            <Polyline positions={pts} pathOptions={{ color: t.modal === 'aplicativo' ? (escuro ? '#fff' : '#1c1c1e') : cor, weight: 5.5, opacity: 1, lineCap: 'round', lineJoin: 'round' }} />
          </Fragment>
        ),
      )}
      {trocas.map(x => (
        <Marker key={`troca-${x.no.id}`} position={[x.no.lat, x.no.lon]} icon={pinoTroca(x.modal, x.cor)} title={x.no.nome} keyboard={false} />
      ))}
      <Marker position={[origem.lat, origem.lon]} icon={PINO_ORIGEM} keyboard={false}>
        <Tooltip permanent direction="bottom" offset={[0, 10]} className="mapa-titulo">{origem.nome}</Tooltip>
      </Marker>
      <Marker position={[destino.lat, destino.lon]} icon={PINO_DESTINO} keyboard={false}>
        <Tooltip permanent direction="bottom" offset={[0, 2]} className="mapa-titulo">{destino.nome}</Tooltip>
      </Marker>
      <Enquadrar pontos={pontos} chave={`${rota?.id ?? ''}|${origem.id}|${destino.id}`} folga={folga} />
    </MapContainer>
  )
}
