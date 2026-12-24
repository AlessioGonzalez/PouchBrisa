import BrisaBridge
import Foundation
import os

// Rust checks every component. Only translate the system aliases used by Foundation.
func enginePath(_ url: URL) -> String {
    let path = url.path
    return path.hasPrefix("/var/") || path.hasPrefix("/tmp/") ? "/private" + path : path
}
func displayPath(_ path: String) -> String {
    path.hasPrefix("/private/var/") || path.hasPrefix("/private/tmp/") ? String(path.dropFirst(8)) : path
}
extension PBText {
    var value: String { String(decoding: UnsafeBufferPointer(start: start, count: length), as: UTF8.self) }
    var optional: String? { length == 0 ? nil : value }
}

public final class ScanGate: @unchecked Sendable {
    let handle: OpaquePointer
    private let stopped = OSAllocatedUnfairLock(initialState: false)
    public init() { handle = pb_gate() }
    deinit { pb_drop_gate(handle) }
    public func pause(_ value: Bool) { pb_pause(handle, value) }
    public func cancel() {
        stopped.withLock { $0 = true }
        pb_cancel(handle)
    }
    public var cancelled: Bool { stopped.withLock { $0 } }
    public var seen: Int { Int(pb_seen(handle)) }
    var status: String {
        let steps = [
            "Leyendo archivos", "Comparando muestras", "Verificando contenido", "Comparando carpetas",
            "Revisando imágenes y vídeos",
        ]
        return "\(steps[Int(pb_phase(handle))]) · \(seen) archivos"
    }
}

func nativeJSON(_ data: Any) throws -> String {
    String(decoding: try JSONSerialization.data(withJSONObject: data), as: UTF8.self)
}
/// Decodes a reply and returns its memory to Rust.
func nativeDecode<T: Decodable>(_ raw: UnsafeMutablePointer<CChar>?) throws -> T {
    guard let raw else { throw CocoaError(.fileReadUnknown) }
    defer { pb_release_text(raw) }
    return try JSONDecoder().decode(T.self, from: Data(bytes: raw, count: strlen(raw)))
}

struct Summary: Decodable {
    struct Sample: Decodable { let index: Int, detail: String, duration: Int }
    let roots: [String], issues: [String: Int], skipped: Int, empty: Int, redundant: Int64, bytes: Int64
    let kinds: [Int64], projects: [String: Int64], media: [[Sample]], twins: [[String]], incomplete: [Int]
    let folders: [String: Int64], missing: [String]
}
struct NativeReceipt: Decodable {
    let moved, changed, failed, uncertain, pending: [Int]
    let bytes: Int64
    let misplaced: [String]
}

// The report is immutable and shared across read-only Swift tasks. The last owner frees it.
final class NativeReport: @unchecked Sendable {
    let home: URL
    private let handle: OpaquePointer
    let count: Int

    init(home: URL, scope: Scope, options: ScanOptions, gate: ScanGate, quickOnly: Bool = false, now: Date = Date())
        throws
    {
        try Task.checkCancellation()
        let config = try nativeJSON([
            "roots": scope.roots.map(enginePath), "protect": scope.protected.map(enginePath),
            "exclude": scope.excluded.map(enginePath), "visual": scope.media, "projects": scope.projects,
            "quick": FileGroup.allCases.map { scope.quick && options.categories.contains($0) },
            "days": max(1, options.days), "quick_only": quickOnly, "reference": max(0, Int(now.timeIntervalSince1970)),
        ])
        guard let report = pb_scan(enginePath(home), config, gate.handle) else {
            try Task.checkCancellation()
            throw CocoaError(.fileReadUnknown)
        }
        self.home = home
        handle = report
        count = pb_count(report)
    }
    deinit { pb_drop_report(handle) }
    func summary() throws -> Summary { try nativeDecode(pb_summary(handle)) }
    func item(_ i: Int) throws -> PBItem {
        try Task.checkCancellation()
        var row = PBItem()
        guard pb_item(handle, i, &row) else { throw CocoaError(.fileReadCorruptFile) }
        return row
    }
    func filter(_ text: String, mb: Int, days: Int, kind: Int?, duplicates: Bool, top: Bool) -> [Int] {
        var config: [String: Any] = ["mb": mb, "days": days, "duplicates": duplicates, "top": top, "order": 0]
        config["kind"] = kind
        guard count > 0, let json = try? nativeJSON(config) else { return [] }
        var indices = [Int](repeating: 0, count: top ? min(count, 20) : count)
        let n = indices.withUnsafeMutableBufferPointer { pb_filter(handle, text, json, $0.baseAddress, $0.count) }
        indices.removeLast(indices.count - n)
        return indices
    }
    func compare(_ a: URL, _ b: URL) throws -> [String: [String]] {
        try nativeDecode(pb_compare(handle, enginePath(a), enginePath(b)))
    }
    func transfer(_ marked: [Int], kept: [Int], gate: ScanGate, mock: MockTransfer?) throws -> NativeReceipt {
        let json = try nativeJSON(["marked": marked, "kept": kept])
        if Task.isCancelled { gate.cancel() }
        guard let mock else { return try nativeDecode(pb_move(handle, json, gate.handle, nil, nil)) }
        return try withExtendedLifetime(mock) {
            let context = Unmanaged.passUnretained(mock).toOpaque()
            return try nativeDecode(pb_move(handle, json, gate.handle, relayTransfer, context))
        }
    }
}

// Synchronous callback for fixture-based tests. Production passes nil to Rust.
final class MockTransfer {
    let gate = ScanGate()
    let send: (URL) throws -> URL?
    init(_ send: @escaping (URL) throws -> URL?) { self.send = send }
}

/// Hands each transfer of the engine to the `MockTransfer` in `context`.
let relayTransfer: PBTransfer = { context, source, out, capacity in
    guard let context, let source, let out else { return -1 }
    let mock = Unmanaged<MockTransfer>.fromOpaque(context).takeUnretainedValue()
    defer { if Task.isCancelled { mock.gate.cancel() } }
    do {
        let url = URL(fileURLWithPath: displayPath(String(cString: source)), isDirectory: false)
        guard let destination = try mock.send(url) else { return 0 }
        let data = destination.path.utf8CString
        guard data.count <= capacity else { return -1 }
        data.withUnsafeBufferPointer { out.update(from: $0.baseAddress!, count: $0.count) }
        return 1
    } catch { return -1 }
}
