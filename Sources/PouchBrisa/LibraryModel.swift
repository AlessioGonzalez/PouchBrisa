import PouchBrisaCore
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications

enum Area: String, CaseIterable {
    case scope = "Analizar"
    case copies = "Duplicados"
    case files = "Grandes y antiguos"
    case map = "Mapa de carpetas"
    case media = "Similares"
    case apps = "Apps y proyectos"
    case plan = "Mi plan"
    var symbol: String {
        switch self {
        case .scope: "internaldrive"
        case .copies: "doc.on.doc"
        case .files: "line.3.horizontal.decrease.circle"
        case .map: "square.grid.2x2"
        case .media: "photo.on.rectangle"
        case .apps: "app.dashed"
        case .plan: "checklist"
        }
    }
}

struct LibraryFilters: Codable, Equatable, Sendable {
    var megabytes = 0
    var days = 0
    var kind = "Todo"
    var duplicates = false
    var top = false
    func apply(_ report: Catalog, text: String) -> [DiskFile] {
        report.filtered(text: text, mb: megabytes, days: days, kind: kind, duplicates: duplicates, top: top)
    }
}

struct Profile: Codable, Identifiable {
    var id = UUID()
    var name: String
    var scope: Scope
    var filters: LibraryFilters
    var options: [String]
    var days: Int
    var last: [String: Int64]?
    var frequency = 0
}

extension Model {
    func badge(_ area: Area) -> Int {
        switch area {
        case .copies: catalog?.groups.count ?? 0
        case .media: catalog?.similar.count ?? 0
        case .plan: plan.chosen.count
        default: 0
        }
    }
    func resetInventory() {
        guard !busy else { return }
        catalog = nil
        plan = Plan()
        lastMove = nil
        previous = nil
        page = .explore(.scope)
    }
    func invalidateQuick() {
        load([])
        lastScan = nil
    }
    func pick(_ key: WritableKeyPath<Scope, [URL]>) {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = true
        panel.prompt = "Añadir"
        guard panel.runModal() == .OK else { return }
        for url in panel.urls where !scope[keyPath: key].contains(url) { scope[keyPath: key].append(url) }
        invalidateQuick()
    }
    func storeProfiles() {
        defaults.set(try? JSONEncoder().encode(profiles), forKey: "profiles")
    }
    func saveProfile(_ name: String) {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        profiles.append(
            Profile(
                name: clean, scope: scope, filters: filters,
                options: options.categories.map(\.rawValue).sorted(), days: options.days))
        storeProfiles()
    }
    func use(_ p: Profile) {
        guard !busy else { return }
        resetInventory()
        invalidateQuick()
        scope = p.scope
        filters = p.filters
        options = ScanOptions(days: p.days, categories: Set(p.options.compactMap(FileGroup.init(rawValue:))))
    }
    func delete(_ p: Profile) {
        if Bundle.main.bundleURL.pathExtension == "app" && Bundle.main.bundleIdentifier != nil {
            let center = UNUserNotificationCenter.current()
            center.removePendingNotificationRequests(withIdentifiers: [p.id.uuidString])
            center.removeDeliveredNotifications(withIdentifiers: [p.id.uuidString])
        }
        profiles.removeAll { $0.id == p.id }
        if scope == p.scope {
            scope = Scope()
            filters = LibraryFilters()
            invalidateQuick()
        }
        storeProfiles()
    }
    func remind(_ p: Profile, every value: Int) async {
        guard Bundle.main.bundleURL.pathExtension == "app" && Bundle.main.bundleIdentifier != nil else {
            message = "Abre el paquete PouchBrisa.app para programar avisos."
            return
        }
        let center = UNUserNotificationCenter.current()
        do {
            if value > 0 {
                guard try await center.requestAuthorization(options: [.alert, .sound]) else {
                    message = "Activa los avisos de PouchBrisa en Ajustes del Sistema."
                    return
                }
                let content = UNMutableNotificationContent()
                content.title = "PouchBrisa"
                content.body = "Es hora de revisar tu almacenamiento. Elige un perfil para empezar."
                var date = DateComponents()
                date.hour = 10
                date.minute = 0
                if value == 7 { date.weekday = 2 } else { date.day = 1 }
                guard profiles.contains(where: { $0.id == p.id }) else { return }
                try await center.add(
                    UNNotificationRequest(
                        identifier: p.id.uuidString, content: content,
                        trigger: UNCalendarNotificationTrigger(dateMatching: date, repeats: true)))
            } else {
                center.removePendingNotificationRequests(withIdentifiers: [p.id.uuidString])
            }
            if let i = profiles.firstIndex(where: { $0.id == p.id }) {
                profiles[i].frequency = value
                storeProfiles()
            } else {
                center.removePendingNotificationRequests(withIdentifiers: [p.id.uuidString])
            }
        } catch {
            messageTitle = "No se pudo programar"
            message = error.localizedDescription
        }
    }

