import BrisaBridge
import Foundation

/// What to look for: every app, one app with its data, data without an app,
/// or folders that a project can build again.
public enum UpkeepMode: String, Sendable { case apps, app, orphans, projects }

public struct UpkeepTarget: Decodable, Identifiable, Sendable {
    public fileprivate(set) var id = 0
    public let url: URL
    public let name, kind, detail: String
    /// Project folder or bundle identifier.
    public let owner: String
    public let bytes: Int64
    public let modified: Date
    /// Why it cannot be moved, if anything prevents it.
    public let reason: String?
    /// May hold something the user wants, so it is never marked in bulk.
    public let personal: Bool
    /// The size is a minimum because something could not be read.
    public let partial: Bool

    private enum Key: String, CodingKey {
        case path, name, kind, detail, owner, bytes, modified, reason, personal, partial
    }
    public init(from decoder: Decoder) throws {
        let row = try decoder.container(keyedBy: Key.self)
        url = URL(fileURLWithPath: displayPath(try row.decode(String.self, forKey: .path)))
        name = try row.decode(String.self, forKey: .name)
        kind = try row.decode(String.self, forKey: .kind)
        detail = try row.decode(String.self, forKey: .detail)
        owner = try row.decode(String.self, forKey: .owner)
        bytes = try row.decode(Int64.self, forKey: .bytes)
        modified = Date(timeIntervalSince1970: try row.decode(Double.self, forKey: .modified))
        reason = try row.decodeIfPresent(String.self, forKey: .reason)
        personal = try row.decode(Bool.self, forKey: .personal)
        partial = try row.decode(Bool.self, forKey: .partial)
    }
}

/// Immutable result of one search. Moves only accept rows of the same report.
public final class UpkeepReport: @unchecked Sendable {
    public let mode: UpkeepMode
    public let targets: [UpkeepTarget]
    public let issues: [String: Int]
    private let handle: OpaquePointer

    private struct Rows: Decodable {
        let targets: [UpkeepTarget], issues: [String: Int]
    }

    /// `appFolders` replaces /Applications and ~/Applications in tests and previews.
    public init(
        _ mode: UpkeepMode, home: URL = FileManager.default.homeDirectoryForCurrentUser, app: URL? = nil,
        roots: [URL] = [], excluded: [URL] = [], appFolders: [URL] = [], gate: ScanGate = ScanGate()
    ) throws {
        try Task.checkCancellation()
        let home = home.standardizedFileURL.resolvingSymlinksInPath()
        var request: [String: Any] = [
            "mode": mode.rawValue, "roots": roots.map(enginePath), "exclude": excluded.map(enginePath),
            "app_dirs": appFolders.map(enginePath),
        ]
        request["app"] = app.map(enginePath)
        guard let report = pb_upkeep(enginePath(home), try nativeJSON(request), gate.handle) else {
            try Task.checkCancellation()
            throw CocoaError(.fileReadUnknown)
        }
        do {
            let rows: Rows = try nativeDecode(pb_upkeep_rows(report))
            targets = rows.targets.enumerated().map { i, row in
                var row = row
                row.id = i
                return row
            }
            issues = rows.issues
        } catch {
            pb_drop_upkeep(report)
            throw error
        }
        self.mode = mode
        handle = report
    }
    deinit { pb_drop_upkeep(handle) }

    public func trash(_ marked: Set<Int>, gate: ScanGate = ScanGate()) -> UpkeepReceipt {
        transfer(marked, gate: gate, mock: nil)
    }
    func move(_ marked: Set<Int>, send: (URL) throws -> URL?) -> UpkeepReceipt {
        withoutActuallyEscaping(send) {
            let mock = MockTransfer($0)
            return transfer(marked, gate: mock.gate, mock: mock)
        }
    }
    private func transfer(_ marked: Set<Int>, gate: ScanGate, mock: MockTransfer?) -> UpkeepReceipt {
        guard let json = try? nativeJSON(marked.sorted()),
            let receipt: NativeReceipt = try? withExtendedLifetime(
                mock,
                {
                    try nativeDecode(
                        pb_upkeep_move(
                            handle, json, gate.handle, mock == nil ? nil : relayTransfer,
                            mock.map { Unmanaged.passUnretained($0).toOpaque() }))
                })
        else { return UpkeepReceipt(uncertain: marked) }
        return UpkeepReceipt(
            moved: Set(receipt.moved), changed: Set(receipt.changed), failed: Set(receipt.failed),
            uncertain: Set(receipt.uncertain), pending: Set(receipt.pending), bytes: receipt.bytes)
    }
}

public struct UpkeepReceipt: Sendable {
    public var moved = Set<Int>(), changed = Set<Int>(), failed = Set<Int>()
    public var uncertain = Set<Int>(), pending = Set<Int>()
    public var bytes: Int64 = 0
}
