import Testing
@testable import RumoCore

@Suite("Quadro 2 — reprodução da Etapa 2")
struct Quadro2Tests {
    let g = Quadro2.grafo
    var se: Int { g.id("Igreja_Se")! }
    var piedade: Int { g.id("Igrejinha_Piedade")! }

    @Test func grafoTem6Nos6Arestas() {
        #expect(g.V == 6)
        #expect(g.E == 6)
    }

    @Test func dijkstraPorTempoEscolheAplicativo() throws {
        let r = Busca.dijkstra(g, de: se, para: piedade, criterio: .tempo)
        let rota = try #require(r.rota)
        #expect(rota.custos.tempo == 35)
        #expect(rota.modais == [.aplicativo])
    }

    @Test func rotaMultimodalSoma82NaoOitenta() throws {
        let r = Busca.dijkstra(g, de: se, para: piedade, criterio: .custo)
        let rota = try #require(r.rota)
        #expect(rota.custos.tempo == 82) // 15 + 22 + 20 + 25
        #expect(rota.custos.custo == 14)
        #expect(rota.custos.co2 == 525)
    }

    @Test func somaPonderadaPorArestaDaEtapa2EscolheAplicativo() throws {
        let r = Busca.somaPonderadaPorAresta(g, de: se, para: piedade, pesos: .projeto)
        let rota = try #require(r.rota)
        #expect(rota.modais == [.aplicativo])
        #expect(abs(r.valorOtimizado - 0.9114) < 0.001)
    }

    @Test func heuristicaDe25kmhNaoEAdmissivel() {
        let a = Busca.analisarHeuristica(g, destino: piedade, velocidadeKmh: 25)
        #expect(!a.admissivel)
        #expect(a.violacoes.contains { $0.no == se })
    }

    @Test func heuristicaComVelocidadeMaximaEAdmissivel() {
        let a = Busca.analisarHeuristica(g, destino: piedade, velocidadeKmh: g.velocidadeMaximaKmh)
        #expect(a.admissivel)
    }

    @Test func paretoTemDuasRotas() {
        let p = Busca.pareto(g, de: se, para: piedade)
        #expect(p.rotas.count == 2)
    }

    @Test func somaPonderadaPorRotaEscolheMultimodalComPesosDoProjeto() throws {
        let p = Busca.pareto(g, de: se, para: piedade)
        let melhor = try #require(Escolha.classificar(p.rotas, pesos: .projeto).first)
        #expect(melhor.rota.modais == [.onibus, .metro, .metro, .onibus])
    }
}

@Suite("Rede RMR expandida")
struct RedeRMRTests {
    let g = RedeRMR.grafo
    var se: Int { g.id("se")! }
    var piedade: Int { g.id("piedade")! }

    @Test func todosOsLocaisSaoAlcancaveisEntreSi() {
        for o in g.locais {
            for d in g.locais where o.id != d.id {
                #expect(Busca.dijkstra(g, de: o.id, para: d.id, criterio: .tempo).rota != nil,
                        "\(o.nome) → \(d.nome)")
            }
        }
    }

    @Test func aEstrelaAdmissivelDaOMesmoTempoQueDijkstra() {
        for o in g.locais {
            for d in g.locais where o.id != d.id {
                let dj = Busca.dijkstra(g, de: o.id, para: d.id, criterio: .tempo)
                let a = Busca.aEstrela(g, de: o.id, para: d.id)
                #expect(abs(dj.valorOtimizado - a.valorOtimizado) < 1e-6)
                #expect(a.metricas.nosExpandidos <= dj.metricas.nosExpandidos)
            }
        }
    }

    @Test func fronteiraContemOsOtimosDeCadaCriterio() {
        let p = Busca.pareto(g, de: se, para: piedade)
        #expect(!p.truncado)
        for c in Criterio.allCases {
            let otimo = Busca.dijkstra(g, de: se, para: piedade, criterio: c).valorOtimizado
            let melhorNaFronteira = p.rotas.map { $0.custos[c] }.min()!
            #expect(abs(otimo - melhorNaFronteira) < 1e-6, "\(c)")
        }
    }

    @Test func nenhumaRotaDaFronteiraEDominada() {
        let p = Busca.pareto(g, de: se, para: piedade)
        for a in p.rotas {
            for b in p.rotas where a.id != b.id {
                #expect(!b.custos.domina(a.custos))
            }
        }
    }

    @Test func interdicaoMudaARota() throws {
        let base = Busca.dijkstra(g, de: se, para: piedade, criterio: .custo)
        let rota = try #require(base.rota)
        let usadas = Set(rota.arestas.filter { $0.tipo == .viagem }.map(\.id))
        let cenario = Cenario(arestasInterditadas: usadas)
        let r = Busca.dijkstra(g.aplicando(cenario), de: se, para: piedade, criterio: .custo)
        let nova = try #require(r.rota)
        #expect(Set(nova.arestas.map(\.id)).isDisjoint(with: usadas))
    }

    @Test func tarifaSoECobradaNoEmbarque() throws {
        let r = Busca.dijkstra(g, de: se, para: piedade, criterio: .custo)
        let rota = try #require(r.rota)
        let embarques = rota.arestas.filter { $0.tipo == .embarque }
        #expect(abs(rota.custos.custo - embarques.reduce(0) { $0 + $1.custo }) < 1e-9)
    }
}

@Suite("Algoritmos em redes sintéticas")
struct SinteticoTests {
    @Test(arguments: [200, 1_000])
    func dijkstraEAEstrelaConcordam(n: Int) {
        let g = GeradorSintetico.rede(nos: n, semente: 3)
        var rng = GeradorAleatorio(semente: 99)
        for _ in 0..<25 {
            let o = Int.random(in: 0..<n, using: &rng), d = Int.random(in: 0..<n, using: &rng)
            guard o != d else { continue }
            let dj = Busca.dijkstra(g, de: o, para: d, criterio: .tempo)
            let a = Busca.aEstrela(g, de: o, para: d)
            #expect(abs(dj.valorOtimizado - a.valorOtimizado) < 1e-6 || (dj.valorOtimizado.isInfinite && a.valorOtimizado.isInfinite))
        }
    }

    @Test func filaDePrioridadeOrdena() {
        var f = FilaDePrioridade<Int>()
        var rng = GeradorAleatorio(semente: 1)
        let valores = (0..<500).map { _ in Int.random(in: 0..<10_000, using: &rng) }
        valores.forEach { f.inserir($0) }
        var saida: [Int] = []
        while let x = f.removerMinimo() { saida.append(x) }
        #expect(saida == valores.sorted())
    }
}
