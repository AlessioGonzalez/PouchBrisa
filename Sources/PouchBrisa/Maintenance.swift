import PouchBrisaCore
import SwiftUI

enum Tool: String, CaseIterable {
    case status = "Estado del Mac"
    case apps = "Desinstalar apps"
    case orphans = "Restos de apps"
    case projects = "Proyectos y cachés"

    var symbol: String {
        switch self {
        case .status: "gauge.with.needle"
        case .apps: "xmark.app"
        case .orphans: "puzzlepiece.extension"
        case .projects: "hammer"
        }
    }
    var intro: String {
        switch self {
        case .status: ""
        case .apps: "Quita una app junto con sus datos. Verás cada carpeta antes de mover nada."
        case .orphans: "Busca datos de apps que ya no están y elementos de arranque que abren un programa borrado."
        case .projects:
            "Encuentra dependencias y compilaciones que tus proyectos pueden volver a generar, cachés de desarrollo y modelos de IA descargados."
        }
    }
    var action: String {
        switch self {
        case .status: ""
        case .apps: "Buscar apps"
        case .orphans: "Buscar restos"
        case .projects: "Buscar en mis proyectos"
        }
    }
    fileprivate var mode: UpkeepMode {
        switch self {
        case .status, .apps: .apps
        case .orphans: .orphans
        case .projects: .projects
        }
    }
}

/// Results and marks of the maintenance tools. A new search always starts without marks.
struct ToolState {
    var report: UpkeepReport?
    var marked = Set<Int>()
    /// Rows already processed, hidden from the list.
    var done = Set<Int>()

    var rows: [UpkeepTarget] { report?.targets.filter { !done.contains($0.id) } ?? [] }
    var bytes: Int64 { report?.targets.reduce(0) { $0 + (marked.contains($1.id) ? $1.bytes : 0) } ?? 0 }
}

func itemLabel(_ count: Int) -> String {
    count == 1 ? "1 elemento" : "\(count.formatted(.number.locale(Locale(identifier: "es_ES")))) elementos"
}

extension Model {
    static let projectFolders = ["src", "Projects", "Proyectos", "Developer", "dev", "code", "GitHub", "repos"]

