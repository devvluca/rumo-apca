import dados from '../dados/geometria.json'
import { REDE } from '../motor/dados'
import { Trecho } from '../motor/rota'

/**
 * Traçado das ruas para desenhar a rota no mapa (só exibição: o cálculo usa o grafo).
 * Pré-calculado uma vez com o OSRM sobre o OpenStreetMap, por par de nós, porque o
 * navegador não tem o MKDirections do app nativo. Sem traçado, liga as paradas em linha reta.
 */
const GEO = dados as Record<string, string>
type Pt = [number, number]
const cache = new Map<string, Pt[] | null>()

function decodificar(s: string): Pt[] {
  let i = 0, lat = 0, lon = 0
  const out: Pt[] = []
  while (i < s.length) {
    for (let k = 0; k < 2; k++) {
      let r = 0, sh = 0, b
      do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5 } while (b >= 32)
      const d = r & 1 ? ~(r >> 1) : r >> 1
      if (k === 0) lat += d; else lon += d
    }
    out.push([lat / 1e5, lon / 1e5])
  }
  return out
}

function tracado(o: number, d: number, perfil: 'carro' | 'pe'): Pt[] | null {
  const k = `${Math.min(o, d)}|${Math.max(o, d)}|${perfil}`
  if (!cache.has(k)) cache.set(k, GEO[k] ? decodificar(GEO[k]) : null)
  const p = cache.get(k)
  if (!p) return null
  return o < d ? p : [...p].reverse()
}

export function coordenadasTrecho(t: Trecho): Pt[] {
  const refina = t.modal === 'onibus' || t.modal === 'brt' || t.modal === 'aplicativo' || t.modal === 'caminhada'
  if (!refina) return t.pontos.map(p => [p.lat, p.lon])
  const perfil = t.modal === 'caminhada' ? 'pe' : 'carro'
  const out: Pt[] = []
  for (const a of t.arestas) {
    const A = REDE.nos[a.o], B = REDE.nos[a.d]
    if (A.lat === B.lat && A.lon === B.lon) continue
    const p = tracado(a.o, a.d, perfil)
    out.push([A.lat, A.lon], ...(p ?? []), [B.lat, B.lon])
  }
  return out.length ? out : t.pontos.map(p => [p.lat, p.lon])
}
