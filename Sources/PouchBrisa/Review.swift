import SwiftUI
import Charts
import PouchBrisaCore

extension Candidate {
    var name: String { url.lastPathComponent }
}

extension PouchBrisaCore.SortOrder {
    var title: String {
        switch self {
        case .largest: "Mayor tamaño"
        case .smallest: "Menor tamaño"
        case .newest: "Más recientes"
        case .oldest: "Más antiguos"
        case .name: "Nombre (A-Z)"
        case .nameDescending: "Nombre (Z-A)"
        }
    }
}

private let relativeFormatter: RelativeDateTimeFormatter = {
    let formatter = RelativeDateTimeFormatter()
    formatter.locale = Locale(identifier: "es_ES")
    formatter.unitsStyle = .full
    return formatter
}()

/// «hace 3 meses»
func relativeLabel(_ date: Date) -> String { relativeFormatter.localizedString(for: date, relativeTo: Date()) }

func exactLabel(_ date: Date) -> String {
    date.formatted(.dateTime.day().month(.wide).year().hour().minute().locale(Locale(identifier: "es_ES")))
}

/// Barra de tamaño proporcional, con el color de la categoría.
struct SizeBar: View {
    let fraction: Double
    let tint: Color
    var body: some View {
        ZStack(alignment: .leading) {
            Capsule().fill(Color.primary.opacity(0.1))
            Capsule().fill(tint).frame(width: max(4, 84 * fraction))
        }
        .frame(width: 84, height: 5)
        .accessibilityHidden(true)
    }
}

