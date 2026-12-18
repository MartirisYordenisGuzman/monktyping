// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "Monktyping",
    platforms: [
        .macOS(.v14)
    ],
    products: [
        .executable(name: "Monktyping", targets: ["Monktyping"])
    ],
    targets: [
        .executableTarget(
            name: "Monktyping",
            path: "Sources/Monktyping"
        )
    ]
)
