# Rumo — rotas multimodais de baixo carbono na RMR

App iOS (SwiftUI, iOS 26+) do projeto de **APCA** (Análise, Projeto e Complexidade de Algoritmos — Prof. Marcelo Leonardo, Faculdade Nova Roma, 2026.2).
Calcula rotas entre a **Igreja da Sé (Olinda)** e a **Igrejinha de Piedade (Jaboatão dos Guararapes)** combinando ônibus, BRT, metrô, aplicativo, bicicleta e caminhada, otimizando **tempo, custo e CO₂** ao mesmo tempo.

Equipe: Nicolas Abreu · João Luiz Cardozo · Miguel Albuquerque · Igor Gabriel · Luca Aguiar

**Versão web (abre em qualquer navegador): https://devvluca.github.io/rumo-apca/**
A pasta `Web/` tem o mesmo motor traduzido para TypeScript (React + Leaflet), com os dados exportados do RumoCore. Os testes em `Web/src/motor/__tests__` conferem que as rotas, tempos, custos e emissões são idênticos aos do app em Swift.

| Rotas | Itinerário | Laboratório |
|---|---|---|
| ![](Capturas/01-rotas.png) | ![](Capturas/02-itinerario.png) | ![](Capturas/03-laboratorio.png) |

## Como rodar

1. Abra `Rumo.xcodeproj` no Xcode (o projeto é gerado por `xcodegen generate` a partir de `project.yml`).
2. Escolha um simulador de iPhone e rode (⌘R). Não precisa de conta de desenvolvedor para o simulador.

Pela linha de comando:

```bash
cd RumoCore && swift test                                  # 16 testes do motor de rotas
cd RumoCore && swift run -c release rumo-bench ../Resultados   # achados, Dijkstra × A* nos cenários e escalabilidade
```

## Estrutura

```
RumoCore/                      motor de rotas (pacote Swift, sem dependência de UI)
  Modelo/Grafo.swift           G = (V, E): nós, arestas (tempo, custo, CO₂), lista de adjacência
  Modelo/Cenario.swift         pico × fora de pico, chuva, alagamento/interdição
  Modelo/Rota.swift            caminho → trechos (embarque, viagem, transbordo, caminhada)
  Algoritmos/FilaDePrioridade  heap binário (equivalente ao heapq do Python)
  Algoritmos/BuscaCaminhoMinimo  Dijkstra, A*, soma ponderada por aresta (Etapa 2), rastreio passo a passo, admissibilidade
  Algoritmos/Multiobjetivo     Pareto multicritério (rotulagem de Martins) + escolha por soma ponderada ou Tchebycheff
  Dados/Quadro2.swift          grafo da Etapa 2 sem alterações (6 nós, 6 arestas)
  Dados/RedeRMR.swift          rede expandida (113 nós, 644 arestas, 11 linhas)
  Dados/GeradorSintetico.swift redes sintéticas + benchmark de escalabilidade
  Sources/RumoBench            executável que gera Resultados/
App/                           interface SwiftUI (Liquid Glass, MapKit, Swift Charts)
  Rotas/                       mapa, painel de rotas, itinerário, prioridade (α, β, γ), condições
  Laboratorio/                 comparação de algoritmos, fronteira de Pareto, sensibilidade, rastreio, escalabilidade
  Projeto/                     sobre o projeto, equipe, limitações
Resultados/                    relatorio-achados.txt, cenarios-dijkstra-astar.csv e escalabilidade.csv (para o artigo)
Capturas/                      telas do app
```

## Modelo

- **Grafo direcionado e ponderado.** Cada parada existe como nó "de rua" e, para cada linha que passa nela, como nó "dentro da linha" (plataforma).
- **Tarifa só no embarque.** Ela fica na aresta de embarque (rua → linha), junto com a espera média (metade do intervalo entre veículos).
- **Integração do SEI.** Nos terminais integrados há arestas de transbordo linha → linha sem nova tarifa.
- **Aplicativo.** Liga diretamente os lugares entre si e com terminais e estações até 12 km.
- **Pesos.** Tempo, custo e CO₂ de cada aresta saem da distância e dos `Parametros` (velocidades, sinuosidade, tarifas, emissões por passageiro-km).

