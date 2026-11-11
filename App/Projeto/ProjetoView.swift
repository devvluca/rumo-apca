import SwiftUI
import RumoCore

struct ProjetoView: View {
    @Environment(Planejador.self) private var planejador

    private let equipe = [
        ("Nicolas Abreu", "Revisão da literatura"),
        ("João Luiz Cardozo", "Coleta de dados"),
        ("Miguel Albuquerque", "Viabilidade das variáveis"),
        ("Igor Gabriel", "Modelagem do grafo"),
        ("Luca Aguiar", "Algoritmos e complexidade"),
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    hero
                    Cartao(titulo: "O problema", icone: "map") {
                        Text("Encontrar a melhor rota entre a Igreja da Sé (Olinda) e a Igrejinha de Piedade (Jaboatão dos Guararapes) combinando ônibus, BRT, metrô, aplicativo, bicicleta e caminhada. “Melhor” depende de três critérios ao mesmo tempo: tempo, custo e emissão de CO₂. É o problema de caminho mínimo multiobjetivo num grafo direcionado e ponderado G = (V, E).")
                            .font(.subheadline)
                    }
                    modelo
                    algoritmos
                    Cartao(titulo: "Equipe", icone: "person.3.fill") {
                        VStack(spacing: 10) {
                            ForEach(equipe, id: \.0) { nome, papel in
                                HStack {
                                    Text(String(nome.prefix(1)))
                                        .font(.headline)
                                        .foregroundStyle(.white)
                                        .frame(width: 36, height: 36)
                                        .background(Tema.gradienteMarca, in: Circle())
                                    VStack(alignment: .leading) {
                                        Text(nome).font(.subheadline.weight(.semibold))
                                        Text(papel).font(.caption).foregroundStyle(.secondary)
                                    }
                                    Spacer()
                                }
                            }
                        }
                    }
                    Cartao(titulo: "Dados e limitações", icone: "exclamationmark.triangle") {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("• Coordenadas aproximadas de pontos reais da RMR; a sequência de estações das Linhas Centro e Sul do metrô segue a rede real.")
                            Text("• As linhas de ônibus são corredores descritivos (não reproduzem numeração nem itinerário oficial do Grande Recife Consórcio).")
                            Text("• Tarifas (ônibus R$ 4,30; metrô R$ 4,25), frequências, velocidades e fatores de emissão (ônibus 40, BRT 32, metrô 7, aplicativo 130 g CO₂/pass·km) são estimativas de referência e devem ser atualizados com dados oficiais.")
                            Text("• O grafo é estático por faixa horária (pico / fora de pico). Condições climáticas entram como cenário simulado, não como previsão em tempo real.")
                            Text("• O desenho das rotas no mapa usa o MapKit apenas para exibição; o cálculo é sempre feito no grafo do projeto.")
                        }
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    }
                    Cartao(titulo: "ODS 11", icone: "leaf.circle.fill") {
                        Text("Cidades e comunidades sustentáveis: o Rumo mostra lado a lado o custo ambiental de cada opção e permite priorizar modais de baixo carbono.")
                            .font(.subheadline)
                    }
                    Text("APCA · Análise, Projeto e Complexidade de Algoritmos\nProf. Marcelo Leonardo · Faculdade Nova Roma · 2026.2")
                        .font(.caption)
                        .multilineTextAlignment(.center)
                        .foregroundStyle(.secondary)
                        .padding(.top, 6)
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 30)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Projeto")
        }
    }

    private var hero: some View {
        VStack(spacing: 12) {
            IconeRumo()
                .frame(width: 96, height: 96)
                .shadow(color: .black.opacity(0.2), radius: 12, y: 6)
            Text("Rumo")
                .font(.system(size: 34, weight: .bold, design: .rounded))
            Text("Rotas multimodais de baixo carbono na Região Metropolitana do Recife")
                .font(.subheadline)
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 20)
    }

    private var modelo: some View {
        let g = planejador.grafoBase
        let linhas = Set(g.nos.compactMap(\.linha)).count
        return Cartao(titulo: "Modelo em grafo", icone: "point.3.connected.trianglepath.dotted") {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 18) {
                    Metrica(valor: "\(g.V)", legenda: "nós |V|")
                    Metrica(valor: "\(g.E)", legenda: "arestas |E|")
                    Metrica(valor: "\(linhas)", legenda: "linhas")
                }
                Text("Cada parada existe como nó de rua e, para cada linha que passa nela, como nó “dentro da linha”. A tarifa fica na aresta de embarque; nos terminais integrados do SEI há arestas de transbordo sem nova tarifa. Cada aresta guarda tempo (min), custo (R$) e CO₂ (g).")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
    }

    private var algoritmos: some View {
        Cartao(titulo: "Algoritmos", icone: "cpu") {
            VStack(alignment: .leading, spacing: 12) {
                item("Dijkstra", "Fila de prioridade (heap binário), um critério por vez. O((|V|+|E|) log |V|).")
                item("A*", "Dijkstra guiado por h(n) = distância em linha reta ÷ velocidade máxima do grafo: admissível e consistente.")
                item("Pareto multicritério", "Rotulagem de Martins: mantém, em cada nó, todos os rótulos (tempo, custo, CO₂) não dominados. Gera a fronteira completa de rotas.")
                item("Escolha da recomendada", "α·tempo + β·custo + γ·CO₂ sobre os totais de cada rota (ou Tchebycheff), com os pesos definidos pelo usuário.")
            }
        }
    }

    private func item(_ t: String, _ d: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(t).font(.subheadline.weight(.semibold))
            Text(d).font(.footnote).foregroundStyle(.secondary)
        }
    }
}

/// Ícone vetorial do Rumo (também usado para gerar o ícone do app).
struct IconeRumo: View {
    var body: some View {
        GeometryReader { g in
            let s = g.size.width
            ZStack {
                RoundedRectangle(cornerRadius: s * 0.225, style: .continuous)
                    .fill(Tema.gradienteMarca)
                Path { p in
                    p.move(to: CGPoint(x: s * 0.26, y: s * 0.76))
                    p.addCurve(to: CGPoint(x: s * 0.74, y: s * 0.27),
                               control1: CGPoint(x: s * 0.70, y: s * 0.80),
                               control2: CGPoint(x: s * 0.30, y: s * 0.24))
                }
                .stroke(.white, style: StrokeStyle(lineWidth: s * 0.085, lineCap: .round))
                Circle().fill(.white).frame(width: s * 0.17).position(x: s * 0.26, y: s * 0.76)
                Circle().fill(Color(red: 0.02, green: 0.45, blue: 0.40)).frame(width: s * 0.08).position(x: s * 0.26, y: s * 0.76)
                Circle().fill(.white).frame(width: s * 0.26).position(x: s * 0.74, y: s * 0.27)
                Image(systemName: "leaf.fill")
                    .font(.system(size: s * 0.12, weight: .bold))
                    .foregroundStyle(Color(red: 0.03, green: 0.59, blue: 0.42))
                    .position(x: s * 0.74, y: s * 0.27)
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }
}
