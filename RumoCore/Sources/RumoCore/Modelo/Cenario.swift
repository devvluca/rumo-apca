import Foundation

/// Faixa horária — o projeto (Etapa 2, Quadro 1) prevê pesos diferenciados
/// para pico e fora de pico nas arestas de vias e ônibus.
public enum FaixaHoraria: String, CaseIterable, Sendable, Codable, Identifiable {
    case foraDePico
    case pico
    public var id: String { rawValue }

    public var nome: String {
        switch self {
        case .foraDePico: "Fora de pico"
        case .pico: "Horário de pico"
        }
    }

    /// Dias úteis, 6h–9h e 17h–19h30.
    public static func para(_ data: Date, calendario: Calendar = .current) -> FaixaHoraria {
        let c = calendario.dateComponents([.weekday, .hour, .minute], from: data)
        let diaUtil = (2...6).contains(c.weekday ?? 2)
        let minutos = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        let manha = (6 * 60)..<(9 * 60)
        let tarde = (17 * 60)..<(19 * 60 + 30)
        return diaUtil && (manha.contains(minutos) || tarde.contains(minutos)) ? .pico : .foraDePico
    }
}

/// Condições que alteram os pesos do grafo antes da busca
/// (grafo estático por faixa horária + interdições).
public struct Cenario: Hashable, Sendable {
    public var faixa: FaixaHoraria
    /// Chuva forte: vias mais lentas, caminhada mais lenta, bicicleta indisponível.
    public var chuvaForte: Bool
    /// Trechos viários interditados (ex.: alagamento).
    public var segmentosInterditados: Set<String>
    /// Arestas específicas interditadas.
    public var arestasInterditadas: Set<Int>

    public init(faixa: FaixaHoraria = .foraDePico, chuvaForte: Bool = false,
                segmentosInterditados: Set<String> = [], arestasInterditadas: Set<Int> = []) {
        self.faixa = faixa
        self.chuvaForte = chuvaForte
        self.segmentosInterditados = segmentosInterditados
        self.arestasInterditadas = arestasInterditadas
    }

    public static let padrao = Cenario()

    public var temInterdicao: Bool { !segmentosInterditados.isEmpty || !arestasInterditadas.isEmpty }

    func fatorTempo(para a: Aresta) -> Double {
        var f = 1.0
        let viario = a.modal == .onibus || a.modal == .aplicativo || a.modal == .brt
        let emMovimento = a.tipo == .viagem || a.tipo == .direta
        if faixa == .pico && emMovimento {
            switch a.modal {
            case .onibus: f *= 1.40
            case .aplicativo: f *= 1.45
            case .brt: f *= 1.15 // faixa exclusiva amortece o pico
            default: break
            }
        }
        if chuvaForte {
            if viario && emMovimento { f *= 1.25 }
            if a.modal == .caminhada { f *= 1.30 }
        }
        return f
    }

    func bloqueia(_ a: Aresta) -> Bool {
        if arestasInterditadas.contains(a.id) { return true }
        if let s = a.segmento, segmentosInterditados.contains(s) { return true }
        if chuvaForte && a.modal == .bicicleta { return true }
        return false
    }
}
