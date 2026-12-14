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

    func accepts(_ name: String) -> Bool {
        let path = name.lowercased() as NSString
        let ext = path.pathExtension
        switch self {
        case .cache:
            return !["db", "sqlite", "sqlite3", "plist", "lock", "ldb", "keychain", "keychain-db"].contains(ext)
                && !["-wal", "-shm", "-journal"].contains(where: path.hasSuffix)
        case .logs:
            return ext == "log" || (ext == "gz" && (path.deletingPathExtension as NSString).pathExtension == "log")
        case .reports: return ["crash", "ips", "hang", "spin", "diag"].contains(ext)
        case .installers: return ["dmg", "pkg"].contains(ext)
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
    /// File name for natural ordering ("cache2" before "cache10"), computed once.
    let nameKey: String
    public let category: FileGroup
    public let bytes: Int64
    public let modified: Date
    fileprivate let inode: ino_t
    fileprivate let device: dev_t
    fileprivate let changed: timespec
    fileprivate let cutoff: Date
}

public struct Inventory: Sendable {
    public var files = [Candidate]()
    public var inaccessible = 0
    public init() {}
}

public struct Receipt: Sendable {
    public var moved = Set<String>()
    public var bytes: Int64 = 0
    public var changed = 0
    public var failed = 0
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

    private func folder(_ category: FileGroup) -> URL {
        home.appendingPathComponent(category.root, isDirectory: true)
    }

    // Reject redirects along the whole path, including a symlinked Library or Downloads.
    private func safePath(_ url: URL) -> Bool {
        let clean = url.standardizedFileURL
        return clean.path.hasPrefix(home.path + "/") && clean.path == url.path
            && clean.resolvingSymlinksInPath().path == clean.path
    }

    private func inspect(_ url: URL, category: FileGroup, cutoff: Date, device: dev_t) -> Candidate? {
        var info = stat()
        guard category.accepts(url.lastPathComponent), lstat(url.path, &info) == 0,
              info.st_dev == device, info.st_mode & S_IFMT == S_IFREG,
              info.st_uid == getuid(), info.st_nlink == 1, info.st_size > 0,
              info.st_flags & UInt32(UF_IMMUTABLE | SF_IMMUTABLE | UF_HIDDEN) == 0,
              info.st_blocks > 0 else { return nil }
        let date = Date(timeIntervalSince1970: TimeInterval(info.st_mtimespec.tv_sec))
        guard date < cutoff else { return nil }
        return Candidate(id: url.path, url: url, searchKey: Self.fold(url.path),
                         nameKey: Self.naturalKey(url.lastPathComponent),
                         category: category, bytes: Int64(info.st_blocks) * 512,
                         modified: date, inode: info.st_ino, device: device,
                         changed: info.st_ctimespec, cutoff: cutoff)
    }

    public func scan(_ options: ScanOptions, now: Date = Date(),
                     progress: @Sendable (FileGroup) -> Void = { _ in }) throws -> Inventory {
        let cutoff = now.addingTimeInterval(-Double(max(1, options.days)) * 86_400)
        let fm = FileManager.default
        var result = Inventory()
        var base = stat()
        guard lstat(home.path, &base) == 0 else { throw CocoaError(.fileReadNoSuchFile) }
        let keys: Set<URLResourceKey> = [.isDirectoryKey, .isSymbolicLinkKey, .isPackageKey, .isRegularFileKey]
        for category in FileGroup.allCases where options.categories.contains(category) {
            try Task.checkCancellation()
            progress(category)
            let root = folder(category)
            var directory = stat()
            guard lstat(root.path, &directory) == 0 else {
                if errno != ENOENT { result.inaccessible += 1 }
                continue
            }
            guard safePath(root), directory.st_mode & S_IFMT == S_IFDIR,
                  directory.st_dev == base.st_dev else { result.inaccessible += 1; continue }
            var queue = [root]
            while let current = queue.popLast() {
                try Task.checkCancellation()
                guard safePath(current) else { result.inaccessible += 1; continue }
                let entries: [URL]
                do {
                    entries = try fm.contentsOfDirectory(at: current, includingPropertiesForKeys: Array(keys),
                                                         options: [.skipsHiddenFiles])
                } catch { result.inaccessible += 1; continue }
                for entry in entries {
                    try Task.checkCancellation()
                    do {
                        let values = try entry.resourceValues(forKeys: keys)
                        // Keep the same home spelling even when Foundation returns a /private/var URL.
                        let url = current.appendingPathComponent(entry.lastPathComponent, isDirectory: values.isDirectory == true)
                        guard values.isSymbolicLink != true, values.isPackage != true else { continue }
                        if values.isDirectory == true {
                            // Diagnostic reports have their own category, only at the top of Logs.
                            guard category != .installers,
                                  !(category == .logs && current == root
                                    && url.lastPathComponent.lowercased() == "diagnosticreports")
                            else { continue }
                            var sub = stat()
                            if lstat(url.path, &sub) == 0, sub.st_dev == base.st_dev,
                               sub.st_mode & S_IFMT == S_IFDIR { queue.append(url) }
                        } else if values.isRegularFile == true,
                                  let item = inspect(url, category: category, cutoff: cutoff, device: base.st_dev) {
                            result.files.append(item)
                        }
                    } catch { result.inaccessible += 1 }
                }
            }
        }
        try Task.checkCancellation()
        result.files.sort { $0.bytes > $1.bytes }
        return result
    }

    public func trash(_ files: [Candidate],
                      progress: @Sendable (Int) -> Void = { _ in }) -> Receipt {
        move(files, progress: progress) { url in
            var result: NSURL?
            try FileManager.default.trashItem(at: url, resultingItemURL: &result)
            return result as URL?
        }
    }

    /// Moves each candidate with `send`, which returns where the item ended up.
    /// Every item is checked again right before the move, and the moved item is
    /// compared with the scanned one afterwards. If another file took its place
    /// between the check and the move, it is put back and counted as changed.
    func move(_ files: [Candidate], progress: @Sendable (Int) -> Void = { _ in },
              send: (URL) throws -> URL?) -> Receipt {
        var receipt = Receipt()
        for (index, item) in files.enumerated() {
            if Task.isCancelled { break }
            defer { if index % 20 == 0 || index + 1 == files.count { progress(index + 1) } }
            guard item.url.path.hasPrefix(folder(item.category).path + "/"),
                  safePath(item.url),
                  let current = inspect(item.url, category: item.category, cutoff: item.cutoff, device: item.device),
                  current.inode == item.inode, current.bytes == item.bytes,
                  current.changed.tv_sec == item.changed.tv_sec,
                  current.changed.tv_nsec == item.changed.tv_nsec else {
                receipt.changed += 1
                continue
            }
            let destination: URL?
            do { destination = try send(item.url) } catch { receipt.failed += 1; continue }
            guard let destination else { receipt.unverified += 1; continue }
            if !sameFile(destination, as: item) {
                // Another file was swapped in after the check: return it to its place,
                // only into a parent that is still safe and without replacing anything.
                if safePath(item.url.deletingLastPathComponent()),
                   renamex_np(destination.path, item.url.path, UInt32(RENAME_EXCL)) == 0 {
                    receipt.changed += 1
                } else {
                    receipt.misplaced.append(destination)
                }
                continue
            }
            receipt.moved.insert(item.id)
            receipt.bytes += item.bytes
        }
        return receipt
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

    private func sameFile(_ url: URL, as item: Candidate) -> Bool {
        var info = stat()
        return lstat(url.path, &info) == 0 && info.st_ino == item.inode && info.st_dev == item.device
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
        case .newest: return items.sorted { $0.modified > $1.modified }
        case .oldest: return items.sorted { $0.modified < $1.modified }
        case .name: return items.sorted { $0.nameKey == $1.nameKey ? $0.id < $1.id : $0.nameKey < $1.nameKey }
        case .nameDescending: return items.sorted { $0.nameKey == $1.nameKey ? $0.id > $1.id : $0.nameKey > $1.nameKey }
        }
    }

    /// Byte search over UTF-8: about 25 times faster than String.contains on large lists.
    private static func contains(_ text: String, _ needle: [UInt8]) -> Bool {
        var text = text
        return text.withUTF8 { haystack in
            needle.withUnsafeBytes { memmem(haystack.baseAddress, haystack.count, $0.baseAddress, $0.count) != nil }
        }
    }
}
