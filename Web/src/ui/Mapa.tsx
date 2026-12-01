import { useEffect } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { LatLngBoundsExpression, LatLngExpression } from 'leaflet'
import { Rota } from '../motor/rota'
import { corLinha } from './formato'

function Enquadrar({ rota, folga }: { rota: Rota | null; folga: [number, number, number, number] }) {
  const map = useMap()
  useEffect(() => {
    if (!rota) return
    const pts = rota.trechos.flatMap(t => t.pontos.map(p => [p.lat, p.lon] as [number, number]))
    if (!pts.length) return
    map.fitBounds(pts as LatLngBoundsExpression, {
      paddingTopLeft: [folga[3], folga[0]],
      paddingBottomRight: [folga[1], folga[2]],
      maxZoom: 15,
      animate: true,
    })
  }, [rota?.id, map, folga[0], folga[1], folga[2], folga[3]])
  return null
}

/**
 * Mapa da rota. O traçado liga as paradas em linha reta (é o mesmo grafo usado no cálculo);
 * não é o desenho exato das ruas.
 */
export function Mapa({ rota, folga }: { rota: Rota | null; folga: [number, number, number, number] }) {
  const inicio: LatLngExpression = [-8.09, -34.89]
  return (
    <MapContainer center={inicio} zoom={12} zoomControl={false} className="mapa" attributionControl>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      {rota?.trechos.map(t => {
        if (t.modal === 'transbordo') return null
        const pos = t.pontos.map(p => [p.lat, p.lon] as [number, number])
        const cor = corLinha(t.linha, t.modal)
        const tracejado = t.modal === 'caminhada'
        return (
          <Polyline key={`${rota.id}-${t.id}`} positions={pos}
            pathOptions={{ color: tracejado ? '#6b7280' : cor, weight: tracejado ? 4 : 6, opacity: 0.95, dashArray: tracejado ? '1 9' : undefined, lineCap: 'round', lineJoin: 'round' }} />
        )
      })}
      {rota?.trechos.filter(t => t.modal !== 'caminhada' && t.modal !== 'transbordo').map(t => (
        <CircleMarker key={`emb-${rota.id}-${t.id}`} center={[t.origem.lat, t.origem.lon]} radius={5}
          pathOptions={{ color: '#fff', weight: 2, fillColor: corLinha(t.linha, t.modal), fillOpacity: 1 }}>
          <Tooltip direction="top" offset={[0, -6]}>{t.origem.nome}</Tooltip>
        </CircleMarker>
      ))}
      {rota && (
        <>
          <CircleMarker center={[rota.origem.lat, rota.origem.lon]} radius={9}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#0b8f6a', fillOpacity: 1 }}>
            <Tooltip permanent direction="right" offset={[10, 0]} className="rotulo-mapa">{rota.origem.nome}</Tooltip>
          </CircleMarker>
          <CircleMarker center={[rota.destino.lat, rota.destino.lon]} radius={9}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#eb333d', fillOpacity: 1 }}>
            <Tooltip permanent direction="right" offset={[10, 0]} className="rotulo-mapa">{rota.destino.nome}</Tooltip>
          </CircleMarker>
        </>
      )}
      <Enquadrar rota={rota} folga={folga} />
    </MapContainer>
  )
}
