import PouchBrisaCore
import XCTest

@testable import PouchBrisa

final class ModelTests: XCTestCase {
    @MainActor
    func testReanalysisNeverInheritsMarks() async throws {
        let home = FileManager.default.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent(
            UUID().uuidString)
        let dir = home.appendingPathComponent("Library/Logs")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: home) }
        let url = dir.appendingPathComponent("app.log")
        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let model = Model(defaults: defaults, home: home)
        XCTAssertEqual(model.page, .overview)
        let date = Date(timeIntervalSinceNow: -45 * 86400)
        for i in [1, 2] {
            if i == 2 { try FileManager.default.moveItem(at: url, to: home.appendingPathComponent("old.log")) }
            try Data(repeating: UInt8(i), count: 8192).write(to: url)
            try FileManager.default.setAttributes([.modificationDate: date], ofItemAtPath: url.path)
            model.scan()
            while model.busy { try await Task.sleep(for: .milliseconds(5)) }
            XCTAssertEqual(model.files.count, 1)
            if i == 1 {
                model.select(model.files, true)
                XCTAssertEqual(model.selected.count, 1)
            }
        }
        XCTAssertEqual(model.selected.count, 0)
        XCTAssertEqual(model.selectionSize, 0)
    }
    @MainActor
    func testProfilesNeverSaveSelection() async throws {
        let suite = UUID().uuidString
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }
        let m = Model(defaults: defaults)
        m.scope.roots = [URL(fileURLWithPath: "/example")]
        m.filters.megabytes = 100
        m.saveProfile("Personal")
        let model = Model(defaults: defaults)
        let p = try XCTUnwrap(model.profiles.first)
        model.use(p)
        XCTAssertEqual(model.filters.megabytes, 100)
        XCTAssertTrue(model.plan.chosen.isEmpty)
        XCTAssertEqual(model.scope, m.scope)
        model.delete(p)
        XCTAssertTrue(model.profiles.isEmpty)
        XCTAssertTrue(model.scope.roots.isEmpty)
    }
}
