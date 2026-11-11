import Foundation

/// Rede multimodal expandida do trajeto Igreja da Sé (Olinda) → Igrejinha de
/// Piedade (Jaboatão dos Guararapes).
///
/// Coordenadas aproximadas de pontos reais. As linhas de ônibus são
/// corredores DESCRITIVOS (não reproduzem numeração/itinerário oficial);
/// as linhas Centro e Sul do metrô seguem a sequência real de estações
/// (trecho relevante). Tempos, custos e CO₂ de cada aresta são calculados
/// a partir da distância e dos `Parametros`.
public enum RedeRMR {

    public static let grafo: Grafo = construir()

    // MARK: Pontos

    private static let locais: [(String, String, Coordenada, String)] = [
        ("se", "Igreja da Sé", Coordenada(-8.0137, -34.8494), "Olinda"),
        ("piedade", "Igrejinha de Piedade", Coordenada(-8.1716, -34.9128), "Jaboatão dos Guararapes"),
        ("marco_zero", "Marco Zero", Coordenada(-8.0631, -34.8711), "Recife"),
        ("tacaruna", "Shopping Tacaruna", Coordenada(-8.0392, -34.8716), "Recife"),
        ("shopping_recife", "Shopping Recife", Coordenada(-8.1190, -34.9046), "Recife"),
        ("boa_viagem", "Praia de Boa Viagem", Coordenada(-8.1316, -34.8988), "Recife"),
        ("aeroporto", "Aeroporto do Recife", Coordenada(-8.1262, -34.9232), "Recife"),
    ]

