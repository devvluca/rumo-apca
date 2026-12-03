import { REDE } from '../motor/dados'
import { Cartao, Metrica } from './Cartao'
import { Icone } from './Icone'

const EQUIPE: [string, string][] = [
  ['Nicolas Abreu', 'Revisão da literatura'],
  ['João Luiz Cardozo', 'Coleta de dados'],
  ['Miguel Albuquerque', 'Viabilidade das variáveis'],
  ['Igor Gabriel', 'Modelagem do grafo'],
  ['Luca Aguiar', 'Algoritmos e complexidade'],
]

/** Ícone vetorial do Rumo (o mesmo desenho do IconeRumo do app). */
export function IconeRumo({ tamanho = 96 }: { tamanho?: number }) {
  const s = 100
  return (
    <svg width={tamanho} height={tamanho} viewBox={`0 0 ${s} ${s}`} className="icone-rumo" aria-hidden="true">
      <defs>
        <linearGradient id="marca" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(5,140,107)" /><stop offset="1" stopColor="rgb(13,92,158)" />
        </linearGradient>
      </defs>
      <rect width={s} height={s} rx={22.5} fill="url(#marca)" />
      <path d="M26 76 C70 80 30 24 74 27" fill="none" stroke="#fff" strokeWidth={8.5} strokeLinecap="round" />
      <circle cx={26} cy={76} r={8.5} fill="#fff" />
      <circle cx={26} cy={76} r={4} fill="rgb(5,115,102)" />
      <circle cx={74} cy={27} r={13} fill="#fff" />
      <g transform="translate(67.5 20.5) scale(0.55)">
        <path fill="rgb(8,150,107)" d="M6.05 8.05c-2.73 2.73-2.73 7.15-.02 9.88 1.47-3.4 4.09-6.24 7.37-7.93-2.78 2.35-4.73 5.63-5.4 9.34 2.6 1.23 5.8.78 7.95-1.37C19.43 14.47 20 4 20 4S9.53 4.57 6.05 8.05z" />
      </g>
    </svg>
  )
}

export function Projeto() {
  const g = REDE
  const linhas = new Set(g.nos.map(n => n.linha).filter(Boolean)).size
  const item = (t: string, d: string) => (
    <div className="item-alg"><strong>{t}</strong><p>{d}</p></div>
  )
  return (
    <div className="pagina">
      <h1 className="titulo-grande">Projeto</h1>
      <header className="hero">
        <IconeRumo />
        <h2>Rumo</h2>
        <p>Rotas multimodais de baixo carbono na Região Metropolitana do Recife</p>
      </header>

      <Cartao titulo="O problema" icone="mapa">
        <p className="texto-15">
          Encontrar a melhor rota entre a Igreja da Sé (Olinda) e a Igrejinha de Piedade (Jaboatão dos Guararapes) combinando
          ônibus, BRT, metrô, aplicativo, bicicleta e caminhada. “Melhor” depende de três critérios ao mesmo tempo: tempo, custo
          e emissão de CO₂. É o problema de caminho mínimo multiobjetivo num grafo direcionado e ponderado G = (V, E).
        </p>
      </Cartao>

      <Cartao titulo="Modelo em grafo" icone="grafo">
        <div className="metricas-lab">
          <Metrica valor={String(g.V)} legenda="nós |V|" />
          <Metrica valor={String(g.E)} legenda="arestas |E|" />
          <Metrica valor={String(linhas)} legenda="linhas" />
        </div>
        <p className="nota-13">
          Cada parada existe como nó de rua e, para cada linha que passa nela, como nó “dentro da linha”. A tarifa fica na aresta
          de embarque; nos terminais integrados do SEI há arestas de transbordo sem nova tarifa. Cada aresta guarda tempo (min),
          custo (R$) e CO₂ (g).
        </p>
      </Cartao>

      <Cartao titulo="Algoritmos" icone="cpu">
        {item('Dijkstra', 'Fila de prioridade (heap binário), um critério por vez. O((|V|+|E|) log |V|).')}
        {item('A*', 'Dijkstra guiado por h(n) = distância em linha reta ÷ velocidade máxima do grafo: admissível e consistente.')}
        {item('Pareto multicritério', 'Rotulagem de Martins: mantém, em cada nó, todos os rótulos (tempo, custo, CO₂) não dominados. Gera a fronteira completa de rotas.')}
        {item('Escolha da recomendada', 'α·tempo + β·custo + γ·CO₂ sobre os totais de cada rota (ou Tchebycheff), com os pesos definidos pelo usuário.')}
      </Cartao>

      <Cartao titulo="Equipe" icone="pessoas">
        <div className="equipe">
          {EQUIPE.map(([nome, papel]) => (
            <div key={nome} className="pessoa">
              <span className="avatar">{nome[0]}</span>
              <div><strong>{nome}</strong><small>{papel}</small></div>
            </div>
          ))}
        </div>
      </Cartao>

      <Cartao titulo="Dados e limitações" icone="alerta">
        <ul className="limitacoes">
          <li>Coordenadas aproximadas de pontos reais da RMR; a sequência de estações das Linhas Centro e Sul do metrô segue a rede real.</li>
          <li>As linhas de ônibus são corredores descritivos (não reproduzem numeração nem itinerário oficial do Grande Recife Consórcio).</li>
          <li>Tarifas (ônibus R$ 4,30; metrô R$ 4,25), frequências, velocidades e fatores de emissão (ônibus 40, BRT 32, metrô 7, aplicativo 130 g CO₂/pass·km) são estimativas de referência e devem ser atualizados com dados oficiais.</li>
          <li>O grafo é estático por faixa horária (pico / fora de pico). Condições climáticas entram como cenário simulado, não como previsão em tempo real.</li>
          <li>O desenho das rotas no mapa segue as ruas do OpenStreetMap apenas para exibição; o cálculo é sempre feito no grafo do projeto. Esta versão web usa o mesmo motor do app em Swift, traduzido para TypeScript e conferido por testes automáticos.</li>
        </ul>
      </Cartao>

      <Cartao titulo="ODS 11" icone="folhaCirculo">
        <p className="texto-15">Cidades e comunidades sustentáveis: o Rumo mostra lado a lado o custo ambiental de cada opção e permite priorizar modais de baixo carbono.</p>
      </Cartao>

      <p className="creditos">
        APCA · Análise, Projeto e Complexidade de Algoritmos<br />Prof. Marcelo Leonardo · Faculdade Nova Roma · 2026.2<br />
        <a href="https://github.com/devvluca/rumo-apca" target="_blank" rel="noreferrer"><Icone nome="github" tamanho={13} /> devvluca/rumo-apca</a>
      </p>
    </div>
  )
}