/// Chips para filtrar por categoría.
struct CategoryChips: View {
    @ObservedObject var model: Model

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                chip("Todo", symbol: "square.grid.2x2", count: model.files.count, tint: .pouch, group: nil)
                ForEach(FileGroup.allCases.filter { model.options.categories.contains($0) }) { group in
                    chip(group.title, symbol: group.symbol, count: model.stats[group]?.count ?? 0, tint: group.tint, group: group)
                }
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
        }
    }

    private func chip(_ title: String, symbol: String, count: Int, tint: Color, group: FileGroup?) -> some View {
        let on = model.filter.category == group
        return Button { model.navigate(.files(group)) } label: {
            HStack(spacing: 6) {
                Image(systemName: symbol).foregroundStyle(tint).accessibilityHidden(true)
                Text(title).fontWeight(on ? .semibold : .regular)
                Text(count.formatted()).font(.callout.monospacedDigit()).foregroundStyle(.secondary)
            }
            .padding(.horizontal, 12).padding(.vertical, 6)
            .background(on ? tint.opacity(0.16) : Color.card.opacity(0.7), in: Capsule())
            .overlay(Capsule().strokeBorder(on ? tint : Color.cardLine, lineWidth: on ? 2 : 1))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .disabled(model.busy)
        .accessibilityValue(countLabel(count))
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

struct Review: View {
    @ObservedObject var model: Model
    let group: FileGroup?
    @Environment(\.openSettings) private var openSettings
    @AppStorage(Prefs.density) private var density = Density.comfortable
    private var compact: Bool { density == .compact }
    @State private var queryText = ""
    @State private var rows = Set<Candidate.ID>()

    private var inactive: Bool { group.map { !model.options.categories.contains($0) } ?? false }

    var body: some View {
        Group {
            if inactive {
                ContentUnavailableView {
                    Label("Categoría desactivada", systemImage: group?.symbol ?? "folder")
                } description: {
                    Text("Actívala en Ajustes para incluirla en el análisis.")
                } actions: {
                    Button("Abrir ajustes") { openSettings() }.buttonStyle(PrimaryStyle())
                }
            } else if model.lastScan == nil {
                ContentUnavailableView {
                    Label("Aún no hay resultados", systemImage: group?.symbol ?? "folder")
                } description: {
                    Text(group.map { $0.detail + ". Carpeta: ~/" + $0.root + "." }
                         ?? "Analiza el Mac para revisar los archivos por tamaño y fecha.")
                } actions: {
                    Button("Analizar el Mac") { model.scan() }.buttonStyle(PrimaryStyle()).disabled(model.busy)
                }
            } else {
                results
            }
        }
        .navigationTitle(group?.title ?? "Archivos")
        .navigationSubtitle(model.lastScan == nil || inactive ? "" : countLabel(model.visible.count))
        .searchable(text: $queryText, prompt: "Buscar por nombre o ruta")
        .task(id: queryText) {
            // Espera a que termines de escribir antes de filtrar una lista larga.
            if queryText != model.filter.query { try? await Task.sleep(for: .milliseconds(250)) }
            if !Task.isCancelled { model.filter.query = queryText }
        }
        .onChange(of: model.filter.query) { _, value in if value != queryText { queryText = value } }
        .onAppear { queryText = model.filter.query }
        .toolbar {
            ToolbarItem {
                Button { model.scan() } label: { Label("Volver a analizar", systemImage: "arrow.clockwise") }
                    .help("Volver a analizar (⌘R)")
                    .disabled(model.busy)
            }
        }
    }

    private var sortBinding: Binding<[KeyPathComparator<Candidate>]> {
        Binding(get: {
            switch model.filter.order {
            case .largest: [KeyPathComparator(\Candidate.bytes, order: .reverse)]
            case .smallest: [KeyPathComparator(\Candidate.bytes, order: .forward)]
            case .newest: [KeyPathComparator(\Candidate.modified, order: .reverse)]
            case .oldest: [KeyPathComparator(\Candidate.modified, order: .forward)]
            case .name: [KeyPathComparator(\Candidate.name, order: .forward)]
            case .nameDescending: [KeyPathComparator(\Candidate.name, order: .reverse)]
            }
        }, set: { value in
            guard let first = value.first else { return }
            if first.keyPath == \Candidate.modified {
                model.filter.order = first.order == .reverse ? .newest : .oldest
            } else if first.keyPath == \Candidate.name {
                model.filter.order = first.order == .reverse ? .nameDescending : .name
            } else {
                model.filter.order = first.order == .reverse ? .largest : .smallest
            }
        })
    }

    private var markVisible: some View {
        Toggle("Marcar visibles", isOn: Binding(
            get: { !model.visible.isEmpty && model.visibleSelected == model.visible.count },
            set: { model.select(model.visible, $0) }
        ))
        .toggleStyle(.checkbox)
        .accessibilityValue("\(model.visibleSelected) de \(model.visible.count)")
        .disabled(model.visible.isEmpty || model.busy)
    }

    private var onlyMarked: some View {
        Toggle("Solo marcados", isOn: $model.filter.selectedOnly).toggleStyle(.button)
    }

    private var orderPicker: some View {
        Picker("Orden", selection: $model.filter.order) {
            ForEach(PouchBrisaCore.SortOrder.allCases) { Text($0.title).tag($0) }
        }
        .pickerStyle(.menu)
        .fixedSize()
    }

    private var filterBar: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 14) { markVisible; Spacer(); onlyMarked; orderPicker }
            VStack(alignment: .leading, spacing: 6) {
                markVisible
                HStack(spacing: 10) { onlyMarked; orderPicker }
            }
        }
    }

    /// Marca o desmarca las filas seleccionadas con el teclado o el menú contextual.
    private func toggleMarks(_ ids: Set<Candidate.ID>) {
        guard !model.busy, !ids.isEmpty else { return }
        let items = model.visible.filter { ids.contains($0.id) }
        let allMarked = items.allSatisfy { model.selected.contains($0.id) }
        model.select(items, !allMarked)
    }

    private var results: some View {
        VStack(spacing: 0) {
            CategoryChips(model: model)
            filterBar
                .padding(.horizontal, 16).padding(.bottom, 8)
            Divider()
            if model.visible.isEmpty {
                ContentUnavailableView {
                    Label(model.filter.selectedOnly ? "Nada marcado" : "Sin coincidencias",
                          systemImage: model.filter.selectedOnly ? "checkmark.circle" : "magnifyingglass")
                } description: {
                    Text(model.filter.selectedOnly ? "No has marcado ningún archivo."
                                                   : "Prueba con otra búsqueda o con otra categoría.")
                }
            } else {
                table
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) { SelectionBar(model: model) }
    }

    private var table: some View {
        Table(model.visible, selection: $rows, sortOrder: sortBinding) {
            TableColumn("") { item in
                Toggle("Marcar \(item.name)", isOn: Binding(
                    get: { model.selected.contains(item.id) },
                    set: { model.select([item], $0) }
                ))
                .labelsHidden()
                .toggleStyle(.checkbox)
                .disabled(model.busy)
            }
            .width(24)
            TableColumn("Nombre", value: \.name) { item in
                HStack(spacing: compact ? 8 : 10) {
                    Image(systemName: item.category.symbol)
                        .font((compact ? Font.caption : .callout).weight(.semibold))
                        .foregroundStyle(Color.onTint)
                        .frame(width: compact ? 20 : 28, height: compact ? 20 : 28)
                        .background(item.category.tint, in: RoundedRectangle(cornerRadius: compact ? 5 : 7))
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.name).font(.body.weight(.medium)).lineLimit(1).truncationMode(.middle)
                        if !compact {
                            Text(model.folder(of: item)).font(.callout).foregroundStyle(.secondary)
                                .lineLimit(1).truncationMode(.head)
                        }
                    }
                }
                .padding(.vertical, compact ? 0 : 3)
                .help(item.url.path)
            }
            .width(min: 200, ideal: 380)
            TableColumn("Modificado", value: \.modified) { item in
                Text(relativeLabel(item.modified)).foregroundStyle(.secondary)
                    .help(exactLabel(item.modified))
            }
            .width(min: 100, ideal: 125, max: 160)
            TableColumn("Tamaño", value: \.bytes) { item in
                VStack(alignment: .trailing, spacing: 4) {
                    Text(sizeLabel(item.bytes)).font(.body.monospacedDigit())
                    SizeBar(fraction: (Double(item.bytes) / Double(max(model.largestFile, 1))).squareRoot(),
                            tint: item.category.tint)
                }
                .frame(maxWidth: .infinity, alignment: .trailing)
            }
            .width(min: 90, ideal: 105, max: 130)
            TableColumn("") { item in
                Button { NSWorkspace.shared.activateFileViewerSelecting([item.url]) } label: {
                    Image(systemName: "magnifyingglass")
                }
                .buttonStyle(.borderless)
                .help("Mostrar en Finder")
                .accessibilityLabel("Mostrar \(item.name) en Finder")
            }
            .width(28)
        }
        .tableStyle(.inset(alternatesRowBackgrounds: false))
        .onKeyPress(.space) {
            guard !rows.isEmpty else { return .ignored }
            toggleMarks(rows)
            return .handled
        }
        .contextMenu(forSelectionType: Candidate.ID.self) { ids in
            if !ids.isEmpty {
                Button("Mostrar en Finder") {
                    let urls = model.visible.filter { ids.contains($0.id) }.map(\.url)
                    NSWorkspace.shared.activateFileViewerSelecting(urls)
                }
                Button("Marcar o desmarcar") { toggleMarks(ids) }.disabled(model.busy)
            }
        }
    }
}

