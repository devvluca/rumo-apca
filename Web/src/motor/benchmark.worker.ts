/// <reference lib="webworker" />
import { TAMANHOS_LAB, medirTamanho } from './sintetico'

// Roda o benchmark fora da thread da interface, avisando o progresso a cada tamanho.
self.onmessage = () => {
  for (let i = 0; i < TAMANHOS_LAB.length; i++) {
    const pontos = medirTamanho(TAMANHOS_LAB[i])
    self.postMessage({ tipo: 'progresso', feitos: i + 1, total: TAMANHOS_LAB.length, pontos })
  }
  self.postMessage({ tipo: 'fim' })
}