    /// (chave, nome, tipo, coordenada, município, integrado)
    private static let pontos: [(String, String, TipoNo, Coordenada, String, Bool)] = [
        // Olinda
        ("p_carmo", "Praça do Carmo", .parada, Coordenada(-8.0123, -34.8531), "Olinda", false),
        ("p_varadouro", "Varadouro", .parada, Coordenada(-8.0190, -34.8562), "Olinda", false),
        ("p_bairro_novo", "Bairro Novo", .parada, Coordenada(-8.0005, -34.8445), "Olinda", false),
        ("p_casa_caiada", "Casa Caiada", .parada, Coordenada(-7.9862, -34.8418), "Olinda", false),
        ("ti_rio_doce", "TI Rio Doce", .terminal, Coordenada(-7.9705, -34.8420), "Olinda", true),
        ("p_peixinhos", "Peixinhos", .parada, Coordenada(-8.0075, -34.8635), "Olinda", false),
        ("ti_pe15", "TI PE-15", .terminal, Coordenada(-7.9965, -34.8690), "Olinda", true),
        ("e_salgadinho", "Estação Salgadinho", .estacao, Coordenada(-8.0275, -34.8648), "Olinda", false),
        // Recife — centro
        ("e_tacaruna", "Estação Tacaruna", .estacao, Coordenada(-8.0385, -34.8728), "Recife", false),
        ("e_santo_amaro", "Estação Santo Amaro", .estacao, Coordenada(-8.0478, -34.8770), "Recife", false),
        ("t_cais_santa_rita", "Terminal Cais de Santa Rita", .terminal, Coordenada(-8.0680, -34.8790), "Recife", false),
        ("m_recife", "Estação Recife", .estacao, Coordenada(-8.0682, -34.8869), "Recife", true),
        ("ti_joana_bezerra", "TI Joana Bezerra", .terminal, Coordenada(-8.0779, -34.8962), "Recife", true),
        // Metrô — Linha Centro
        ("m_afogados", "Estação Afogados", .estacao, Coordenada(-8.0828, -34.9068), "Recife", false),
        ("m_ipiranga", "Estação Ipiranga", .estacao, Coordenada(-8.0856, -34.9148), "Recife", false),
        ("m_mangueira", "Estação Mangueira", .estacao, Coordenada(-8.0880, -34.9228), "Recife", false),
        ("m_santa_luzia", "Estação Santa Luzia", .estacao, Coordenada(-8.0906, -34.9302), "Recife", false),
        ("m_werneck", "Estação Werneck", .estacao, Coordenada(-8.0934, -34.9374), "Recife", false),
        ("ti_barro", "TI Barro", .terminal, Coordenada(-8.0976, -34.9452), "Recife", true),
        // Metrô — Linha Sul
        ("m_largo_da_paz", "Estação Largo da Paz", .estacao, Coordenada(-8.0905, -34.9028), "Recife", false),
        ("m_imbiribeira", "Estação Imbiribeira", .estacao, Coordenada(-8.1008, -34.9072), "Recife", false),
        ("m_antonio_falcao", "Estação Antônio Falcão", .estacao, Coordenada(-8.1094, -34.9098), "Recife", false),
        ("m_shopping", "Estação Shopping", .estacao, Coordenada(-8.1162, -34.9118), "Recife", false),
        ("m_tancredo_neves", "Estação Tancredo Neves", .estacao, Coordenada(-8.1222, -34.9143), "Recife", false),
        ("m_aeroporto", "Estação Aeroporto", .estacao, Coordenada(-8.1290, -34.9178), "Recife", false),
        ("m_porta_larga", "Estação Porta Larga", .estacao, Coordenada(-8.1372, -34.9204), "Jaboatão dos Guararapes", false),
        ("m_monte_guararapes", "Estação Monte dos Guararapes", .estacao, Coordenada(-8.1462, -34.9229), "Jaboatão dos Guararapes", false),
        ("ti_prazeres", "TI Prazeres", .terminal, Coordenada(-8.1560, -34.9255), "Jaboatão dos Guararapes", true),
        ("ti_cajueiro_seco", "TI Cajueiro Seco", .terminal, Coordenada(-8.1662, -34.9290), "Jaboatão dos Guararapes", true),
        // Corredor Boa Viagem
        ("p_cabanga", "Cabanga", .parada, Coordenada(-8.0835, -34.8885), "Recife", false),
        ("p_pina", "Pina", .parada, Coordenada(-8.0930, -34.8848), "Recife", false),
        ("p_bv_conselheiro", "Boa Viagem · Conselheiro Aguiar", .parada, Coordenada(-8.1130, -34.8975), "Recife", false),
        ("p_bv_pracinha", "Boa Viagem · Pracinha", .parada, Coordenada(-8.1305, -34.8998), "Recife", false),
        ("p_bv_setubal", "Boa Viagem · Setúbal", .parada, Coordenada(-8.1478, -34.9058), "Recife", false),
        ("p_piedade_bvm", "Piedade · Bernardo Vieira de Melo", .parada, Coordenada(-8.1700, -34.9137), "Jaboatão dos Guararapes", false),
        ("p_imbiribeira_masc", "Imbiribeira · Mascarenhas de Morais", .parada, Coordenada(-8.1015, -34.9052), "Recife", false),
        ("p_shopping_recife", "Shopping Recife (parada)", .parada, Coordenada(-8.1185, -34.9050), "Recife", false),
        ("p_jardim_jordao", "Jardim Jordão · BR-101", .parada, Coordenada(-8.1180, -34.9380), "Jaboatão dos Guararapes", false),
        ("p_prazeres_br101", "Prazeres · BR-101", .parada, Coordenada(-8.1545, -34.9310), "Jaboatão dos Guararapes", false),
        ("p_piedade_barreto", "Piedade · Barreto de Menezes", .parada, Coordenada(-8.1640, -34.9205), "Jaboatão dos Guararapes", false),
        // Bicicleta compartilhada — só na orla, como última milha (Etapa 1:
        // bicicleta e caminhada são viáveis apenas em trechos curtos de conexão).
        ("b_pina", "Bike · Pina", .bicicletario, Coordenada(-8.0905, -34.8830), "Recife", false),
        ("b_pracinha", "Bike · Pracinha de Boa Viagem", .bicicletario, Coordenada(-8.1312, -34.8992), "Recife", false),
        ("b_piedade", "Bike · Piedade", .bicicletario, Coordenada(-8.1708, -34.9124), "Jaboatão dos Guararapes", false),
    ]

