import Foundation
import RumoCore

// rumo-bench [pasta-de-saida]
// Gera o relatório de achados (Quadro 2 e rede RMR), a comparação Dijkstra × A* nos
// cenários intermunicipais e o CSV de escalabilidade.

let saida = CommandLine.arguments.dropFirst().first(where: { !$0.hasPrefix("--") }).map { URL(fileURLWithPath: $0) }
var relatorio = ""
@MainActor func linha(_ s: String = "") { print(s); relatorio += s + "\n" }
func f(_ v: Double, _ casas: Int = 1) -> String { String(format: "%.\(casas)f", v) }

@MainActor func descrever(_ r: ResultadoBusca, _ g: Grafo) {
    guard let rota = r.rota else { linha("  \(r.algoritmo): sem caminho"); return }
    linha("  \(r.algoritmo.padding(toLength: 42, withPad: " ", startingAt: 0)) "
          + "\(rota.resumo.padding(toLength: 38, withPad: " ", startingAt: 0)) "
          + "\(f(rota.custos.tempo)) min · R$ \(f(rota.custos.custo, 2)) · \(f(rota.custos.co2, 0)) g · "
          + "expandiu \(r.metricas.nosExpandidos) nós")
}

// MARK: Quadro 2
let q2 = Quadro2.grafo
let se2 = q2.id("Igreja_Se")!, pi2 = q2.id("Igrejinha_Piedade")!
linha("# Achados — Quadro 2 (Etapa 2), Igreja da Sé → Igrejinha de Piedade")
linha()
descrever(Busca.dijkstra(q2, de: se2, para: pi2, criterio: .tempo), q2)
descrever(Busca.dijkstra(q2, de: se2, para: pi2, criterio: .custo), q2)
descrever(Busca.dijkstra(q2, de: se2, para: pi2, criterio: .co2), q2)
descrever(Busca.aEstrela(q2, de: se2, para: pi2, velocidadeKmh: 25), q2)
descrever(Busca.aEstrela(q2, de: se2, para: pi2), q2)
let ep2 = Busca.somaPonderadaPorAresta(q2, de: se2, para: pi2, pesos: .projeto)
descrever(ep2, q2)
linha("    custo normalizado acumulado da rota escolhida: \(f(ep2.valorOtimizado, 4))")
let par2 = Busca.pareto(q2, de: se2, para: pi2)
for av in Escolha.classificar(par2.rotas, pesos: .projeto) {
    linha("  Pareto + soma ponderada por rota: \(av.rota.resumo) → pontuação \(f(av.pontuacao, 4))")
}
let h25 = Busca.analisarHeuristica(q2, destino: pi2, velocidadeKmh: 25)
linha()
linha("  Heurística a 25 km/h admissível? \(h25.admissivel ? "sim" : "NÃO")")
for v in h25.violacoes {
    linha("    h(\(q2.nos[v.no].nome)) = \(f(v.estimativa)) min > custo real \(f(v.real)) min")
}
linha("  Velocidade máxima do grafo (h admissível): \(f(q2.velocidadeMaximaKmh)) km/h")
linha("  Quadro 4 declara \(f(Quadro2.quadro4TempoDeclaradoMin, 0)) min; soma real das arestas da rota multimodal: 82 min")

// MARK: Sensibilidade de α
linha()
linha("## Sensibilidade (Quadro 2): rota recomendada × α  (β:γ mantidos na razão 3:2)")
var anterior = ""
for i in 0...20 {
    let a = Double(i) / 20
    let p = Preferencias(alfa: a, beta: (1 - a) * 0.6, gama: (1 - a) * 0.4)
    let r = Escolha.classificar(par2.rotas, pesos: p).first!.rota.resumo
    if r != anterior { linha("  α = \(f(a, 2)) → \(r)"); anterior = r }
}

