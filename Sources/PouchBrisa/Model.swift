import SwiftUI
import PouchBrisaCore

enum Page: Hashable {
    case overview, files(FileGroup?), history
}

extension FileGroup {
    var title: String {
        switch self {
        case .cache: "Cachés de apps"
        case .logs: "Registros"
        case .reports: "Diagnósticos"
        case .installers: "Instaladores"
        }
    }

    var detail: String {
        switch self {
        case .cache: "Archivos temporales de tus apps"
        case .logs: "Registros de actividad .log y .log.gz"
        case .reports: "Informes de errores y bloqueos"
        case .installers: "Archivos .dmg y .pkg en Descargas"
        }
    }

    var symbol: String {
        switch self {
        case .cache: "square.3.layers.3d"
        case .logs: "doc.text.fill"
        case .reports: "waveform.path.ecg"
        case .installers: "shippingbox.fill"
        }
    }

    /// Color de categoría: vivo y distinguible con daltonismo (validado con el validador de dataviz).
    /// Claro: #2A6FDB, #E0660C, #0E9A7E, #A8399C sobre blanco. Oscuro: #4A8DF0, #EA7620, #1FAE8F, #C35FB2.
    var tint: Color {
        switch self {
        case .cache: .adaptive(light: 0x2A6FDB, dark: 0x4A8DF0)
        case .logs: .adaptive(light: 0xE0660C, dark: 0xEA7620)
        case .reports: .adaptive(light: 0x0E9A7E, dark: 0x1FAE8F)
        case .installers: .adaptive(light: 0xA8399C, dark: 0xC35FB2)
        }
    }
}

func sizeLabel(_ bytes: Int64) -> String {
    let units = ["B", "KB", "MB", "GB", "TB"]
    var value = Double(bytes)
    var unit = 0
    while value >= 1000 && unit < units.count - 1 { value /= 1000; unit += 1 }
    let format = FloatingPointFormatStyle<Double>.number
        .precision(.fractionLength(0...(unit < 2 ? 0 : 2))).locale(Locale(identifier: "es_ES"))
    return value.formatted(format) + " " + units[unit]
}

private func number(_ count: Int) -> String { count.formatted(.number.locale(Locale(identifier: "es_ES"))) }

func countLabel(_ count: Int) -> String {
    count == 1 ? "1 archivo" : "\(number(count)) archivos"
}

func markedLabel(_ count: Int) -> String {
    count == 1 ? "1 archivo marcado" : "\(number(count)) archivos marcados"
}

func skippedLabel(_ count: Int) -> String {
    count == 1 ? "1 omitido" : "\(number(count)) omitidos"
}

func routesSkippedLabel(_ count: Int) -> String {
    count == 1 ? "Se omitió 1 ruta sin acceso o no segura." : "Se omitieron \(number(count)) rutas sin acceso o no seguras."
}

struct Entry: Codable, Identifiable {
    var id = UUID()
    var date = Date()
    let count: Int
    let bytes: Int64
    let skipped: Int
}

struct Stats {
    var count = 0
    var bytes: Int64 = 0
}

@MainActor
final class Model: ObservableObject {
    @Published var page = Page.overview
    @Published var options = ScanOptions()
    @Published var settings = false
    @Published var confirmation = false
    @Published var message: String?
    @Published var messageTitle = "PouchBrisa"
    /// Se activa al salir de la app: no se muestran avisos al terminar el traslado.
    var quitting = false
    /// What the review list shows. Changing it rebuilds `visible` once,
    /// instead of filtering every file on each redraw.
    @Published var filter = FileFilter() { didSet { if filter != oldValue { refreshVisible() } } }
    @Published private(set) var files = [Candidate]()
    @Published private(set) var visible = [Candidate]()
    @Published private(set) var visibleSelected = 0
    @Published private(set) var selected = Set<String>()
    @Published private(set) var history = [Entry]()
    @Published private(set) var status: String?
    @Published private(set) var lastScan: Date?
    @Published private(set) var selectionSize: Int64 = 0
    @Published private(set) var total: Int64 = 0
    @Published private(set) var stats = [FileGroup: Stats]()
    @Published private(set) var inaccessible = 0
    private var scanTask: Task<Inventory, Error>?
    private var trashTask: Task<Receipt, Never>?
    var busy: Bool { status != nil }
    var moving: Bool { trashTask != nil }
    /// Tamaño del archivo más grande (la lista llega ordenada por tamaño). Escala las barras de la tabla.
    var largestFile: Int64 { files.first?.bytes ?? 1 }
    var onFiles: Bool { if case .files = page { true } else { false } }
    let defaults: UserDefaults
    private let cleaner: Cleaner
    private let homePath: String

