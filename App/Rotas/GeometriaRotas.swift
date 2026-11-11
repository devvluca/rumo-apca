import MapKit
import RumoCore

/// Refina o desenho dos trechos viários e a pé usando rotas reais do MapKit
/// (só para a exibição — o cálculo continua sendo feito no grafo).
/// Sem rede ou em caso de erro, cai para a ligação direta entre as paradas.
@Observable
final class GeometriaRotas {
    private(set) var cache: [String: [CLLocationCoordinate2D]] = [:]
    private var pendentes: Set<String> = []

    func coordenadas(_ t: Trecho) -> [CLLocationCoordinate2D] {
        cache[chave(t)] ?? t.pontos.map(\.coordenada.cl)
    }

    func carregar(_ rota: Rota) async {
        for t in rota.trechos where precisaRefinar(t) {
            let k = chave(t)
            guard cache[k] == nil, !pendentes.contains(k) else { continue }
            pendentes.insert(k)
            defer { pendentes.remove(k) }
            if let coords = await pedirRota(t) { cache[k] = coords }
        }
    }

    private func precisaRefinar(_ t: Trecho) -> Bool {
        switch t.modal {
        case .aplicativo, .onibus, .brt: true
        case .caminhada: t.distanciaKm > 0.2
        default: false
        }
    }

    private func chave(_ t: Trecho) -> String {
        t.pontos.map { "\($0.id)" }.joined(separator: ",") + "|\(t.modal.rawValue)"
    }

    private func pedirRota(_ t: Trecho) async -> [CLLocationCoordinate2D]? {
        // Para ônibus, encadeia as paradas para o traçado passar por elas.
        let pontos = t.modal == .onibus || t.modal == .brt ? t.pontos : [t.origem, t.destino]
        var resultado: [CLLocationCoordinate2D] = []
        for (a, b) in zip(pontos, pontos.dropFirst()) {
            let req = MKDirections.Request()
            req.source = MKMapItem(location: CLLocation(latitude: a.coordenada.latitude, longitude: a.coordenada.longitude), address: nil)
            req.destination = MKMapItem(location: CLLocation(latitude: b.coordenada.latitude, longitude: b.coordenada.longitude), address: nil)
            req.transportType = t.modal == .caminhada ? .walking : .automobile
            guard let resposta = try? await MKDirections(request: req).calculate(),
                  let r = resposta.routes.first else { return nil }
            let pl = r.polyline
            var coords = [CLLocationCoordinate2D](repeating: kCLLocationCoordinate2DInvalid, count: pl.pointCount)
            pl.getCoordinates(&coords, range: NSRange(location: 0, length: pl.pointCount))
            resultado.append(contentsOf: coords)
        }
        return resultado.isEmpty ? nil : resultado
    }
}

extension Coordenada {
    var cl: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: latitude, longitude: longitude) }
}

extension MKMapRect {
    init(cobrindo coords: [CLLocationCoordinate2D]) {
        let pts = coords.map(MKMapPoint.init)
        guard let primeiro = pts.first else { self = .null; return }
        var r = MKMapRect(origin: primeiro, size: MKMapSize(width: 0, height: 0))
        for p in pts.dropFirst() {
            r = r.union(MKMapRect(origin: p, size: MKMapSize(width: 0, height: 0)))
        }
        self = r
    }
}
