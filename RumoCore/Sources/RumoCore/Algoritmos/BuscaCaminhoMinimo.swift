import Foundation

/// Contadores de operações — servem para comparar algoritmos no modelo RAM
/// (contagem de passos) e não só pelo tempo de relógio.
public struct Metricas: Hashable, Sendable, Codable {
    /// Vezes que um nó foi retirado da fila e expandido.
    public var nosExpandidos = 0
    /// Arestas examinadas (laço interno sobre os vizinhos).
    public var relaxamentos = 0
    /// Relaxamentos que melhoraram uma distância.
    public var atualizacoes = 0
    public var insercoesFila = 0
    public var remocoesFila = 0
    public var maiorFila = 0
    /// Rótulos criados (só no Pareto).
    public var rotulos = 0
    public var duracaoSegundos: Double = 0

    public init() {}

    public var duracaoMicrossegundos: Double { duracaoSegundos * 1_000_000 }
}

/// Um passo da execução rastreada (Questão 3 da avaliação em grupo).
public struct PassoRastreado: Identifiable, Hashable, Sendable {
    public struct ItemFila: Hashable, Sendable {
        public let no: Int
        public let prioridade: Double
    }
    public struct Atualizacao: Hashable, Sendable {
        public let no: Int
        public let distancia: Double
        public let predecessor: Int
        public let modal: Modal
    }
    public let id: Int
    public let noExtraido: Int
    public let distancia: Double
    public let prioridade: Double
    public let descartado: Bool
    public let atualizacoes: [Atualizacao]
    public let filaDepois: [ItemFila]
}

public struct ResultadoBusca: Sendable {
    public let algoritmo: String
    public let rota: Rota?
    /// Valor da função otimizada no destino (minutos, R$, g ou custo normalizado).
    public let valorOtimizado: Double
    public let metricas: Metricas
    /// Ordem em que os nós foram expandidos (para visualização).
    public let ordemExpansao: [Int]
    public let passos: [PassoRastreado]
}

private struct ItemBusca: Comparable {
    let prioridade: Double
    let g: Double
    let no: Int
    static func < (a: ItemBusca, b: ItemBusca) -> Bool {
        a.prioridade != b.prioridade ? a.prioridade < b.prioridade : a.no < b.no
    }
}

public enum Busca {

    // MARK: Dijkstra

    /// Dijkstra parametrizado por critério — como `criterio_idx` no código Python do grupo.
    public static func dijkstra(_ g: Grafo, de origem: Int, para destino: Int,
                                criterio: Criterio, rastrear: Bool = false) -> ResultadoBusca {
        melhorPrimeiro(g, origem: origem, destino: destino,
                       nome: "Dijkstra (\(criterio.nome.lowercased()))",
                       peso: { $0.custos[criterio] },
                       heuristica: { _ in 0 },
                       rastrear: rastrear)
    }

    // MARK: A*

    /// A* minimizando tempo. h(n) = distância em linha reta até o destino ÷ velocidade.
    /// - Parameter velocidadeKmh: `nil` usa a velocidade máxima do grafo (admissível).
    ///   O grupo usou 25 km/h na Etapa 2.
    public static func aEstrela(_ g: Grafo, de origem: Int, para destino: Int,
                                velocidadeKmh: Double? = nil, rastrear: Bool = false) -> ResultadoBusca {
        let v = velocidadeKmh ?? g.velocidadeMaximaKmh
        let alvo = g.nos[destino].coordenada
        let h: (Int) -> Double = { n in g.nos[n].coordenada.distanciaKm(ate: alvo) / v * 60 }
        let rotulo = velocidadeKmh == nil
            ? String(format: "A* (h admissível, %.0f km/h)", v)
            : String(format: "A* (h a %.0f km/h)", v)
        return melhorPrimeiro(g, origem: origem, destino: destino, nome: rotulo,
                              peso: { $0.tempo }, heuristica: h, rastrear: rastrear)
    }

