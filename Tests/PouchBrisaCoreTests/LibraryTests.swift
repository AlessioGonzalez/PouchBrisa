import AppKit
import XCTest

@testable import PouchBrisaCore

final class LibraryTests: XCTestCase {
    let fm = FileManager.default
    var home: URL!
    var scope: Scope!
    var scan: LibraryScan!
    override func setUpWithError() throws {
        home = fm.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent(
            UUID().uuidString, isDirectory: true)
        try fm.createDirectory(at: home, withIntermediateDirectories: true)
        scope = Scope()
        scope.roots = [home]
        scan = LibraryScan(home: home)
    }
    override func tearDownWithError() throws { try fm.removeItem(at: home) }
    @discardableResult func put(_ path: String, _ bytes: Data = Data(repeating: 5, count: 8192)) throws -> URL {
        let url = home.appendingPathComponent(path)
        try fm.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try bytes.write(to: url)
        return url
    }
    func trio() async throws -> (Catalog, Plan) {
        try put("A/x")
        try put("B/y.txt")
        try put("C/z")
        let r = try await scan.run(scope)
        let group = try XCTUnwrap(r.groups.first)
        XCTAssertEqual(group.count, 3)
        var plan = Plan()
        for file in group { plan.mark(file, in: r) }
        XCTAssertEqual(plan.chosen.count, 0)
        plan.keep(group[0], true, in: r)
        for file in group {
            plan.mark(file, in: r)
            plan.mark(file, in: r)
        }
        XCTAssertEqual(plan.chosen.count, 2)
        XCTAssertEqual(plan.bytes, 16_384)
        return (r, plan)
    }
    func testContentAndOverlappingRoots() async throws {
        try put("A/same.txt")
        try put("B/other")
        var data = Data(repeating: 5, count: 8192)
        data[8189] = 4
        try put("C/same.txt", data)
        try put("empty", Data())
        scope.roots.append(home.appendingPathComponent("A"))
        let r = try await scan.run(scope)
        XCTAssertEqual(r.files.count, 3)
        XCTAssertEqual(r.groups.count, 1)
        XCTAssertEqual(r.redundant, 8192)
        XCTAssertEqual(r.empty, 1)
        XCTAssertEqual(r.membership.count, 2)
    }
    func testLargeContentDifferentTail() async throws {
        var data = Data(repeating: 17, count: 3_145_729)
        try put("1", data)
        try put("2", data)
        data[data.count - 1] = 0
        try put("3", data)
        let r = try await scan.run(scope)
        XCTAssertEqual(r.redundant, Int64(data.count))
        XCTAssertEqual(r.membership.count, 2)
    }
    func testProtectedExcludedAndCloud() async throws {
        try put("A/original")
        try put("B/copy")
        try put("C/hidden")
        try put("Dropbox/test")
        try put("Library/CloudStorage/test")
        scope.protected = [home.appendingPathComponent("A")]
        scope.excluded = [home.appendingPathComponent("C")]
        let r = try await scan.run(scope)
        XCTAssertEqual(r.files.count, 2)
        let group = try XCTUnwrap(r.groups.first)
        var p = Plan()
        p.keep(group[1], true, in: r)
        XCTAssertFalse(p.canMark(group[0], in: r))
        p.keep(group[1], false, in: r)
        p.keep(group[0], true, in: r)
        XCTAssertTrue(p.canMark(group[1], in: r))
    }
    func testNoLinksReposOrPackages() async throws {
        let a = try put("a")
        try fm.linkItem(at: a, to: home.appendingPathComponent("b"))
        try fm.createSymbolicLink(at: home.appendingPathComponent("symlink"), withDestinationURL: a)
        try put("Repo/.git/config")
        try put("Repo/src/x")
        try put("Family.photoslibrary/album/x")
        try put("Sample.app/Contents/Resources/x")
        let r = try await scan.run(scope)
        XCTAssertTrue(r.files.isEmpty)
        scope.roots = [home.appendingPathComponent("Repo/src")]
        let nested = try await scan.run(scope)
        XCTAssertTrue(nested.files.isEmpty)
        XCTAssertTrue(nested.partial)
    }
    func testMissingOriginalStopsGroup() async throws {
        let (r, p) = try await trio()
        try fm.removeItem(at: r.groups[0][0].url)
        let summary = p.move(in: r) { _ in
            XCTFail("No debe mover nada")
            return nil
        }
        XCTAssertEqual(summary.changed.count, 2)
        XCTAssertTrue(summary.moved.isEmpty)
    }
    func testChangedCandidateAndMissingDestination() async throws {
        let (r, p) = try await trio()
        try put("C/z", Data(repeating: 7, count: 8192))
        let result = p.move(in: r) { _ in nil }
        XCTAssertEqual(result.uncertain.count, 1)
        XCTAssertEqual(result.changed.count, 1)
        XCTAssertEqual(result.bytes, 0)
    }
    func testKeeperCannotBeUnmarkedAndOnlyCopiesMove() async throws {
        let (r, plan) = try await trio()
        var p = plan
        let first = r.groups[0][0]
        p.keep(first, false, in: r)
        XCTAssertTrue(p.kept.contains(first.id))
        let summary = p.move(in: r) { source in
            let target = self.home.appendingPathComponent("trash-" + source.lastPathComponent)
            try self.fm.moveItem(at: source, to: target)
            return target
        }
        XCTAssertEqual(summary.moved.count, 2)
        XCTAssertEqual(summary.bytes, 16384)
        XCTAssertTrue(fm.fileExists(atPath: first.id))
    }
    func testIgnoreClearsSelection() async throws {
        let (r, plan) = try await trio()
        var p = plan
        p.ignore(0, in: r)
        XCTAssertEqual(p.bytes, 0)
        XCTAssertTrue(p.chosen.isEmpty)
        XCTAssertFalse(p.canMark(r.groups[0][1], in: r))
    }
    func testFolderDiff() async throws {
        try put("A/sub/file")
        try put("B/sub/file")
        let a = home.appendingPathComponent("A")
        let b = home.appendingPathComponent("B")
        let r = try await scan.run(scope)
        XCTAssertTrue(r.compare(a, b).identical)
        XCTAssertTrue(r.repeatedFolders().contains([a.path, b.path]))
        try put("B/extra")
        let r2 = try await scan.run(scope)
        let d = r2.compare(a, b)
        XCTAssertEqual(d.onlyB, ["extra"])
        XCTAssertEqual(d.both, ["sub/file"])
        XCTAssertFalse(d.identical)
        XCTAssertFalse(r2.repeatedFolders().contains([a.path, b.path]))
    }
    func testCancellationBeforeMove() async throws {
        let (r, p) = try await trio()
        let task = Task {
            withUnsafeCurrentTask { $0?.cancel() }
            return p.move(in: r) { _ in
                XCTFail()
                return nil
            }
        }
        let receipt = await task.value
        XCTAssertEqual(receipt.pending.count, 2)
    }
    func testQuickAndInventoryMergedOnce() async throws {
        let url = try put("Downloads/setup.dmg")
        try fm.setAttributes([.modificationDate: Date().addingTimeInterval(-90 * 86400)], ofItemAtPath: url.path)
        scope.quick = true
        let options = ScanOptions(categories: [.installers])
        let r = try await scan.run(scope, options: options)
        XCTAssertEqual(r.files.count, 1)
        XCTAssertNotNil(r.files.first?.app)
        scope.roots = []
        let q = try await scan.run(scope, options: options)
        XCTAssertEqual(q.files.count, 1)
    }
    func testSimilarImagesNotExact() async throws {
        for i in [0, 1] {
            let bitmap = NSBitmapImageRep(
                bitmapDataPlanes: nil, pixelsWide: 16, pixelsHigh: 16, bitsPerSample: 8,
                samplesPerPixel: 3, hasAlpha: false, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0,
                bitsPerPixel: 0)!
            let bytes = try XCTUnwrap(bitmap.bitmapData)
            for y in 0..<16 {
                for x in 0..<16 {
                    let offset = y * bitmap.bytesPerRow + x * 3
                    bytes[offset] = UInt8(95 + i * 4)
                    bytes[offset + 1] = 45
                    bytes[offset + 2] = 180
                }
            }
            try put("img-\(i).png", bitmap.representation(using: .png, properties: [:])!)
        }
        scope.media = true
        let r = try await scan.run(scope)
        XCTAssertEqual(r.similar.count, 1)
        XCTAssertTrue(r.groups.isEmpty)
    }

