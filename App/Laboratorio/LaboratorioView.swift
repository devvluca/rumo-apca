import SwiftUI
import Charts
import RumoCore

struct LaboratorioView: View {
    @Environment(Planejador.self) private var planejador
    @State private var conjunto: ConjuntoLab = .quadro2
    @State private var analise: AnaliseLab?
    @State private var bench: [PontoBenchmark] = []
    @State private var rodando = false
    @State private var rastreioCompleto = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    Picker("Conjunto de dados", selection: $conjunto) {
                        ForEach(ConjuntoLab.allCases) { Text($0.nome).tag($0) }
                    }
                    .pickerStyle(.segmented)

                    if let a = analise {
                        cabecalho(a)
                        if conjunto == .quadro2 { achados(a) }
                        algoritmos(a)
                        fronteira(a)
                        sensibilidade(a)
                        heuristica(a)
                        rastreio(a)
                    }
                    escalabilidade
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 30)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Laboratório")
            .onAppear(perform: recalcular)
            .onChange(of: conjunto) { _, _ in withAnimation(.smooth) { recalcular() } }
        }
    }

    private func recalcular() {
        analise = AnaliseLab.calcular(conjunto, planejador: planejador)
    }

    // MARK: Cabeçalho

    private func cabecalho(_ a: AnaliseLab) -> some View {
        Cartao {
            VStack(alignment: .leading, spacing: 10) {
                Text(a.grafo.nome).font(.title3.weight(.bold))
                Text(a.grafo.descricao).font(.footnote).foregroundStyle(.secondary)
                HStack(spacing: 18) {
                    Metrica(valor: "\(a.grafo.V)", legenda: "|V| nós", icone: "circle.grid.3x3.fill", cor: .accentColor)
                    Metrica(valor: "\(a.grafo.E)", legenda: "|E| arestas", icone: "arrow.triangle.branch", cor: .accentColor)
                    Metrica(valor: "\(a.pareto.rotas.count)", legenda: "Pareto", icone: "chart.dots.scatter", cor: .accentColor)
                }
                Label("\(a.nomeOrigem) → \(a.nomeDestino)", systemImage: "point.topleft.down.to.point.bottomright.curvepath")
                    .font(.footnote.weight(.medium))
            }
        }
    }

    // MARK: Achados (Quadro 2)

    private func achados(_ a: AnaliseLab) -> some View {
        let dTempo = a.algoritmos[0].rota
        let multimodal = a.pareto.rotas.first { $0.modais != [.aplicativo] }
        let app = a.pareto.rotas.first { $0.modais == [.aplicativo] }
        let violacao = a.heuristica25.violacoes.first { $0.no == a.origem }
        let pontuacoes = a.ranking
        return Cartao(titulo: "Achados sobre a Etapa 2", icone: "exclamationmark.magnifyingglass") {
            VStack(alignment: .leading, spacing: 14) {
                achado(1, "Dijkstra por tempo escolhe \(dTempo?.resumo ?? "—") (\(Formato.minutos(dTempo?.custos.tempo ?? 0)))",
                       "O Quadro 4 diz que Dijkstra e A* recomendam Ônibus → Metrô → Metrô → Ônibus. Com os pesos do próprio Quadro 2, a aresta direta de aplicativo (35 min) chega antes: a fila de prioridade retira o destino com 35 min antes de a Estação Joana Bezerra (37 min) ser expandida.",
                       cor: .red)
                if let m = multimodal {
                    achado(2, "A rota multimodal soma \(Int(m.custos.tempo.rounded())) min, não 80 min",
                           "15 + 22 + 20 + 25 = 82 minutos, \(Formato.reais(m.custos.custo)) e \(Formato.co2(m.custos.co2)).",
                           cor: .orange)
                }
                if let v = violacao {
                    achado(3, "A heurística de 25 km/h não é admissível",
                           "h(Igreja da Sé) = \(Formato.numero(v.estimativa)) min, mas o caminho real mais rápido leva \(Formato.numero(v.real)) min: a heurística superestima. Usando a maior velocidade do grafo (\(Formato.numero(a.velocidadeMaxima)) km/h), h nunca superestima e o A* volta a garantir o ótimo.",
                           cor: .orange)
                }
                if let app {
                    achado(4, "Os limites por aresta distorcem os pesos",
                           "A Etapa 2 divide cada aresta por limites de um trecho só (40 min, R$ 45, 3.300 g). Como a soma é linear, é o mesmo que dividir os totais da rota por esses limites, e o tempo da rota multimodal (82 min) passa do dobro de 40: o tempo pesa cerca de 2× mais do que o α indica. O aplicativo fica com \(Formato.numero(a.somaPorAresta.valorOtimizado, casas: 3)), e por isso o código da Etapa 2 também escolhe \(app.resumo.lowercased()).",
                           cor: .orange)
                }
                if let melhor = pontuacoes.first, let segunda = pontuacoes.dropFirst().first {
                    achado(5, "Correção: Pareto + pesos sobre a rota inteira",
                           "Primeiro encontramos todas as rotas não dominadas e só depois aplicamos α, β, γ aos totais. Resultado: \(melhor.rota.resumo) (\(Formato.numero(melhor.pontuacao, casas: 3))) vence \(segunda.rota.resumo) (\(Formato.numero(segunda.pontuacao, casas: 3))), como o grupo pretendia.",
                           cor: .green)
                }
            }
        }
    }

    private func achado(_ n: Int, _ titulo: String, _ texto: String, cor: Color) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text("\(n)")
                .font(.system(.footnote, design: .rounded).weight(.bold))
                .foregroundStyle(.white)
                .frame(width: 24, height: 24)
                .background(cor.gradient, in: Circle())
            VStack(alignment: .leading, spacing: 4) {
                Text(titulo).font(.subheadline.weight(.semibold))
                Text(texto).font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    // MARK: Algoritmos

    private func algoritmos(_ a: AnaliseLab) -> some View {
        Cartao(titulo: "Algoritmos lado a lado", icone: "cpu") {
            VStack(spacing: 0) {
                ForEach(Array(a.algoritmos.enumerated()), id: \.offset) { i, r in
                    linhaAlgoritmo(r)
                    if i < a.algoritmos.count - 1 { Divider().padding(.vertical, 10) }
                }
                Divider().padding(.vertical, 10)
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("Pareto + \(planejador.metodo.nome.lowercased()) por rota").font(.subheadline.weight(.semibold))
                        Spacer()
                        Text(Formato.duracao(segundos: a.pareto.metricas.duracaoSegundos))
                            .font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                    }
                    if let r = a.ranking.first?.rota {
                        Text(r.resumo).font(.footnote)
                        custos(r.custos)
                    }
                    Text("\(a.pareto.rotas.count) rotas não dominadas · \(a.pareto.metricas.rotulos) rótulos · \(a.pareto.metricas.nosExpandidos) rótulos permanentes")
                        .font(.caption2).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private func linhaAlgoritmo(_ r: ResultadoBusca) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(r.algoritmo).font(.subheadline.weight(.semibold))
                Spacer()
                Text(Formato.duracao(segundos: r.metricas.duracaoSegundos))
                    .font(.caption.monospacedDigit()).foregroundStyle(.secondary)
            }
            if let rota = r.rota {
                Text(rota.resumo).font(.footnote)
                custos(rota.custos)
            } else {
                Text("Sem caminho").font(.footnote).foregroundStyle(.secondary)
            }
            Text("\(r.metricas.nosExpandidos) nós expandidos · \(r.metricas.relaxamentos) arestas examinadas · \(r.metricas.insercoesFila + r.metricas.remocoesFila) operações de heap")
                .font(.caption2).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func custos(_ c: Custos) -> some View {
        HStack(spacing: 12) {
            Label(Formato.minutos(c.tempo), systemImage: "clock")
            Label(Formato.reais(c.custo), systemImage: "creditcard")
            Label(Formato.co2(c.co2), systemImage: "leaf")
        }
        .font(.caption.weight(.medium))
        .foregroundStyle(.secondary)
    }

    // MARK: Fronteira de Pareto

    private func fronteira(_ a: AnaliseLab) -> some View {
        let recomendada = a.ranking.first?.id
        return Cartao(titulo: "Fronteira de Pareto", icone: "chart.dots.scatter") {
            Chart(a.pareto.rotas) { r in
                PointMark(x: .value("Tempo (min)", r.custos.tempo),
                          y: .value("CO₂ (g)", r.custos.co2))
                .symbolSize(by: .value("Custo (R$)", r.custos.custo))
                .foregroundStyle(r.id == recomendada ? Color.accentColor : Color.secondary.opacity(0.55))
                .annotation(position: .top, alignment: .center, spacing: 4) {
                    if r.id == recomendada {
                        Text("Recomendada").font(.caption2.weight(.semibold)).foregroundStyle(Color.accentColor)
                    } else if r.modais == [.aplicativo] {
                        Text("Só aplicativo").font(.caption2).foregroundStyle(.secondary)
                    }
                }
            }
            .chartXAxisLabel("Tempo (min)")
            .chartYAxisLabel("CO₂ (g)")
            .chartYScale(domain: 0...((a.pareto.rotas.map(\.custos.co2).max() ?? 1) * 1.25))
            .chartXScale(domain: 0...((a.pareto.rotas.map(\.custos.tempo).max() ?? 1) * 1.1))
            .chartLegend(.hidden)
            .frame(height: 220)
            Text("Cada ponto é uma rota em que nenhuma outra é melhor em tempo, custo e CO₂ ao mesmo tempo; o tamanho é o custo. A busca soma os critérios ao longo da rota inteira, sem normalizar trecho a trecho.")
                .font(.footnote).foregroundStyle(.secondary)
        }
    }

    // MARK: Sensibilidade

    private func sensibilidade(_ a: AnaliseLab) -> some View {
        let virada = a.sensibilidade.count > 1 ? a.sensibilidade[1].inicio : nil
        return Cartao(titulo: "Sensibilidade ao peso do tempo (α)", icone: "slider.horizontal.below.square.and.square.filled") {
            Chart(a.sensibilidade) { f in
                RectangleMark(xStart: .value("α", f.inicio), xEnd: .value("α", f.fim),
                              y: .value("Rota", f.rota), height: 18)
                .foregroundStyle(by: .value("Rota", f.rota))
                .clipShape(Capsule())
            }
            .chartXScale(domain: 0...1)
            .chartXAxisLabel("α (peso do tempo) — β:γ fixos em 3:2")
            .chartLegend(.hidden)
            .frame(height: CGFloat(max(2, Set(a.sensibilidade.map(\.rota)).count)) * 44 + 30)
            if let v = virada {
                Text("A recomendação muda em α ≈ \(Formato.numero(v, casas: 2)). Com os pesos do projeto (α = 0,5) o resultado fica do lado de \(a.sensibilidade.first { 0.5 >= $0.inicio && 0.5 < $0.fim }?.rota ?? "—").")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    // MARK: Heurística

    private func heuristica(_ a: AnaliseLab) -> some View {
        Cartao(titulo: "Admissibilidade da heurística do A*", icone: "checkmark.shield") {
            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 10) {
                    Image(systemName: a.heuristica25.admissivel ? "checkmark.circle.fill" : "xmark.octagon.fill")
                        .foregroundStyle(a.heuristica25.admissivel ? .green : .red)
                        .font(.title2)
                    VStack(alignment: .leading) {
                        Text("h(n) = distância em linha reta ÷ 25 km/h").font(.subheadline.weight(.semibold))
                        Text(a.heuristica25.admissivel ? "Admissível neste grafo" : "Superestima em \(a.heuristica25.violacoes.count) nó(s)")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }
                ForEach(a.heuristica25.violacoes.prefix(4), id: \.no) { v in
                    HStack {
                        Text(a.nome(v.no)).font(.caption).lineLimit(1)
                        Spacer()
                        Text("h = \(Formato.numero(v.estimativa)) > real \(Formato.numero(v.real)) min")
                            .font(.caption.monospacedDigit()).foregroundStyle(.red)
                    }
                }
                HStack(spacing: 10) {
                    Image(systemName: "checkmark.circle.fill").foregroundStyle(.green).font(.title2)
                    VStack(alignment: .leading) {
                        Text("h(n) = distância ÷ \(Formato.numero(a.velocidadeMaxima)) km/h").font(.subheadline.weight(.semibold))
                        Text("Maior velocidade em linha reta de qualquer aresta: nunca superestima e é consistente.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }
            }
        }
    }

    // MARK: Execução rastreada

    private func rastreio(_ a: AnaliseLab) -> some View {
        let passos = rastreioCompleto ? a.rastreio.passos : Array(a.rastreio.passos.prefix(8))
        return Cartao(titulo: "Execução rastreada · Dijkstra (tempo)", icone: "list.number") {
            VStack(alignment: .leading, spacing: 12) {
                ForEach(passos) { p in
                    VStack(alignment: .leading, spacing: 4) {
                        HStack(alignment: .firstTextBaseline) {
                            Text("\(p.id + 1)")
                                .font(.caption.weight(.bold).monospacedDigit())
                                .frame(width: 22, alignment: .leading)
                                .foregroundStyle(.secondary)
                            Text(p.descartado ? "descarta \(a.nome(p.noExtraido))" : "extrai \(a.nome(p.noExtraido))")
                                .font(.footnote.weight(.semibold))
                                .strikethrough(p.descartado)
                            Spacer()
                            Text("d = \(Formato.numero(p.distancia))")
                                .font(.caption.monospacedDigit())
                        }
                        if !p.atualizacoes.isEmpty {
                            Text("atualiza: " + p.atualizacoes.map { "\(a.nome($0.no)) = \(Formato.numero($0.distancia)) (via \(a.nome($0.predecessor)))" }.joined(separator: "; "))
                                .font(.caption2).foregroundStyle(.secondary)
                                .padding(.leading, 22)
                        }
                        Text("fila: " + (p.filaDepois.isEmpty ? "vazia" : p.filaDepois.prefix(5).map { "(\(Formato.numero($0.prioridade)), \(a.nome($0.no)))" }.joined(separator: " ")))
                            .font(.caption2.monospaced())
                            .foregroundStyle(.tertiary)
                            .lineLimit(2)
                            .padding(.leading, 22)
                    }
                }
                if a.rastreio.passos.count > 8 {
                    Button(rastreioCompleto ? "Mostrar menos" : "Mostrar os \(a.rastreio.passos.count) passos") {
                        withAnimation(.smooth) { rastreioCompleto.toggle() }
                    }
                    .font(.footnote.weight(.semibold))
                }
            }
        }
    }

    // MARK: Escalabilidade

    private var escalabilidade: some View {
        Cartao(titulo: "Escalabilidade (redes sintéticas)", icone: "chart.line.uptrend.xyaxis") {
            VStack(alignment: .leading, spacing: 12) {
                Text("Redes de 100 a 20.000 pontos com ônibus, caminhada e metrô; média de 10 consultas aleatórias por tamanho.")
                    .font(.footnote).foregroundStyle(.secondary)
                if bench.isEmpty {
                    Button {
                        rodar()
                    } label: {
                        HStack {
                            if rodando { ProgressView().controlSize(.small) }
                            Text(rodando ? "Medindo…" : "Executar benchmark")
                        }
                        .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glassProminent)
                    .disabled(rodando)
                } else {
                    Chart(bench) { p in
                        LineMark(x: .value("|V|", p.V), y: .value("ms", p.tempoMedioMs))
                            .foregroundStyle(by: .value("Algoritmo", p.algoritmo))
                            .symbol(by: .value("Algoritmo", p.algoritmo))
                    }
                    .chartXScale(type: .log)
                    .chartYScale(type: .log)
                    .chartXAxisLabel("|V| (escala log)")
                    .chartYAxisLabel("tempo médio (ms)")
                    .frame(height: 200)

                    Chart(bench) { p in
                        BarMark(x: .value("|V|", "\(p.V)"), y: .value("Nós expandidos", p.nosExpandidosMedio))
                            .foregroundStyle(by: .value("Algoritmo", p.algoritmo))
                            .position(by: .value("Algoritmo", p.algoritmo))
                    }
                    .chartYAxisLabel("nós expandidos (média)")
                    .frame(height: 180)

                    resumoEscala
                    Button("Medir de novo", systemImage: "arrow.clockwise") { bench = []; rodar() }
                        .font(.footnote)
                }
            }
        }
    }

    @ViewBuilder private var resumoEscala: some View {
        let dj = bench.filter { $0.algoritmo == "Dijkstra" }
        if let menor = dj.first(where: { $0.V == 500 }), let maior = dj.first(where: { $0.V == 5_000 }) {
            let fatorTempo = maior.tempoMedioMs / max(menor.tempoMedioMs, 1e-9)
            let fatorTeorico = maior.referenciaTeorica / menor.referenciaTeorica
            Text("De 500 para 5.000 nós (×10), o tempo do Dijkstra cresceu ×\(Formato.numero(fatorTempo)) e a referência (|V|+|E|)·log|V| prevê ×\(Formato.numero(fatorTeorico)): crescimento log-linear, sem explosão. O A* expande bem menos nós graças à heurística.")
                .font(.footnote).foregroundStyle(.secondary)
        }
    }

    private func rodar() {
        rodando = true
        Task.detached(priority: .userInitiated) {
            let r = Benchmark.escalabilidade(tamanhos: [100, 500, 1_000, 2_000, 5_000, 10_000, 20_000], consultas: 10)
            await MainActor.run {
                withAnimation(.smooth) {
                    bench = r
                    rodando = false
                }
            }
        }
    }
}
