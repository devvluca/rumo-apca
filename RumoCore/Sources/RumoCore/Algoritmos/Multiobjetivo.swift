import Foundation

// MARK: - Preferências do usuário (α, β, γ)

public struct Preferencias: Hashable, Sendable, Codable {
    /// Peso do tempo.
    public var alfa: Double
    /// Peso do custo.
    public var beta: Double
    /// Peso do CO₂.
    public var gama: Double

    public init(alfa: Double, beta: Double, gama: Double) {
        self.alfa = alfa
        self.beta = beta
        self.gama = gama
    }

    /// Pesos padrão do projeto (Etapa 2, seção 4.4).
    public static let projeto = Preferencias(alfa: 0.5, beta: 0.3, gama: 0.2)
    public static let rapido = Preferencias(alfa: 0.8, beta: 0.1, gama: 0.1)
    public static let economico = Preferencias(alfa: 0.2, beta: 0.7, gama: 0.1)
    public static let sustentavel = Preferencias(alfa: 0.2, beta: 0.1, gama: 0.7)

    /// Pesos com soma 1.
    public var normalizados: Preferencias {
        let s = alfa + beta + gama
        guard s > 0 else { return .projeto }
        return Preferencias(alfa: alfa / s, beta: beta / s, gama: gama / s)
    }

    public subscript(_ c: Criterio) -> Double {
        switch c {
        case .tempo: alfa
        case .custo: beta
        case .co2: gama
        }
    }
}

// MARK: - Pareto multicritério (rotulagem de Martins)

public struct ResultadoPareto: Sendable {
    /// Rotas não dominadas (fronteira de Pareto) da origem ao destino.
    public let rotas: [Rota]
    public let metricas: Metricas
    /// Busca interrompida pelo limite de rótulos.
    public let truncado: Bool
}

private struct Rotulo {
    let custos: Custos
    let no: Int
    let aresta: Int?
    let anterior: Int?
}

private struct ItemPareto: Comparable {
    let custos: Custos
    let rotulo: Int
    /// Ordem lexicográfica (tempo, custo, CO₂): um rótulo retirado da fila
    /// nunca é dominado por um retirado depois — por isso pode virar permanente.
    static func < (a: ItemPareto, b: ItemPareto) -> Bool {
        if a.custos.tempo != b.custos.tempo { return a.custos.tempo < b.custos.tempo }
        if a.custos.custo != b.custos.custo { return a.custos.custo < b.custos.custo }
        if a.custos.co2 != b.custos.co2 { return a.custos.co2 < b.custos.co2 }
        return a.rotulo < b.rotulo
    }
}

extension Busca {

    /// Caminhos mínimos multicritério: devolve TODAS as rotas não dominadas
    /// em (tempo, custo, CO₂). Cada critério é somado ao longo da rota inteira,
    /// sem normalização por aresta — a escolha entre elas vem depois.
    public static func pareto(_ g: Grafo, de origem: Int, para destino: Int,
                              limiteRotulos: Int = 400_000) -> ResultadoPareto {
        let inicio = ContinuousClock.now
        var m = Metricas()
        var rotulos: [Rotulo] = [Rotulo(custos: .zero, no: origem, aresta: nil, anterior: nil)]
        var permanentes = [[Int]](repeating: [], count: g.V)
        var fila = FilaDePrioridade<ItemPareto>()
        fila.inserir(ItemPareto(custos: .zero, rotulo: 0))
        var truncado = false

        func dominado(_ c: Custos, em no: Int) -> Bool {
            for r in permanentes[no] where rotulos[r].custos.dominaOuIguala(c) { return true }
            return false
        }

        while let item = fila.removerMinimo() {
            let l = rotulos[item.rotulo]
            // poda pelo destino: se uma rota já encontrada domina este rótulo,
            // nenhuma extensão dele (custos ≥ 0) pode ser útil.
            if dominado(l.custos, em: l.no) || (l.no != destino && dominado(l.custos, em: destino)) {
                continue
            }
            permanentes[l.no].append(item.rotulo)
            m.nosExpandidos += 1
            if l.no == destino { continue }

            for eid in g.adjacencia[l.no] {
                let a = g.arestas[eid]
                if a.bloqueada { continue }
                m.relaxamentos += 1
                let c = l.custos + a.custos
                if dominado(c, em: a.destino) || dominado(c, em: destino) { continue }
                rotulos.append(Rotulo(custos: c, no: a.destino, aresta: eid, anterior: item.rotulo))
                m.atualizacoes += 1
                fila.inserir(ItemPareto(custos: c, rotulo: rotulos.count - 1))
            }
            if rotulos.count > limiteRotulos { truncado = true; break }
        }

        m.rotulos = rotulos.count
        m.insercoesFila = fila.insercoes
        m.remocoesFila = fila.remocoes
        m.maiorFila = fila.maiorTamanho
        m.duracaoSegundos = segundos(desde: inicio)

        let rotas: [Rota] = permanentes[destino].compactMap { idx in
            var arestas: [Aresta] = []
            var atual: Int? = idx
            while let i = atual, let e = rotulos[i].aresta {
                arestas.append(g.arestas[e])
                atual = rotulos[i].anterior
            }
            return Rota(arestas: arestas.reversed(), grafo: g)
        }
        return ResultadoPareto(rotas: rotas, metricas: m, truncado: truncado)
    }
}

