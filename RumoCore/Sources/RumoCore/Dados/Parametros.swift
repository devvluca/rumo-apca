import Foundation

/// Parâmetros de referência da rede expandida.
///
/// IMPORTANTE (para o artigo): são ESTIMATIVAS de referência, não dados
/// oficiais consolidados. Tarifas, frequências e velocidades devem ser
/// conferidas com o Grande Recife Consórcio, a CBTU e os apps de transporte;
/// fatores de emissão são médias por passageiro-km da literatura.
public enum Parametros {
    // Velocidades comerciais fora de pico (km/h), já incluindo paradas.
    public static let velocidadeCaminhada = 4.8
    public static let velocidadeBicicleta = 14.0
    public static let velocidadeOnibus = 18.0
    public static let velocidadeBRT = 23.0
    public static let velocidadeMetro = 32.0
    public static let velocidadeAplicativo = 36.0

    // Sinuosidade: distância percorrida ÷ distância em linha reta.
    public static let sinuosidadeViaria = 1.25
    public static let sinuosidadeCaminhada = 1.30
    public static let sinuosidadeBicicleta = 1.20
    public static let sinuosidadeMetro = 1.08

    // Tarifas (R$).
    public static let tarifaOnibus = 4.30
    public static let tarifaMetro = 4.25
    public static let tarifaBicicleta = 5.00
    public static let appBandeirada = 3.50
    public static let appPorKm = 1.15
    public static let appPorMinuto = 0.28
    public static let appMinima = 8.00
    public static let appEsperaMin = 4.0

    // Emissões (g CO₂ por passageiro-km).
    public static let co2Onibus = 40.0
    public static let co2BRT = 32.0
    public static let co2Metro = 7.0
    public static let co2Aplicativo = 130.0

    // Integração / caminhada.
    public static let tempoInternoTerminalMin = 2.0
    public static let raioCaminhadaKm = 1.1
    public static let raioAplicativoAteEstacaoKm = 12.0
}
