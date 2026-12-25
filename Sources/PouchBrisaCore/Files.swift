import Foundation
import Darwin

public enum FileGroup: String, CaseIterable, Identifiable, Sendable {
    case cache, logs, reports, installers
    public var id: String { rawValue }

    public var root: String {
        switch self {
        case .cache: "Library/Caches"
        case .logs: "Library/Logs"
        case .reports: "Library/Logs/DiagnosticReports"
        case .installers: "Downloads"
        }
    }

}

public struct ScanOptions: Sendable, Equatable {
    public var days: Int
    public var categories: Set<FileGroup>
    public init(days: Int = 30, categories: Set<FileGroup> = [.cache, .logs, .reports]) {
        self.days = max(days, 1)
        self.categories = categories
    }
}

public struct Candidate: Identifiable, Sendable {
    public let id: String
    public let url: URL
    /// Path folded for case- and accent-insensitive search, computed once.
    let searchKey: String
    /// Position by name in natural order ("cache2" before "cache10") within its scan, computed once.
    fileprivate(set) var nameRank = 0
    public let category: FileGroup
    public let bytes: Int64
    public let modified: Date
    fileprivate let index: Int
    fileprivate let report: NativeReport
}

public struct Inventory: Sendable {
    public var files = [Candidate]()
    public var inaccessible = 0
    public var incomplete = Set<FileGroup>()
    public init() {}
}

public struct Receipt: Sendable {
    public var moved = Set<String>()
    public var bytes: Int64 = 0
    public var changed = 0
    public var failed = 0
    public var attempted = Set<String>()
    /// Items that were swapped after the check and could not be put back.
    public var misplaced = [URL]()
    /// Moved, but the system did not report where, so the identity could not be checked.
    public var unverified = 0
    public init() {}
}

public struct Cleaner: Sendable {
    private let home: URL
    public init(home: URL = FileManager.default.homeDirectoryForCurrentUser) {
        self.home = home.standardizedFileURL.resolvingSymlinksInPath()
    }

    public func scan(_ options: ScanOptions, now: Date = Date(), excluded: [URL] = [],
                     gate: ScanGate = ScanGate()) throws -> Inventory {
        var scope = Scope()
        scope.quick = true
        scope.excluded = excluded
        let report = try NativeReport(home:home, scope:scope, options:options, gate:gate, quickOnly:true, now:now)
        let summary = try report.summary()
        var result = Inventory()
        result.inaccessible = summary.issues.values.reduce(0,+)
        result.incomplete = Set(summary.incomplete.map { FileGroup.allCases[$0] })
        result.files.reserveCapacity(report.count)
        var names = [(key: String, id: String, offset: Int)]()
        names.reserveCapacity(report.count)
        for i in 0..<report.count {
            let row = try report.item(i)
            guard row.quick >= 0, row.reason.length == 0 else { continue }
            let path = displayPath(row.path.value)
            let url = URL(fileURLWithPath:path, isDirectory:false)
            names.append((Self.naturalKey(url.lastPathComponent), path, result.files.count))
            result.files.append(Candidate(id:path, url:url, searchKey:Self.fold(path),
                category:FileGroup.allCases[Int(row.quick)], bytes:Int64(row.bytes), modified:Date(timeIntervalSince1970:Double(row.modified)), index:i, report:report))
        }
        try Task.checkCancellation()
        names.sort { $0.key == $1.key ? $0.id < $1.id : $0.key < $1.key }
        for (rank, name) in names.enumerated() { result.files[name.offset].nameRank = rank }
        return result
    }

    public func trash(_ files: [Candidate], gate: ScanGate = ScanGate()) -> Receipt {
        transfer(files, gate:gate, mock:nil)
    }

    func move(_ files: [Candidate], send: (URL) throws -> URL?) -> Receipt {
        withoutActuallyEscaping(send) {
            let mock = MockTransfer($0)
            return transfer(files, gate:mock.gate, mock:mock)
        }
    }

