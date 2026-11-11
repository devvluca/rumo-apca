import Foundation

/// Um trecho contínuo da viagem num mesmo modal (ex.: "Metrô Linha Sul, 6 estações").
public struct Trecho: Identifiable, Hashable, Sendable {
    public let id: Int
    public let modal: Modal
    public let linha: String?
    public let origem: No
    public let destino: No
    public let arestas: [Aresta]
    /// Paradas intermediárias percorridas (para desenhar no mapa e listar).
    public let pontos: [No]
    public let custos: Custos
    /// Parte do tempo gasta esperando o veículo (incluída em `custos.tempo`).
    public let espera: Double
    public let distanciaKm: Double

    public var paradas: Int { max(0, pontos.count - 1) }
}

/// Caminho da origem ao destino com o total de cada critério.
public struct Rota: Identifiable, Hashable, Sendable {
    public let id: String
    public let arestas: [Aresta]
    public let custos: Custos
    public let trechos: [Trecho]
    public let origem: No
    public let destino: No

    public init?(arestas: [Aresta], grafo: Grafo) {
        guard let primeira = arestas.first, let ultima = arestas.last else { return nil }
        self.arestas = arestas
        self.id = arestas.map { String($0.id) }.joined(separator: "-")
        self.custos = arestas.reduce(.zero) { $0 + $1.custos }
        self.origem = grafo.nos[primeira.origem]
        self.destino = grafo.nos[ultima.destino]
        self.trechos = Rota.agrupar(arestas, grafo: grafo)
    }

    /// Sequência de modais dos trechos (sem transbordos internos).
    public var modais: [Modal] {
        trechos.map(\.modal).filter { $0 != .transbordo }
    }

    /// Número de transbordos = embarques em veículos − 1.
    public var transbordos: Int {
        max(0, trechos.filter { $0.modal.ehTransportePublico }.count - 1)
    }

    /// Identifica rotas "iguais" para o usuário (mesmos modais e linhas).
    public var assinatura: String {
        trechos.filter { $0.modal != .transbordo && !($0.modal == .caminhada && $0.custos.tempo < 0.5) }
            .map { "\($0.modal.rawValue):\($0.linha ?? "")" }
            .joined(separator: ">")
    }

    public var resumo: String {
        modais.map(\.nome).joined(separator: " → ")
    }

    public var distanciaKm: Double { trechos.reduce(0) { $0 + $1.distanciaKm } }

    // MARK: agrupamento de arestas em trechos

    static func agrupar(_ arestas: [Aresta], grafo: Grafo) -> [Trecho] {
        var trechos: [Trecho] = []
        var atual: [Aresta] = []
        var espera = 0.0

        func ruaDe(_ id: Int) -> No {
            let n = grafo.nos[id]
            if let r = n.noDeRua { return grafo.nos[r] }
            return n
        }

        func fechar() {
            guard let p = atual.first, let u = atual.last else { return }
            let modal = p.modal
            var pontos = [ruaDe(p.origem)]
            for a in atual { pontos.append(ruaDe(a.destino)) }
            // remove repetições consecutivas (embarque/desembarque no mesmo ponto)
            var dedup: [No] = []
            for n in pontos where dedup.last?.id != n.id { dedup.append(n) }
            let custos = atual.reduce(Custos.zero) { $0 + $1.custos }
            trechos.append(Trecho(
                id: trechos.count,
                modal: modal,
                linha: p.linha ?? u.linha,
                origem: ruaDe(p.origem),
                destino: ruaDe(u.destino),
                arestas: atual,
                pontos: dedup,
                custos: custos,
                espera: espera,
                distanciaKm: atual.reduce(0) { $0 + $1.distanciaKm }
            ))
            atual = []
            espera = 0
        }

        for a in arestas {
            switch a.tipo {
            case .embarque:
                fechar()
                atual = [a]
                espera = a.tempo
            case .viagem:
                if let ultimo = atual.last, ultimo.linha != nil, ultimo.linha == a.linha {
                    atual.append(a)
                } else if let ultimo = atual.last, ultimo.modal == a.modal,
                          a.modal == .caminhada || a.modal == .bicicleta {
                    atual.append(a)
                } else {
                    fechar()
                    atual = [a]
                }
            case .desembarque:
                atual.append(a)
                fechar()
            case .transbordo:
                fechar()
                atual = [a]
                fechar()
            case .caminhada:
                if let ultimo = atual.last, ultimo.modal == .caminhada {
                    atual.append(a)
                } else {
                    fechar()
                    atual = [a]
                }
            case .direta:
                fechar()
                atual = [a]
                fechar()
            }
        }
        fechar()
        // Desembarques de tempo zero viram trechos vazios; descarta-os.
        return trechos.enumerated().compactMap { i, t in
            if t.arestas.allSatisfy({ $0.tipo == .desembarque }) { return nil }
            return Trecho(id: i, modal: t.modal, linha: t.linha, origem: t.origem, destino: t.destino,
                          arestas: t.arestas, pontos: t.pontos, custos: t.custos,
                          espera: t.espera, distanciaKm: t.distanciaKm)
        }
    }
}