// MARK: - Escolha da rota recomendada

public enum MetodoEscolha: String, CaseIterable, Sendable, Codable, Identifiable {
    /// Soma ponderada sobre os TOTAIS da rota, normalizados entre as rotas candidatas.
    case somaPonderada
    /// Tchebycheff aumentado: minimiza o pior critério ponderado. Também alcança
    /// rotas equilibradas em regiões não convexas da fronteira, que a soma
    /// ponderada nunca escolhe.
    case tchebycheff

    public var id: String { rawValue }
    public var nome: String {
        switch self {
        case .somaPonderada: "Soma ponderada"
        case .tchebycheff: "Tchebycheff"
        }
    }
}

public struct RotaAvaliada: Identifiable, Hashable, Sendable {
    public let rota: Rota
    /// Critérios normalizados 0…1 dentro do conjunto (0 = melhor).
    public let normalizado: Custos
    public let pontuacao: Double
    public var id: String { rota.id }
}

public enum Escolha {
    /// Ordena as rotas da melhor para a pior segundo as preferências.
    public static func classificar(_ rotas: [Rota], pesos: Preferencias,
                                   metodo: MetodoEscolha = .somaPonderada) -> [RotaAvaliada] {
        guard !rotas.isEmpty else { return [] }
        let p = pesos.normalizados
        func faixa(_ c: Criterio) -> (Double, Double) {
            let v = rotas.map { $0.custos[c] }
            return (v.min()!, v.max()!)
        }
        let (tMin, tMax) = faixa(.tempo)
        let (cMin, cMax) = faixa(.custo)
        let (eMin, eMax) = faixa(.co2)
        /// Distância ao ideal, 0…1 (Tchebycheff).
        func minMax(_ v: Double, _ lo: Double, _ hi: Double) -> Double { hi - lo < 1e-9 ? 0 : (v - lo) / (hi - lo) }
        /// Proporção do pior valor do conjunto, 0…1 (soma ponderada). Preserva as
        /// razões entre rotas: "2× mais caro" pesa como 2×, e não vira 0 ou 1
        /// como no mín-máx — que, com só duas rotas, empata em α = 0,5.
        func razao(_ v: Double, _ hi: Double) -> Double { hi < 1e-9 ? 0 : v / hi }

        return rotas.map { r in
            let nc: Custos
            let pontuacao: Double
            switch metodo {
            case .somaPonderada:
                nc = Custos(tempo: razao(r.custos.tempo, tMax),
                            custo: razao(r.custos.custo, cMax),
                            co2: razao(r.custos.co2, eMax))
                pontuacao = p.alfa * nc.tempo + p.beta * nc.custo + p.gama * nc.co2
            case .tchebycheff:
                nc = Custos(tempo: minMax(r.custos.tempo, tMin, tMax),
                            custo: minMax(r.custos.custo, cMin, cMax),
                            co2: minMax(r.custos.co2, eMin, eMax))
                let soma = p.alfa * nc.tempo + p.beta * nc.custo + p.gama * nc.co2
                pontuacao = max(p.alfa * nc.tempo, p.beta * nc.custo, p.gama * nc.co2) + 0.01 * soma
            }
            return RotaAvaliada(rota: r, normalizado: nc, pontuacao: pontuacao)
        }
        .sorted { $0.pontuacao != $1.pontuacao ? $0.pontuacao < $1.pontuacao : $0.rota.custos.tempo < $1.rota.custos.tempo }
    }

