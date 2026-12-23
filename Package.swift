// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "PouchBrisa",
    platforms: [.macOS(.v14)],
    products: [.executable(name: "PouchBrisa", targets: ["PouchBrisa"])],
    targets: [
        .target(name: "PouchBrisaCore"),
        .executableTarget(name: "PouchBrisa", dependencies: ["PouchBrisaCore"]),
        .testTarget(name: "PouchBrisaCoreTests", dependencies: ["PouchBrisaCore"]),
        .testTarget(name: "PouchBrisaTests", dependencies: ["PouchBrisa", "PouchBrisaCore"])
    ]
)