struct BreakdownKey: Hashable {
    let count: Int
    let size: Int64
}

struct SelectionBar: View {
    @ObservedObject var model: Model
    @State private var breakdown = [FileGroup: Int64]()

    var body: some View {
        VStack(spacing: 0) {
            Divider()
            if model.hiddenSelection > 0 {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 8) { hiddenText; Spacer(); hiddenButton }
                    VStack(alignment: .leading, spacing: 6) { hiddenText; hiddenButton }
                }
                .padding(.horizontal, 16).padding(.vertical, 8)
                .background(.orange.opacity(0.12))
            }
            HStack(spacing: 14) {
                if model.moving {
                    ProgressView().controlSize(.small)
                    Text(model.status ?? "").font(.callout)
                    Spacer()
                    Button("Cancelar") { model.cancel() }
                } else {
                    totals
                    Spacer()
                    Button("Desmarcar todo") { model.clearSelection() }
                        .disabled(model.selected.isEmpty || model.busy)
                    Button(role: .destructive) { model.confirmation = true } label: {
                        Label("A la Papelera…", systemImage: "trash")
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.danger)
                    .controlSize(.large)
                    .disabled(model.selected.isEmpty || model.hiddenSelection > 0 || model.busy)
                    .help("A la Papelera (⌘⌫)")
                }
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
        }
        .background(.bar)
        .task(id: BreakdownKey(count: model.selected.count, size: model.selectionSize)) {
            // El reparto por categoría se calcula fuera del hilo principal.
            let files = model.files, chosen = model.selected
            guard !chosen.isEmpty else { breakdown = [:]; return }
            let result = await Task.detached(priority: .utility) { () -> [FileGroup: Int64] in
                var totals = [FileGroup: Int64]()
                for file in files where chosen.contains(file.id) { totals[file.category, default: 0] += file.bytes }
                return totals
            }.value
            if !Task.isCancelled { breakdown = result }
        }
    }

    private var totals: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(model.selected.isEmpty ? "Nada marcado" : sizeLabel(model.selectionSize))
                    .font(figure(.title)).monospacedDigit()
                if !model.selected.isEmpty { Text("estimados").font(.callout).foregroundStyle(.secondary) }
            }
            Text(markedLabel(model.selected.count)).font(.callout).foregroundStyle(.primary)
            if !model.selected.isEmpty && !breakdown.isEmpty {
                HStack(spacing: 2) {
                    ForEach(FileGroup.allCases.filter { breakdown[$0] != nil }) { group in
                        Capsule().fill(group.tint)
                            .frame(width: max(6, 200 * Double(breakdown[group] ?? 0) / Double(max(model.selectionSize, 1))), height: 6)
                    }
                }
                .accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var hiddenText: some View {
        Notice(text: "\(markedLabel(model.hiddenSelection)) fuera de esta vista. Para enviar a la Papelera, revisa todos los marcados.")
            .font(.callout)
    }

    private var hiddenButton: some View {
        Button("Ver toda la selección") { model.showWholeSelection() }
    }
}

