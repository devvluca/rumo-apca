import SwiftUI

enum DetentePainel: CaseIterable {
    case compacto, medio, expandido

    func altura(total: CGFloat) -> CGFloat {
        switch self {
        case .compacto: 128
        case .medio: total * 0.47
        case .expandido: total * 0.86
        }
    }
}

/// Painel arrastável sobre o mapa, com três alturas (como no Apple Maps).
/// Não usa `.sheet` para conviver com a barra de abas.
struct PainelInferior<Conteudo: View>: View {
    @Binding var detente: DetentePainel
    let alturaDisponivel: CGFloat
    @ViewBuilder var conteudo: Conteudo
    @GestureState private var arrasto: CGFloat = 0

    var body: some View {
        let base = detente.altura(total: alturaDisponivel)
        let altura = min(alturaDisponivel * 0.92, max(96, base - arrasto))

        VStack(spacing: 0) {
            alca
            conteudo
                .frame(maxHeight: .infinity, alignment: .top)
        }
        .frame(height: altura, alignment: .top)
        .frame(maxWidth: .infinity)
        .clipShape(RoundedRectangle(cornerRadius: 34, style: .continuous))
        .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 34, style: .continuous))
        .padding(.horizontal, 8)
        .padding(.bottom, 4)
        .frame(maxHeight: .infinity, alignment: .bottom)
        .animation(.interactiveSpring(response: 0.38, dampingFraction: 0.86), value: detente)
    }

    private var alca: some View {
        Capsule()
            .fill(.secondary.opacity(0.5))
            .frame(width: 38, height: 5)
            .frame(maxWidth: .infinity)
            .frame(height: 22)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 4)
                    .updating($arrasto) { v, estado, _ in estado = v.translation.height }
                    .onEnded { v in
                        let atual = detente.altura(total: alturaDisponivel) - v.predictedEndTranslation.height
                        detente = DetentePainel.allCases.min {
                            abs($0.altura(total: alturaDisponivel) - atual) < abs($1.altura(total: alturaDisponivel) - atual)
                        } ?? .medio
                    }
            )
            .onTapGesture {
                detente = switch detente {
                case .compacto: .medio
                case .medio: .expandido
                case .expandido: .compacto
                }
            }
            .accessibilityLabel("Ajustar painel")
            .accessibilityAddTraits(.isButton)
    }
}
