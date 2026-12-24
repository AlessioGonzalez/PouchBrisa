// swift-tools-version: 5.10
import PackageDescription
import Foundation

let libPath = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("Bridge/lib").path

let package = Package(
    name: "PouchBrisa",
    platforms: [.macOS(.v14)],
    products: [.executable(name: "PouchBrisa", targets: ["PouchBrisa"])],
    targets: [
        .systemLibrary(name: "BrisaBridge", path: "Bridge"),
        .target(name: "PouchBrisaCore", dependencies: ["BrisaBridge"], linkerSettings: [
            .unsafeFlags(["-L", libPath]), .linkedLibrary("pouchbrisa"),
            .linkedFramework("AVFoundation"), .linkedFramework("CoreMedia"), .linkedFramework("CoreGraphics"),
            .linkedFramework("AppKit"), .linkedFramework("CoreFoundation"), .linkedFramework("Foundation"),
            .linkedFramework("CoreVideo"), .linkedFramework("CoreAudio"), .linkedLibrary("c++")
        ]),
        .executableTarget(name: "PouchBrisa", dependencies: ["PouchBrisaCore"]),
        .testTarget(name: "PouchBrisaCoreTests", dependencies: ["PouchBrisaCore", "PouchBrisa"]),
        .testTarget(name: "PouchBrisaTests", dependencies: ["PouchBrisa", "PouchBrisaCore"])
    ]
)
