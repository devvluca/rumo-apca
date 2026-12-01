// Confere se o porte em TypeScript dá exatamente os mesmos resultados do motor em Swift.
import { describe, expect, it } from 'vitest'
import ref from '../../dados/referencia.json'
import { REDE, QUADRO2 } from '../dados'
import { CENARIO_PADRAO, Cenario } from '../grafo'
import { aEstrela, dijkstra, somaPonderadaPorAresta } from '../busca'
import { PROJETO, classificar, paraExibicao, pareto } from '../pareto'
import { paradas, resumo } from '../rota'

type Ref = (typeof ref)[number]
const cenario = (c: string): Cenario => ({
  ...CENARIO_PADRAO,
  pico: c === 'pico',
  chuvaForte: c === 'chuva',
  segmentos: c === 'alag' ? ['Complexo de Salgadinho', 'Av. Cruz Cabugá'] : [],
})
const perto = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6)

describe('paridade com o RumoCore (Swift)', () => {
  for (const r of ref as Ref[]) {
    it(`${r.o} → ${r.d} [${r.caso}]`, () => {
      const g = (r.caso === 'q2' ? QUADRO2 : REDE).aplicando(cenario(r.caso))
      const o = g.id(r.o)!, d = g.id(r.d)!
      const p = pareto(g, o, d)
      expect(p.rotas.length).toBe(r.front)
      expect(p.metricas.rotulos).toBe(r.rotulos)
      const rank = classificar(p.rotas, PROJETO)
      const rec = rank[0]
      perto(rec.rota.custos.tempo, r.rec[0]); perto(rec.rota.custos.custo, r.rec[1]); perto(rec.rota.custos.co2, r.rec[2]); perto(rec.pontuacao, r.rec[3])
      expect(resumo(rec.rota)).toBe(r.recResumo)
      expect(rec.rota.trechos.map(t => `${t.modal}|${t.linha ?? ''}|${t.origem.nome}|${t.destino.nome}|${paradas(t)}`)).toEqual(r.recTrechos)
      const tch = classificar(p.rotas, PROJETO, 'tchebycheff')[0]
      perto(tch.rota.custos.tempo, r.tch[0]); perto(tch.pontuacao, r.tch[1])
      const dj = dijkstra(g, o, d, 'tempo'); perto(dj.valorOtimizado, r.dij[0]); expect(dj.metricas.nosExpandidos).toBe(r.dij[1])
      const ae = aEstrela(g, o, d); perto(ae.valorOtimizado, r.aest[0]); expect(ae.metricas.nosExpandidos).toBe(r.aest[1])
      const a25 = aEstrela(g, o, d, 25); perto(a25.valorOtimizado, r.a25[0]); expect(a25.metricas.nosExpandidos).toBe(r.a25[1])
      const sp = somaPonderadaPorAresta(g, o, d, PROJETO); perto(sp.valorOtimizado, r.soma[0]); perto(sp.rota?.custos.tempo ?? -1, r.soma[1])
      perto(g.velocidadeMaximaKmh, r.vmax)
      expect(paraExibicao(p.rotas, 7, [rec.rota]).map(resumo).sort()).toEqual([...r.exib].sort())
    })
  }
})
