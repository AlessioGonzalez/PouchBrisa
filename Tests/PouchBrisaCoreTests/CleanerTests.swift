import XCTest
@testable import PouchBrisaCore

final class CleanerTests: XCTestCase {
    let fm = FileManager.default
    var home: URL!
    var cleaner: Cleaner!
    let now = Date()

    override func setUpWithError() throws {
        home = fm.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: home, withIntermediateDirectories: true)
        cleaner = Cleaner(home: home)
    }

    override func tearDownWithError() throws {
        if let items = fm.enumerator(atPath: home.path) {
            for case let path as String in items {
                try? fm.setAttributes([.immutable: false], ofItemAtPath: home.appendingPathComponent(path).path)
            }
        }
        try fm.removeItem(at: home)
    }

    @discardableResult
    func fixture(_ path: String, days: Int = 45, bytes: Int = 8192) throws -> URL {
        let url = home.appendingPathComponent(path)
        try fm.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data(repeating: 88, count: bytes).write(to: url)
        try fm.setAttributes([.modificationDate: now.addingTimeInterval(-Double(days) * 86400)], ofItemAtPath: url.path)
        return url
    }

    func testDefaultScope() throws {
        try fixture("Library/Caches/Example/data.bin")
        try fixture("Library/Logs/A/error.LOG")
        try fixture("Library/Logs/b.log.gz")
        try fixture("Library/Logs/DiagnosticReports/fault.ips")
        try fixture("Library/Logs/DiagnosticReports/ignore.log")
        try fixture("Library/Logs/notes.txt")
        try fixture("Downloads/Installer.dmg")
        try fixture("Documents/b.log")
        let report = try cleaner.scan(.init(), now: now)
        XCTAssertEqual(report.inaccessible, 0)
        XCTAssertEqual(Set(report.files.map { $0.url.lastPathComponent }), ["data.bin","error.LOG","b.log.gz","fault.ips"])
        XCTAssertTrue(report.files.allSatisfy { $0.bytes > 0 })
    }

    func testAgeAndExclusions() throws {
        try fixture("Library/Caches/ok",days: 15)
        try fixture("Library/Caches/new",days: 2)
        try fixture("Library/Caches/.hidden/secret")
        try fixture("Library/Caches/empty",bytes: 0)
        try fixture("Library/Caches/Test.app/Contents/Info.plist")
        try fixture("Library/Caches/Test.app/Contents/asset")
        try fixture("Library/Caches/data.sqlite-wal")
        try fixture("Library/Caches/state.db")
        let report = try cleaner.scan(.init(days: 14), now: now)
        XCTAssertEqual(report.files.map { $0.url.lastPathComponent }, ["ok"])
        XCTAssertTrue(try cleaner.scan(.init(), now: now).files.isEmpty)
    }

    func testInstallersOptInOnlyTopLevel() throws {
        try fixture("Downloads/a.dmg")
        try fixture("Downloads/b.pkg")
        try fixture("Downloads/c.zip")
        try fixture("Downloads/dir/d.dmg")
        try fixture("Library/Caches/other")
        let report = try cleaner.scan(.init(categories: [.installers]), now: now)
        XCTAssertEqual(Set(report.files.map { $0.url.lastPathComponent }), ["a.dmg", "b.pkg"])
    }

    func testLinksAreExcluded() throws {
        let outside = try fixture("Documents/important.bin")
        let base = home.appendingPathComponent("Library/Caches")
        try fm.createDirectory(at: base, withIntermediateDirectories: true)
        try fm.createSymbolicLink(at: base.appendingPathComponent("target"), withDestinationURL: outside)
        try fm.createSymbolicLink(at: base.appendingPathComponent("folder"), withDestinationURL: outside.deletingLastPathComponent())
        try fm.linkItem(at: outside, to: base.appendingPathComponent("hard"))
        XCTAssertTrue(try cleaner.scan(.init()).files.isEmpty)
    }

    func testRedirectedLibraryIsExcluded() throws {
        try fixture("Other/Caches/important")
        try fm.createSymbolicLink(at: home.appendingPathComponent("Library"), withDestinationURL: home.appendingPathComponent("Other"))
        let report = try cleaner.scan(.init())
        XCTAssertTrue(report.files.isEmpty)
        XCTAssertGreaterThan(report.inaccessible, 0)
    }

    func testMovedOnlyReviewedFilesAndReportErrors() throws {
        let a = try fixture("Library/Caches/selected")
        let b = try fixture("Library/Caches/also-selected")
        let keep = try fixture("Library/Caches/keep")
        let files = try cleaner.scan(.init()).files
        let simulated = home.appendingPathComponent("fake-trash")
        let result = cleaner.move(files.filter { $0.url.path != keep.path }) { url in
            if url.path == b.path { throw CocoaError(.fileWriteNoPermission) }
            try fm.moveItem(at: url,to: simulated)
            return simulated
        }
        XCTAssertEqual(result.moved, [a.path])
        XCTAssertGreaterThan(result.bytes, 0)
        XCTAssertEqual(result.failed, 1)
        XCTAssertTrue(fm.fileExists(atPath: keep.path))
        XCTAssertTrue(fm.fileExists(atPath: b.path))
        XCTAssertTrue(fm.fileExists(atPath: simulated.path))
    }

    func testRevalidatesBeforeMoving() throws {
        let path = "Library/Caches/changed"
        let a = try fixture(path)
        let b = try fixture("Library/Caches/removed")
        let c = try fixture("Library/Caches/modified")
        let files = try cleaner.scan(.init()).files
        XCTAssertEqual(files.count,3)
        try fm.moveItem(at: a, to: home.appendingPathComponent("old"))
        try fixture(path)
        try fm.removeItem(at: b)
        try Data([1,2,3]).write(to: c)
        let result = cleaner.move(files) { _ in XCTFail("Un archivo cambió tras el análisis"); return nil }
        XCTAssertEqual(result.changed, 3)
        XCTAssertTrue(result.moved.isEmpty)
    }

    func testRejectsForeignHome() throws {
        try fixture("Library/Caches/a")
        let foreign = Cleaner(home: home.appendingPathComponent("elsewhere"))
        let files = try cleaner.scan(.init()).files
        let result = foreign.move(files) { _ in XCTFail("Ruta fuera del ámbito"); return nil }
        XCTAssertEqual(result.changed,1)
    }

    func testCancellation() async throws {
        try fixture("Library/Caches/a")
        let job = Task {
            withUnsafeCurrentTask { $0?.cancel() }
            return try cleaner.scan(.init())
        }
        do {
            _ = try await job.value
            XCTFail("Se esperaba una cancelación")
        } catch is CancellationError {}
    }

    // A file swapped in between the last check and the move must not stay in the Trash.
    func testSwapAfterCheckIsPutBack() throws {
        let url = try fixture("Library/Caches/swapped")
        let files = try cleaner.scan(.init()).files
        let simulated = home.appendingPathComponent("fake-trash")
        let result = cleaner.move(files) { source in
            try fm.removeItem(at: source)
            try Data(repeating: 1, count: 8192).write(to: source)
            try fm.moveItem(at: source, to: simulated)
            return simulated
        }
        XCTAssertTrue(result.moved.isEmpty)
        XCTAssertEqual(result.changed, 1)
        XCTAssertEqual(result.bytes, 0)
        XCTAssertTrue(fm.fileExists(atPath: url.path))
        XCTAssertFalse(fm.fileExists(atPath: simulated.path))
    }

    func testNestedDiagnosticReportsFolderStaysInLogs() throws {
        try fixture("Library/Logs/App/DiagnosticReports/app.log")
        try fixture("Library/Logs/DiagnosticReports/top.log")
        let report = try cleaner.scan(.init(categories: [.logs]), now: now)
        XCTAssertEqual(report.files.map { $0.url.lastPathComponent }, ["app.log"])
    }

    func testHiddenAndLockedFilesAreExcluded() throws {
        var hidden = try fixture("Library/Caches/hidden-flag")
        var values = URLResourceValues()
        values.isHidden = true
        try hidden.setResourceValues(values)
        let locked = try fixture("Library/Caches/locked")
        try fm.setAttributes([.immutable: true], ofItemAtPath: locked.path)
        try fixture("Library/Caches/visible")
        let report = try cleaner.scan(.init(), now: now)
        XCTAssertEqual(report.files.map { $0.url.lastPathComponent }, ["visible"])
    }

    func testFilterMatchesWhatIsMoved() throws {
        try fixture("Library/Caches/Big/huge.bin", days: 40, bytes: 64_000)
        try fixture("Library/Caches/Small/tiny.bin", days: 90, bytes: 4096)
        try fixture("Library/Logs/zeta.log", days: 31, bytes: 16_000)
        let files = try cleaner.scan(.init(), now: now).files
        XCTAssertEqual(files.map { $0.url.lastPathComponent }, ["huge.bin", "zeta.log", "tiny.bin"])

        func names(_ filter: FileFilter, _ selected: Set<String> = []) -> [String] {
            filter.apply(to: files, selected: selected).map { $0.url.lastPathComponent }
        }
        XCTAssertEqual(names(.init(category: .cache)), ["huge.bin", "tiny.bin"])
        XCTAssertEqual(names(.init(query: "small")), ["tiny.bin"])
        XCTAssertEqual(names(.init(query: "  ")), ["huge.bin", "zeta.log", "tiny.bin"])
        XCTAssertEqual(names(.init(order: .newest)), ["zeta.log", "huge.bin", "tiny.bin"])
        XCTAssertEqual(names(.init(order: .oldest)), ["tiny.bin", "huge.bin", "zeta.log"])
        XCTAssertEqual(names(.init(order: .name)), ["huge.bin", "tiny.bin", "zeta.log"])
        XCTAssertEqual(names(.init(order: .nameDescending)), ["zeta.log", "tiny.bin", "huge.bin"])
        XCTAssertEqual(names(.init(order: .smallest)), ["tiny.bin", "zeta.log", "huge.bin"])
        let tiny = files.first { $0.url.lastPathComponent == "tiny.bin" }!.id
        XCTAssertEqual(names(.init(selectedOnly: true), [tiny]), ["tiny.bin"])
        XCTAssertEqual(names(.init(category: .logs, selectedOnly: true), [tiny]), [])
    }

    func testUnknownDestinationIsNotCountedAsMoved() throws {
        try fixture("Library/Caches/a")
        let files = try cleaner.scan(.init()).files
        let result = cleaner.move(files) { url in
            try fm.removeItem(at: url)
            return nil
        }
        XCTAssertTrue(result.moved.isEmpty)
        XCTAssertEqual(result.unverified, 1)
        XCTAssertEqual(result.bytes, 0)
    }

    func testSwappedFileIsNeverPutBackOverAnotherFile() throws {
        let url = try fixture("Library/Caches/occupied")
        let files = try cleaner.scan(.init()).files
        let simulated = home.appendingPathComponent("fake-trash")
        let result = cleaner.move(files) { source in
            try fm.removeItem(at: source)
            try Data(repeating: 1, count: 8192).write(to: simulated)
            try Data("nuevo".utf8).write(to: source)
            return simulated
        }
        XCTAssertTrue(result.moved.isEmpty)
        XCTAssertEqual(result.misplaced, [simulated])
        XCTAssertEqual(try Data(contentsOf: url), Data("nuevo".utf8))
    }

    func testCancellationStopsTheMove() async throws {
        for name in ["a", "b", "c", "d"] { try fixture("Library/Caches/" + name) }
        let files = try cleaner.scan(.init()).files
        let trash = home.appendingPathComponent("fake-trash")
        try fm.createDirectory(at: trash, withIntermediateDirectories: true)
        let cleaner = self.cleaner!
        let result = await Task {
            cleaner.move(files) { url in
                withUnsafeCurrentTask { $0?.cancel() }
                let target = trash.appendingPathComponent(url.lastPathComponent)
                try FileManager.default.moveItem(at: url, to: target)
                return target
            }
        }.value
        XCTAssertEqual(result.moved.count, 1)
        XCTAssertEqual(try fm.contentsOfDirectory(atPath: trash.path).count, 1)
    }

    func testSearchIgnoresCaseAndAccents() throws {
        try fixture("Library/Caches/Caché Música/pista.bin")
        let files = try cleaner.scan(.init(), now: now).files
        XCTAssertEqual(FileFilter(query: "cache musica").apply(to: files, selected: []).count, 1)
        XCTAssertEqual(FileFilter(query: "PISTA").apply(to: files, selected: []).count, 1)
        XCTAssertEqual(FileFilter(query: "otra").apply(to: files, selected: []).count, 0)
    }

    func testNameOrderIsNatural() throws {
        for name in ["log10.bin", "log2.bin", "Álbum.bin", "beta.bin"] { try fixture("Library/Caches/" + name) }
        let files = try cleaner.scan(.init(), now: now).files
        XCTAssertEqual(FileFilter(order: .name).apply(to: files, selected: []).map { $0.url.lastPathComponent },
                       ["Álbum.bin", "beta.bin", "log2.bin", "log10.bin"])
    }

    func testNameOrderBreaksTiesByPathAndSurvivesFiltering() throws {
        for path in ["b/igual.bin", "a/igual.bin", "a/cache10.bin", "b/cache2.bin", "c/Igual.bin"] {
            try fixture("Library/Caches/" + path)
        }
        let files = try cleaner.scan(.init(), now: now).files
        func paths(_ order: PouchBrisaCore.SortOrder, _ list: [Candidate]) -> [String] {
            FileFilter(order: order).apply(to: list, selected: []).map {
                $0.url.pathComponents.suffix(2).joined(separator: "/")
            }
        }
        let expected = ["b/cache2.bin", "a/cache10.bin", "a/igual.bin", "b/igual.bin", "c/Igual.bin"]
        XCTAssertEqual(paths(.name, files), expected)
        XCTAssertEqual(paths(.nameDescending, files), expected.reversed())
        // The list keeps its order after some files leave it.
        XCTAssertEqual(paths(.name, files.filter { !$0.id.hasSuffix("a/igual.bin") }),
                       expected.filter { $0 != "a/igual.bin" })
    }
}
