import SwiftUI
import RumoCore

/// Itinerário passo a passo da rota escolhida.
struct DetalheRotaView: View {
    @Environment(Planejador.self) private var planejador
    let avaliada: RotaAvaliada
    let voltar: () -> Void
    @State private var trechoParaInterditar: Trecho?

    private var rota: Rota { avaliada.rota }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Button(action: voltar) {
                    Label("Rotas", systemImage: "chevron.left")
                        .font(.body.weight(.semibold))
                }
                .buttonStyle(.glass)
                Spacer()
                if avaliada.id == planejador.recomendada?.id {
                    Selo(texto: "Recomendada", icone: "checkmark.seal.fill")
                }
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 8)

            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    resumo
                    itinerario
                    explicacao
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 30)
            }
            .scrollIndicators(.hidden)
        }
        .confirmationDialog("Simular interdição", isPresented: .init(
            get: { trechoParaInterditar != nil }, set: { if !$0 { trechoParaInterditar = nil } }
        ), titleVisibility: .visible, presenting: trechoParaInterditar) { t in
            Button("Interditar este trecho e recalcular", role: .destructive) {
                withAnimation(.smooth) { planejador.interditar(t) }
                voltar()
            }
        } message: { t in
            Text("Simula um alagamento no trecho de \(t.modal.nome.lowercased()) entre \(t.origem.nome) e \(t.destino.nome). O Rumo recalcula a fronteira de Pareto do zero.")
        }
    }

    // MARK: Resumo

    private var resumo: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .firstTextBaseline) {
                Text(Formato.minutos(rota.custos.tempo))
                    .font(.system(size: 40, weight: .bold, design: .rounded))
                    .monospacedDigit()
                Spacer()
                VStack(alignment: .trailing, spacing: 0) {
                    Text("\(Formato.hora(planejador.horarioEfetivo)) → \(Formato.hora(planejador.chegada(rota)))")
                        .font(.headline)
                        .monospacedDigit()
                    Text("\(Formato.numero(rota.distanciaKm)) km")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
            }
            HStack(spacing: 0) {
                barra(.tempo, Formato.minutos(rota.custos.tempo), "clock")
                barra(.custo, Formato.reais(rota.custos.custo), "creditcard")
                barra(.co2, Formato.co2(rota.custos.co2), "leaf")
            }
        }
        .padding(16)
        .background(Color(.systemBackground).opacity(0.7), in: RoundedRectangle(cornerRadius: 24, style: .continuous))
    }

    /// Valor + barra mostrando onde a rota fica entre a melhor e a pior opção.
    private func barra(_ c: Criterio, _ valor: String, _ icone: String) -> some View {
        let valores = planejador.ranking.map { $0.rota.custos[c] }
        let lo = valores.min() ?? 0, hi = valores.max() ?? 1
        let pos = hi - lo < 1e-9 ? 0 : (rota.custos[c] - lo) / (hi - lo)
        return VStack(alignment: .leading, spacing: 6) {
            Metrica(valor: valor, legenda: c.nome, icone: icone, cor: .accentColor)
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Capsule().fill(.quaternary)
                    Capsule()
                        .fill(LinearGradient(colors: [.green, .yellow, .orange], startPoint: .leading, endPoint: .trailing))
                        .frame(width: max(6, g.size.width * pos))
                }
            }
            .frame(height: 4)
            .padding(.trailing, 14)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: Itinerário

    private var itinerario: some View {
        VStack(alignment: .leading, spacing: 0) {
            ponto(icone: "circle.fill", cor: .accentColor, titulo: rota.origem.nome,
                  subtitulo: "Saída \(Formato.hora(planejador.horarioEfetivo))")
            ForEach(Array(rota.trechos.enumerated()), id: \.element.id) { i, t in
                linhaTrecho(t, inicio: inicioDoTrecho(i))
            }
            ponto(icone: "mappin.circle.fill", cor: Color(red: 0.92, green: 0.2, blue: 0.24),
                  titulo: rota.destino.nome, subtitulo: "Chegada \(Formato.hora(planejador.chegada(rota)))")
        }
        .padding(16)
        .background(Color(.systemBackground).opacity(0.7), in: RoundedRectangle(cornerRadius: 24, style: .continuous))
    }

    private func inicioDoTrecho(_ i: Int) -> Date {
        let antes = rota.trechos.prefix(i).reduce(0) { $0 + $1.custos.tempo }
        return planejador.horarioEfetivo.addingTimeInterval(antes * 60)
    }

    private func ponto(icone: String, cor: Color, titulo: String, subtitulo: String) -> some View {
        HStack(alignment: .center, spacing: 12) {
            Image(systemName: icone)
                .font(.system(size: 16))
                .foregroundStyle(cor)
                .frame(width: 28)
            VStack(alignment: .leading, spacing: 1) {
                Text(titulo).font(.subheadline.weight(.semibold))
                Text(subtitulo).font(.caption).foregroundStyle(.secondary).monospacedDigit()
            }
        }
        .padding(.vertical, 4)
    }

    private func linhaTrecho(_ t: Trecho, inicio: Date) -> some View {
        let cor = Tema.cor(linha: t.linha, modal: t.modal)
        return HStack(alignment: .top, spacing: 12) {
            // trilho vertical
            VStack(spacing: 0) {
                if t.modal == .caminhada || t.modal == .transbordo {
                    Line()
                        .stroke(Color.secondary.opacity(0.6), style: StrokeStyle(lineWidth: 3, lineCap: .round, dash: [0.5, 6]))
                        .frame(width: 3)
                } else {
                    Capsule().fill(cor.gradient).frame(width: 6)
                }
            }
            .frame(width: 28)
            .frame(minHeight: t.modal == .transbordo ? 34 : 58)

            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 8) {
                    Image(systemName: t.modal.icone)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(t.modal == .caminhada ? .secondary : cor)
                    Text(titulo(t))
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(2)
                    Spacer(minLength: 4)
                    Text(Formato.minutos(t.custos.tempo))
                        .font(.subheadline.weight(.medium))
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                }
                Text(subtitulo(t, inicio: inicio))
                    .font(.caption)
                    .foregroundStyle(.secondary)
                if podeInterditar(t) {
                    Button {
                        trechoParaInterditar = t
                    } label: {
                        Label("Simular alagamento aqui", systemImage: "water.waves")
                            .font(.caption.weight(.semibold))
                    }
                    .buttonStyle(.borderless)
                    .tint(.blue)
                    .padding(.top, 2)
                }
            }
            .padding(.vertical, 8)
        }
    }

    private func titulo(_ t: Trecho) -> String {
        switch t.modal {
        case .caminhada: return "Caminhe até \(t.destino.nome)"
        case .transbordo: return "Transbordo integrado"
        case .aplicativo: return "Aplicativo até \(t.destino.nome)"
        default:
            let linha = t.linha ?? t.modal.nome
            if let c = Tema.codigo(linha: t.linha), t.modal != .metro { return "\(c) · \(linha)" }
            return linha
        }
    }

    private func subtitulo(_ t: Trecho, inicio: Date) -> String {
        switch t.modal {
        case .caminhada:
            return "\(Formato.numero(t.distanciaKm)) km a pé"
        case .transbordo:
            return "\(t.origem.nome) · sem nova tarifa (SEI) · espera ~\(Formato.minutos(t.custos.tempo))"
        case .aplicativo:
            return "\(Formato.numero(t.distanciaKm)) km · \(Formato.reais(t.custos.custo)) · \(Formato.co2(t.custos.co2)) · inclui ~4 min de espera"
        default:
            var partes = ["Embarque \(Formato.hora(inicio)) em \(t.origem.nome)"]
            if t.espera > 0 { partes.append("espera ~\(Formato.minutos(t.espera))") }
            partes.append("\(t.paradas) \(t.paradas == 1 ? "parada" : "paradas") até \(t.destino.nome)")
            if t.custos.custo > 0 { partes.append(Formato.reais(t.custos.custo)) }
            return partes.joined(separator: " · ")
        }
    }

    private func podeInterditar(_ t: Trecho) -> Bool {
        t.modal == .onibus || t.modal == .brt || t.modal == .aplicativo
    }

    // MARK: Explicação

    private var explicacao: some View {
        let p = planejador.preferencias.normalizados
        return VStack(alignment: .leading, spacing: 10) {
            Label("Como o Rumo escolheu", systemImage: "brain.head.profile")
                .font(.subheadline.weight(.semibold))
            Text("A busca de Pareto encontrou \(planejador.pareto?.rotas.count ?? 0) rotas em que nenhuma é pior que outra em tudo ao mesmo tempo. Entre elas, o método \(planejador.metodo.nome.lowercased()) com α = \(Formato.numero(p.alfa, casas: 2)), β = \(Formato.numero(p.beta, casas: 2)) e γ = \(Formato.numero(p.gama, casas: 2)) deu \(Formato.numero(avaliada.pontuacao, casas: 3)) pontos a esta rota (menor é melhor).")
                .font(.footnote)
                .foregroundStyle(.secondary)
            HStack(spacing: 12) {
                normalizada(.tempo)
                normalizada(.custo)
                normalizada(.co2)
            }
        }
        .padding(16)
        .background(Color(.systemBackground).opacity(0.7), in: RoundedRectangle(cornerRadius: 24, style: .continuous))
    }

    private func normalizada(_ c: Criterio) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(c.nome).font(.caption2).foregroundStyle(.secondary)
            Text(Formato.numero(avaliada.normalizado[c], casas: 2))
                .font(.system(.callout, design: .rounded).weight(.semibold))
                .monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

nonisolated struct Line: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.midX, y: rect.minY + 2))
        p.addLine(to: CGPoint(x: rect.midX, y: rect.maxY - 2))
        return p
    }
}
