import Foundation

/// Gerador pseudoaleatório determinístico (SplitMix64) — mesma semente, mesmo grafo.
public struct GeradorAleatorio: RandomNumberGenerator, Sendable {
    private var estado: UInt64
    public init(semente: UInt64) { estado = semente }
    public mutating func next() -> UInt64 {
        estado &+= 0x9E37_79B9_7F4A_7C15
        var z = estado
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}

/// Redes multimodais sintéticas para medir escalabilidade: pontos espalhados
/// numa área proporcional a |V|, ligados aos vizinhos mais próximos por
/// ônibus e caminhada, mais algumas linhas de metrô atravessando a área.
public enum GeradorSintetico {

    public static func rede(nos n: Int, semente: UInt64 = 42) -> Grafo {
        var rng = GeradorAleatorio(semente: semente &+ UInt64(n))
        // ~4 pontos por km² (densidade urbana de paradas)
        let lado = max(2.0, (Double(n) / 4).squareRoot())
        let origem = Coordenada(-8.0, -34.9)
        let kmPorGrauLat = 110.574
        let kmPorGrauLon = 111.320 * cos(origem.latitude * .pi / 180)

        var nos: [No] = []
        nos.reserveCapacity(n)
        var xy: [(Double, Double)] = []
        for i in 0..<n {
            let x = Double.random(in: 0..<lado, using: &rng)
            let y = Double.random(in: 0..<lado, using: &rng)
            xy.append((x, y))
            nos.append(No(id: i, chave: "n\(i)", nome: "Ponto \(i)", tipo: .parada,
                          coordenada: Coordenada(origem.latitude - y / kmPorGrauLat,
                                                 origem.longitude + x / kmPorGrauLon),
                          linha: nil, noDeRua: nil, municipio: nil, integrado: false))
        }

        // grade de buckets para achar vizinhos próximos em ~O(1) cada
        let celula = 1.0
        let colunas = Int(lado / celula) + 1
        var buckets = [[Int]](repeating: [], count: colunas * colunas)
        func chave(_ p: (Double, Double)) -> Int {
            min(colunas - 1, Int(p.1 / celula)) * colunas + min(colunas - 1, Int(p.0 / celula))
        }
        for i in 0..<n { buckets[chave(xy[i])].append(i) }

        var arestas: [Aresta] = []
        func ligar(_ a: Int, _ b: Int, _ modal: Modal, vel: Double, sinu: Double, custo: Double, co2km: Double) {
            let dx = xy[a].0 - xy[b].0, dy = xy[a].1 - xy[b].1
            let km = (dx * dx + dy * dy).squareRoot() * sinu
            arestas.append(Aresta(id: arestas.count, origem: a, destino: b, modal: modal, tipo: .viagem,
                                  tempo: km / vel * 60, custo: custo, co2: km * co2km, distanciaKm: km,
                                  linha: nil, segmento: nil))
        }

        let k = 4
        for i in 0..<n {
            let cx = min(colunas - 1, Int(xy[i].0 / celula))
            let cy = min(colunas - 1, Int(xy[i].1 / celula))
            var candidatos: [(Int, Double)] = []
            var raio = 1
            while candidatos.count < k + 1 && raio <= colunas {
                candidatos.removeAll(keepingCapacity: true)
                for yy in max(0, cy - raio)...min(colunas - 1, cy + raio) {
                    for xx in max(0, cx - raio)...min(colunas - 1, cx + raio) {
                        for j in buckets[yy * colunas + xx] where j != i {
                            let dx = xy[i].0 - xy[j].0, dy = xy[i].1 - xy[j].1
                            candidatos.append((j, dx * dx + dy * dy))
                        }
                    }
                }
                raio += 1
            }
            candidatos.sort { $0.1 < $1.1 }
            for (j, _) in candidatos.prefix(k) {
                ligar(i, j, .onibus, vel: Parametros.velocidadeOnibus, sinu: Parametros.sinuosidadeViaria,
                      custo: 0.9, co2km: Parametros.co2Onibus)
                ligar(i, j, .caminhada, vel: Parametros.velocidadeCaminhada, sinu: Parametros.sinuosidadeCaminhada,
                      custo: 0, co2km: 0)
            }
        }

        // linhas de metrô: ~1 linha a cada 8 km de lado, ligando pontos ao longo de uma faixa
        let linhas = max(1, Int(lado / 8))
        for l in 0..<linhas {
            let horizontal = l % 2 == 0
            let pos = lado * (Double(l / 2) + 0.5) / Double(max(1, (linhas + 1) / 2))
            var estacoes = (0..<n).filter {
                abs((horizontal ? xy[$0].1 : xy[$0].0) - pos) < 0.25
            }
            estacoes.sort { horizontal ? xy[$0].0 < xy[$1].0 : xy[$0].1 < xy[$1].1 }
            var filtradas: [Int] = []
            for e in estacoes {
                if let u = filtradas.last {
                    let d = horizontal ? xy[e].0 - xy[u].0 : xy[e].1 - xy[u].1
                    if d < 1.2 { continue }
                }
                filtradas.append(e)
            }
            for i in 0..<max(0, filtradas.count - 1) {
                ligar(filtradas[i], filtradas[i + 1], .metro, vel: Parametros.velocidadeMetro,
                      sinu: Parametros.sinuosidadeMetro, custo: 0.5, co2km: Parametros.co2Metro)
                ligar(filtradas[i + 1], filtradas[i], .metro, vel: Parametros.velocidadeMetro,
                      sinu: Parametros.sinuosidadeMetro, custo: 0.5, co2km: Parametros.co2Metro)
            }
        }

        return Grafo(nome: "Sintético \(n)", nos: nos, arestas: arestas)
    }
}

// MARK: - Benchmark

public struct PontoBenchmark: Identifiable, Hashable, Sendable, Codable {
    public var id: String { "\(algoritmo)-\(V)" }
    public let algoritmo: String
    public let V: Int
    public let E: Int
    /// Média por consulta (ms).
    public let tempoMedioMs: Double
    public let nosExpandidosMedio: Double
    public let operacoesFilaMedio: Double
    /// (|V| + |E|) · log₂|V| — referência teórica.
    public var referenciaTeorica: Double { Double(V + E) * log2(Double(max(V, 2))) }
}

public enum Benchmark {
    public static let tamanhosPadrao = [100, 500, 1_000, 2_000, 5_000, 10_000, 20_000, 50_000]

