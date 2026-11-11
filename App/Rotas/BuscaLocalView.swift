import SwiftUI
import RumoCore

struct BuscaLocalView: View {
    @Environment(Planejador.self) private var planejador
    @Environment(\.dismiss) private var dismiss
    let campo: CampoBusca
    @State private var texto = ""

    private var grupos: [(String, String, [No])] {
        let todos = planejador.grafoBase.nos.filter {
            $0.selecionavel && $0.tipo != .bicicletario
                && (texto.isEmpty || $0.nome.localizedStandardContains(texto)
                    || ($0.municipio ?? "").localizedStandardContains(texto))
        }
        return [
            ("Lugares", "star.fill", todos.filter { $0.tipo == .local }),
            ("Terminais", "building.columns.fill", todos.filter { $0.tipo == .terminal }),
            ("Estações", "tram.fill", todos.filter { $0.tipo == .estacao }),
            ("Paradas", "bus.fill", todos.filter { $0.tipo == .parada }),
        ].filter { !$0.2.isEmpty }
    }

    var body: some View {
        NavigationStack {
            List {
                ForEach(grupos, id: \.0) { titulo, icone, nos in
                    Section(titulo) {
                        ForEach(nos) { no in
                            Button { escolher(no) } label: { linha(no, icone: icone) }
                                .buttonStyle(.plain)
                        }
                    }
                }
            }
            .searchable(text: $texto, placement: .navigationBarDrawer(displayMode: .always),
                        prompt: "Buscar lugar, estação ou parada")
            .navigationTitle(campo == .origem ? "Partida" : "Destino")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar", systemImage: "xmark") { dismiss() }
                }
            }
        }
    }

    private func linha(_ no: No, icone: String) -> some View {
        let atual = (campo == .origem ? planejador.origemID : planejador.destinoID) == no.id
        return HStack(spacing: 14) {
            Image(systemName: icone)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 32, height: 32)
                .background(cor(no).gradient, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            VStack(alignment: .leading, spacing: 1) {
                Text(no.nome).font(.body.weight(.medium))
                HStack(spacing: 4) {
                    if let m = no.municipio { Text(m) }
                    if no.integrado { Text("· Terminal integrado") }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
            }
            Spacer()
            if atual {
                Image(systemName: "checkmark").foregroundStyle(Color.accentColor).fontWeight(.semibold)
            }
        }
        .contentShape(Rectangle())
    }

    private func cor(_ no: No) -> Color {
        switch no.tipo {
        case .local: .accentColor
        case .terminal: .indigo
        case .estacao: Modal.metro.cor
        default: Modal.onibus.cor
        }
    }

    private func escolher(_ no: No) {
        if campo == .origem { planejador.origemID = no.id } else { planejador.destinoID = no.id }
        planejador.selecionadaID = nil
        planejador.recalcular()
        dismiss()
    }
}
