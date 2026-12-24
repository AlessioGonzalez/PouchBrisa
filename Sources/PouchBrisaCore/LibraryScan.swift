import Foundation

public struct Scope: Codable, Equatable, Sendable {
    public var roots: [URL] = []
    public var excluded: [URL] = []
    public var protected: [URL] = []
    public var media = false
    public var quick = false
    public var projects = false
    public init() {}
}

public struct DiskFile: Identifiable, Hashable, Sendable {
    public var id: String { url.path }
    public let url: URL
    public let size: Int64
    public let date: Date
    public let reason: String?
    public let tags: [String]
    public let app: String?
    let device: UInt64
    let index: Int
    let reportID: UUID
    public var folder: URL { url.deletingLastPathComponent() }
    public let kind: String
}

public struct Catalog: Sendable {
    let engine: NativeReport
    let id = UUID()
    private static let types = ["Documentos", "Fotos", "Vídeos", "Audio", "Instaladores", "Comprimidos", "Otros"]
    public private(set) var files = [DiskFile]()
    public private(set) var groups = [[DiskFile]]()
    public private(set) var membership = [String: Int]()
    public let issues: [String: Int]
    public private(set) var similar = [[MediaSample]]()
    public let bytes: Int64
    public private(set) var totals = [String: Int64]()
    public let roots: [URL]
    public private(set) var folders = [String: Int64]()
    public let empty, skipped: Int
    public private(set) var projectSizes = [String: Int64]()
    public let redundant: Int64
    public let missing: Set<String>
    let twins: [[String]]
    public var partial: Bool { !issues.isEmpty }
    public func group(_ item: DiskFile) -> [DiskFile]? { membership[item.id].map { groups[$0] } }
    public func filtered(text: String, mb: Int, days: Int, kind: String, duplicates: Bool, top: Bool) -> [DiskFile] {
        let indices = engine.filter(
            text, mb: mb, days: days, kind: Self.types.firstIndex(of: kind), duplicates: duplicates, top: top)
        return indices.map { files[$0] }
    }

    init(_ report: NativeReport) throws {
        engine = report
        let stats = try report.summary()
        issues = stats.issues
        bytes = stats.bytes
        roots = stats.roots.map { URL(fileURLWithPath: displayPath($0), isDirectory: true) }
        empty = stats.empty
        skipped = stats.skipped
        redundant = stats.redundant
        missing = Set(stats.missing)
        twins = stats.twins.map { $0.map(displayPath) }
        for (path, size) in stats.folders { folders[displayPath(path)] = size }
        for (path, size) in stats.projects {
            let prefix = enginePath(report.home) + "/"
            if path.hasPrefix(prefix) { projectSizes[String(path.dropFirst(prefix.count))] = size }
        }
        for (kind, size) in zip(Self.types, stats.kinds) where size > 0 { totals[kind] = size }
        files.reserveCapacity(report.count)
        for i in 0..<report.count {
            let row = try report.item(i)
            let url = URL(fileURLWithPath: displayPath(row.path.value), isDirectory: false)
            let tags = row.group < 0 ? [] : (try? url.resourceValues(forKeys: [.tagNamesKey]).tagNames)?.sorted() ?? []
            let item = DiskFile(
                url: url, size: Int64(row.bytes), date: Date(timeIntervalSince1970: Double(row.modified)),
                reason: row.reason.optional, tags: tags, app: row.app.optional, device: row.device,
                index: i, reportID: id, kind: Self.types[Int(row.kind)])
            files.append(item)
            if row.group >= 0 {
                let key = Int(row.group)
                while groups.count <= key { groups.append([]) }
                groups[key].append(item)
                membership[item.id] = key
            }
        }
        similar = stats.media.map { group in
            group.map { MediaSample(file: files[$0.index], detail: $0.detail, duration: $0.duration) }
        }
    }
}

public struct LibraryScan: Sendable {
    let home: URL
    public init(home: URL = FileManager.default.homeDirectoryForCurrentUser) {
        self.home = home.standardizedFileURL.resolvingSymlinksInPath()
    }

    public func run(
        _ scope: Scope, options: ScanOptions = ScanOptions(), gate: ScanGate = ScanGate(),
        progress: @escaping @Sendable (String) -> Void = { _ in }
    ) async throws -> Catalog {
        let observer = Task.detached {
            while !Task.isCancelled {
                progress(gate.status)
                try await Task.sleep(for: .milliseconds(180))
            }
        }
        defer { observer.cancel() }
        return try await withTaskCancellationHandler {
            let report = try NativeReport(home: home, scope: scope, options: options, gate: gate)
            try Task.checkCancellation()
            return try Catalog(report)
        } onCancel: {
            gate.cancel()
        }
    }
}