    /// Mede Dijkstra e A* (critério tempo) em redes sintéticas crescentes.
    public static func escalabilidade(tamanhos: [Int] = tamanhosPadrao, consultas: Int = 20,
                                      semente: UInt64 = 7,
                                      progresso: ((Int, Int) -> Void)? = nil) -> [PontoBenchmark] {
        var saida: [PontoBenchmark] = []
        for (i, n) in tamanhos.enumerated() {
            let g = GeradorSintetico.rede(nos: n, semente: semente)
            var rng = GeradorAleatorio(semente: semente ^ 0xABCDEF)
            let pares = (0..<consultas).map { _ in (Int.random(in: 0..<n, using: &rng), Int.random(in: 0..<n, using: &rng)) }
            let vmax = g.velocidadeMaximaKmh

            func medir(_ nome: String, _ f: (Int, Int) -> ResultadoBusca) {
                var t = 0.0, exp = 0.0, ops = 0.0
                for (o, d) in pares {
                    let r = f(o, d)
                    t += r.metricas.duracaoSegundos
                    exp += Double(r.metricas.nosExpandidos)
                    ops += Double(r.metricas.insercoesFila + r.metricas.remocoesFila)
                }
                let q = Double(pares.count)
                saida.append(PontoBenchmark(algoritmo: nome, V: g.V, E: g.E, tempoMedioMs: t / q * 1000,
                                            nosExpandidosMedio: exp / q, operacoesFilaMedio: ops / q))
            }
            medir("Dijkstra") { Busca.dijkstra(g, de: $0, para: $1, criterio: .tempo) }
            medir("A*") { Busca.aEstrela(g, de: $0, para: $1, velocidadeKmh: vmax) }
            progresso?(i + 1, tamanhos.count)
        }
        return saida
    }
}
