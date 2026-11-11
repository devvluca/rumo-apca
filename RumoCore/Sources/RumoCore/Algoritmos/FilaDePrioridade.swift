/// Heap binário mínimo — equivalente ao `heapq` do Python usado no projeto.
/// Inserir e remover o mínimo custam O(log n); é isso que gera o fator
/// log |V| na complexidade O((|V| + |E|) log |V|) do Dijkstra.
public struct FilaDePrioridade<Elemento: Comparable> {
    public private(set) var elementos: [Elemento] = []
    public private(set) var insercoes = 0
    public private(set) var remocoes = 0
    public private(set) var maiorTamanho = 0

    public init() {}

    public var estaVazia: Bool { elementos.isEmpty }
    public var count: Int { elementos.count }
    public var minimo: Element? { elementos.first }
    public typealias Element = Elemento

    public mutating func inserir(_ e: Elemento) {
        insercoes += 1
        elementos.append(e)
        subir(elementos.count - 1)
        maiorTamanho = max(maiorTamanho, elementos.count)
    }

    public mutating func removerMinimo() -> Elemento? {
        guard !elementos.isEmpty else { return nil }
        remocoes += 1
        elementos.swapAt(0, elementos.count - 1)
        let m = elementos.removeLast()
        if !elementos.isEmpty { descer(0) }
        return m
    }

    /// Conteúdo em ordem crescente (cópia) — usado só para o rastreamento passo a passo.
    public func ordenados() -> [Elemento] { elementos.sorted() }

    private mutating func subir(_ i: Int) {
        var filho = i
        while filho > 0 {
            let pai = (filho - 1) / 2
            guard elementos[filho] < elementos[pai] else { return }
            elementos.swapAt(filho, pai)
            filho = pai
        }
    }

    private mutating func descer(_ i: Int) {
        var pai = i
        let n = elementos.count
        while true {
            let esq = 2 * pai + 1
            let dir = esq + 1
            var menor = pai
            if esq < n && elementos[esq] < elementos[menor] { menor = esq }
            if dir < n && elementos[dir] < elementos[menor] { menor = dir }
            if menor == pai { return }
            elementos.swapAt(pai, menor)
            pai = menor
        }
    }
}