    /// `home` solo se usa en pruebas y capturas: apunta el análisis a otra carpeta.
    init(defaults: UserDefaults = .standard, home: URL? = nil) {
        self.defaults = defaults
        let base = home ?? FileManager.default.homeDirectoryForCurrentUser
        cleaner = home.map { Cleaner(home: $0) } ?? Cleaner()
        homePath = base.standardizedFileURL.resolvingSymlinksInPath().path
        if let values = defaults.stringArray(forKey: "categories") {
            options.categories = Set(values.compactMap(FileGroup.init(rawValue:)))
        }
        let days = defaults.integer(forKey: "days")
        if [7,14,30,60,90].contains(days) { options.days = days }
        if let data = defaults.data(forKey: "history"),
           let saved = try? JSONDecoder().decode([Entry].self, from: data) { history = saved }
    }

    func apply(_ value: ScanOptions) {
        guard options != value && !busy else { return }
        options = value
        defaults.set(value.categories.map(\.rawValue), forKey: "categories")
        defaults.set(value.days, forKey: "days")
        load([])
        lastScan = nil
        inaccessible = 0
        navigate(.overview)
    }

    /// Selected files that the current filter hides. Moving is blocked while this is above zero.
    var hiddenSelection: Int { selected.count - visibleSelected }

    func navigate(_ value: Page) {
        // One assignment, so the list is rebuilt once.
        if case .files(let group) = value {
            filter = FileFilter(category: group, order: filter.order)
        } else if !filter.query.isEmpty {
            filter.query = ""
        }
        page = value
    }

    func showWholeSelection() {
        page = .files(nil)
        filter = FileFilter(category: nil, selectedOnly: true, order: filter.order)
    }

    private func refreshVisible() {
        visible = filter.apply(to: files, selected: selected)
        countVisibleSelection()
    }

    private func countVisibleSelection() {
        visibleSelected = selected.isEmpty ? 0 : visible.reduce(0) { $0 + (selected.contains($1.id) ? 1 : 0) }
    }

    /// Replaces the results. `keeping` preserves the selection of files that are still listed,
    /// such as those left unprocessed after a cancelled move.
    private func load(_ items: [Candidate], keeping: Set<String> = []) {
        files = items
        var ids = Set<String>()
        var bytes: Int64 = 0
        var totals = [FileGroup: Stats]()
        for item in items {
            totals[item.category, default: Stats()].bytes += item.bytes
            totals[item.category, default: Stats()].count += 1
            if keeping.contains(item.id) { ids.insert(item.id); bytes += item.bytes }
        }
        selected = ids
        selectionSize = bytes
        stats = totals
        total = totals.values.reduce(0) { $0 + $1.bytes }
        // "Solo selección" with nothing selected would show an empty list.
        if ids.isEmpty && filter.selectedOnly { filter.selectedOnly = false } else { refreshVisible() }
    }

    func select(_ items: [Candidate], _ enabled: Bool) {
        var ids = selected
        var bytes = selectionSize
        for item in items {
            if enabled && ids.insert(item.id).inserted { bytes += item.bytes }
            if !enabled && ids.remove(item.id) != nil { bytes -= item.bytes }
        }
        selected = ids
        selectionSize = bytes
        if filter.selectedOnly { refreshVisible() } else { countVisibleSelection() }
    }

    func clearSelection() {
        selected = []
        selectionSize = 0
        if filter.selectedOnly { filter.selectedOnly = false } else { refreshVisible() }
    }