    // MARK: Linhas

    struct DefinicaoLinha {
        let nome: String
        let modal: Modal
        let paradas: [String]
        let intervaloMin: Double
        /// Segmento viário de cada salto (índice do salto → nome), para interdições.
        var segmentos: [Int: String] = [:]
    }

    static let linhas: [DefinicaoLinha] = [
        DefinicaoLinha(nome: "Alimentadora Carmo ⇄ TI Rio Doce", modal: .onibus,
                       paradas: ["p_carmo", "p_bairro_novo", "p_casa_caiada", "ti_rio_doce"], intervaloMin: 20),
        DefinicaoLinha(nome: "Rio Doce ⇄ Cais de Santa Rita", modal: .onibus,
                       paradas: ["ti_rio_doce", "p_casa_caiada", "p_bairro_novo", "p_carmo", "p_varadouro",
                                 "e_salgadinho", "e_tacaruna", "e_santo_amaro", "t_cais_santa_rita"],
                       intervaloMin: 15,
                       segmentos: [4: "Complexo de Salgadinho", 7: "Av. Cruz Cabugá"]),
        DefinicaoLinha(nome: "BRT Norte-Sul", modal: .brt,
                       paradas: ["ti_pe15", "e_salgadinho", "e_tacaruna", "e_santo_amaro", "t_cais_santa_rita"],
                       intervaloMin: 6,
                       segmentos: [0: "Complexo de Salgadinho", 3: "Av. Cruz Cabugá"]),
        DefinicaoLinha(nome: "Alimentadora Varadouro ⇄ TI PE-15", modal: .onibus,
                       paradas: ["p_varadouro", "p_peixinhos", "ti_pe15"], intervaloMin: 20),
        DefinicaoLinha(nome: "Cais de Santa Rita ⇄ Piedade (via Boa Viagem)", modal: .onibus,
                       paradas: ["t_cais_santa_rita", "p_cabanga", "p_pina", "p_bv_conselheiro", "p_bv_pracinha",
                                 "p_bv_setubal", "p_piedade_bvm"],
                       intervaloMin: 12,
                       segmentos: [1: "Av. Antônio de Góes", 2: "Av. Antônio de Góes", 4: "Av. Conselheiro Aguiar"]),
        DefinicaoLinha(nome: "TI Joana Bezerra ⇄ Boa Viagem", modal: .onibus,
                       paradas: ["ti_joana_bezerra", "p_imbiribeira_masc", "p_shopping_recife", "p_bv_pracinha"],
                       intervaloMin: 15,
                       segmentos: [0: "Av. Mascarenhas de Morais", 1: "Av. Mascarenhas de Morais"]),
        DefinicaoLinha(nome: "TI Barro ⇄ Piedade (via BR-101)", modal: .onibus,
                       paradas: ["ti_barro", "p_jardim_jordao", "p_prazeres_br101", "p_piedade_barreto", "p_piedade_bvm"],
                       intervaloMin: 20,
                       segmentos: [0: "BR-101 Sul", 1: "BR-101 Sul"]),
        DefinicaoLinha(nome: "Alimentadora TI Prazeres ⇄ Piedade", modal: .onibus,
                       paradas: ["ti_prazeres", "p_piedade_barreto", "p_piedade_bvm"], intervaloMin: 15,
                       segmentos: [0: "Av. Barreto de Menezes"]),
        DefinicaoLinha(nome: "Metrô · Linha Centro", modal: .metro,
                       paradas: ["m_recife", "ti_joana_bezerra", "m_afogados", "m_ipiranga", "m_mangueira",
                                 "m_santa_luzia", "m_werneck", "ti_barro"], intervaloMin: 10),
        DefinicaoLinha(nome: "Metrô · Linha Sul", modal: .metro,
                       paradas: ["m_recife", "ti_joana_bezerra", "m_largo_da_paz", "m_imbiribeira", "m_antonio_falcao",
                                 "m_shopping", "m_tancredo_neves", "m_aeroporto", "m_porta_larga",
                                 "m_monte_guararapes", "ti_prazeres", "ti_cajueiro_seco"], intervaloMin: 8),
        DefinicaoLinha(nome: "Bicicleta compartilhada · Orla", modal: .bicicleta,
                       paradas: ["b_pina", "b_pracinha", "b_piedade"], intervaloMin: 2),
    ]

