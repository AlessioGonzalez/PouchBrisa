import PouchBrisaCore
import QuickLook
import SwiftUI

extension View {
    func panel() -> some View {
        self.padding(18).frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.cardLine, lineWidth: 0.6))
    }
}

struct Explorer: View {
    @ObservedObject var model: Model
    let area: Area
    @State private var discard = false
    var body: some View {
        ZStack {
            Backdrop()
            if model.busy {
                VStack(spacing: 18) {
                    ProgressView().controlSize(.large)
                    Text(model.paused ? "En pausa" : model.status ?? "").font(figure(.title2))
                    HStack {
                        if model.libraryJob != nil {
                            Button(model.paused ? "Continuar" : "Pausar") {
                                model.paused.toggle()
                                model.gate.pause(model.paused)
                            }
                        }
                        Button("Cancelar") { model.cancel() }
                    }
                }
            } else if let report = model.catalog {
                if model.lastMove != nil || area == .plan {
                    PlanView(model: model, report: report)
                } else {
                    VStack(spacing: 0) {
                        content(report)
                        Divider()
                        HStack {
                            if report.partial {
                                Label("Análisis parcial", systemImage: "exclamationmark.triangle").help(
                                    "Ver detalles en Analizar")
                            }
                            Spacer()
                            Text(sizeLabel(model.plan.bytes)).font(figure(.headline))
                            Button("Mi plan (\(model.plan.chosen.count))") { model.page = .explore(.plan) }
                                .buttonStyle(PrimaryStyle())
                        }.padding(14)
                    }
                }
            } else if area == .scope {
                SetupView(model: model)
            } else {
                ContentUnavailableView {
                    Label(area.rawValue, systemImage: area.symbol)
                } description: {
                    Text("Elige las carpetas que quieres revisar y analiza sus archivos.")
                } actions: {
                    Button("Elegir carpetas") { model.page = .explore(.scope) }.buttonStyle(PrimaryStyle())
                }
            }
        }
        .navigationTitle(model.lastMove == nil ? area.rawValue : "Resultado del traslado")
        .toolbar {
            if model.catalog != nil && !model.busy {
                Button("Exportar", systemImage: "square.and.arrow.up") { model.exportReport() }
                    .help("Exportar resumen sin nombres ni rutas")
                Button("Cerrar inventario", systemImage: "xmark.circle") {
                    if model.plan.chosen.isEmpty { model.resetInventory() } else { discard = true }
                }.help("Volver a elegir carpetas")
            }
        }
        .alert("¿Descartar las marcas?", isPresented: $discard) {
            Button("Cancelar", role: .cancel) {}
            Button("Cerrar inventario", role: .destructive) { model.resetInventory() }
        } message: {
            Text("Los archivos permanecerán donde están.")
        }
    }

    @ViewBuilder func content(_ r: Catalog) -> some View {
        switch area {
        case .scope: Dashboard(model: model, report: r)
        case .copies: DuplicateView(model: model, report: r)
        case .files: FileBrowser(model: model, report: r)
        case .map: SpaceMap(model: model, report: r)
        case .media: SimilarView(model: model, report: r)
        case .apps: AppGroups(model: model, report: r)
        case .plan: EmptyView()
        }
    }
}

