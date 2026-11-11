import SwiftUI

@main
struct RumoApp: App {
    @State private var planejador = Planejador()

    var body: some Scene {
        WindowGroup {
            RaizView()
                .environment(planejador)
        }
    }
}

struct RaizView: View {
    @State private var aba = Aba.rotas

    enum Aba: Hashable { case rotas, laboratorio, projeto }

    var body: some View {
        TabView(selection: $aba) {
            Tab("Rotas", systemImage: "point.topright.arrow.triangle.backward.to.point.bottomleft.scurvepath.fill", value: .rotas) {
                MapaView()
            }
            Tab("Laboratório", systemImage: "flask.fill", value: .laboratorio) {
                LaboratorioView()
            }
            Tab("Projeto", systemImage: "info.circle.fill", value: .projeto) {
                ProjetoView()
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
    }
}
