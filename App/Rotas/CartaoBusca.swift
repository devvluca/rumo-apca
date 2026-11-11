import SwiftUI
import RumoCore

enum CampoBusca: String, Identifiable {
    case origem, destino
    var id: String { rawValue }
}

/// Origem → destino num cartão de vidro, com botão de inverter.
struct CartaoBusca: View {
    @Environment(Planejador.self) private var planejador
    @Binding var buscando: CampoBusca?
    @Namespace private var vidro

    var body: some View {
        GlassEffectContainer(spacing: 10) {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 0) {
                    linha(.origem, nome: planejador.origem.nome, municipio: planejador.origem.municipio)
                    HStack(spacing: 0) {
                        VStack(spacing: 3) {
                            ForEach(0..<3) { _ in Circle().fill(.tertiary).frame(width: 2.5, height: 2.5) }
                        }
                        .frame(width: 20)
                        Rectangle().fill(.separator).frame(height: 0.5).padding(.leading, 10)
                    }
                    .frame(height: 10)
                    linha(.destino, nome: planejador.destino.nome, municipio: planejador.destino.municipio)
                }
                .padding(.vertical, 10)
                .padding(.horizontal, 14)
                .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 26, style: .continuous))
                .glassEffectID("busca", in: vidro)

                Button {
                    withAnimation(.smooth) { planejador.inverter() }
                } label: {
                    Image(systemName: "arrow.up.arrow.down")
                        .font(.system(size: 17, weight: .semibold))
                        .frame(width: 48, height: 48)
                }
                .buttonStyle(.glass)
                .buttonBorderShape(.circle)
                .glassEffectID("inverter", in: vidro)
                .accessibilityLabel("Inverter origem e destino")
            }
        }
    }

    private func linha(_ campo: CampoBusca, nome: String, municipio: String?) -> some View {
        Button { buscando = campo } label: {
            HStack(spacing: 10) {
                Group {
                    if campo == .origem {
                        Circle().fill(Color.accentColor).frame(width: 10, height: 10)
                            .overlay(Circle().stroke(.white, lineWidth: 2))
                    } else {
                        Image(systemName: "mappin")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(Color(red: 0.92, green: 0.2, blue: 0.24))
                    }
                }
                .frame(width: 20)
                VStack(alignment: .leading, spacing: 0) {
                    Text([campo == .origem ? "De" : "Para", municipio].compactMap { $0 }.joined(separator: " · "))
                        .font(.caption2.weight(.medium))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                    Text(nome)
                        .font(.body.weight(.semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                }
                Spacer(minLength: 0)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(campo == .origem ? "Origem" : "Destino"): \(nome)")
    }
}

/// Chips de horário, condições e prioridade.
struct BarraChips: View {
    @Environment(Planejador.self) private var planejador
    @Binding var mostrandoPrioridade: Bool
    @Binding var mostrandoCenario: Bool

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            GlassEffectContainer(spacing: 8) {
                HStack(spacing: 8) {
                    chip(icone: planejador.faixa == .pico ? "clock.badge.exclamationmark.fill" : "clock.fill",
                         texto: (planejador.usarHorarioAtual ? "Agora" : Formato.hora(planejador.partida))
                             + (planejador.faixa == .pico ? " · Pico" : ""),
                         destaque: planejador.faixa == .pico ? .orange : nil) {
                        mostrandoCenario = true
                    }
                    chip(icone: "slider.horizontal.3", texto: planejador.nomePreferencia, destaque: nil) {
                        mostrandoPrioridade = true
                    }
                    chip(icone: planejador.chuvaForte ? "cloud.heavyrain.fill" : "cloud.sun.fill",
                         texto: planejador.chuvaForte ? "Chuva forte" : nil,
                         destaque: planejador.chuvaForte ? .blue : nil) {
                        mostrandoCenario = true
                    }
                    if !planejador.segmentosInterditados.isEmpty || !planejador.arestasInterditadas.isEmpty {
                        let n = planejador.segmentosInterditados.count + (planejador.arestasInterditadas.isEmpty ? 0 : 1)
                        chip(icone: "exclamationmark.triangle.fill",
                             texto: "\(n) \(n == 1 ? "interdição" : "interdições")",
                             destaque: .red) {
                            mostrandoCenario = true
                        }
                    }
                }
                .padding(.horizontal, 2)
            }
        }
        .scrollClipDisabled()
    }

    private func chip(icone: String, texto: String?, destaque: Color?, acao: @escaping () -> Void) -> some View {
        Button(action: acao) {
            HStack(spacing: 6) {
                Image(systemName: icone)
                    .symbolRenderingMode(.hierarchical)
                    .foregroundStyle(destaque ?? .primary)
                if let texto {
                    Text(texto)
                        .font(.subheadline.weight(.medium))
                }
            }
            .padding(.horizontal, texto == nil ? 0 : 4)
        }
        .buttonStyle(.glass)
        .tint(destaque)
    }
}
