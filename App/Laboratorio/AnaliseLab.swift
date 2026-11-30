import Foundation
import RumoCore

enum ConjuntoLab: String, CaseIterable, Identifiable {
    case quadro2, rmr
    var id: String { rawValue }
    var nome: String {
        switch self {
        case .quadro2: "Quadro 2 (Etapa 2)"
        case .rmr: "Rede RMR"
        }
    }
}

/// Tudo o que o Laboratório mostra, calculado de uma vez.
struct AnaliseLab {
    struct Faixa: Identifiable { let id = UUID(); let inicio: Double; let fim: Double; let rota: String }

    let grafo: Grafo
    let origem: Int
    let destino: Int
    let algoritmos: [ResultadoBusca]
    let pareto: ResultadoPareto
    let ranking: [RotaAvaliada]
    let heuristica25: AnaliseHeuristica
    let velocidadeMaxima: Double
    let sensibilidade: [Faixa]
    let rastreio: ResultadoBusca
    let somaPorAresta: ResultadoBusca

    var nomeOrigem: String { grafo.nos[origem].nome }
    var nomeDestino: String { grafo.nos[destino].nome }

    static func calcular(_ conjunto: ConjuntoLab, planejador: Planejador) -> AnaliseLab {
        let g: Grafo
        let o: Int, d: Int
        switch conjunto {
        case .quadro2:
            g = Quadro2.grafo
            o = g.id("Igreja_Se")!
            d = g.id("Igrejinha_Piedade")!
        case .rmr:
            g = planejador.grafo
            o = planejador.origemID
            d = planejador.destinoID
        }
        // No Quadro 2 usamos sempre os pesos do projeto, para o confronto com a Etapa 2.
        let pesos = conjunto == .quadro2 ? Preferencias.projeto : planejador.preferencias
        let somaAresta = Busca.somaPonderadaPorAresta(g, de: o, para: d, pesos: pesos)
        let algoritmos = [
            Busca.dijkstra(g, de: o, para: d, criterio: .tempo),
            Busca.dijkstra(g, de: o, para: d, criterio: .custo),
            Busca.dijkstra(g, de: o, para: d, criterio: .co2),
            Busca.aEstrela(g, de: o, para: d, velocidadeKmh: 25),
            Busca.aEstrela(g, de: o, para: d),
            somaAresta,
        ]
        let pareto = Busca.pareto(g, de: o, para: d)
        let ranking = Escolha.classificar(pareto.rotas, pesos: pesos, metodo: planejador.metodo)

        // α de 0 a 1, β:γ mantidos na proporção 3:2 do projeto
        func recomendada(_ a: Double) -> String {
            let p = Preferencias(alfa: a, beta: (1 - a) * 0.6, gama: (1 - a) * 0.4)
            return Escolha.classificar(pareto.rotas, pesos: p, metodo: planejador.metodo).first?.rota.resumo ?? "—"
        }
        var faixas: [Faixa] = []
        let passo = 0.025
        var a = 0.0
        while a < 1 - 1e-9 {
            let nome = recomendada(a)
            if let ultima = faixas.last, ultima.rota == nome {
                faixas[faixas.count - 1] = Faixa(inicio: ultima.inicio, fim: a + passo, rota: nome)
            } else if let ultima = faixas.last {
                // antes mostrava o primeiro ponto da grade depois da virada (0,575 → "0,58");
                // bisseção entre os dois pontos acha a virada de verdade
                var lo = a - passo, hi = a
                for _ in 0..<30 {
                    let m = (lo + hi) / 2
                    if recomendada(m) == ultima.rota { lo = m } else { hi = m }
                }
                faixas[faixas.count - 1] = Faixa(inicio: ultima.inicio, fim: hi, rota: ultima.rota)
                faixas.append(Faixa(inicio: hi, fim: a + passo, rota: nome))
            } else {
                faixas.append(Faixa(inicio: a, fim: a + passo, rota: nome))
            }
            a += passo
        }

        return AnaliseLab(
            grafo: g, origem: o, destino: d,
            algoritmos: algoritmos, pareto: pareto, ranking: ranking,
            heuristica25: Busca.analisarHeuristica(g, destino: d, velocidadeKmh: 25),
            velocidadeMaxima: g.velocidadeMaximaKmh,
            sensibilidade: faixas,
            rastreio: Busca.dijkstra(g, de: o, para: d, criterio: .tempo, rastrear: true),
            somaPorAresta: somaAresta
        )
    }

    /// Nome legível de um nó (plataformas mostram "linha · parada").
    func nome(_ id: Int) -> String {
        let n = grafo.nos[id]
        if let l = n.linha {
            return "\(Tema.codigo(linha: l) ?? l) @ \(n.nome)"
        }
        return n.nome
    }
}