    // MARK: Soma ponderada por aresta (método da Etapa 2)

    public struct LimitesNormalizacao: Hashable, Sendable {
        public var tempo: ClosedRange<Double>
        public var custo: ClosedRange<Double>
        public var co2: ClosedRange<Double>
        /// Limites fixos usados no código da Etapa 2.
        public static let etapa2 = LimitesNormalizacao(tempo: 0...40, custo: 0...45, co2: 0...3300)
    }

    /// Reprodução fiel de `dijkstra_multiobjetivo` da Etapa 2: cada ARESTA é
    /// normalizada e ponderada isoladamente, e a busca soma esses valores.
    public static func somaPonderadaPorAresta(_ g: Grafo, de origem: Int, para destino: Int,
                                              pesos: Preferencias,
                                              limites: LimitesNormalizacao = .etapa2,
                                              rastrear: Bool = false) -> ResultadoBusca {
        func norm(_ v: Double, _ r: ClosedRange<Double>) -> Double {
            r.upperBound == r.lowerBound ? 0 : (v - r.lowerBound) / (r.upperBound - r.lowerBound)
        }
        let p = pesos.normalizados
        return melhorPrimeiro(g, origem: origem, destino: destino,
                              nome: "Soma ponderada por aresta (Etapa 2)",
                              peso: { a in
                                  p.alfa * norm(a.tempo, limites.tempo)
                                      + p.beta * norm(a.custo, limites.custo)
                                      + p.gama * norm(a.co2, limites.co2)
                              },
                              heuristica: { _ in 0 }, rastrear: rastrear)
    }

    // MARK: Núcleo comum

    /// Busca de melhor-primeiro com fila de prioridade e remoção preguiçosa —
    /// mesma estrutura do código Python (`if custo_atual > dist[no]: continue`).
    /// heurística ≡ 0 → Dijkstra; heurística > 0 → A*.
    public static func melhorPrimeiro(_ g: Grafo, origem: Int, destino: Int, nome: String,
                                      peso: (Aresta) -> Double,
                                      heuristica: (Int) -> Double,
                                      rastrear: Bool = false) -> ResultadoBusca {
        let inicio = ContinuousClock.now
        var m = Metricas()
        var dist = [Double](repeating: .infinity, count: g.V)
        var pred = [Int?](repeating: nil, count: g.V)
        var fila = FilaDePrioridade<ItemBusca>()
        var ordem: [Int] = []
        var passos: [PassoRastreado] = []

        dist[origem] = 0
        fila.inserir(ItemBusca(prioridade: heuristica(origem), g: 0, no: origem))

        while let item = fila.removerMinimo() {
            let u = item.no
            if item.g > dist[u] {
                if rastrear {
                    passos.append(PassoRastreado(id: passos.count, noExtraido: u, distancia: item.g,
                                                 prioridade: item.prioridade, descartado: true,
                                                 atualizacoes: [], filaDepois: snapshot(fila)))
                }
                continue
            }
            m.nosExpandidos += 1
            ordem.append(u)
            var atualizacoes: [PassoRastreado.Atualizacao] = []
            if u != destino {
                for eid in g.adjacencia[u] {
                    let a = g.arestas[eid]
                    if a.bloqueada { continue }
                    m.relaxamentos += 1
                    let w = peso(a)
                    guard w.isFinite, w >= 0 else { continue }
                    let nd = dist[u] + w
                    if nd < dist[a.destino] - 1e-12 {
                        dist[a.destino] = nd
                        pred[a.destino] = eid
                        m.atualizacoes += 1
                        fila.inserir(ItemBusca(prioridade: nd + heuristica(a.destino), g: nd, no: a.destino))
                        if rastrear {
                            atualizacoes.append(.init(no: a.destino, distancia: nd, predecessor: u, modal: a.modal))
                        }
                    }
                }
            }
            if rastrear {
                passos.append(PassoRastreado(id: passos.count, noExtraido: u, distancia: dist[u],
                                             prioridade: item.prioridade, descartado: false,
                                             atualizacoes: atualizacoes, filaDepois: snapshot(fila)))
            }
            if u == destino { break }
        }

        m.insercoesFila = fila.insercoes
        m.remocoesFila = fila.remocoes
        m.maiorFila = fila.maiorTamanho
        m.duracaoSegundos = segundos(desde: inicio)

        let caminho = reconstruir(pred: pred, grafo: g, origem: origem, destino: destino)
        return ResultadoBusca(algoritmo: nome,
                              rota: caminho.flatMap { Rota(arestas: $0, grafo: g) },
                              valorOtimizado: dist[destino],
                              metricas: m, ordemExpansao: ordem, passos: passos)
    }

