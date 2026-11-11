import Foundation

// MARK: - Coordenada

/// Ponto geográfico (graus decimais).
public struct Coordenada: Hashable, Sendable, Codable {
    public var latitude: Double
    public var longitude: Double

    public init(_ latitude: Double, _ longitude: Double) {
        self.latitude = latitude
        self.longitude = longitude
    }

    /// Distância em linha reta (km) pela fórmula equirretangular —
    /// a mesma usada na heurística do A* da Etapa 2 do projeto.
    public func distanciaKm(ate outra: Coordenada) -> Double {
        let latMedia = (latitude + outra.latitude) / 2 * .pi / 180
        let dx = (outra.longitude - longitude) * 111.320 * cos(latMedia)
        let dy = (outra.latitude - latitude) * 110.574
        return (dx * dx + dy * dy).squareRoot()
    }
}

// MARK: - Modal

public enum Modal: String, CaseIterable, Sendable, Codable, Hashable {
    case caminhada
    case bicicleta
    case onibus
    case brt
    case metro
    case aplicativo
    case transbordo

    public var nome: String {
        switch self {
        case .caminhada: "A pé"
        case .bicicleta: "Bicicleta"
        case .onibus: "Ônibus"
        case .brt: "BRT"
        case .metro: "Metrô"
        case .aplicativo: "Aplicativo"
        case .transbordo: "Transbordo"
        }
    }

    /// Modais em que o passageiro embarca num veículo do sistema público.
    public var ehTransportePublico: Bool {
        self == .onibus || self == .brt || self == .metro
    }
}

// MARK: - Nó

public enum TipoNo: String, Sendable, Codable {
    /// Ponto de interesse selecionável como origem/destino.
    case local
    /// Parada de ônibus de rua.
    case parada
    /// Estação de metrô ou BRT.
    case estacao
    /// Terminal (integrado ou não).
    case terminal
    /// Estação de bicicleta compartilhada.
    case bicicletario
    /// Nó interno "linha @ parada": representa estar DENTRO de uma linha
    /// naquela parada. Permite cobrar tarifa só no embarque e modelar
    /// transbordos integrados sem nova tarifa.
    case plataforma
}

public struct No: Identifiable, Hashable, Sendable {
    public let id: Int
    public let chave: String
    public let nome: String
    public let tipo: TipoNo
    public let coordenada: Coordenada
    /// Para nós `.plataforma`: nome da linha.
    public let linha: String?
    /// Para nós `.plataforma`: id do nó de rua correspondente.
    public let noDeRua: Int?
    public let municipio: String?
    /// Terminal com integração tarifária (SEI).
    public let integrado: Bool

    public var selecionavel: Bool { tipo != .plataforma }
}

// MARK: - Aresta

public enum TipoAresta: String, Sendable, Codable {
    /// Deslocamento dentro de um veículo entre duas paradas consecutivas.
    case viagem
    /// Da rua para dentro da linha: espera + tarifa.
    case embarque
    /// De dentro da linha para a rua.
    case desembarque
    /// Troca de linha dentro de terminal integrado (sem nova tarifa).
    case transbordo
    /// Trecho a pé.
    case caminhada
    /// Ligação direta porta a porta (aplicativo) ou trecho simples
    /// (grafo da Etapa 2, onde cada aresta é um trecho completo).
    case direta
}

public struct Aresta: Identifiable, Hashable, Sendable {
    public let id: Int
    public let origem: Int
    public let destino: Int
    public let modal: Modal
    public let tipo: TipoAresta
    /// Minutos.
    public var tempo: Double
    /// Reais.
    public var custo: Double
    /// Gramas de CO₂ por passageiro.
    public var co2: Double
    public let distanciaKm: Double
    public let linha: String?
    /// Trecho viário (para simular interdições, ex.: alagamento).
    public let segmento: String?
    /// Interditada pelo cenário atual (ignorada pelos algoritmos).
    public var bloqueada: Bool = false

    public var custos: Custos { Custos(tempo: tempo, custo: custo, co2: co2) }
}

// MARK: - Vetor de custos

public struct Custos: Hashable, Sendable, Codable {
    public var tempo: Double
    public var custo: Double
    public var co2: Double

    public init(tempo: Double = 0, custo: Double = 0, co2: Double = 0) {
        self.tempo = tempo
        self.custo = custo
        self.co2 = co2
    }

