import SwiftUI
import RumoCore

// MARK: - Cores e ícones por modal

extension Modal {
    var cor: Color {
        switch self {
        case .caminhada: Color(.systemGray)
        case .bicicleta: Color(red: 0.20, green: 0.74, blue: 0.40)
        case .onibus: Color(red: 0.04, green: 0.48, blue: 1.00)
        case .brt: Color(red: 0.37, green: 0.33, blue: 0.92)
        case .metro: Color(red: 1.00, green: 0.42, blue: 0.10)
        case .aplicativo: Color(.label)
        case .transbordo: Color(.systemGray2)
        }
    }

    var icone: String {
        switch self {
        case .caminhada: "figure.walk"
        case .bicicleta: "bicycle"
        case .onibus: "bus.fill"
        case .brt: "bus.doubledecker.fill"
        case .metro: "tram.fill"
        case .aplicativo: "car.fill"
        case .transbordo: "arrow.triangle.swap"
        }
    }
}

enum Tema {
    /// Cor de cada linha (metrô diferencia Centro e Sul, como na sinalização).
    static func cor(linha: String?, modal: Modal) -> Color {
        guard let linha else { return modal.cor }
        if linha.contains("Linha Centro") { return Color(red: 0.90, green: 0.16, blue: 0.24) }
        if linha.contains("Linha Sul") { return Color(red: 1.00, green: 0.55, blue: 0.00) }
        return modal.cor
    }

    static func codigo(linha: String?) -> String? {
        guard let linha else { return nil }
        return RedeRMR.codigos[linha]
    }

    static let gradienteMarca = LinearGradient(
        colors: [Color(red: 0.02, green: 0.55, blue: 0.42), Color(red: 0.05, green: 0.36, blue: 0.62)],
        startPoint: .topLeading, endPoint: .bottomTrailing)
}

// MARK: - Formatação

enum Formato {
    static func minutos(_ m: Double) -> String {
        let total = Int(m.rounded())
        if total < 60 { return "\(total) min" }
        let h = total / 60, r = total % 60
        return r == 0 ? "\(h) h" : "\(h) h \(r)"
    }

    static func minutosCurto(_ m: Double) -> String { "\(max(1, Int(m.rounded())))" }

    static func reais(_ v: Double) -> String {
        v.formatted(.currency(code: "BRL").locale(Locale(identifier: "pt_BR")))
    }

    static func co2(_ g: Double) -> String {
        g >= 1000
            ? (g / 1000).formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "pt_BR"))) + " kg"
            : "\(Int(g.rounded())) g"
    }

    static func numero(_ v: Double, casas: Int = 1) -> String {
        v.formatted(.number.precision(.fractionLength(casas)).locale(Locale(identifier: "pt_BR")))
    }

    static func hora(_ d: Date) -> String {
        d.formatted(.dateTime.hour(.twoDigits(amPM: .omitted)).minute(.twoDigits))
    }

    static func duracao(segundos s: Double) -> String {
        if s < 0.001 { return numero(s * 1_000_000, casas: 0) + " µs" }
        return numero(s * 1000, casas: 2) + " ms"
    }
}

// MARK: - Componentes

/// Chip de um trecho: ícone do modal + código da linha ou minutos a pé.
struct ChipTrecho: View {
    let trecho: Trecho

    var body: some View {
        let cor = Tema.cor(linha: trecho.linha, modal: trecho.modal)
        HStack(spacing: 3) {
            Image(systemName: trecho.modal.icone)
                .font(.system(size: 11, weight: .semibold))
            if trecho.modal == .caminhada {
                Text(Formato.minutosCurto(trecho.custos.tempo))
                    .font(.system(size: 11, weight: .semibold, design: .rounded))
            } else if let codigo = Tema.codigo(linha: trecho.linha) {
                Text(codigo)
                    .font(.system(size: 11, weight: .bold, design: .rounded))
            }
        }
        .foregroundStyle(trecho.modal == .caminhada ? Color.secondary : (trecho.modal == .aplicativo ? Color(.systemBackground) : .white))
        .padding(.horizontal, trecho.modal == .caminhada ? 2 : 7)
        .padding(.vertical, 4)
        .background {
            if trecho.modal != .caminhada {
                Capsule().fill(cor.gradient)
            }
        }
    }
}

/// Sequência de chips com separadores.
struct SequenciaTrechos: View {
    let rota: Rota

    var body: some View {
        let trechos = rota.trechos.filter { $0.modal != .transbordo && !($0.modal == .caminhada && $0.custos.tempo < 1) }
        FlowLayout(spacing: 4, linhaEspacamento: 6) {
            ForEach(Array(trechos.enumerated()), id: \.element.id) { i, t in
                HStack(spacing: 4) {
                    ChipTrecho(trecho: t)
                    if i < trechos.count - 1 {
                        Image(systemName: "chevron.compact.right")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(.tertiary)
                    }
                }
            }
        }
    }
}

/// Selo de destaque ("Recomendada", "Mais rápida"...).
struct Selo: View {
    let texto: String
    let icone: String
    var cor: Color = .accentColor

    var body: some View {
        Label(texto, systemImage: icone)
            .font(.system(size: 11, weight: .semibold))
            .labelStyle(.titleAndIcon)
            .foregroundStyle(cor)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(cor.opacity(0.14), in: Capsule())
    }
}

/// Métrica grande com legenda pequena.
struct Metrica: View {
    let valor: String
    let legenda: String
    var icone: String? = nil
    var cor: Color = .primary

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 4) {
                if let icone {
                    Image(systemName: icone).font(.caption.weight(.semibold)).foregroundStyle(cor)
                }
                Text(legenda).font(.caption).foregroundStyle(.secondary)
            }
            Text(valor)
                .font(.system(.title3, design: .rounded).weight(.semibold))
                .monospacedDigit()
                .contentTransition(.numericText())
        }
    }
}

/// Cartão com fundo sutil — usado no Laboratório e no Projeto.
struct Cartao<Conteudo: View>: View {
    var titulo: String? = nil
    var icone: String? = nil
    @ViewBuilder var conteudo: Conteudo

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let titulo {
                Label(titulo, systemImage: icone ?? "circle")
                    .font(.headline)
                    .labelStyle(.titleAndIcon)
            }
            conteudo
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 26, style: .continuous))
    }
}

// MARK: - Layout que quebra linha (chips)

struct FlowLayout: Layout {
    var spacing: CGFloat = 6
    var linhaEspacamento: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let largura = proposal.width ?? .infinity
        var x: CGFloat = 0, y: CGFloat = 0, alturaLinha: CGFloat = 0, maxX: CGFloat = 0
        for s in subviews {
            let t = s.sizeThatFits(.unspecified)
            if x > 0 && x + t.width > largura {
                y += alturaLinha + linhaEspacamento
                x = 0
                alturaLinha = 0
            }
            x += t.width + spacing
            maxX = max(maxX, x - spacing)
            alturaLinha = max(alturaLinha, t.height)
        }
        return CGSize(width: maxX, height: y + alturaLinha)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX, y = bounds.minY, alturaLinha: CGFloat = 0
        for s in subviews {
            let t = s.sizeThatFits(.unspecified)
            if x > bounds.minX && x + t.width > bounds.maxX {
                y += alturaLinha + linhaEspacamento
                x = bounds.minX
                alturaLinha = 0
            }
            s.place(at: CGPoint(x: x, y: y + (alturaLinha > 0 ? 0 : 0)), anchor: .topLeading, proposal: .unspecified)
            x += t.width + spacing
            alturaLinha = max(alturaLinha, t.height)
        }
    }
}