    /// Folders saved by the user, or the usual ones that exist.
    static func startingRoots(_ defaults: UserDefaults, home: URL) -> [URL] {
        if let saved = defaults.stringArray(forKey: "projectRoots") {
            return saved.map { URL(fileURLWithPath: $0, isDirectory: true) }
        }
        // The disk ignores case, so compare with the real names to avoid listing one folder twice.
        let names = (try? FileManager.default.contentsOfDirectory(atPath: home.path)) ?? []
        return names.filter(projectFolders.contains).sorted().map { home.appendingPathComponent($0, isDirectory: true) }
    }
    func setProjectRoots(_ roots: [URL]) {
        guard !busy else { return }
        projectRoots = roots
        defaults.set(roots.map(\.path), forKey: "projectRoots")
        tools[.projects] = nil
    }
    func addProjectRoots() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = true
        panel.prompt = "Añadir"
        guard panel.runModal() == .OK else { return }
        setProjectRoots(projectRoots + panel.urls.filter { !projectRoots.contains($0) })
    }

    func search(_ tool: Tool) { search(tool, app: nil) }
    func inspect(_ app: UpkeepTarget) { search(.apps, app: app.url) }

    private func search(_ tool: Tool, app: URL?) {
        guard !busy, tool != .status else { return }
        status = app == nil ? "Buscando…" : "Buscando los datos de la app…"
        gate = ScanGate()
        let gate = gate
        let home = home
        let roots = projectRoots
        let excluded = scope.excluded + scope.protected
        let folders = appFolders
        let mode: UpkeepMode = app == nil ? tool.mode : .app
        let job = Task.detached(priority: .userInitiated) {
            try UpkeepReport(
                mode, home: home, app: app, roots: roots, excluded: excluded, appFolders: folders, gate: gate)
        }
        observe(gate)
        Task {
            defer { status = nil }
            do {
                let report = try await job.value
                if app == nil {
                    tools[tool] = ToolState(report: report)
                    if tool == .apps { removal = nil }
                } else {
                    // Asking to uninstall marks the app and what is certainly its own, never personal data.
                    let sure = report.targets.filter { $0.reason == nil && !$0.personal }.map(\.id)
                    removal = ToolState(report: report, marked: sure.contains(0) ? Set(sure) : [])
                }
                AccessibilityNotification.Announcement("Búsqueda terminada. \(itemLabel(report.targets.count)).").post()
            } catch {
                guard !gate.cancelled else { return }
                messageTitle = "No se pudo completar la búsqueda"
                message = app == nil ? error.localizedDescription : "La app ya no está en su sitio. Vuelve a buscar."
            }
        }
    }

    /// Marks nothing that is locked. The app itself stays marked while any of its data is.
    func mark(_ rows: [UpkeepTarget], _ value: Bool, in tool: Tool) {
        guard !busy else { return }
        var state = tool == .apps ? removal : tools[tool]
        for row in rows where row.reason == nil {
            if value { state?.marked.insert(row.id) } else { state?.marked.remove(row.id) }
        }
        if tool == .apps { removal = state } else { tools[tool] = state }
    }
    /// Unlocked, not personal and untouched for `days`.
    func idle(_ rows: [UpkeepTarget], days: Int = 30) -> [UpkeepTarget] {
        let cutoff = Date(timeIntervalSinceNow: -Double(days) * 86_400)
        return rows.filter { $0.reason == nil && !$0.personal && $0.modified < cutoff }
    }

    func trashMarked(in tool: Tool) {
        guard !busy, let state = tool == .apps ? removal : tools[tool], let report = state.report,
            !state.marked.isEmpty
        else { return }
        let marked = state.marked
        status = "Enviando a la Papelera…"
        movingItems = true
        gate = ScanGate()
        let gate = gate
        let job = Task.detached(priority: .userInitiated) { report.trash(marked, gate: gate) }
        Task {
            finish(await job.value, of: marked, in: tool)
            movingItems = false
            status = nil
        }
    }

    func finish(_ receipt: UpkeepReceipt, of marked: Set<Int>, in tool: Tool) {
        let moved = receipt.moved.count
        if moved > 0 {
            record(Entry(count: moved, bytes: receipt.bytes, skipped: marked.count - moved, whole: true))
        }
        var lines = ["En la Papelera: \(itemLabel(moved)) (\(sizeLabel(receipt.bytes)))."]
        if !receipt.changed.isEmpty {
            lines.append("Se han quedado en su sitio por cambios o porque están en uso: \(receipt.changed.count).")
        }
        if !receipt.failed.isEmpty {
            lines.append(
                "macOS no permitió mover: \(receipt.failed.count). Revisa Gestión de apps y Acceso total al disco en Ajustes del Sistema → Privacidad y seguridad."
            )
        }
        if !receipt.uncertain.isEmpty {
            lines.append("Sin confirmar: \(receipt.uncertain.count). Compruébalo en la Papelera.")
        }
        if !receipt.pending.isEmpty { lines.append("Sin procesar: \(receipt.pending.count).") }
        if moved > 0 { lines.append("El espacio se libera cuando vacíes la Papelera.") }
        if quitting {
            defaults.set(lines.joined(separator: "\n"), forKey: "interrupted")
        } else {
            messageTitle = "Traslado terminado"
            message = lines.joined(separator: "\n\n")
        }
        // Anything that was not left pending needs a new search before it can be marked again.
        let processed = marked.subtracting(receipt.pending)
        if tool == .apps {
            if receipt.moved.contains(0), let app = removal?.report?.targets.first {
                let gone = tools[.apps]?.rows.filter { $0.url == app.url }.map(\.id) ?? []
                tools[.apps]?.done.formUnion(gone)
            }
            removal = nil
        } else {
            tools[tool]?.done.formUnion(processed)
            tools[tool]?.marked.subtract(processed)
        }
    }
}