    public static let zero = Custos()

    public static func + (a: Custos, b: Custos) -> Custos {
        Custos(tempo: a.tempo + b.tempo, custo: a.custo + b.custo, co2: a.co2 + b.co2)
    }

    public static func += (a: inout Custos, b: Custos) { a = a + b }

    /// `self` domina (fracamente) `outro`: não é pior em nenhum critério.
    /// Inclui igualdade — usado para descartar rótulos repetidos.
    public func dominaOuIguala(_ outro: Custos) -> Bool {
        let eps = 1e-9
        return tempo <= outro.tempo + eps && custo <= outro.custo + eps && co2 <= outro.co2 + eps
    }

    /// Dominância de Pareto estrita.
    public func domina(_ outro: Custos) -> Bool {
        dominaOuIguala(outro) && self != outro
    }

    public subscript(_ c: Criterio) -> Double {
        switch c {
        case .tempo: tempo
        case .custo: custo
        case .co2: co2
        }
    }
}

public enum Criterio: String, CaseIterable, Sendable, Codable, Identifiable {
    case tempo, custo, co2
    public var id: String { rawValue }

    public var nome: String {
        switch self {
        case .tempo: "Tempo"
        case .custo: "Custo"
        case .co2: "CO₂"
        }
    }

    public var unidade: String {
        switch self {
        case .tempo: "min"
        case .custo: "R$"
        case .co2: "g"
        }
    }
}

// MARK: - Grafo

/// Grafo direcionado e ponderado G = (V, E), representado por lista de adjacência.
public struct Grafo: Sendable {
    public let nome: String
    public let descricao: String
    public let nos: [No]
    public private(set) var arestas: [Aresta]
    /// adjacencia[v] = índices das arestas que saem de v.
    public let adjacencia: [[Int]]
    /// adjacenciaReversa[v] = índices das arestas que chegam em v.
    public let adjacenciaReversa: [[Int]]
    private let indicePorChave: [String: Int]

    public var V: Int { nos.count }
    public var E: Int { arestas.count }

    public init(nome: String, descricao: String = "", nos: [No], arestas: [Aresta]) {
        self.nome = nome
        self.descricao = descricao
        self.nos = nos
        self.arestas = arestas
        var adj = Array(repeating: [Int](), count: nos.count)
        var rev = Array(repeating: [Int](), count: nos.count)
        for a in arestas {
            adj[a.origem].append(a.id)
            rev[a.destino].append(a.id)
        }
        self.adjacencia = adj
        self.adjacenciaReversa = rev
        var idx = [String: Int]()
        for n in nos { idx[n.chave] = n.id }
        self.indicePorChave = idx
    }

    public func no(_ chave: String) -> No? {
        indicePorChave[chave].map { nos[$0] }
    }

    public func id(_ chave: String) -> Int? { indicePorChave[chave] }

    /// Nós que podem ser escolhidos como origem/destino.
    public var locais: [No] {
        let l = nos.filter { $0.tipo == .local }
        return l.isEmpty ? nos.filter(\.selecionavel) : l
    }

    /// Maior velocidade média (km/h) em linha reta entre as pontas de
    /// qualquer aresta do grafo. Dividir a distância em linha reta até o
    /// destino por essa velocidade nunca superestima o tempo real restante,
    /// o que torna a heurística do A* admissível (e consistente).
    public var velocidadeMaximaKmh: Double {
        var v = 0.0
        for a in arestas where a.tempo > 0.001 && !a.bloqueada {
            let d = nos[a.origem].coordenada.distanciaKm(ate: nos[a.destino].coordenada)
            v = max(v, d / a.tempo * 60)
        }
        return max(v, 1)
    }

    /// Cópia do grafo com as arestas ajustadas pelo cenário.
    public func aplicando(_ cenario: Cenario) -> Grafo {
        var novas = arestas
        for i in novas.indices {
            var a = novas[i]
            let fator = cenario.fatorTempo(para: a)
            a.tempo *= fator
            if a.modal == .aplicativo && cenario.faixa == .pico {
                // tarifa dinâmica aproximada no pico
                a.custo *= 1.25
            }
            a.bloqueada = cenario.bloqueia(a)
            novas[i] = a
        }
        return Grafo(nome: nome, descricao: descricao, nos: nos, arestas: novas)
    }
}