    func analyze() {
        guard !busy else { return }
        guard !scope.roots.isEmpty || scope.quick || scope.projects else {
            page = .explore(.scope)
            return
        }
        guard plan.chosen.isEmpty && selected.isEmpty else {
            messageTitle = "Hay archivos marcados"
            message = "Antes de analizar, revisa o desmarca los archivos de Mi plan o del análisis rápido."
            return
        }
        page = .explore(.scope)
        status = "Preparando el inventario…"
        paused = false
        gate = ScanGate()
        let scope = scope
        let options = options
        let home = home
        let gate = gate
        let job = Task.detached(priority: .userInitiated) { [weak self] in
            return try await LibraryScan(home: home).run(scope, options: options, gate: gate) { [weak self] text in
                Task { @MainActor in
                    guard let self, self.libraryJob != nil, self.gate === gate else { return }
                    self.status = text
                }
            }
        }
        libraryJob = job
        Task {
            defer {
                libraryJob = nil
                status = nil
                paused = false
            }
            do {
                let report = try await job.value
                guard !job.isCancelled else { return }
                invalidateQuick()
                catalog = report
                plan = Plan()
                lastMove = nil
                previous = nil
                for i in profiles.indices
                where profiles[i].scope == scope
                    && (!scope.quick
                        || (profiles[i].days == options.days
                            && profiles[i].options == options.categories.map(\.rawValue).sorted()))
                {
                    if !report.partial {
                        previous = profiles[i].last
                        profiles[i].last = report.totals
                    } else {
                        profiles[i].last = nil
                    }
                }
                storeProfiles()
                AccessibilityNotification.Announcement(
                    "Inventario terminado. \(report.groups.count) grupos de duplicados."
                ).post()
            } catch is CancellationError {} catch {
                messageTitle = "No se pudo completar el análisis"
                message = error.localizedDescription
            }
        }
    }

    func sendPlan() {
        guard let catalog, !busy, !plan.chosen.isEmpty, page == .explore(.plan) else { return }
        let snapshot = plan
        status = "Comprobando y trasladando copias…"
        gate = ScanGate()
        let gate = self.gate
        let job = Task.detached(priority: .userInitiated) { snapshot.trash(in: catalog, gate: gate) }
        observe(gate, count: snapshot.chosen.count)
        moveJob = job
        Task {
            let result = await job.value
            for id in result.processed { if let item = snapshot.chosen[id] { plan.unmark(item) } }
            lastMove = result
            if !result.moved.isEmpty {
                record(
                    Entry(
                        count: result.moved.count, bytes: result.bytes,
                        skipped: snapshot.chosen.count - result.moved.count))
            }
            if quitting { defaults.set(result.text, forKey: "interrupted") }
            page = .explore(.plan)
            status = nil
            moveJob = nil
            AccessibilityNotification.Announcement(result.text).post()
        }
    }

    func exportReport() {
        guard let report = catalog else { return }
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.plainText]
        panel.nameFieldStringValue = "PouchBrisa-resumen.txt"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        let text = """
            PouchBrisa 2.0 · Resumen local
            Inventario inicial: \(report.files.count) archivos · \(report.bytes) bytes lógicos
            Duplicados exactos: \(report.groups.count) grupos · \(report.redundant) bytes repetidos
            Similares: \(report.similar.count) grupos
            Incidencias: \(report.issues.values.reduce(0,+)) · Omitidos: \(report.skipped) · Vacíos: \(report.empty)
            Selección actual: \(plan.chosen.count) archivos · \(plan.bytes) bytes lógicos
            \(lastMove?.text ?? "Sin traslados en esta revisión.")
            """
        do { try text.write(to: url, atomically: true, encoding: .utf8) } catch {
            messageTitle = "Error al exportar"
            message = error.localizedDescription
        }
    }
}