// MARK: Rede RMR
let g = RedeRMR.grafo
let se = g.id("se")!, pi = g.id("piedade")!
linha()
linha("# Rede RMR expandida — |V| = \(g.V), |E| = \(g.E)")
for faixa in FaixaHoraria.allCases {
    let gc = g.aplicando(Cenario(faixa: faixa))
    linha()
    linha("## \(faixa.nome)")
    descrever(Busca.dijkstra(gc, de: se, para: pi, criterio: .tempo), gc)
    descrever(Busca.dijkstra(gc, de: se, para: pi, criterio: .custo), gc)
    descrever(Busca.dijkstra(gc, de: se, para: pi, criterio: .co2), gc)
    descrever(Busca.aEstrela(gc, de: se, para: pi), gc)
    descrever(Busca.somaPonderadaPorAresta(gc, de: se, para: pi, pesos: .projeto), gc)
    let p = Busca.pareto(gc, de: se, para: pi)
    linha("  Pareto: \(p.rotas.count) rotas não dominadas, \(p.metricas.rotulos) rótulos, \(f(p.metricas.duracaoSegundos * 1000, 2)) ms")
    let ranking = Escolha.classificar(p.rotas, pesos: .projeto)
    let recomendada = ranking.first!.rota
    let exib = Set(Escolha.paraExibicao(p.rotas, obrigatorias: [recomendada]).map(\.id))
    for av in ranking where exib.contains(av.rota.id) {
        linha("    \(av.rota.id == recomendada.id ? "★" : " ") \(av.rota.resumo.padding(toLength: 52, withPad: " ", startingAt: 0)) "
              + "\(f(av.rota.custos.tempo)) min · R$ \(f(av.rota.custos.custo, 2)) · \(f(av.rota.custos.co2, 0)) g  "
              + "(pontuação \(f(av.pontuacao, 3)))")
    }
}
let hR = Busca.analisarHeuristica(g, destino: pi, velocidadeKmh: 25)
linha()
linha("  RMR: heurística a 25 km/h admissível? \(hR.admissivel ? "sim" : "NÃO (\(hR.violacoes.count) nós)") · v_max = \(f(g.velocidadeMaximaKmh)) km/h")

// MARK: Dijkstra × A* nos cenários intermunicipais
linha()
linha("# Dijkstra × A* nos cenários intermunicipais (critério tempo, média de 20.000 consultas após aquecimento)")
linha("cenario,condicao,algoritmo,tempo_medio_ms,nos_expandidos,relaxamentos,insercoes_heap,maior_heap,tempo_otimo_min")
var csvCenarios = "cenario,condicao,algoritmo,tempo_medio_ms,nos_expandidos,relaxamentos,insercoes_heap,maior_heap,tempo_otimo_min\n"
let paresCenarios = [("C1", "se", "piedade"), ("C2", "se", "aeroporto"), ("C3", "piedade", "marco_zero"), ("C4", "tacaruna", "piedade")]
let condicoes: [(String, Cenario)] = [("fora de pico", Cenario()), ("pico", Cenario(faixa: .pico)), ("chuva forte", Cenario(chuvaForte: true))]
let repeticoes = CommandLine.arguments.contains("--rapido") ? 200 : 20_000
for (nomeCondicao, cenario) in condicoes {
    let gc = RedeRMR.grafo.aplicando(cenario)
    let vmax = gc.velocidadeMaximaKmh
    for (nomePar, o, d) in paresCenarios where nomeCondicao == "fora de pico" || nomePar == "C1" {
        let (a, b) = (gc.id(o)!, gc.id(d)!)
        let algoritmos: [(String, () -> ResultadoBusca)] = [
            ("Dijkstra", { Busca.dijkstra(gc, de: a, para: b, criterio: .tempo) }),
            ("A*", { Busca.aEstrela(gc, de: a, para: b, velocidadeKmh: vmax) }),
        ]
        for (nome, busca) in algoritmos {
            for _ in 0..<repeticoes { _ = busca() }
            var total = 0.0
            var r = busca()
            for _ in 0..<repeticoes { r = busca(); total += r.metricas.duracaoSegundos }
            let m = r.metricas
            let l = "\(nomePar),\(nomeCondicao),\(nome),\(f(total / Double(repeticoes) * 1000, 4)),\(m.nosExpandidos),\(m.relaxamentos),\(m.insercoesFila),\(m.maiorFila),\(f(r.valorOtimizado, 2))"
            linha(l)
            csvCenarios += l + "\n"
        }
    }
}

// MARK: Escalabilidade
linha()
linha("# Escalabilidade (redes sintéticas, média de 20 consultas)")
linha("algoritmo,V,E,tempo_medio_ms,nos_expandidos,operacoes_fila,referencia_(V+E)log2V")
var csv = "algoritmo,V,E,tempo_medio_ms,nos_expandidos,operacoes_fila,referencia\n"
for p in Benchmark.escalabilidade(tamanhos: CommandLine.arguments.contains("--rapido") ? [100] : Benchmark.tamanhosPadrao) {
    let l = "\(p.algoritmo),\(p.V),\(p.E),\(f(p.tempoMedioMs, 4)),\(f(p.nosExpandidosMedio, 1)),\(f(p.operacoesFilaMedio, 1)),\(f(p.referenciaTeorica, 0))"
    linha(l)
    csv += l + "\n"
}

if let pasta = saida {
    try? FileManager.default.createDirectory(at: pasta, withIntermediateDirectories: true)
    try? relatorio.write(to: pasta.appendingPathComponent("relatorio-achados.txt"), atomically: true, encoding: .utf8)
    try? csv.write(to: pasta.appendingPathComponent("escalabilidade.csv"), atomically: true, encoding: .utf8)
    try? csvCenarios.write(to: pasta.appendingPathComponent("cenarios-dijkstra-astar.csv"), atomically: true, encoding: .utf8)
    print("\nArquivos salvos em \(pasta.path)")
}
