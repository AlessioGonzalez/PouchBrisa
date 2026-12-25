import Foundation

public struct Plan: Sendable {
    public private(set) var chosen = [String: DiskFile]()
    public private(set) var kept = Set<String>()
    public private(set) var ignored = Set<Int>()
    public private(set) var bytes: Int64 = 0
    // Index the copies to keep by group and volume so each row can check eligibility in O(1).
    private struct Location: Hashable, Sendable {
        let group: Int
        let device: UInt64
    }
    private var reportID: UUID?
    private var originals = [Location: Set<Int>]()
    public init() {}

    public mutating func keep(_ item: DiskFile, _ value: Bool, in catalog: Catalog) {
        guard item.reportID == catalog.id, reportID == nil || reportID == catalog.id,
            let group = catalog.membership[item.id]
        else { return }
        reportID = catalog.id
        let location = Location(group: group, device: item.device)
        if value {
            unmark(item)
            kept.insert(item.id)
            originals[location, default: []].insert(item.index)
        } else {
            if let group = catalog.group(item), group.contains(where: { chosen[$0.id] != nil }) { return }
            kept.remove(item.id)
            originals[location]?.remove(item.index)
        }
    }

    public mutating func ignore(_ index: Int, in catalog: Catalog) {
        guard catalog.groups.indices.contains(index) else { return }
        for item in catalog.groups[index] { unmark(item) }
        ignored.insert(index)
    }
    public mutating func restoreGroups() { ignored.removeAll() }

    public func canMark(_ item: DiskFile, in catalog: Catalog) -> Bool {
        guard item.reportID == catalog.id, reportID == nil || reportID == catalog.id, item.reason == nil,
            !kept.contains(item.id)
        else { return false }
        guard let i = catalog.membership[item.id] else { return true }
        return !ignored.contains(i) && originals[Location(group: i, device: item.device)]?.isEmpty == false
    }
    public mutating func unmark(_ item: DiskFile) {
        if let old = chosen.removeValue(forKey: item.id) { bytes -= old.size }
    }
    public mutating func mark(_ item: DiskFile, in catalog: Catalog) {
        guard chosen[item.id] == nil, canMark(item, in: catalog) else { return }
        reportID = catalog.id
        chosen[item.id] = item
        bytes += item.size
    }
    public mutating func markOthers(_ index: Int, in catalog: Catalog) {
        guard catalog.groups.indices.contains(index), !ignored.contains(index) else { return }
        for item in catalog.groups[index] { mark(item, in: catalog) }
    }

    public mutating func unmarkGroup(_ index: Int, in catalog: Catalog) {
        guard catalog.groups.indices.contains(index) else { return }
        for item in catalog.groups[index] { unmark(item) }
    }

    public mutating func clear() {
        chosen = [:]
        bytes = 0
    }

    public func trash(in catalog: Catalog, gate: ScanGate = ScanGate()) -> MoveSummary {
        transfer(in: catalog, gate: gate, mock: nil)
    }

    func move(in catalog: Catalog, send: (URL) throws -> URL?) -> MoveSummary {
        withoutActuallyEscaping(send) {
            let mock = MockTransfer($0)
            return transfer(in: catalog, gate: mock.gate, mock: mock)
        }
    }

    private func transfer(in catalog: Catalog, gate: ScanGate, mock: MockTransfer?) -> MoveSummary {
        var result = MoveSummary()
        guard chosen.values.allSatisfy({ $0.reportID == catalog.id }) else {
            result.changed = Set(chosen.keys)
            return result
        }
        let keep = originals.values.flatMap { $0 }
        guard let receipt = try? catalog.engine.transfer(chosen.values.map(\.index), kept: keep, gate: gate, mock: mock)
        else {
            result.uncertain = Set(chosen.keys)
            return result
        }
        func paths(_ indices: [Int]) -> Set<String> { Set(indices.map { catalog.files[$0].id }) }
        result.moved = paths(receipt.moved)
        result.changed = paths(receipt.changed)
        result.failed = paths(receipt.failed)
        result.uncertain = paths(receipt.uncertain)
        result.pending = paths(receipt.pending)
        result.bytes = receipt.bytes
        return result
    }
}

public struct MoveSummary: Sendable {
    public var moved = Set<String>(), changed = Set<String>(), failed = Set<String>()
    public var uncertain = Set<String>(), pending = Set<String>()
    public var bytes: Int64 = 0
    public var processed: Set<String> { moved.union(changed).union(failed).union(uncertain) }
    public var text: String {
        """
        En la Papelera: \(moved.count) · Modificados o sin copia segura: \(changed.count)
        Fallidos: \(failed.count) · Sin confirmar: \(uncertain.count) · Pendientes: \(pending.count)
        """
    }
}

public struct FolderComparison: Sendable {
    public var both = [String]()
    public var onlyA = [String]()
    public var onlyB = [String]()
    public var different = [String]()
    public var incomplete = false
    public var identical: Bool { !incomplete && !both.isEmpty && onlyA.isEmpty && onlyB.isEmpty && different.isEmpty }
}

extension Catalog {
    public func compare(_ a: URL, _ b: URL) -> FolderComparison {
        guard let diff = try? engine.compare(a, b) else { return FolderComparison(incomplete: true) }
        let nested = a.path == b.path || a.path.hasPrefix(b.path + "/") || b.path.hasPrefix(a.path + "/")
        return FolderComparison(
            both: diff["both"] ?? [], onlyA: diff["onlyA"] ?? [], onlyB: diff["onlyB"] ?? [],
            different: diff["different"] ?? [], incomplete: partial || skipped > 0 || empty > 0 || nested)
    }
    public func repeatedFolders() -> [[String]] { twins }
}