struct SetupView: View {
    @ObservedObject var model: Model
    @State private var name = ""
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                ZStack(alignment: .leading) {
                    Landscape().accessibilityHidden(true)
                    LinearGradient(
                        colors: [Color(hex: 0x142C4B), Color(hex: 0x142C4B).opacity(0.9), .clear], startPoint: .leading,
                        endPoint: .trailing)
                    VStack(alignment: .leading, spacing: 6) {
                        Text("¿Qué ocupa tu Mac?").font(figure(.largeTitle))
                        Text("Encuentra copias exactas y revisa qué conservar.").font(.body)
                    }.foregroundStyle(.white).padding(24).frame(maxWidth: 410, alignment: .leading)
                }.frame(height: 150).clipShape(RoundedRectangle(cornerRadius: 18))
                VStack(alignment: .leading, spacing: 15) {
                    Text("Carpetas que quieres revisar").font(figure(.title3))
                    ViewThatFits(in: .horizontal) {
                        HStack { addButtons }
                        VStack(alignment: .leading) { addButtons }
                    }
                    paths(\.roots, icon: "folder")
                    Divider()
                    Toggle("Incluir cachés, registros y otras categorías del análisis rápido", isOn: $model.scope.quick)
                    if model.scope.quick {
                        Text(
                            "Según Ajustes · Más de \(model.options.days) días · \(model.options.categories.map(\.title).sorted().joined(separator: ", "))"
                        )
                        .font(.callout).foregroundStyle(.secondary)
                    }
                    Toggle("Medir Xcode, simuladores y SwiftPM en modo de lectura", isOn: $model.scope.projects)
                    Toggle("Comparar también fotos parecidas y versiones de vídeo", isOn: $model.scope.media)
                    if model.scope.media {
                        Text("La comparación visual tarda más. Solo ofrece sugerencias.").font(.callout)
                    }
                    HStack {
                        Button("Analizar selección", systemImage: "magnifyingglass") { model.analyze() }
                            .buttonStyle(PrimaryStyle()).disabled(
                                model.scope.roots.isEmpty && !model.scope.quick && !model.scope.projects)
                        Text("Solo lectura durante el análisis").font(.callout).foregroundStyle(.secondary)
                    }.padding(.top, 5)
                }.panel()
                VStack(alignment: .leading, spacing: 12) {
                    Label("Protección y privacidad", systemImage: "lock.shield").font(figure(.headline))
                    Text(
                        "Una carpeta protegida sirve para comparar. Las excluidas se omiten. Los discos externos se revisan en modo de lectura."
                    )
                    HStack {
                        Button("Proteger carpeta…") { model.pick(\.protected) }
                        Button("Excluir carpeta…") { model.pick(\.excluded) }
                    }
                    paths(\.protected, icon: "lock")
                    paths(\.excluded, icon: "minus.circle")
                    Text(
                        "Se omiten ubicaciones en la nube detectadas, bibliotecas, repositorios y elementos ocultos. Excluye manualmente otras carpetas sincronizadas."
                    ).font(.callout).foregroundStyle(.secondary)
                }.panel()
                VStack(alignment: .leading, spacing: 12) {
                    Label("Perfiles y recordatorios", systemImage: "bookmark").font(figure(.headline))
                    Text(
                        "Guarda rutas y filtros en este Mac para comparar el tamaño en futuras revisiones. Los avisos nunca mueven archivos."
                    ).font(.callout)
                    HStack {
                        TextField("Nombre del perfil", text: $name)
                        Button("Guardar") {
                            model.saveProfile(name)
                            name = ""
                        }
                        .disabled(
                            name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                                || (model.scope.roots.isEmpty && !model.scope.quick && !model.scope.projects))
                    }
                    ForEach(model.profiles) { p in
                        HStack {
                            Button(p.name) { model.use(p) }.lineLimit(1).help("Cargar perfil")
                            Spacer()
                            Menu(p.frequency == 0 ? "Sin aviso" : (p.frequency == 7 ? "Lunes · 10 h" : "Día 1 · 10 h"))
                            {
                                ForEach([0, 7, 30], id: \.self) { n in
                                    Button(
                                        n == 0
                                            ? "Desactivar"
                                            : n == 7 ? "Semanal · lunes 10 h" : "Mensual · día 1 a las 10 h"
                                    ) {
                                        Task { await model.remind(p, every: n) }
                                    }
                                }
                            }.fixedSize()
                            Button("Eliminar perfil", systemImage: "minus.circle") { model.delete(p) }.labelStyle(
                                .iconOnly)
                        }
                    }
                }.panel()
            }.padding(26).frame(maxWidth: 860)
        }
    }

    @ViewBuilder var addButtons: some View {
        Button("Añadir carpetas…", systemImage: "folder.badge.plus") { model.pick(\.roots) }
        Menu {
            ForEach(["Downloads", "Documents", "Desktop", "Pictures", "Movies", "Music"], id: \.self) { key in
                let url = model.home.appendingPathComponent(key, isDirectory: true)
                Button(
                    [
                        "Downloads": "Descargas", "Desktop": "Escritorio", "Documents": "Documentos", "Music": "Música",
                        "Pictures": "Imágenes", "Movies": "Vídeos",
                    ][key] ?? key
                ) {
                    if !model.scope.roots.contains(url) { model.scope.roots.append(url) }
                }
            }
            Divider()
            Button("Carpeta personal completa") { model.scope.roots = [model.home] }
        } label: {
            Label("Mis archivos", systemImage: "house")
        }.menuStyle(.borderlessButton).fixedSize()
    }

    @ViewBuilder func paths(_ key: WritableKeyPath<Scope, [URL]>, icon: String) -> some View {
        ForEach(model.scope[keyPath: key], id: \.self) { url in
            HStack {
                Label(model.displayFolder(url), systemImage: icon)
                    .lineLimit(2).truncationMode(.middle).help(url.path)
                Spacer()
                Button("Mostrar en Finder", systemImage: "folder") { reveal(url) }.labelStyle(.iconOnly)
                Button("Quitar \(url.lastPathComponent)", systemImage: "xmark.circle") {
                    model.scope[keyPath: key].removeAll { $0 == url }
                    model.invalidateQuick()
                }.labelStyle(.iconOnly)
            }
        }
    }
}

func reveal(_ url: URL) { NSWorkspace.shared.activateFileViewerSelecting([url]) }

