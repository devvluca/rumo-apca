import SwiftUI
import RumoCore

struct ListaRotasView: View {
    @Environment(Planejador.self) private var planejador
    let abrir: (String) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            cabecalho
                .padding(.horizontal, 20)
                .padding(.bottom, 10)

            if let aviso = planejador.aviso {
                ContentUnavailableView(aviso, systemImage: "point.topleft.down.to.point.bottomright.curvepath",
                                       description: Text("Ajuste as condições ou remova interdições."))
                    .padding(.top, 20)
            } else {
                ScrollView {
                    LazyVStack(spacing: 10) {
                        ForEach(planejador.exibidas) { av in
                            Button { abrir(av.id) } label: {
                                CartaoRota(avaliada: av)
                            }
                            .buttonStyle(CartaoPressionavel())
                        }
                        rodape
                    }
                    .padding(.horizontal, 12)
                    .padding(.bottom, 24)
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private var cabecalho: some View {
        HStack(alignment: .firstTextBaseline) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Rotas")
                    .font(.title2.weight(.bold))
                Text("\(planejador.pareto?.rotas.count ?? 0) rotas na fronteira de Pareto · \(planejador.exibidas.count) em destaque")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .contentTransition(.numericText())
            }
            Spacer()
        }
    }

    private var rodape: some View {
        HStack(spacing: 6) {
            Image(systemName: "function")
            Text("Fronteira de Pareto em tempo, custo e CO₂ · calculada em \(Formato.numero(planejador.ultimoRecalculoMs, casas: 1)) ms")
        }
        .font(.caption2)
        .foregroundStyle(.secondary)
        .padding(.top, 6)
    }
}

struct CartaoPressionavel: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.975 : 1)
            .animation(.snappy(duration: 0.18), value: configuration.isPressed)
    }
}

struct CartaoRota: View {
    @Environment(Planejador.self) private var planejador
    let avaliada: RotaAvaliada

    private var rota: Rota { avaliada.rota }
    private var recomendada: Bool { avaliada.id == planejador.recomendada?.id }
    private var selecionada: Bool { avaliada.id == planejador.selecionada?.id }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            selos
            HStack(alignment: .firstTextBaseline) {
                Text(Formato.minutos(rota.custos.tempo))
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .monospacedDigit()
                Spacer()
                Text("chega \(Formato.hora(planejador.chegada(rota)))")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
            SequenciaTrechos(rota: rota)
            HStack(spacing: 14) {
                Label(Formato.reais(rota.custos.custo), systemImage: "creditcard")
                Label(Formato.co2(rota.custos.co2), systemImage: "leaf")
                if rota.transbordos > 0 {
                    Label("\(rota.transbordos)", systemImage: "arrow.triangle.swap")
                }
                Spacer(minLength: 0)
                comparacaoCO2
            }
            .font(.footnote.weight(.medium))
            .foregroundStyle(.secondary)
            .labelStyle(.titleAndIcon)
        }
        .padding(16)
        .background {
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(Color(.systemBackground).opacity(selecionada ? 0.92 : 0.62))
        }
        .overlay {
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .strokeBorder(selecionada ? Color.accentColor.opacity(0.85) : .clear, lineWidth: 2)
        }
        .contentShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var selos: some View {
        let lista = rotulos
        if !lista.isEmpty {
            HStack(spacing: 6) {
                ForEach(lista, id: \.0) { texto, icone, cor in
                    Selo(texto: texto, icone: icone, cor: cor)
                }
            }
        }
    }

    private var rotulos: [(String, String, Color)] {
        var r: [(String, String, Color)] = []
        if recomendada { r.append(("Recomendada", "checkmark.seal.fill", .accentColor)) }
        if avaliada.id == planejador.maisRapidaID { r.append(("Mais rápida", "hare.fill", .orange)) }
        if avaliada.id == planejador.maisBarataID { r.append(("Mais barata", "banknote.fill", .blue)) }
        if avaliada.id == planejador.menorCO2ID { r.append(("Menor CO₂", "leaf.fill", .green)) }
        return r
    }

    @ViewBuilder private var comparacaoCO2: some View {
        if let ref = planejador.co2Aplicativo, ref > 0, rota.modais != [.aplicativo] {
            let reducao = (1 - rota.custos.co2 / ref) * 100
            if reducao >= 5 {
                Text("−\(Int(reducao.rounded()))% CO₂")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.green)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(.green.opacity(0.14), in: Capsule())
            }
        }
    }
}