    func testProjectsConsultationOnly() async throws {
        let path = "Library/Developer/Xcode/DerivedData"
        try put(path + "/A/result")
        try put(path + "/B/result")
        scope.excluded = [home.appendingPathComponent(path + "/B")]
        scope.projects = true
        let report = try await scan.run(scope)
        XCTAssertEqual(report.projectSizes[path], 8192)
        XCTAssertEqual(report.files.count, 0)
    }

    func testPlanCannotCrossReports() async throws {
        let (_, plan) = try await trio()
        let next = try await scan.run(scope)
        var reused = plan
        reused.clear()
        reused.markOthers(0, in: next)
        XCTAssertTrue(reused.chosen.isEmpty)
        let result = plan.move(in: next) { _ in
            XCTFail("No trasladar una selección antigua")
            return nil
        }
        XCTAssertEqual(result.changed.count, 2)
        XCTAssertTrue(result.moved.isEmpty)
    }

    func testNativeFiltersAndGroupSelection() async throws {
        try put("Música/Álbum.pdf")
        try put("Copias/texto.txt")
        try put("Foto.JPG", Data([9]))
        let catalog = try await scan.run(scope)
        let matches = catalog.filtered(
            text: "musica/album", mb: 0, days: 0, kind: "Documentos", duplicates: true, top: true)
        XCTAssertEqual(matches.map(\.url.lastPathComponent), ["Álbum.pdf"])
        XCTAssertEqual(catalog.filtered(text: "", mb: 0, days: 0, kind: "Todo", duplicates: false, top: false).count, 3)
        var plan = Plan()
        plan.markOthers(0, in: catalog)
        XCTAssertTrue(plan.chosen.isEmpty)
        plan.keep(try XCTUnwrap(matches.first), true, in: catalog)
        plan.markOthers(0, in: catalog)
        plan.markOthers(0, in: catalog)
        XCTAssertEqual(plan.chosen.count, 1)
        XCTAssertEqual(plan.bytes, 8192)
        plan.unmarkGroup(0, in: catalog)
        XCTAssertEqual(plan.bytes, 0)
    }

    func testPausedScanCanBeCancelled() async throws {
        try put("x")
        let gate = ScanGate()
        gate.pause(true)
        let job = Task { try await scan.run(scope, gate: gate) }
        try await Task.sleep(for: .milliseconds(60))
        job.cancel()
        do {
            _ = try await job.value
            XCTFail("Falta cancelar")
        } catch is CancellationError {}
    }
}
