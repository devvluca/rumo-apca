import SwiftUI
import MapKit
import RumoCore

/// Estado do planejador de rotas: entradas do usuário → busca de Pareto →
/// escolha da recomendada segundo as preferências (α, β, γ).
@Observable
final class Planejador {
    let grafoBase: Grafo = RedeRMR.grafo

    // MARK: Entradas
    var origemID: Int
    var destinoID: Int
    var partida: Date = .now
    var usarHorarioAtual = true
    var chuvaForte = false
    var segmentosInterditados: Set<String> = []
    var arestasInterditadas: Set<Int> = []
    var preferencias: Preferencias = .projeto
    var metodo: MetodoEscolha = .somaPonderada

    // MARK: Saídas
    private(set) var grafo: Grafo
    private(set) var pareto: ResultadoPareto?
    /// Todas as rotas da fronteira, ordenadas pela pontuação.
    private(set) var ranking: [RotaAvaliada] = []
    /// Subconjunto exibido (na ordem do ranking).
    private(set) var exibidas: [RotaAvaliada] = []
    var selecionadaID: String?
    private(set) var ultimoRecalculoMs: Double = 0
    private(set) var aviso: String?

    init() {
        let g = RedeRMR.grafo
        grafo = g
        origemID = g.id("se")!
        destinoID = g.id("piedade")!
        recalcular()
    }

    // MARK: Derivados

    var horarioEfetivo: Date { usarHorarioAtual ? .now : partida }
    var faixa: FaixaHoraria { FaixaHoraria.para(horarioEfetivo) }

    var cenario: Cenario {
        Cenario(faixa: faixa, chuvaForte: chuvaForte,
                segmentosInterditados: segmentosInterditados, arestasInterditadas: arestasInterditadas)
    }

    var origem: No { grafoBase.nos[origemID] }
    var destino: No { grafoBase.nos[destinoID] }

    var recomendada: RotaAvaliada? { ranking.first }
    var selecionada: RotaAvaliada? {
        exibidas.first { $0.id == selecionadaID } ?? recomendada
    }

    var maisRapidaID: String? { exibidas.min { $0.rota.custos.tempo < $1.rota.custos.tempo }?.id }
    var maisBarataID: String? { exibidas.min { $0.rota.custos.custo < $1.rota.custos.custo }?.id }
    var menorCO2ID: String? { exibidas.min { $0.rota.custos.co2 < $1.rota.custos.co2 }?.id }

    /// Emissão da opção só por aplicativo (referência de comparação).
    var co2Aplicativo: Double? {
        ranking.first { $0.rota.modais == [.aplicativo] }?.rota.custos.co2
            ?? ranking.map(\.rota.custos.co2).max()
    }

    var nomePreferencia: String {
        let p = preferencias.normalizados
        switch p {
        case _ where p == Preferencias.projeto.normalizados: return "Equilibrada"
        case _ where p == Preferencias.rapido.normalizados: return "Rápida"
        case _ where p == Preferencias.economico.normalizados: return "Econômica"
        case _ where p == Preferencias.sustentavel.normalizados: return "Sustentável"
        default:
            let maior = Criterio.allCases.max { p[$0] < p[$1] }!
            return "Foco em \(maior.nome.lowercased())"
        }
    }

    // MARK: Ações

    func recalcular() {
        let inicio = Date()
        let g = grafoBase.aplicando(cenario)
        grafo = g
        guard origemID != destinoID else {
            pareto = nil; ranking = []; exibidas = []; aviso = "Origem e destino são o mesmo lugar."
            return
        }
        let p = Busca.pareto(g, de: origemID, para: destinoID)
        pareto = p
        aviso = p.rotas.isEmpty ? "Nenhuma rota disponível neste cenário." : nil
        ultimoRecalculoMs = Date().timeIntervalSince(inicio) * 1000
        reordenar()
    }

    /// Só reavalia a fronteira (sem nova busca) — usado ao mudar α, β, γ.
    func reordenar() {
        guard let p = pareto else { return }
        ranking = Escolha.classificar(p.rotas, pesos: preferencias, metodo: metodo)
        let obrigatorias = ranking.first.map { [$0.rota] } ?? []
        let ids = Set(Escolha.paraExibicao(p.rotas, obrigatorias: obrigatorias).map(\.id))
        exibidas = ranking.filter { ids.contains($0.id) }
        if let s = selecionadaID, !exibidas.contains(where: { $0.id == s }) {
            selecionadaID = nil
        }
    }

    func inverter() {
        swap(&origemID, &destinoID)
        selecionadaID = nil
        recalcular()
    }

    /// Simula um alagamento/interdição nos trechos viários de um trecho da rota
    /// e recalcula do zero (Questão 4 da avaliação em grupo).
    func interditar(_ trecho: Trecho) {
        let viagens = trecho.arestas.filter { $0.tipo == .viagem || $0.tipo == .direta }
        let segmentos = Set(viagens.compactMap(\.segmento))
        if segmentos.isEmpty {
            arestasInterditadas.formUnion(viagens.map(\.id))
        } else {
            segmentosInterditados.formUnion(segmentos)
        }
        selecionadaID = nil
        recalcular()
    }

    func limparInterdicoes() {
        segmentosInterditados = []
        arestasInterditadas = []
        recalcular()
    }

    func chegada(_ r: Rota) -> Date {
        horarioEfetivo.addingTimeInterval(r.custos.tempo * 60)
    }
}