    private static func snapshot(_ f: FilaDePrioridade<ItemBusca>) -> [PassoRastreado.ItemFila] {
        f.ordenados().prefix(12).map { .init(no: $0.no, prioridade: $0.prioridade) }
    }

    static func reconstruir(pred: [Int?], grafo: Grafo, origem: Int, destino: Int) -> [Aresta]? {
        guard origem != destino else { return nil }
        var caminho: [Aresta] = []
        var v = destino
        var guarda = 0
        while v != origem {
            guard let eid = pred[v], guarda <= grafo.V else { return nil }
            let a = grafo.arestas[eid]
            caminho.append(a)
            v = a.origem
            guarda += 1
        }
        return caminho.reversed()
    }

    static func segundos(desde inicio: ContinuousClock.Instant) -> Double {
        let d = ContinuousClock.now - inicio
        let c = d.components
        return Double(c.seconds) + Double(c.attoseconds) * 1e-18
    }

    // MARK: Distâncias reais até o destino (para checar a heurística)

    /// Dijkstra reverso por tempo: menor tempo de cada nó até `destino`.
    public static func temposAte(_ destino: Int, em g: Grafo) -> [Double] {
        var dist = [Double](repeating: .infinity, count: g.V)
        var fila = FilaDePrioridade<ItemBusca>()
        dist[destino] = 0
        fila.inserir(ItemBusca(prioridade: 0, g: 0, no: destino))
        while let item = fila.removerMinimo() {
            let u = item.no
            if item.g > dist[u] { continue }
            for eid in g.adjacenciaReversa[u] {
                let a = g.arestas[eid]
                if a.bloqueada { continue }
                let nd = dist[u] + a.tempo
                if nd < dist[a.origem] {
                    dist[a.origem] = nd
                    fila.inserir(ItemBusca(prioridade: nd, g: nd, no: a.origem))
                }
            }
        }
        return dist
    }
}

// MARK: - Admissibilidade da heurística

public struct AnaliseHeuristica: Sendable {
    public struct Violacao: Hashable, Sendable {
        public let no: Int
        public let estimativa: Double
        public let real: Double
    }
    public let velocidadeKmh: Double
    public let admissivel: Bool
    /// Nós em que h(n) > custo real até o destino, do pior para o melhor.
    public let violacoes: [Violacao]
}

extension Busca {
    /// Compara h(n) com o tempo real mínimo até o destino em todos os nós.
    public static func analisarHeuristica(_ g: Grafo, destino: Int, velocidadeKmh: Double) -> AnaliseHeuristica {
        let reais = temposAte(destino, em: g)
        let alvo = g.nos[destino].coordenada
        var v: [AnaliseHeuristica.Violacao] = []
        for n in g.nos where reais[n.id].isFinite {
            let h = n.coordenada.distanciaKm(ate: alvo) / velocidadeKmh * 60
            if h > reais[n.id] + 1e-6 {
                v.append(.init(no: n.id, estimativa: h, real: reais[n.id]))
            }
        }
        v.sort { ($0.estimativa - $0.real) > ($1.estimativa - $1.real) }
        return AnaliseHeuristica(velocidadeKmh: velocidadeKmh, admissivel: v.isEmpty, violacoes: v)
    }
}