    // MARK: Construção

    private struct Construtor {
        var nos: [No] = []
        var arestas: [Aresta] = []
        var ids: [String: Int] = [:]
        var plataformas: [Int: [(linha: String, id: Int, intervalo: Double)]] = [:]

        mutating func no(_ chave: String, _ nome: String, _ tipo: TipoNo, _ c: Coordenada,
                         municipio: String?, integrado: Bool = false,
                         linha: String? = nil, rua: Int? = nil) -> Int {
            let id = nos.count
            nos.append(No(id: id, chave: chave, nome: nome, tipo: tipo, coordenada: c,
                          linha: linha, noDeRua: rua, municipio: municipio, integrado: integrado))
            ids[chave] = id
            return id
        }

        mutating func aresta(_ o: Int, _ d: Int, _ modal: Modal, _ tipo: TipoAresta,
                             tempo: Double, custo: Double, co2: Double, km: Double,
                             linha: String? = nil, segmento: String? = nil) {
            arestas.append(Aresta(id: arestas.count, origem: o, destino: d, modal: modal, tipo: tipo,
                                  tempo: tempo, custo: custo, co2: co2, distanciaKm: km,
                                  linha: linha, segmento: segmento))
        }

        func distancia(_ a: Int, _ b: Int) -> Double {
            nos[a].coordenada.distanciaKm(ate: nos[b].coordenada)
        }

        mutating func adicionar(_ l: DefinicaoLinha) {
            let P = Parametros.self
            let (vel, sinu, co2km, tarifa): (Double, Double, Double, Double) = switch l.modal {
            case .metro: (P.velocidadeMetro, P.sinuosidadeMetro, P.co2Metro, P.tarifaMetro)
            case .brt: (P.velocidadeBRT, P.sinuosidadeViaria, P.co2BRT, P.tarifaOnibus)
            case .bicicleta: (P.velocidadeBicicleta, P.sinuosidadeBicicleta, 0, P.tarifaBicicleta)
            default: (P.velocidadeOnibus, P.sinuosidadeViaria, P.co2Onibus, P.tarifaOnibus)
            }
            var plat: [Int] = []
            for chave in l.paradas {
                let rua = ids[chave]!
                let p = no("\(l.nome)@\(chave)", nos[rua].nome, .plataforma, nos[rua].coordenada,
                           municipio: nos[rua].municipio, linha: l.nome, rua: rua)
                plat.append(p)
                plataformas[rua, default: []].append((l.nome, p, l.intervaloMin))
                let espera = l.modal == .bicicleta ? 1.0 : l.intervaloMin / 2
                aresta(rua, p, l.modal, .embarque, tempo: espera, custo: tarifa, co2: 0, km: 0, linha: l.nome)
                aresta(p, rua, l.modal, .desembarque, tempo: 0, custo: 0, co2: 0, km: 0, linha: l.nome)
            }
            for i in 0..<(plat.count - 1) {
                let km = distancia(plat[i], plat[i + 1]) * sinu
                let t = km / vel * 60
                let seg = l.segmentos[i]
                aresta(plat[i], plat[i + 1], l.modal, .viagem, tempo: t, custo: 0, co2: km * co2km, km: km,
                       linha: l.nome, segmento: seg)
                aresta(plat[i + 1], plat[i], l.modal, .viagem, tempo: t, custo: 0, co2: km * co2km, km: km,
                       linha: l.nome, segmento: seg)
            }
        }