    func scan() {
        guard !busy else { return }
        status = "Preparando el análisis…"
        navigate(.overview)
        let options = self.options
        let cleaner = self.cleaner
        let job = Task.detached(priority: .userInitiated) { [weak self] in
            try cleaner.scan(options) { [weak self] category in
                Task { @MainActor in
                    guard let self, self.scanTask != nil else { return }
                    self.status = "Analizando " + category.title.lowercased() + "…"
                }
            }
        }
        scanTask = job
        Task {
            defer { scanTask = nil; status = nil }
            do {
                let report = try await job.value
                guard !job.isCancelled else { return }
                // A path can now hold a different file, so marks never carry over to a new scan.
                let removed = selected.count
                load(report.files)
                inaccessible = report.inaccessible
                lastScan = Date()
                if removed > 0 {
                    messageTitle = "Marcas retiradas"
                    message = "El análisis es nuevo y \(removed == 1 ? "se ha retirado 1 marca" : "se han retirado \(removed) marcas"). Vuelve a elegir los archivos."
                }
                AccessibilityNotification.Announcement(
                    "Análisis terminado. \(countLabel(report.files.count)), \(sizeLabel(total)) estimados.").post()
            } catch is CancellationError {
                return
            } catch {
                messageTitle = "No se pudo analizar"
                message = "No se pudo completar el análisis. \(error.localizedDescription)"
            }
        }
    }

    func cancel() { scanTask?.cancel(); trashTask?.cancel() }

    func moveSelection() {
        guard !busy && !selected.isEmpty else { return }
        guard hiddenSelection == 0 else {
            messageTitle = "Selección cambiada"
            message = "La selección cambió. Revisa toda la selección y vuelve a intentarlo."
            return
        }
        let items = files.filter { selected.contains($0.id) }
        let count = items.count
        let cleaner = self.cleaner
        status = "Enviando a la Papelera…"
        AccessibilityNotification.Announcement("Enviando \(countLabel(count)) a la Papelera.").post()
        let job = Task.detached(priority: .userInitiated) { [weak self] in
            cleaner.trash(items) { [weak self] index in
                Task { @MainActor in
                    guard let self, self.trashTask != nil else { return }
                    self.status = "Enviando \(index) de \(count)…"
                }
            }
        }
        trashTask = job
        Task {
            let receipt = await job.value
            let moved = receipt.moved.count
            let pending = count - moved - receipt.changed - receipt.failed
                - receipt.misplaced.count - receipt.unverified
            load(files.filter { !receipt.moved.contains($0.id) }, keeping: selected.subtracting(receipt.moved))
            if moved > 0 {
                history.insert(Entry(count: moved, bytes: receipt.bytes, skipped: count - moved), at: 0)
                history = Array(history.prefix(30))
                defaults.set(try? JSONEncoder().encode(history), forKey: "history")
            }
            trashTask = nil
            status = nil
            var lines = ["En la Papelera: \(countLabel(moved)) (\(sizeLabel(receipt.bytes)))."]
            if pending > 0 { lines.append("Sin procesar por cancelación: \(pending). Siguen marcados.") }
            if receipt.changed > 0 { lines.append("Modificados o no disponibles: \(receipt.changed). Vuelve a analizar el Mac.") }
            if receipt.failed > 0 { lines.append("No se pudieron mover: \(receipt.failed). Comprueba los permisos.") }
            if receipt.unverified > 0 {
                lines.append(receipt.unverified == 1
                    ? "Sin confirmar: 1 archivo. macOS no indicó dónde quedó. Vuelve a analizar y revisa la Papelera."
                    : "Sin confirmar: \(receipt.unverified) archivos. macOS no indicó dónde quedaron. Vuelve a analizar y revisa la Papelera.")
            }
            if !receipt.misplaced.isEmpty {
                let names = receipt.misplaced.prefix(3).map(\.lastPathComponent).joined(separator: ", ")
                let n = receipt.misplaced.count
                lines.append(n == 1
                    ? "Atención: 1 archivo cambió durante el traslado y no se pudo devolver a su carpeta. Está en la Papelera: \(names)."
                    : "Atención: \(n) archivos cambiaron durante el traslado y no se pudieron devolver a su carpeta. Están en la Papelera: \(names)\(n > 3 ? "…" : "").")
            }
            if moved > 0 {
                lines.append("El espacio se libera cuando vacíes la Papelera. Puedes recuperar\(moved == 1 ? "lo" : "los") desde la Papelera de Finder mientras no la vacíes.")
            }
            if !quitting {
                messageTitle = "Traslado terminado"
                message = lines.joined(separator: "\n\n")
            }
        }
    }

    /// Carpeta del archivo con la carpeta personal abreviada como «~».
    func folder(of item: Candidate) -> String {
        let path = item.url.deletingLastPathComponent().path
        if path == homePath { return "~" }
        return path.hasPrefix(homePath + "/") ? "~" + path.dropFirst(homePath.count) : path
    }

    func clearHistory() { history = []; defaults.removeObject(forKey: "history") }
}
