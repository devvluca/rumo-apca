import { describe, expect, it } from 'vitest'
import { medirTamanho, redeSintetica } from '../sintetico'
import { aEstrela, dijkstra } from '../busca'

describe('rede sintética', () => {
  it('é determinística e o A* acha o mesmo tempo ótimo que o Dijkstra', () => {
    const g = redeSintetica(2000), h = redeSintetica(2000)
    expect(g.E).toBe(h.E)
    expect(g.V).toBe(2000)
    const v = g.velocidadeMaximaKmh
    for (const [o, d] of [[0, 1999], [17, 1200], [500, 3]]) {
      const a = dijkstra(g, o, d, 'tempo'), b = aEstrela(g, o, d, v)
      expect(b.rota?.custos.tempo).toBeCloseTo(a.rota!.custos.tempo, 6)
      expect(b.metricas.nosExpandidos).toBeLessThanOrEqual(a.metricas.nosExpandidos)
    }
  })
  it('mede os dois algoritmos', () => {
    const p = medirTamanho(500, 3)
    expect(p.map(x => x.algoritmo)).toEqual(['Dijkstra', 'A*'])
    expect(p[1].nosExpandidosMedio).toBeLessThan(p[0].nosExpandidosMedio)
  })
})
