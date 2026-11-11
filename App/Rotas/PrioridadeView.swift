import SwiftUI
import RumoCore

/// Seletor de preferências α (tempo), β (custo), γ (CO₂) num triângulo:
/// a posição do ponto são as coordenadas baricêntricas dos três pesos.
struct PrioridadeView: View {
    @Environment(Planejador.self) private var planejador
    @Environment(\.dismiss) private var dismiss

    private let presets: [(String, String, Preferencias)] = [
        ("Equilibrada", "scale.3d", .projeto),
        ("Rápida", "hare.fill", .rapido),
        ("Econômica", "banknote.fill", .economico),
        ("Sustentável", "leaf.fill", .sustentavel),
    ]

    var body: some View {
        @Bindable var p = planejador
        NavigationStack {
            ScrollView {
                VStack(spacing: 22) {
                    TrianguloPesos(pesos: $p.preferencias)
                        .frame(height: 250)
                        .padding(.horizontal, 30)
                        .onChange(of: planejador.preferencias) { _, _ in planejador.reordenar() }

                    HStack(spacing: 10) {
                        peso("Tempo", "α", planejador.preferencias.normalizados.alfa, "clock.fill", .orange)
                        peso("Custo", "β", planejador.preferencias.normalizados.beta, "creditcard.fill", .blue)
                        peso("CO₂", "γ", planejador.preferencias.normalizados.gama, "leaf.fill", .green)
                    }
                    .padding(.horizontal, 20)

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(presets, id: \.0) { nome, icone, valor in
                                Button {
                                    withAnimation(.smooth) { p.preferencias = valor }
                                } label: {
                                    Label(nome, systemImage: icone).font(.subheadline.weight(.medium))
                                }
                                .buttonStyle(.glass)
                            }
                        }
                        .padding(.horizontal, 20)
                    }
                    .scrollClipDisabled()

                    if let r = planejador.recomendada {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Recomendação com estes pesos")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.secondary)
                            CartaoRota(avaliada: r)
                                .id(r.id)
                                .transition(.blurReplace)
                        }
                        .padding(.horizontal, 20)
                        .animation(.smooth, value: r.id)
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        Picker("Método", selection: $p.metodo) {
                            ForEach(MetodoEscolha.allCases) { Text($0.nome).tag($0) }
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: planejador.metodo) { _, _ in planejador.reordenar() }
                        Text(planejador.metodo == .somaPonderada
                             ? "Soma ponderada dos totais da rota, cada critério dividido pelo pior valor entre as opções. É a função do projeto (α·tempo + β·custo + γ·CO₂), aplicada à rota inteira."
                             : "Tchebycheff minimiza o pior critério ponderado. Também alcança rotas “equilibradas” em trechos côncavos da fronteira de Pareto, que a soma ponderada nunca escolhe.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.horizontal, 20)
                }
                .padding(.vertical, 16)
            }
            .navigationTitle("Prioridade")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("OK", systemImage: "checkmark") { dismiss() }
                }
            }
        }
        .sensoryFeedback(.selection, trigger: planejador.recomendada?.id)
    }

    private func peso(_ nome: String, _ letra: String, _ v: Double, _ icone: String, _ cor: Color) -> some View {
        VStack(spacing: 4) {
            Image(systemName: icone).foregroundStyle(cor)
            Text("\(Int((v * 100).rounded()))%")
                .font(.system(.title3, design: .rounded).weight(.bold))
                .monospacedDigit()
                .contentTransition(.numericText())
            Text("\(nome) · \(letra)").font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .background(Color(.secondarySystemBackground), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

struct TrianguloPesos: View {
    @Binding var pesos: Preferencias

    var body: some View {
        GeometryReader { g in
            let v = vertices(g.size)
            let p = pesos.normalizados
            let ponto = CGPoint(x: v.0.x * p.alfa + v.1.x * p.beta + v.2.x * p.gama,
                                y: v.0.y * p.alfa + v.1.y * p.beta + v.2.y * p.gama)
            let triangulo = Path { path in
                path.move(to: v.0); path.addLine(to: v.1); path.addLine(to: v.2); path.closeSubpath()
            }
            ZStack {
                // cada vértice pinta a sua cor, esmaecendo até o lado oposto
                ForEach(0..<3, id: \.self) { i in
                    let (de, ate, cor) = gradiente(i, v, g.size)
                    triangulo.fill(LinearGradient(colors: [cor.opacity(0.5), cor.opacity(0)], startPoint: de, endPoint: ate))
                }
                Path { path in
                    path.move(to: v.0); path.addLine(to: v.1); path.addLine(to: v.2); path.closeSubpath()
                }
                .stroke(.secondary.opacity(0.4), lineWidth: 1)

                rotulo("Tempo", "clock.fill", .orange).position(x: v.0.x, y: v.0.y - 18)
                rotulo("Custo", "creditcard.fill", .blue).position(x: v.1.x + 6, y: v.1.y + 20)
                rotulo("CO₂", "leaf.fill", .green).position(x: v.2.x - 6, y: v.2.y + 20)

                Circle()
                    .fill(.white)
                    .frame(width: 30, height: 30)
                    .overlay(Circle().fill(Color.accentColor).padding(7))
                    .shadow(color: .black.opacity(0.25), radius: 6, y: 3)
                    .position(ponto)
            }
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { d in
                pesos = baricentrico(d.location, v)
            })
            .accessibilityElement()
            .accessibilityLabel("Pesos: tempo \(Int(p.alfa * 100))%, custo \(Int(p.beta * 100))%, CO₂ \(Int(p.gama * 100))%")
        }
    }

    private func gradiente(_ i: Int, _ v: (CGPoint, CGPoint, CGPoint), _ s: CGSize) -> (UnitPoint, UnitPoint, Color) {
        func u(_ p: CGPoint) -> UnitPoint { UnitPoint(x: p.x / s.width, y: p.y / s.height) }
        func meio(_ a: CGPoint, _ b: CGPoint) -> CGPoint { CGPoint(x: (a.x + b.x) / 2, y: (a.y + b.y) / 2) }
        switch i {
        case 0: return (u(v.0), u(meio(v.1, v.2)), .orange)
        case 1: return (u(v.1), u(meio(v.0, v.2)), .blue)
        default: return (u(v.2), u(meio(v.0, v.1)), .green)
        }
    }

    private func vertices(_ s: CGSize) -> (CGPoint, CGPoint, CGPoint) {
        let lado = min(s.width, s.height / 0.866) * 0.86
        let altura = lado * 0.866
        let topo = CGPoint(x: s.width / 2, y: (s.height - altura) / 2 + 6)
        return (topo,
                CGPoint(x: s.width / 2 - lado / 2, y: topo.y + altura),
                CGPoint(x: s.width / 2 + lado / 2, y: topo.y + altura))
    }

    private func baricentrico(_ p: CGPoint, _ v: (CGPoint, CGPoint, CGPoint)) -> Preferencias {
        let (a, b, c) = v
        let det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y)
        var l1 = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / det
        var l2 = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / det
        var l3 = 1 - l1 - l2
        l1 = max(0, l1); l2 = max(0, l2); l3 = max(0, l3)
        let s = l1 + l2 + l3
        // arredonda a 5% para os valores ficarem legíveis
        func r(_ x: Double) -> Double { (x / s * 20).rounded() / 20 }
        let pr = Preferencias(alfa: r(l1), beta: r(l2), gama: r(l3))
        return pr.alfa + pr.beta + pr.gama == 0 ? .projeto : pr
    }

    private func rotulo(_ t: String, _ i: String, _ c: Color) -> some View {
        Label(t, systemImage: i)
            .font(.caption.weight(.semibold))
            .foregroundStyle(c)
            .fixedSize()
    }
}
