import SwiftUI
import RumoCore

/// Horário de saída e condições (Questão 4: pico, chuva, alagamento).
struct CenarioView: View {
    @Environment(Planejador.self) private var planejador
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        @Bindable var p = planejador
        NavigationStack {
            Form {
                Section {
                    Toggle(isOn: $p.usarHorarioAtual) {
                        Label("Sair agora", systemImage: "clock")
                    }
                    if !planejador.usarHorarioAtual {
                        DatePicker("Saída", selection: $p.partida, displayedComponents: [.date, .hourAndMinute])
                    }
                    LabeledContent("Faixa horária") {
                        Text(planejador.faixa.nome)
                            .foregroundStyle(planejador.faixa == .pico ? .orange : .secondary)
                    }
                } header: {
                    Text("Horário")
                } footer: {
                    Text("Pico: dias úteis, 6h–9h e 17h–19h30. Ônibus +40%, aplicativo +45% (e tarifa dinâmica), BRT +15%. Metrô não muda.")
                }

                Section {
                    Toggle(isOn: $p.chuvaForte) {
                        Label("Chuva forte", systemImage: "cloud.heavyrain.fill")
                    }
                } footer: {
                    Text("Vias 25% mais lentas, caminhada 30% mais lenta e bicicleta indisponível.")
                }

                Section {
                    ForEach(RedeRMR.segmentosViarios, id: \.self) { seg in
                        Toggle(isOn: .init(
                            get: { planejador.segmentosInterditados.contains(seg) },
                            set: { on in
                                if on { p.segmentosInterditados.insert(seg) } else { p.segmentosInterditados.remove(seg) }
                            })) {
                            Label(seg, systemImage: "water.waves")
                        }
                    }
                    if !planejador.arestasInterditadas.isEmpty {
                        LabeledContent("Trechos interditados no mapa", value: "\(planejador.arestasInterditadas.count)")
                    }
                    if planejador.cenario.temInterdicao {
                        Button("Liberar todas as vias", systemImage: "checkmark.circle", role: .destructive) {
                            planejador.limparInterdicoes()
                        }
                    }
                } header: {
                    Text("Alagamentos e interdições")
                } footer: {
                    Text("Ao interditar, o Rumo recalcula a rota do zero: O((|V| + |E|) log |V|) no Dijkstra e o mesmo custo de uma nova busca de Pareto, que leva menos de 1 ms nesta rede.")
                }
            }
            .navigationTitle("Condições")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("OK", systemImage: "checkmark") { dismiss() }
                }
            }
            .onChange(of: planejador.cenario) { _, _ in planejador.recalcular() }
        }
    }
}
