import XCTest
@testable import PouchBrisa
@testable import PouchBrisaCore

/// La selección no puede pasar de un archivo a otro al repetir el análisis.
@MainActor
final class ModelTests: XCTestCase {
    let fm = FileManager.default
    var home: URL!
    var suite = ""
    var model: Model!
    let old = Date(timeIntervalSince1970: (Date().timeIntervalSince1970 - 45 * 86_400).rounded())

    override func setUp() async throws {
        home = fm.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: home, withIntermediateDirectories: true)
        suite = "PouchBrisaTests." + UUID().uuidString
        model = Model(defaults: UserDefaults(suiteName: suite)!, home: home)
    }

    override func tearDown() async throws {
        UserDefaults.standard.removePersistentDomain(forName: suite)
        try fm.removeItem(at: home)
    }

    @discardableResult
    func fixture(_ name: String, byte: UInt8 = 88) throws -> URL {
        let url = home.appendingPathComponent("Library/Logs/" + name)
        try fm.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data(repeating: byte, count: 8192).write(to: url)
        try fm.setAttributes([.modificationDate: old], ofItemAtPath: url.path)
        return url
    }

    func finish() async throws {
        for _ in 0..<1000 where model.busy { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertFalse(model.busy)
    }

    func scanAndMarkAll() async throws {
        model.scan()
        try await finish()
        model.select(model.files, true)
    }

    func testReplacedFileIsNotMarked() async throws {
        let url = try fixture("a.log")
        try await scanAndMarkAll()
        XCTAssertEqual(model.selected.count, 1)
        // Misma ruta, tamaño y fecha, pero otro archivo.
        try fm.moveItem(at: url, to: home.appendingPathComponent("apartado"))
        try fixture("a.log", byte: 89)
        model.scan()
        try await finish()
        XCTAssertEqual(model.files.count, 1)
        XCTAssertTrue(model.selected.isEmpty)
        XCTAssertEqual(model.selectionSize, 0)
        XCTAssertNotNil(model.message)
    }

    func testUntouchedAndMissingFilesNeedNewMark() async throws {
        try fixture("a.log")
        let gone = try fixture("b.log")
        try await scanAndMarkAll()
        XCTAssertEqual(model.selected.count, 2)
        try fm.removeItem(at: gone)
        model.scan()
        try await finish()
        XCTAssertEqual(model.files.count, 1)
        XCTAssertTrue(model.selected.isEmpty)
        XCTAssertEqual(model.selectionSize, 0)
    }

    func testCancelledScanKeepsPreviousResult() async throws {
        try fixture("a.log")
        try await scanAndMarkAll()
        let bytes = model.selectionSize
        model.scan()
        model.cancel()
        try await finish()
        XCTAssertEqual(model.files.count, 1)
        XCTAssertEqual(model.selected.count, 1)
        XCTAssertEqual(model.selectionSize, bytes)
        XCTAssertNil(model.message)
    }

    func testNoNoticeWithoutMarks() async throws {
        try fixture("a.log")
        model.scan()
        try await finish()
        model.scan()
        try await finish()
        XCTAssertNil(model.message)
    }
}
