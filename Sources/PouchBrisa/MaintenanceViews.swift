import PouchBrisaCore
import SwiftUI

struct ToolPage: View {
    @ObservedObject var model: Model
    let tool: Tool

    var body: some View {
        ZStack {
            Backdrop()
            if tool == .status {
                StatusPage(home: model.home)
            } else if model.busy {
                VStack(spacing: 18) {
                    ProgressView().controlSize(.large)
                    Text(model.status ?? "").font(figure(.title2)).monospacedDigit()
                    Button("Cancelar") { model.cancel() }
                }
            } else if tool == .apps, model.removal != nil {
                RemovalView(model: model)
            } else if let state = model.tools[tool] {
                switch tool {
                case .apps: AppList(model: model, state: state)
                default: GroupedTargets(model: model, tool: tool, state: state)
                }
            } else {
                start
            }
        }
        .navigationTitle(tool.rawValue)
        .toolbar {
            if model.tools[tool] != nil && !model.busy {
                Button("Volver a buscar", systemImage: "arrow.clockwise") { model.search(tool) }.help("Volver a buscar")
            }
        }
    }

    private var start: some View {
        ScrollView {
            VStack(spacing: 18) {
                Image(systemName: tool.symbol).font(.system(size: 44)).foregroundStyle(Color.pouch)
                    .accessibilityHidden(true)
                Text(tool.rawValue).font(figure(.title))
                Text(tool.intro).multilineTextAlignment(.center).frame(maxWidth: 440)
                if tool == .projects { ProjectRoots(model: model).frame(maxWidth: 520) }
                Button(tool.action) { model.search(tool) }.buttonStyle(PrimaryStyle())
                Text("La búsqueda solo lee.").font(.callout).foregroundStyle(.secondary)
            }
            .padding(28).padding(.top, 40).frame(maxWidth: .infinity)
        }
    }
}

struct ProjectRoots: View {
    @ObservedObject var model: Model
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Carpetas de proyectos").font(.headline)
                Spacer()
                Button("Añadir…", systemImage: "folder.badge.plus") { model.addProjectRoots() }
            }
            if model.projectRoots.isEmpty {
                Text("Sin carpetas. Solo se revisarán las cachés de desarrollo y los modelos de IA.")
                    .font(.callout).foregroundStyle(.secondary)
            }
            ForEach(model.projectRoots, id: \.self) { url in
                HStack {
                    Label(model.displayFolder(url), systemImage: "folder").lineLimit(1).truncationMode(.middle)
                    Spacer()
                    Button("Quitar \(url.lastPathComponent)", systemImage: "xmark.circle") {
                        model.setProjectRoots(model.projectRoots.filter { $0 != url })
                    }.labelStyle(.iconOnly).buttonStyle(.borderless)
                }
            }
        }.panel()
    }
}

/// Name, location, size and the reason why something is locked.
struct TargetRow: View {
    @ObservedObject var model: Model
    let tool: Tool
    let target: UpkeepTarget
    let marked: Bool
    /// The app cannot be left out while its data goes to the Trash.
    var fixed = false

    var body: some View {
        HStack(spacing: 12) {
            Toggle(
                "Marcar \(target.name)",
                isOn: Binding(get: { marked }, set: { model.mark([target], $0, in: tool) })
            )
            .toggleStyle(.checkbox).labelsHidden().disabled(target.reason != nil || fixed)
            VStack(alignment: .leading, spacing: 3) {
                Text(target.name).font(.headline).lineLimit(1).truncationMode(.middle)
                Text(target.kind + " · " + model.displayFolder(target.url.deletingLastPathComponent()))
                    .font(.callout).lineLimit(1).truncationMode(.middle).help(target.url.path)
                if !target.detail.isEmpty && target.kind != "App" {
                    Text(target.detail).font(.callout).foregroundStyle(.secondary).lineLimit(2)
                }
                if let reason = target.reason {
                    Label(reason, systemImage: "lock").font(.callout)
                }
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 3) {
                Text((target.partial ? "≥ " : "") + sizeLabel(target.bytes)).font(.headline).monospacedDigit()
                    .help(target.partial ? "Hay carpetas que no se pudieron leer." : "")
                Text(relativeLabel(target.modified)).font(.callout).foregroundStyle(.secondary)
                    .help("Último cambio: " + exactLabel(target.modified))
            }
            Button("Mostrar en Finder", systemImage: "folder") { reveal(target.url) }
                .labelStyle(.iconOnly).buttonStyle(.borderless).help("Mostrar en Finder")
        }
        .padding(.vertical, 5)
    }
}