## Achados sobre a Etapa 2 (para o artigo)

Reproduzindo o Quadro 2 exatamente como no relatório (`Resultados/relatorio-achados.txt`):

1. **O Quadro 4 está inconsistente com o Quadro 2.** Dijkstra por tempo escolhe o **aplicativo (35 min)**, não Ônibus → Metrô → Metrô → Ônibus. A fila de prioridade retira o destino (35) antes da Estação Joana Bezerra (37).
2. **A rota multimodal soma 82 min** (15 + 22 + 20 + 25), não 80.
3. **A heurística do A\* a 25 km/h não é admissível.** h(Igreja da Sé) = 56,6 min, mas o caminho real leva 35 min. Usar a maior velocidade em linha reta do grafo (40,4 km/h no Quadro 2) torna h admissível e consistente.
4. **Os limites por aresta distorcem os pesos.** A Etapa 2 divide cada aresta por limites de um trecho só (40 min, R$ 45, 3.300 g). Como a soma é linear, isso é o mesmo que dividir os totais da rota por esses limites: o tempo da multimodal (82 min) passa do dobro de 40, e o tempo pesa cerca de 2× mais do que o α indica. Resultado: 0,911 para o aplicativo e 1,150 para a multimodal, e o próprio código da Etapa 2 escolhe o aplicativo.
5. **Correção adotada no Rumo.** Primeiro a busca de Pareto encontra todas as rotas não dominadas, somando os critérios ao longo da rota inteira. Depois α·tempo + β·custo + γ·CO₂ é aplicado aos totais, cada um dividido pelo maior valor entre as rotas (82 min, R$ 42, 3.200 g). Com os pesos do projeto (0,5/0,3/0,2), a multimodal vence (0,633 contra 0,713). A recomendação só muda para o aplicativo a partir de α ≈ 0,56.

Na rede expandida, fora de pico, a recomendada é: a pé → ônibus até o Cais de Santa Rita → a pé até a Estação Recife → metrô Linha Sul até o TI Prazeres → ônibus integrado → a pé. São 1 h 45, R$ 8,55 e 535 g de CO₂, 83% a menos que o aplicativo. A fronteira tem 95 rotas e é calculada em cerca de 1 ms.

**Dijkstra × A\* nos cenários** (`Resultados/cenarios-dijkstra-astar.csv`, média de 20.000 consultas): fora do pico, o A\* expande de 6 a 12 nós contra 64 a 88 do Dijkstra e é de 2,3 a 3,5 vezes mais rápido, chegando sempre ao mesmo tempo ótimo. No pico a vantagem cai (68 contra 97 nós), porque a heurística continua usando a velocidade do metrô.

**Escalabilidade.** Dijkstra e A\* em redes sintéticas de 100 a 50.000 nós (`Resultados/escalabilidade.csv`): o crescimento acompanha (|V|+|E|)·log|V|, e o A\* expande de 2 a 3 vezes menos nós.

## Limitações (dizer no artigo)

- **Coordenadas aproximadas.** As Linhas Centro e Sul do metrô seguem a sequência real de estações. As linhas de ônibus são corredores **descritivos**, sem a numeração nem o itinerário oficiais do Grande Recife Consórcio.
- **Parâmetros estimados.** Tarifas (ônibus R$ 4,30; metrô R$ 4,25), frequências, velocidades e fatores de emissão são **estimativas de referência**. Devem ser substituídos pelos dados oficiais (Grande Recife, CBTU, apps).
- **Horário e clima simplificados.** O grafo é estático por faixa horária. Chuva e alagamento são cenários simulados, não previsão em tempo real.
- **Mapa só para exibição.** O traçado no mapa usa o MapKit apenas para desenhar. O cálculo é sempre feito no grafo.
