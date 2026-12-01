import { Icone } from './Icone'

const EQUIPE = ['Nicolas Abreu', 'João Luiz Cardozo', 'Miguel Albuquerque', 'Igor Gabriel', 'Luca Aguiar']

export function Projeto() {
  return (
    <div className="pagina">
      <div className="hero">
        <img src={`${import.meta.env.BASE_URL}icone.png`} alt="" width={72} height={72} />
        <div>
          <h1>Rumo</h1>
          <p>Rotas multimodais de baixo carbono na Região Metropolitana do Recife</p>
        </div>
      </div>

      <section className="cartao">
        <h3>O problema</h3>
        <p>
          Encontrar a melhor rota entre a Igreja da Sé (Olinda) e a Igrejinha de Piedade (Jaboatão dos Guararapes),
          combinando ônibus, BRT, metrô, aplicativo, bicicleta e caminhada. “Melhor” depende de três critérios ao mesmo
          tempo: tempo, custo e emissão de CO₂. É o problema de caminho mínimo multiobjetivo num grafo dirigido e ponderado G = (V, E).
        </p>
      </section>

      <section className="cartao">
        <h3>Modelo e algoritmos</h3>
        <ul className="lista-simples">
          <li><strong>Grafo:</strong> 113 nós e 644 arestas. Cada parada é um nó de rua e, para cada linha que passa nela, um nó “dentro da linha”: a tarifa é cobrada no embarque e os terminais integrados do SEI permitem trocar de linha sem nova tarifa.</li>
          <li><strong>Dijkstra</strong> com heap binário, um critério por vez: O((|V| + |E|) log |V|).</li>
          <li><strong>A*</strong> com heurística admissível: distância em linha reta ÷ maior velocidade do grafo.</li>
          <li><strong>Busca de Pareto (Martins)</strong>: todas as rotas não dominadas em tempo, custo e CO₂.</li>
          <li><strong>Escolha</strong>: α·tempo + β·custo + γ·CO₂ sobre o total de cada rota (ou Tchebycheff).</li>
        </ul>
      </section>

      <section className="cartao">
        <h3>Sobre esta versão web</h3>
        <p>
          O app original foi feito em Swift para iPhone. Esta versão roda no navegador, em qualquer aparelho, com o mesmo
          motor de cálculo traduzido para TypeScript e os mesmos dados. Os resultados foram conferidos com o app em Swift
          por testes automáticos: as rotas, os tempos, os custos e as emissões são idênticos.
        </p>
        <p className="ajuda">No mapa, o traçado liga as paradas em linha reta; o cálculo é sempre feito no grafo.</p>
      </section>

      <section className="cartao">
        <h3>Dados e limitações</h3>
        <ul className="lista-simples ajuda">
          <li>Coordenadas aproximadas de pontos reais da RMR; a sequência de estações das Linhas Centro e Sul do metrô segue a rede real.</li>
          <li>As linhas de ônibus são corredores descritivos, sem a numeração nem o itinerário oficiais do Grande Recife Consórcio.</li>
          <li>Tarifas (ônibus R$ 4,30; metrô R$ 4,25), frequências, velocidades e fatores de emissão (ônibus 40, BRT 32, metrô 7, aplicativo 130 g CO₂ por passageiro·km) são estimativas de referência.</li>
          <li>O grafo é fixo por faixa horária (pico e fora de pico). Chuva e alagamento são cenários simulados, não previsão em tempo real.</li>
        </ul>
      </section>

      <section className="cartao">
        <h3>Equipe</h3>
        <div className="equipe">
          {EQUIPE.map(n => (
            <div key={n} className="pessoa"><span className="avatar">{n[0]}</span>{n}</div>
          ))}
        </div>
      </section>

      <a className="cartao link-github" href="https://github.com/devvluca/rumo-apca" target="_blank" rel="noreferrer">
        <Icone nome="github" tamanho={22} /> Código no GitHub: devvluca/rumo-apca
      </a>

      <p className="creditos">APCA · Análise, Projeto e Complexidade de Algoritmos<br />Prof. Marcelo Leonardo · Faculdade Nova Roma · 2026.2</p>
    </div>
  )
}