/// Total and the only button that moves anything, always behind a confirmation.
struct TrashBar: View {
    @ObservedObject var model: Model
    let tool: Tool
    let state: ToolState
    let title: String
    let detail: String
    @State private var confirm = false

    var body: some View {
        HStack {
            Text("\(itemLabel(state.marked.count)) · \(sizeLabel(state.bytes))").font(figure(.headline)).monospacedDigit()
            Spacer()
            if tool != .apps {
                Button("Desmarcar todo") { model.mark(state.rows, false, in: tool) }.disabled(state.marked.isEmpty)
            }
            Button("A la Papelera…", role: .destructive) { confirm = true }
                .buttonStyle(.borderedProminent).tint(.danger).controlSize(.large).disabled(state.marked.isEmpty)
        }
        .padding(14)
        .alert(title, isPresented: $confirm) {
            Button("Cancelar", role: .cancel) {}
            Button("Enviar a la Papelera", role: .destructive) { model.trashMarked(in: tool) }
        } message: {
            Text(
                "\(itemLabel(state.marked.count)), \(sizeLabel(state.bytes)) estimados. \(detail) Podrás recuperarlo desde Finder mientras siga en la Papelera."
            )
        }
    }
}

struct IssueNotes: View {
    let issues: [String: Int]
    var body: some View {
        ForEach(issues.keys.sorted(), id: \.self) { key in
            Notice(text: "\(key) · \(issues[key] ?? 0)", symbol: "info.circle.fill").font(.callout)
        }
    }
}

// MARK: Apps

struct AppList: View {
    enum Order: String, CaseIterable { case size = "Tamaño", used = "Sin usar", name = "Nombre" }
    @ObservedObject var model: Model
    let state: ToolState
    @State private var query = ""
    @State private var order = Order.size
    @State private var used = [Int: Date]()

    private var rows: [UpkeepTarget] {
        let rows = state.rows.filter {
            query.isEmpty || $0.name.localizedStandardContains(query) || $0.owner.localizedStandardContains(query)
        }
        switch order {
        case .size: return rows
        case .name: return rows.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        // Without a date nobody knows when it was opened, so it goes last.
        case .used: return rows.sorted { used[$0.id] ?? .distantFuture < used[$1.id] ?? .distantFuture }
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("\(rows.count) apps · \(sizeLabel(rows.reduce(0) { $0 + $1.bytes }))").font(figure(.headline))
                Spacer()
                Picker("Orden", selection: $order) { ForEach(Order.allCases, id: \.self) { Text($0.rawValue) } }
                    .pickerStyle(.segmented).fixedSize()
            }
            .padding(.horizontal, 20).padding(.vertical, 12)
            List(rows) { app in
                HStack(spacing: 12) {
                    Image(nsImage: NSWorkspace.shared.icon(forFile: app.url.path)).resizable()
                        .frame(width: 36, height: 36).accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(alignment: .firstTextBaseline) {
                            Text(app.name).font(.headline)
                            Text(app.detail).font(.callout).foregroundStyle(.secondary)
                        }
                        Text(used[app.id].map { "Abierta por última vez " + relativeLabel($0) } ?? "Sin fecha de uso")
                            .font(.callout).foregroundStyle(.secondary)
                        if let reason = app.reason { Label(reason, systemImage: "lock").font(.callout) }
                    }
                    Spacer(minLength: 8)
                    Text((app.partial ? "≥ " : "") + sizeLabel(app.bytes)).font(.headline).monospacedDigit()
                    if app.reason == nil {
                        Button("Revisar…") { model.inspect(app) }.accessibilityLabel("Revisar \(app.name)")
                    } else {
                        Button("Finder") { reveal(app.url) }.accessibilityLabel("Mostrar \(app.name) en Finder")
                    }
                }
                .padding(.vertical, 5)
            }
            .scrollContentBackground(.hidden)
            Text("Las apps de Apple no aparecen.").font(.callout).foregroundStyle(.secondary).padding(10)
        }
        .searchable(text: $query, prompt: "Nombre de la app")
        .task {
            let apps = state.rows
            used = await Task.detached {
                var dates = [Int: Date]()
                for app in apps {
                    if let item = MDItemCreateWithURL(nil, app.url as CFURL),
                        let date = MDItemCopyAttribute(item, kMDItemLastUsedDate) as? Date
                    { dates[app.id] = date }
                }
                return dates
            }.value
        }
    }
}

struct RemovalView: View {
    @ObservedObject var model: Model

