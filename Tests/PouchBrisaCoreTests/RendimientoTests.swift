import XCTest
@testable import PouchBrisaCore

/// Medición opcional con archivos ficticios. Se salta salvo que se ejecute así:
/// POUCHBRISA_RENDIMIENTO=$PWD/docs/datos/rendimiento.csv swift test -c release --filter Rendimiento
final class RendimientoTests: XCTestCase {
    func testRendimiento() throws {
        guard let output = ProcessInfo.processInfo.environment["POUCHBRISA_RENDIMIENTO"] else {
            throw XCTSkip("Medición desactivada")
        }
        let fm = FileManager.default
        let home = fm.temporaryDirectory.resolvingSymlinksInPath()
            .appendingPathComponent("pouchbrisa-rendimiento-" + UUID().uuidString)
        defer { try? fm.removeItem(at: home) }
        let old = Date().addingTimeInterval(-60 * 86_400)
        let data = Data(repeating: 7, count: 100)
        var rows = ["archivos,fase,mediana_ms"]
        var created = 0
        for target in [10_000, 100_000, 300_000] {
            while created < target {
                let dir = home.appendingPathComponent("Library/Caches/app\(created / 100)/datos")
                try fm.createDirectory(at: dir, withIntermediateDirectories: true)
                for f in 0..<100 {
                    let url = dir.appendingPathComponent("archivo-\(f).bin")
                    try data.write(to: url)
                    try fm.setAttributes([.modificationDate: old], ofItemAtPath: url.path)
                }
                created += 100
            }
            func median(_ block: () throws -> Void) rethrows -> Int {
                var times = [Double]()
                for _ in 0..<3 {
                    let start = DispatchTime.now().uptimeNanoseconds
                    try block()
                    times.append(Double(DispatchTime.now().uptimeNanoseconds - start) / 1e6)
                }
                return Int(times.sorted()[1].rounded())
            }
            var files = [Candidate]()
            let cleaner = Cleaner(home: home)
            rows.append("\(target),analisis,\(try median { files = try cleaner.scan(.init(categories: [.cache])).files })")
            XCTAssertEqual(files.count, target)
            let selected = Set(files.prefix(target / 2).map(\.id))
            let cases: [(String, FileFilter)] = [
                ("busqueda", .init(query: "app42/")),
                ("busqueda_sin_resultados", .init(query: "inexistente")),
                ("orden_nombre", .init(order: .name)),
                ("orden_fecha", .init(order: .newest)),
                ("solo_seleccion", .init(selectedOnly: true))
            ]
            for (name, filter) in cases {
                rows.append("\(target),\(name),\(median { _ = filter.apply(to: files, selected: selected) })")
            }
        }
        try (rows.joined(separator: "\n") + "\n").write(toFile: output, atomically: true, encoding: .utf8)
        print(rows.joined(separator: "\n"))
    }
}