    /// Reduz a fronteira para exibição: uma rota por "assinatura" (mesmos modais
    /// e linhas), descartando variações quase idênticas; depois escolhe rotas
    /// bem espalhadas pela fronteira (extremos de cada critério + amostragem
    /// do ponto mais distante), garantindo as `obrigatorias` (ex.: a recomendada).
    public static func paraExibicao(_ rotas: [Rota], maximo: Int = 7, obrigatorias: [Rota] = []) -> [Rota] {
        var melhorPorAssinatura: [String: Rota] = [:]
        for r in rotas {
            if let atual = melhorPorAssinatura[r.assinatura] {
                // fica com a mais rápida; empate → mais barata
                if (r.custos.tempo, r.custos.custo) < (atual.custos.tempo, atual.custos.custo) {
                    melhorPorAssinatura[r.assinatura] = r
                }
            } else {
                melhorPorAssinatura[r.assinatura] = r
            }
        }
        for r in obrigatorias { melhorPorAssinatura[r.assinatura] = r }
        let fixas = Set(obrigatorias.map(\.id))
        var lista = Array(melhorPorAssinatura.values)
        // remove as que ficaram dominadas após a deduplicação
        lista = lista.filter { r in fixas.contains(r.id) || !lista.contains { $0.custos.domina(r.custos) } }
        guard let maisRapida = lista.map(\.custos.tempo).min() else { return [] }
        lista = lista.filter { fixas.contains($0.id) || $0.custos.tempo <= maisRapida * 3 + 20 }
        lista.sort { $0.custos.tempo < $1.custos.tempo }
        if lista.count <= maximo { return lista }

        // coordenadas normalizadas (0…1) de cada rota no espaço dos critérios
        var lo = Custos(tempo: .infinity, custo: .infinity, co2: .infinity)
        var hi = Custos(tempo: -.infinity, custo: -.infinity, co2: -.infinity)
        for r in lista {
            for c in Criterio.allCases {
                switch c {
                case .tempo: lo.tempo = min(lo.tempo, r.custos.tempo); hi.tempo = max(hi.tempo, r.custos.tempo)
                case .custo: lo.custo = min(lo.custo, r.custos.custo); hi.custo = max(hi.custo, r.custos.custo)
                case .co2: lo.co2 = min(lo.co2, r.custos.co2); hi.co2 = max(hi.co2, r.custos.co2)
                }
            }
        }
        func n(_ r: Rota, _ c: Criterio) -> Double {
            let d = hi[c] - lo[c]
            return d < 1e-9 ? 0 : (r.custos[c] - lo[c]) / d
        }
        func distancia(_ a: Rota, _ b: Rota) -> Double {
            Criterio.allCases.reduce(0) { $0 + pow(n(a, $1) - n(b, $1), 2) }.squareRoot()
        }

        var escolhidas = lista.filter { fixas.contains($0.id) }
        for c in Criterio.allCases {
            if let r = lista.min(by: { $0.custos[c] < $1.custos[c] }), !escolhidas.contains(r) {
                escolhidas.append(r)
            }
        }
        while escolhidas.count < maximo {
            let candidatas = lista.filter { !escolhidas.contains($0) }
            guard let proxima = candidatas.max(by: { a, b in
                escolhidas.map { distancia(a, $0) }.min()! < escolhidas.map { distancia(b, $0) }.min()!
            }) else { break }
            escolhidas.append(proxima)
        }
        return escolhidas.sorted { $0.custos.tempo < $1.custos.tempo }
    }
}