struct HistoryView: View {
    @ObservedObject var model: Model
    @State private var confirm = false

    var body: some View {
        ZStack {
            Backdrop()
            if model.history.isEmpty {
                ContentUnavailableView("Sin actividad", systemImage: "clock.arrow.circlepath",
                                       description: Text("Aún no has enviado nada a la Papelera."))
            } else {
                List {
                    Section {
                        Chart(Array(model.history.prefix(12).reversed().enumerated()), id: \.element.id) { index, event in
                            BarMark(x: .value("Limpieza", String(index)), y: .value("Enviado", event.bytes), width: .ratio(0.6))
                                .cornerRadius(5)
                                .foregroundStyle(Color.pouch)
                        }
                        .chartXAxis(.hidden)
                        .chartYAxis {
                            AxisMarks(position: .leading) { value in
                                AxisGridLine().foregroundStyle(Color.primary.opacity(0.1))
                                AxisValueLabel { if let bytes = value.as(Int64.self) { Text(sizeLabel(bytes)) } }
                            }
                        }
                        .frame(height: 120)
                        .padding(.vertical, 6)
                        .accessibilityHidden(true)
                    } header: {
                        Text("Últimas 30 limpiezas. El historial no guarda nombres ni rutas.")
                            .font(.callout).foregroundStyle(.primary).textCase(nil)
                    }
                    Section {
                        ForEach(model.history) { event in
                            HStack(spacing: 12) {
                                Image(systemName: "trash")
                                    .foregroundStyle(Color.onPouch)
                                    .frame(width: 30, height: 30)
                                    .background(Color.pouch, in: RoundedRectangle(cornerRadius: 8))
                                    .accessibilityHidden(true)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(event.date.formatted(date: .abbreviated, time: .shortened)).font(.headline)
                                    Text((event.whole == true ? itemLabel(event.count) : countLabel(event.count)) + " en la Papelera" +
                                         (event.skipped > 0 ? " · " + skippedLabel(event.skipped) : ""))
                                        .font(.callout).foregroundStyle(.primary)
                                }
                                Spacer()
                                Text(sizeLabel(event.bytes)).font(.system(.title3, design: .rounded).weight(.semibold)).monospacedDigit()
                            }
                            .padding(.vertical, 4)
                            .accessibilityElement(children: .combine)
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            }
        }
        .navigationTitle("Actividad")
        .toolbar {
            ToolbarItem {
                Button("Borrar historial", systemImage: "trash") { confirm = true }
                    .disabled(model.history.isEmpty)
            }
        }
        .alert("¿Borrar el historial local?", isPresented: $confirm) {
            Button("Cancelar", role: .cancel) {}
            Button("Borrar", role: .destructive) { model.clearHistory() }
        } message: { Text("El contenido de la Papelera se mantendrá intacto.") }
    }
}

/// Ventana de Ajustes (⌘,): análisis y apariencia.
struct SettingsView: View {
    @ObservedObject var model: Model
    var tab = SettingsTab.scan
    @State private var selection: SettingsTab?

    var body: some View {
        TabView(selection: Binding(get: { selection ?? tab }, set: { selection = $0 })) {
            ScanSettings(model: model)
                .tabItem { Label("Análisis", systemImage: "magnifyingglass") }
                .tag(SettingsTab.scan)
            AppearanceSettings()
                .tabItem { Label("Apariencia", systemImage: "paintpalette") }
                .tag(SettingsTab.appearance)
        }
    }
}

enum SettingsTab: Hashable { case scan, appearance }

struct ScanSettings: View {
    @ObservedObject var model: Model
    @State private var options = ScanOptions()

    var body: some View {
        Form {
            Section {
                Picker("Antigüedad mínima", selection: $options.days) {
                    ForEach([7, 14, 30, 60, 90], id: \.self) { Text("\($0) días").tag($0) }
                }
                Text("Solo se analizan archivos que no se han modificado en ese tiempo.")
                    .font(.callout).foregroundStyle(.secondary)
            }
            Section("Categorías") {
                ForEach(FileGroup.allCases) { group in
                    Toggle(isOn: Binding(
                        get: { options.categories.contains(group) },
                        set: { if $0 { options.categories.insert(group) } else { options.categories.remove(group) } }
                    )) {
                        Label {
                            VStack(alignment: .leading, spacing: 1) {
                                Text(group.title)
                                Text("~/" + group.root).font(.caption).foregroundStyle(.secondary)
                            }
                        } icon: {
                            Image(systemName: group.symbol).foregroundStyle(group.tint)
                        }
                    }
                }
                Text("Instaladores solo incluye los .dmg, .pkg, .iso y .xip del primer nivel de Descargas. macOS puede pedirte permiso para acceder a la carpeta.")
                    .font(.callout).foregroundStyle(.secondary)
            }
            Section {
                if options.categories.isEmpty {
                    Label("Activa al menos una categoría.", systemImage: "exclamationmark.circle")
                        .foregroundStyle(.secondary)
                }
                if model.lastScan != nil && options != model.options {
                    Notice(text: "Al guardar se descartarán los resultados y los archivos marcados.")
                }
                if model.busy {
                    Label("Espera a que termine la operación en curso.", systemImage: "hourglass")
                        .foregroundStyle(.secondary)
                }
                HStack {
                    Spacer()
                    Button("Descartar cambios") { options = model.options }
                        .disabled(options == model.options)
                    Button("Guardar") { model.apply(options) }
                        .keyboardShortcut(.defaultAction)
                        .disabled(options.categories.isEmpty || options == model.options || model.busy)
                }
            }
        }
        .formStyle(.grouped)
        .frame(width: 480)
        .fixedSize(horizontal: false, vertical: true)
        .onAppear { options = model.options }
        .onChange(of: model.options) { _, value in options = value }
    }
}
