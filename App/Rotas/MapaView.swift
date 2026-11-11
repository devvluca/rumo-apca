import SwiftUI
import MapKit
import RumoCore

struct MapaView: View {
    @Environment(Planejador.self) private var planejador
    @State private var geometria = GeometriaRotas()
    @State private var posicao: MapCameraPosition = .automatic
    @State private var detente: DetentePainel = .medio
    @State private var mostrandoDetalhe = false
    @State private var buscando: CampoBusca?
    @State private var mostrandoPrioridade = false
    @State private var mostrandoCenario = false

    var body: some View {
        @Bindable var p = planejador
        GeometryReader { geo in
            ZStack(alignment: .top) {
                mapa
                    .ignoresSafeArea()

                VStack(spacing: 10) {
                    CartaoBusca(buscando: $buscando)
                    BarraChips(mostrandoPrioridade: $mostrandoPrioridade, mostrandoCenario: $mostrandoCenario)
                }
                .padding(.horizontal, 14)
                .padding(.top, 6)

                PainelInferior(detente: $detente, alturaDisponivel: geo.size.height) {
                    if mostrandoDetalhe, let sel = planejador.selecionada {
                        DetalheRotaView(avaliada: sel, voltar: {
                            withAnimation(.smooth) { mostrandoDetalhe = false }
                        })
                        .transition(.move(edge: .trailing).combined(with: .opacity))
                    } else {
                        ListaRotasView(abrir: { id in
                            withAnimation(.smooth) {
                                p.selecionadaID = id
                                mostrandoDetalhe = true
                                if detente == .compacto { detente = .medio }
                            }
                        })
                        .transition(.move(edge: .leading).combined(with: .opacity))
                    }
                }
            }
            .onChange(of: planejador.selecionada?.id, initial: true) { _, _ in
                enquadrar(alturaTela: geo.size.height)
                if let r = planejador.selecionada?.rota {
                    Task { await geometria.carregar(r) }
                }
            }
            .onChange(of: detente) { _, _ in enquadrar(alturaTela: geo.size.height) }
        }
        .sheet(item: $buscando) { campo in
            BuscaLocalView(campo: campo)
                .presentationDetents([.large])
        }
        .sheet(isPresented: $mostrandoPrioridade) {
            PrioridadeView()
                .presentationDetents([.medium, .large])
        }
        .sheet(isPresented: $mostrandoCenario) {
            CenarioView()
                .presentationDetents([.medium, .large])
        }
        .sensoryFeedback(.selection, trigger: planejador.selecionadaID)
    }

    // MARK: Mapa

    private var mapa: some View {
        Map(position: $posicao) {
            if let rota = planejador.selecionada?.rota {
                ForEach(rota.trechos.filter { $0.modal != .transbordo }) { t in
                    let coords = geometria.coordenadas(t)
                    let cor = Tema.cor(linha: t.linha, modal: t.modal)
                    if t.modal == .caminhada {
                        MapPolyline(coordinates: coords)
                            .stroke(Color.secondary, style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: [0.5, 7]))
                    } else {
                        MapPolyline(coordinates: coords)
                            .stroke(.white, style: StrokeStyle(lineWidth: 9, lineCap: .round, lineJoin: .round))
                        MapPolyline(coordinates: coords)
                            .stroke(cor, style: StrokeStyle(lineWidth: 5.5, lineCap: .round, lineJoin: .round))
                    }
                }
                ForEach(pontosDeTroca(rota), id: \.no.id) { item in
                    Annotation(item.no.nome, coordinate: item.no.coordenada.cl, anchor: .center) {
                        PinoTroca(modal: item.modal, cor: item.cor)
                    }
                    .annotationTitles(.hidden)
                }
            }
            Annotation(planejador.origem.nome, coordinate: planejador.origem.coordenada.cl, anchor: .center) {
                PinoExtremo(tipo: .origem)
            }
            Annotation(planejador.destino.nome, coordinate: planejador.destino.coordenada.cl, anchor: .bottom) {
                PinoExtremo(tipo: .destino)
            }
        }
        .mapStyle(.standard(elevation: .realistic, emphasis: .muted, pointsOfInterest: .excludingAll))
        .mapControls {
            MapCompass()
            MapScaleView()
        }
    }

    private struct PontoTroca { let no: No; let modal: Modal; let cor: Color }

    /// Pontos de embarque de cada trecho motorizado.
    private func pontosDeTroca(_ rota: Rota) -> [PontoTroca] {
        var vistos = Set<Int>()
        var saida: [PontoTroca] = []
        for t in rota.trechos where t.modal != .caminhada && t.modal != .transbordo {
            for (no, modal) in [(t.origem, t.modal)] where !vistos.contains(no.id)
                && no.id != planejador.origemID && no.id != planejador.destinoID {
                vistos.insert(no.id)
                saida.append(PontoTroca(no: no, modal: modal, cor: Tema.cor(linha: t.linha, modal: t.modal)))
            }
        }
        return saida
    }

    private func enquadrar(alturaTela: CGFloat) {
        var coords = [planejador.origem.coordenada.cl, planejador.destino.coordenada.cl]
        if let r = planejador.selecionada?.rota {
            coords += r.trechos.flatMap { geometria.coordenadas($0) }
        }
        var rect = MKMapRect(cobrindo: coords)
        guard !rect.isNull else { return }
        // reserva espaço para o cartão de busca (topo) e para o painel (base)
        // O mapa ignora as áreas seguras, então a altura real da tela é maior.
        // (~145 pt = barra de status + barra de abas, fora da área segura)
        let telaCheia = alturaTela + 145
        let fracPainel = (detente.altura(total: alturaTela) + 95) / telaCheia
        let fracTopo = 0.26
        let visivel = max(0.18, 1 - fracPainel - fracTopo)
        // margem interna de 15% acima e abaixo da rota dentro da faixa visível
        let alturaTotal = rect.height / (visivel * 0.7)
        let larguraTotal = max(rect.width * 1.35, alturaTotal * 0.35)
        rect = MKMapRect(x: rect.midX - larguraTotal / 2,
                         y: rect.minY - alturaTotal * (fracTopo + visivel * 0.15),
                         width: larguraTotal, height: alturaTotal)
        withAnimation(.smooth(duration: 0.6)) { posicao = .rect(rect) }
    }
}

// MARK: - Pinos

struct PinoExtremo: View {
    enum Tipo { case origem, destino }
    let tipo: Tipo

    var body: some View {
        switch tipo {
        case .origem:
            Circle()
                .fill(.white)
                .frame(width: 22, height: 22)
                .overlay(Circle().fill(Color.accentColor).padding(5))
                .shadow(color: .black.opacity(0.25), radius: 4, y: 2)
        case .destino:
            Image(systemName: "mappin.circle.fill")
                .font(.system(size: 34))
                .symbolRenderingMode(.palette)
                .foregroundStyle(.white, Color(red: 0.92, green: 0.20, blue: 0.24))
                .shadow(color: .black.opacity(0.25), radius: 4, y: 2)
        }
    }
}

struct PinoTroca: View {
    let modal: Modal
    let cor: Color

    var body: some View {
        Image(systemName: modal.icone)
            .font(.system(size: 10, weight: .bold))
            .foregroundStyle(modal == .aplicativo ? Color(.systemBackground) : .white)
            .frame(width: 22, height: 22)
            .background(cor.gradient, in: Circle())
            .overlay(Circle().stroke(.white, lineWidth: 2))
            .shadow(color: .black.opacity(0.2), radius: 3, y: 1)
    }
}
