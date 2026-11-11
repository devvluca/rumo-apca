// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "RumoCore",
    platforms: [.iOS(.v26), .macOS(.v26)],
    products: [
        .library(name: "RumoCore", targets: ["RumoCore"]),
        .executable(name: "rumo-bench", targets: ["RumoBench"]),
    ],
    targets: [
        .target(name: "RumoCore"),
        .executableTarget(name: "RumoBench", dependencies: ["RumoCore"]),
        .testTarget(name: "RumoCoreTests", dependencies: ["RumoCore"]),
    ]
)