    private func transfer(_ files: [Candidate], gate: ScanGate, mock: MockTransfer?) -> Receipt {
        var result = Receipt()
        guard let report = files.first?.report else { return result }
        result.attempted = Set(files.map(\.id))
        guard report.home == home, files.allSatisfy({ $0.report === report }) else {
            result.changed = files.count
            return result
        }
        guard let receipt = try? report.transfer(files.map(\.index), kept:[], gate:gate, mock:mock) else {
            result.unverified = files.count
            return result
        }
        let moved = Set(receipt.moved), pending = Set(receipt.pending)
        for file in files {
            if moved.contains(file.index) { result.moved.insert(file.id) }
            if pending.contains(file.index) { result.attempted.remove(file.id) }
        }
        result.bytes = receipt.bytes
        result.failed = receipt.failed.count
        result.changed = receipt.changed.count
        result.misplaced = receipt.misplaced.map { URL(fileURLWithPath:displayPath($0), isDirectory:false) }
        result.unverified = receipt.uncertain.count - receipt.misplaced.count
        return result
    }

    static func fold(_ text: String) -> String {
        text.folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: nil)
    }

    /// Folded name with every run of digits padded, so a plain comparison sorts naturally.
    static func naturalKey(_ name: String) -> String {
        var key = "", digits = ""
        for c in fold(name) {
            if c.isASCII && c.isNumber { digits.append(c); continue }
            if !digits.isEmpty { key += String(repeating: "0", count: max(0, 20 - digits.count)) + digits; digits = "" }
            key.append(c)
        }
        if !digits.isEmpty { key += String(repeating: "0", count: max(0, 20 - digits.count)) + digits }
        return key
    }

}

// MARK: - Review list

public enum SortOrder: String, CaseIterable, Identifiable, Sendable {
    case largest, smallest, newest, oldest, name, nameDescending
    public var id: String { rawValue }
}

/// What the review list shows. Kept in the core so the filter that the user sees
/// and the selection that gets moved can be tested without the interface.
public struct FileFilter: Equatable, Sendable {
    public var category: FileGroup?
    public var query = ""
    public var selectedOnly = false
    public var order = SortOrder.largest

    public init(category: FileGroup? = nil, query: String = "", selectedOnly: Bool = false,
                order: SortOrder = .largest) {
        self.category = category
        self.query = query
        self.selectedOnly = selectedOnly
        self.order = order
    }

    /// `files` must come from `scan`, already sorted by size.
    public func apply(to files: [Candidate], selected: Set<String>) -> [Candidate] {
        let needle = Array(Cleaner.fold(query.trimmingCharacters(in: .whitespacesAndNewlines)).utf8)
        let items = files.filter {
            (category == nil || category == $0.category) &&
            (!selectedOnly || selected.contains($0.id)) &&
            (needle.isEmpty || Self.contains($0.searchKey, needle))
        }
        switch order {
        case .largest: return items
        case .smallest: return items.reversed()
        case .newest: return Self.sorted(items) { -$0.modified.timeIntervalSinceReferenceDate }
        case .oldest: return Self.sorted(items) { $0.modified.timeIntervalSinceReferenceDate }
        case .name: return Self.sorted(items) { $0.nameRank }
        case .nameDescending: return Self.sorted(items) { -$0.nameRank }
        }
    }

    /// Sorts small keys instead of whole candidates. Equal keys keep the order of `items`.
    private static func sorted<Key: Comparable>(_ items: [Candidate], by key: (Candidate) -> Key) -> [Candidate] {
        var keys = [(key: Key, offset: Int)]()
        keys.reserveCapacity(items.count)
        for (offset, item) in items.enumerated() { keys.append((key(item), offset)) }
        keys.sort { a, b in a.key == b.key ? a.offset < b.offset : a.key < b.key }
        return keys.map { items[$0.offset] }
    }

    /// Byte search over UTF-8: about 25 times faster than String.contains on large lists.
    private static func contains(_ text: String, _ needle: [UInt8]) -> Bool {
        var text = text
        return text.withUTF8 { haystack in
            needle.withUnsafeBytes { memmem(haystack.baseAddress, haystack.count, $0.baseAddress, $0.count) != nil }
        }
    }
}
