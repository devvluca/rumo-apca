import { DadosGrafo, Grafo } from './grafo'
import rede from '../dados/rede-rmr.json'
import q2 from '../dados/quadro2.json'

/** Rede RMR expandida (113 nós, 644 arestas, 11 linhas) exportada do RumoCore em Swift. */
export const REDE = new Grafo(rede as unknown as DadosGrafo)
/** Grafo da Etapa 2 (Quadro 2), sem alterações. */
export const QUADRO2 = new Grafo(q2 as unknown as DadosGrafo)
export const CODIGOS: Record<string, string> = (rede as unknown as { codigos: Record<string, string> }).codigos
export const SEGMENTOS: string[] = (rede as unknown as { segmentos: string[] }).segmentos
