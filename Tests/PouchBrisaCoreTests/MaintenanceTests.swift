import XCTest

@testable import PouchBrisa
@testable import PouchBrisaCore

final class MaintenanceTests: XCTestCase {
    private let id = "zz.brisaprueba.Cuaderno"
    private var base: URL!
    private var home: URL!
    private var bin: URL!

    override func setUpWithError() throws {
        base = FileManager.default.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent(UUID().uuidString)
        home = base.appendingPathComponent("casa")
        bin = base.appendingPathComponent("papelera")
        for url in [home!, bin!] { try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true) }
        let plist = try PropertyListSerialization.data(
            fromPropertyList: ["CFBundleIdentifier": id], format: .xml, options: 0)
        try add("Applications/Cuaderno.app/Contents/Info.plist", plist)
        try add("Applications/Cuaderno.app/Contents/MacOS/programa")
        try add("Library/Caches/\(id)/a")
        try add("Library/Containers/\(id)/Data/nota")
        try add("src/web/package.json", Data("{}".utf8))
        try add("src/web/node_modules/uno/a.js")
    }
    override func tearDownWithError() throws { try FileManager.default.removeItem(at: base) }

    private func add(_ path: String, _ data: Data = Data(repeating: 7, count: 8192)) throws {
        let url = home.appendingPathComponent(path)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url)
    }
    private func exists(_ path: String) -> Bool {
        FileManager.default.fileExists(atPath: home.appendingPathComponent(path).path)
    }
    private func send(_ url: URL) throws -> URL? {
        let target = bin.appendingPathComponent(UUID().uuidString + url.lastPathComponent)
        try FileManager.default.moveItem(at: url, to: target)
        return target
    }
    private func report(_ mode: UpkeepMode, app: URL? = nil) throws -> UpkeepReport {
        try UpkeepReport(
            mode, home: home, app: app, roots: [home.appendingPathComponent("src")],
            appFolders: [home.appendingPathComponent("Applications")])
    }
    @MainActor private func wait(_ model: Model) async throws {
        for _ in 0..<2000 where model.busy { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertFalse(model.busy)
    }

    func testDataStaysWhenTheAppCannotMove() throws {
        let app = home.appendingPathComponent("Applications/Cuaderno.app")
        let report = try report(.app, app: app)
        let all = Set(report.targets.map(\.id))
        XCTAssertGreaterThanOrEqual(all.count, 3)
        let receipt = report.move(all) { url in
            if url.pathExtension == "app" { throw CocoaError(.fileWriteNoPermission) }
            return try self.send(url)
        }
        XCTAssertTrue(receipt.moved.isEmpty)
        XCTAssertTrue(exists("Library/Caches/\(id)/a"))
        XCTAssertTrue(exists("Applications/Cuaderno.app"))
    }

    func testReplacedFolderIsNotMoved() throws {
        let report = try report(.projects)
        let row = try XCTUnwrap(report.targets.first { $0.name == "node_modules" })
        XCTAssertNil(row.reason)
        let url = home.appendingPathComponent("src/web/node_modules")
        try FileManager.default.moveItem(at: url, to: home.appendingPathComponent("antes"))
        try add("src/web/node_modules/otro/b.js")
        let receipt = report.move([row.id], send: send)
        XCTAssertEqual(receipt.changed, [row.id])
        XCTAssertTrue(exists("src/web/node_modules/otro/b.js"))
    }

    @MainActor
    func testUninstallMarksOnlyWhatIsSure() async throws {
        let model = Model(defaults: UserDefaults(suiteName: UUID().uuidString)!, home: home)
        model.search(.apps)
        try await wait(model)
        let app = try XCTUnwrap(model.tools[.apps]?.rows.first)
        XCTAssertEqual(model.tools[.apps]?.marked, [])
        model.inspect(app)
        try await wait(model)
        let state = try XCTUnwrap(model.removal)
        XCTAssertTrue(state.marked.contains(0))
        XCTAssertTrue(state.rows.contains(where: \.personal))
        for row in state.rows { XCTAssertEqual(state.marked.contains(row.id), !row.personal && row.reason == nil) }

        let receipt = try XCTUnwrap(state.report).move(state.marked, send: send)
        model.finish(receipt, of: state.marked, in: .apps)
        XCTAssertNil(model.removal)
        XCTAssertEqual(model.tools[.apps]?.rows.count, 0)
        XCTAssertEqual(model.history.first?.whole, true)
        XCTAssertEqual(model.history.first?.count, receipt.moved.count)
        XCTAssertTrue(exists("Library/Containers/\(id)/Data/nota"))
        XCTAssertFalse(exists("Library/Caches/\(id)"))
    }

    @MainActor
    func testProjectsStartUnmarkedAndRespectExclusions() async throws {
        let model = Model(defaults: UserDefaults(suiteName: UUID().uuidString)!, home: home)
        XCTAssertEqual(model.projectRoots.map(\.lastPathComponent), ["src"])
        model.search(.projects)
        try await wait(model)
        let rows = try XCTUnwrap(model.tools[.projects]?.rows)
        XCTAssertEqual(rows.map(\.name), ["node_modules"])
        XCTAssertEqual(model.tools[.projects]?.marked, [])
        XCTAssertTrue(model.idle(rows).isEmpty, "Acaba de cambiar")
        model.mark(rows, true, in: .projects)
        XCTAssertEqual(model.tools[.projects]?.bytes, rows[0].bytes)
        // A new search never keeps marks.
        model.search(.projects)
        try await wait(model)
        XCTAssertEqual(model.tools[.projects]?.marked, [])
        model.scope.excluded = [home.appendingPathComponent("src/web")]
        model.search(.projects)
        try await wait(model)
        XCTAssertEqual(model.tools[.projects]?.rows.count, 0)
    }

    @MainActor
    func testPendingRowsStayMarked() async throws {
        let model = Model(defaults: UserDefaults(suiteName: UUID().uuidString)!, home: home)
        try add("src/api/package.json", Data("{}".utf8))
        try add("src/api/node_modules/a.js")
        model.search(.projects)
        try await wait(model)
        let rows = try XCTUnwrap(model.tools[.projects]?.rows)
        XCTAssertEqual(rows.count, 2)
        model.mark(rows, true, in: .projects)
        model.finish(UpkeepReceipt(moved: [0], pending: [1], bytes: 10), of: [0, 1], in: .projects)
        XCTAssertEqual(model.tools[.projects]?.rows.map(\.id), [1])
        XCTAssertEqual(model.tools[.projects]?.marked, [1])
    }

    func testOldHistoryStillLoads() throws {
        let old = #"[{"id":"\#(UUID().uuidString)","date":0,"count":2,"bytes":9,"skipped":0}]"#
        let entries = try JSONDecoder().decode([Entry].self, from: Data(old.utf8))
        XCTAssertNil(entries.first?.whole)
    }

    func testHealthExplainsEveryPoint() {
        let good = MacHealth(
            cpu: 20, pressure: 1, disk: DiskSpace(total: 100, free: 50), battery: nil, thermal: .nominal, uptime: 60)
        XCTAssertEqual(good.score, 100)
        XCTAssertTrue(good.notes.isEmpty)
        let bad = MacHealth(
            cpu: 99, pressure: 4, disk: DiskSpace(total: 100, free: 3),
            battery: Battery(charge: 50, cycles: 900, health: 70, plugged: false, charging: false), thermal: .critical,
            uptime: 40 * 86_400)
        XCTAssertEqual(bad.score, 0)
        XCTAssertEqual(bad.notes.count, 6)
    }

    func testSampler() async throws {
        let sampler = StatusSampler()
        let first = try await sampler.sample()
        XCTAssertFalse(first.ready)
        try await Task.sleep(for: .milliseconds(400))
        let second = try await sampler.sample()
        XCTAssertTrue(second.ready)
        XCTAssertTrue((0...100).contains(second.cpu))
        XCTAssertEqual(second.cores.count, ProcessInfo.processInfo.processorCount)
        XCTAssertTrue(second.used > 0 && second.used <= second.memory)
        XCTAssertFalse(second.by_memory.isEmpty)
    }
}