struct Dashboard: View {
    @ObservedObject var model: Model
    let report: Catalog
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text(report.partial ? "Análisis incompleto" : "Inventario local").font(figure(.title))
                HStack {
                    Text(sizeLabel(report.bytes)).font(figure(.largeTitle))
                    Text("en \(countLabel(report.files.count))").foregroundStyle(.secondary)
                }
                VStack(alignment: .leading, spacing: 14) {
                    Button {
                        model.page = .explore(.copies)
                    } label: {
                        HStack {
                            Image(systemName: "doc.on.doc").font(.title).foregroundStyle(Color.pouch)
                            VStack(alignment: .leading) {
                                Text("\(report.groups.count) grupos de duplicados").font(figure(.title3))
                                Text("\(sizeLabel(report.redundant)) en copias adicionales · tamaño lógico")
                            }
                            Spacer()
                            Image(systemName: "chevron.right")
                        }.contentShape(Rectangle())
                    }.buttonStyle(.plain)
                    Divider()
                    ForEach(Set(report.totals.keys).union((model.previous ?? [:]).keys).sorted(), id: \.self) { key in
                        let size = report.totals[key] ?? 0
                        HStack {
                            Text(key).frame(width: 100, alignment: .leading)
                            ProgressView(value: Double(size), total: Double(max(1, report.bytes)))
                            Text(sizeLabel(size)).monospacedDigit()
                            if let prev = model.previous {
                                let change = size - (prev[key] ?? 0)
                                Text((change >= 0 ? "+" : "−") + sizeLabel(abs(change))).foregroundStyle(.secondary)
                            }
                        }
                    }
                    if model.previous != nil { Text("Variación desde el último análisis del perfil.").font(.caption) }
                }.panel()
                HStack {
                    Button("Ver archivos") { model.page = .explore(.files) }
                    Button("Mapa de carpetas") { model.page = .explore(.map) }
                    Button("Cambiar carpetas") { if model.plan.chosen.isEmpty { model.resetInventory() } }
                        .disabled(!model.plan.chosen.isEmpty)
                }
                VStack(alignment: .leading, spacing: 10) {
                    Text("Cobertura").font(figure(.headline))
                    Text(
                        "\(report.roots.count) carpetas de partida · \(report.skipped) elementos excluidos · \(report.empty) vacíos"
                    )
                    ForEach(report.issues.keys.sorted(), id: \.self) { key in
                        Notice(text: "\(key) · \(report.issues[key] ?? 0)")
                    }
                    if !report.projectSizes.isEmpty {
                        Button("Ver medidas de desarrollo por separado") { model.page = .explore(.apps) }
                    }
                    Text("El tamaño lógico no equivale al espacio que se liberará. Puede haber bloques compartidos.")
                        .foregroundStyle(.secondary)
                }.panel()
            }.padding(24)
        }
    }
}

struct DiskRow: View {
    @ObservedObject var model: Model
    let report: Catalog
    let item: DiskFile
    var allowMark = true
    @State private var preview: URL?
    var body: some View {
        HStack(spacing: 12) {
            if allowMark {
                Toggle(
                    "Marcar \(item.url.lastPathComponent)",
                    isOn: Binding(
                        get: { model.plan.chosen[item.id] != nil },
                        set: {
                            if $0 { model.plan.mark(item, in: report) } else { model.plan.unmark(item) }
                        })
                ).toggleStyle(.checkbox).labelsHidden().disabled(!model.plan.canMark(item, in: report))
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(item.url.lastPathComponent).font(.headline).lineLimit(1).truncationMode(.middle)
                Text(model.displayFolder(item.folder)).lineLimit(2)
                    .truncationMode(.middle).font(.callout).textSelection(.enabled).help(item.id)
                Text(
                    sizeLabel(item.size) + " · " + item.date.formatted(date: .abbreviated, time: .omitted)
                        + (item.tags.isEmpty ? "" : " · " + item.tags.joined(separator: ", "))
                )
                .foregroundStyle(.secondary).font(.callout)
                if let reason = item.reason { Label(reason, systemImage: "lock").font(.callout) }
                if report.membership[item.id] != nil && !model.plan.canMark(item, in: report) && item.reason == nil
                    && !model.plan.kept.contains(item.id)
                {
                    Text("Elige una copia local en Duplicados.").font(.callout)
                }
            }
            Spacer()
            if allowMark && report.membership[item.id] != nil {
                let kept = model.plan.kept.contains(item.id)
                Button(kept ? "Conservada" : "Conservar", systemImage: kept ? "lock.fill" : "lock.open") {
                    model.plan.keep(item, !kept, in: report)
                }.disabled(kept && (report.group(item)?.contains(where: { model.plan.chosen[$0.id] != nil }) == true))
            }
            Button("Vista rápida", systemImage: "eye") { preview = item.url }.labelStyle(.iconOnly)
                .quickLookPreview($preview).help("Vista rápida")
            Button("Mostrar en Finder", systemImage: "folder") { reveal(item.url) }.labelStyle(.iconOnly).help(
                "Mostrar en Finder")
        }.padding(.vertical, 6)
    }
}