        /// Transbordo sem nova tarifa entre linhas de um terminal integrado.
        mutating func integrarTerminais() {
            for (rua, lista) in plataformas where nos[rua].integrado {
                for a in lista {
                    for b in lista where a.linha != b.linha {
                        aresta(a.id, b.id, .transbordo, .transbordo,
                               tempo: Parametros.tempoInternoTerminalMin + b.intervalo / 2,
                               custo: 0, co2: 0, km: 0, linha: b.linha)
                    }
                }
            }
        }

        mutating func caminhadas() {
            let rua = nos.filter { $0.tipo != .plataforma }.map(\.id)
            for a in rua {
                for b in rua where a != b {
                    let d = distancia(a, b)
                    guard d <= Parametros.raioCaminhadaKm else { continue }
                    let km = d * Parametros.sinuosidadeCaminhada
                    aresta(a, b, .caminhada, .caminhada,
                           tempo: km / Parametros.velocidadeCaminhada * 60, custo: 0, co2: 0, km: km)
                }
            }
        }

        mutating func aplicativo() {
            let locais = nos.filter { $0.tipo == .local }.map(\.id)
            let hubs = nos.filter { $0.tipo == .terminal || $0.tipo == .estacao }.map(\.id)
            func ligar(_ a: Int, _ b: Int) {
                let km = distancia(a, b) * Parametros.sinuosidadeViaria
                let viagem = km / Parametros.velocidadeAplicativo * 60
                let custo = max(Parametros.appMinima,
                                Parametros.appBandeirada + Parametros.appPorKm * km + Parametros.appPorMinuto * viagem)
                aresta(a, b, .aplicativo, .direta, tempo: Parametros.appEsperaMin + viagem,
                       custo: (custo * 100).rounded() / 100, co2: km * Parametros.co2Aplicativo, km: km)
            }
            for a in locais {
                for b in locais where a != b { ligar(a, b) }
                for h in hubs where distancia(a, h) <= Parametros.raioAplicativoAteEstacaoKm {
                    ligar(a, h)
                    ligar(h, a)
                }
            }
        }
    }

    private static func construir() -> Grafo {
        var c = Construtor()
        for l in locais {
            _ = c.no(l.0, l.1, .local, l.2, municipio: l.3)
        }
        for p in pontos {
            _ = c.no(p.0, p.1, p.2, p.3, municipio: p.4, integrado: p.5)
        }
        for l in linhas { c.adicionar(l) }
        c.integrarTerminais()
        c.caminhadas()
        c.aplicativo()
        return Grafo(nome: "Rede RMR expandida",
                     descricao: "Olinda → Recife → Jaboatão: metrô (Linhas Centro e Sul), BRT Norte-Sul, "
                         + "corredores de ônibus, bicicleta compartilhada, aplicativo e caminhada, "
                         + "com transbordo integrado nos terminais do SEI.",
                     nos: c.nos, arestas: c.arestas)
    }

    /// Códigos curtos das linhas para a interface (não são números oficiais).
    public static let codigos: [String: String] = [
        "Alimentadora Carmo ⇄ TI Rio Doce": "A·RD",
        "Rio Doce ⇄ Cais de Santa Rita": "RD·CS",
        "BRT Norte-Sul": "N-S",
        "Alimentadora Varadouro ⇄ TI PE-15": "A·PE",
        "Cais de Santa Rita ⇄ Piedade (via Boa Viagem)": "CS·PD",
        "TI Joana Bezerra ⇄ Boa Viagem": "JB·BV",
        "TI Barro ⇄ Piedade (via BR-101)": "BR·PD",
        "Alimentadora TI Prazeres ⇄ Piedade": "A·PZ",
        "Metrô · Linha Centro": "Centro",
        "Metrô · Linha Sul": "Sul",
        "Bicicleta compartilhada · Orla": "Orla",
    ]

    /// Segmentos viários que podem ser interditados (cenário de alagamento).
    public static var segmentosViarios: [String] {
        Array(Set(linhas.flatMap { $0.segmentos.values })).sorted()
    }
}
