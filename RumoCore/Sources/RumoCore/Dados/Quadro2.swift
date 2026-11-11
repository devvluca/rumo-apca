import Foundation

/// Grafo do Quadro 2 da Etapa 2, reproduzido exatamente como no relatório
/// (mesmos nós, arestas, pesos e coordenadas do código Python do grupo).
public enum Quadro2 {
    public static let grafo: Grafo = {
        let dados: [(String, String, TipoNo, Coordenada)] = [
            ("Igreja_Se", "Igreja da Sé (Olinda)", .local, Coordenada(-7.9936, -34.8410)),
            ("Terminal_Rio_Doce", "Terminal Rio Doce", .terminal, Coordenada(-8.0089, -34.8776)),
            ("Estacao_Joana_Bezerra", "Estação Joana Bezerra", .estacao, Coordenada(-8.0672, -34.8944)),
            ("Terminal_Cais_Santa_Rita", "Terminal Cais de Santa Rita", .terminal, Coordenada(-8.0631, -34.8711)),
            ("Terminal_Barro", "Terminal Barro", .terminal, Coordenada(-8.0989, -34.9354)),
            ("Igrejinha_Piedade", "Igrejinha de Piedade (Jaboatão)", .local, Coordenada(-8.1839, -34.9375)),
        ]
        let nos = dados.enumerated().map { i, d in
            No(id: i, chave: d.0, nome: d.1, tipo: d.2, coordenada: d.3,
               linha: nil, noDeRua: nil, municipio: nil, integrado: false)
        }
        let idx = Dictionary(uniqueKeysWithValues: nos.map { ($0.chave, $0.id) })

        // (origem, destino, modal, tempo_min, custo_rs, co2_g) — Quadro 2
        let tabela: [(String, String, Modal, Double, Double, Double)] = [
            ("Igreja_Se", "Terminal_Rio_Doce", .onibus, 15, 3.50, 180),
            ("Igreja_Se", "Igrejinha_Piedade", .aplicativo, 35, 42.00, 3200),
            ("Terminal_Rio_Doce", "Estacao_Joana_Bezerra", .metro, 22, 3.50, 60),
            ("Terminal_Rio_Doce", "Terminal_Cais_Santa_Rita", .onibus, 18, 3.50, 210),
            ("Estacao_Joana_Bezerra", "Terminal_Barro", .metro, 20, 3.50, 55),
            ("Terminal_Barro", "Igrejinha_Piedade", .onibus, 25, 3.50, 230),
        ]
        let arestas = tabela.enumerated().map { i, t in
            let o = idx[t.0]!, d = idx[t.1]!
            return Aresta(id: i, origem: o, destino: d, modal: t.2,
                          tipo: t.2 == .aplicativo ? .direta : .viagem,
                          tempo: t.3, custo: t.4, co2: t.5,
                          distanciaKm: nos[o].coordenada.distanciaKm(ate: nos[d].coordenada),
                          linha: nil, segmento: nil)
        }
        return Grafo(nome: "Quadro 2 · Etapa 2",
                     descricao: "Recorte de 6 nós e 6 arestas usado pelo grupo na Etapa 2, sem alterações.",
                     nos: nos, arestas: arestas)
    }()

    /// Resultado declarado no Quadro 4 da Etapa 2 (para confronto).
    public static let quadro4TempoDeclaradoMin = 80.0
}
