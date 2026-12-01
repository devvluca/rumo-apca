/** Heap binário mínimo (mesma implementação da FilaDePrioridade em Swift). */
export class FilaDePrioridade<T> {
  elementos: T[] = []
  insercoes = 0
  remocoes = 0
  maiorTamanho = 0
  constructor(private readonly menor: (a: T, b: T) => boolean) {}

  get vazia() { return this.elementos.length === 0 }

  inserir(e: T) {
    this.insercoes++
    this.elementos.push(e)
    this.subir(this.elementos.length - 1)
    this.maiorTamanho = Math.max(this.maiorTamanho, this.elementos.length)
  }

  removerMinimo(): T | undefined {
    const el = this.elementos
    if (!el.length) return undefined
    this.remocoes++
    const ultimo = el.length - 1
    ;[el[0], el[ultimo]] = [el[ultimo], el[0]]
    const m = el.pop()!
    if (el.length) this.descer(0)
    return m
  }

  ordenados(): T[] {
    return [...this.elementos].sort((a, b) => (this.menor(a, b) ? -1 : this.menor(b, a) ? 1 : 0))
  }

  private subir(i: number) {
    const el = this.elementos
    let filho = i
    while (filho > 0) {
      const pai = (filho - 1) >> 1
      if (!this.menor(el[filho], el[pai])) return
      ;[el[filho], el[pai]] = [el[pai], el[filho]]
      filho = pai
    }
  }

  private descer(i: number) {
    const el = this.elementos
    const n = el.length
    let pai = i
    for (;;) {
      const esq = 2 * pai + 1, dir = esq + 1
      let menor = pai
      if (esq < n && this.menor(el[esq], el[menor])) menor = esq
      if (dir < n && this.menor(el[dir], el[menor])) menor = dir
      if (menor === pai) return
      ;[el[pai], el[menor]] = [el[menor], el[pai]]
      pai = menor
    }
  }
}