    var body: some View {
        if let state = model.removal, let app = state.report?.targets.first {
            let data = state.rows.dropFirst()
            VStack(spacing: 0) {
                HStack(spacing: 14) {
                    Button("Todas las apps", systemImage: "chevron.left") { model.removal = nil }
                    Image(nsImage: NSWorkspace.shared.icon(forFile: app.url.path)).resizable()
                        .frame(width: 44, height: 44).accessibilityHidden(true)
                    VStack(alignment: .leading) {
                        Text(app.name).font(figure(.title2))
                        Text(app.owner).font(.callout).foregroundStyle(.secondary).textSelection(.enabled)
                    }
                    Spacer()
                }
                .padding(20)
                List {
                    Section("App") {
                        TargetRow(model: model, tool: .apps, target: app, marked: state.marked.contains(0), fixed: true)
                    }
                    section("Datos de la app", data.filter { !$0.personal }, state)
                    section("Puede haber datos tuyos", data.filter(\.personal), state)
                    if data.isEmpty { Text("No se han encontrado más datos de esta app.").font(.callout) }
                }
                .scrollContentBackground(.hidden)
                Text("Los datos se identifican por \(app.owner). Los grupos compartidos entre apps no se tocan.")
                    .font(.callout).foregroundStyle(.secondary).padding(.horizontal, 20).padding(.vertical, 8)
                Divider()
                TrashBar(
                    model: model, tool: .apps, state: state, title: "¿Desinstalar \(app.name)?",
                    detail: "Si la app no se puede mover, sus datos se quedan donde están.")
            }
        }
    }
    @ViewBuilder private func section(_ title: String, _ rows: [UpkeepTarget], _ state: ToolState) -> some View {
        if !rows.isEmpty {
            Section(title) {
                ForEach(rows) { row in
                    TargetRow(
                        model: model, tool: .apps, target: row, marked: state.marked.contains(row.id),
                        fixed: !state.marked.contains(0))
                }
            }
        }
    }
}

// MARK: Leftovers and projects

struct GroupedTargets: View {
    @ObservedObject var model: Model
    let tool: Tool
    let state: ToolState
    @State private var query = ""

    private struct Bundle: Identifiable {
        let id: String
        let rows: [UpkeepTarget]
        let bytes: Int64
    }
    private var groups: [Bundle] {
        let rows = state.rows.filter {
            query.isEmpty || $0.name.localizedStandardContains(query) || $0.owner.localizedStandardContains(query)
        }
        return Dictionary(grouping: rows, by: \.owner)
            .map { Bundle(id: $0.key, rows: $0.value, bytes: $0.value.reduce(0) { $0 + $1.bytes }) }
            .sorted { $0.bytes == $1.bytes ? $0.id < $1.id : $0.bytes > $1.bytes }
    }

    var body: some View {
        let groups = groups
        let shown = groups.flatMap(\.rows)
        let idle = model.idle(shown)
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("\(sizeLabel(shown.reduce(0) { $0 + $1.bytes })) en \(itemLabel(shown.count))")
                        .font(figure(.headline))
                    Spacer()
                    if tool == .projects {
                        Button("Marcar sin cambios en 30 días (\(idle.count))") { model.mark(idle, true, in: tool) }
                            .disabled(idle.isEmpty)
                            .help("No incluye modelos de IA ni entornos de Python.")
                        Button("Carpetas…") { model.tools[tool] = nil }.disabled(!state.marked.isEmpty)
                    }
                }
                IssueNotes(issues: state.report?.issues ?? [:])
            }
            .padding(.horizontal, 20).padding(.vertical, 12)
            if groups.isEmpty {
                ContentUnavailableView(
                    query.isEmpty ? "Nada que revisar" : "Sin coincidencias", systemImage: "checkmark.circle",
                    description: Text(
                        tool == .orphans && query.isEmpty
                            ? "Solo se muestran datos de fabricantes sin ninguna app instalada y sin cambios en 30 días."
                            : ""))
            } else {
                List {
                    ForEach(groups) { group in
                        Section {
                            ForEach(group.rows) { row in
                                TargetRow(model: model, tool: tool, target: row, marked: state.marked.contains(row.id))
                            }
                        } header: {
                            HStack {
                                Text(group.id).lineLimit(1).truncationMode(.middle)
                                Spacer()
                                Text(sizeLabel(group.bytes)).monospacedDigit()
                            }
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
            Divider()
            TrashBar(
                model: model, tool: tool, state: state, title: "¿Enviar \(itemLabel(state.marked.count)) a la Papelera?",
                detail: tool == .projects
                    ? "Para seguir con esos proyectos tendrás que instalar o compilar otra vez."
                    : "Si vuelves a instalar la app, empezará de cero.")
        }
        .searchable(text: $query, prompt: tool == .projects ? "Proyecto o carpeta" : "Identificador")
    }
}
