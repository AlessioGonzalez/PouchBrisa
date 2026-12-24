import AVFoundation
import PouchBrisaCore
import QuickLook
import SwiftUI

struct DuplicateView: View {
    @ObservedObject var model: Model
    let report: Catalog
    @State private var query = ""
    var body: some View {
        VStack(alignment: .leading) {
            HStack {
                Text("Conserva una copia local antes de marcar las demás.").font(.headline)
                Spacer()
                if !model.plan.ignored.isEmpty {
                    Button("Mostrar ignorados") { model.plan.restoreGroups() }
                }
            }.padding(.horizontal)
            if report.groups.isEmpty {
                ContentUnavailableView("Sin duplicados confirmados", systemImage: "doc.on.doc")
            } else {
                ScrollView {
                    LazyVStack(spacing: 16) {
                        ForEach(report.groups.indices, id: \.self) { i in
                            let group = report.groups[i]
                            if !model.plan.ignored.contains(i)
                                && (query.isEmpty || group.contains(where: { $0.id.localizedStandardContains(query) }))
                            {
                                CopyGroup(model: model, report: report, index: i)
                            }
                        }
                    }.padding()
                }
            }
        }.padding(.top, 12).searchable(text: $query, prompt: "Nombre o ruta de una copia")
    }
}

struct CopyGroup: View {
    @ObservedObject var model: Model
    let report: Catalog
    let index: Int
    var body: some View {
        let group = report.groups[index]
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("\(group.count) copias · \(sizeLabel(group[0].size)) cada una").font(figure(.title3))
                Spacer()
                Menu("Acciones") {
                    Button("Marcar las demás") {
                        model.plan.markOthers(index, in: report)
                    }.disabled(!group.contains(where: { model.plan.canMark($0, in: report) }))
                    Button("Desmarcar grupo") { model.plan.unmarkGroup(index, in: report) }
                    Button("Ignorar grupo") { model.plan.ignore(index, in: report) }
                }.fixedSize()
            }
            if Set(group.map(\.tags)).count > 1 { Notice(text: "Las etiquetas de Finder son distintas.") }
            ForEach(group) { file in
                Divider()
                DiskRow(model: model, report: report, item: file)
            }
        }.panel()
    }
}

struct FileBrowser: View {
    @ObservedObject var model: Model
    let report: Catalog
    @State private var query = ""
    @State private var files = [DiskFile]()
    @State private var waiting = false
    private struct Key: Equatable {
        let filters: LibraryFilters
        let query: String
    }
    var body: some View {
        VStack {
            HStack {
                Picker("Tamaño", selection: $model.filters.megabytes) {
                    Text("Todos").tag(0)
                    ForEach([100, 1000, 5000], id: \.self) { n in Text("≥ " + sizeLabel(Int64(n) * 1_000_000)).tag(n) }
                }
                Picker("Sin modificar", selection: $model.filters.days) {
                    Text("Todos").tag(0)
                    ForEach([90, 180, 365], id: \.self) { n in Text("\(n) días").tag(n) }
                }
            }
            HStack {
                Picker("Tipo", selection: $model.filters.kind) {
                    ForEach(
                        ["Todo", "Fotos", "Vídeos", "Audio", "Documentos", "Comprimidos", "Instaladores", "Otros"],
                        id: \.self
                    ) { Text($0) }
                }
                Toggle("Duplicados", isOn: $model.filters.duplicates)
                Toggle("Top 20", isOn: $model.filters.top)
            }
            HStack {
                Text(waiting ? "Filtrando…" : countLabel(files.count)).font(.callout)
                Spacer()
                Button("Restablecer") {
                    model.filters = LibraryFilters()
                    query = ""
                }
            }
            List(files) { file in DiskRow(model: model, report: report, item: file) }
                .scrollContentBackground(.hidden).disabled(waiting)
        }.padding(.horizontal).padding(.top, 12)
            .searchable(text: $query, prompt: "Nombre, carpeta o extensión")
            .task(id: Key(filters: model.filters, query: query)) {
                waiting = true
                let filter = model.filters
                let text = query
                try? await Task.sleep(for: .milliseconds(130))
                guard !Task.isCancelled else { return }
                let job = Task.detached { filter.apply(report, text: text) }
                let value = await withTaskCancellationHandler(
                    operation: { await job.value }, onCancel: { job.cancel() })
                if !Task.isCancelled {
                    files = value
                    waiting = false
                }
            }
    }
}

struct PlanView: View {
    @ObservedObject var model: Model
    let report: Catalog
    @State private var confirm = false
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let result = model.lastMove {
                Text(result.text).font(.headline).fixedSize(horizontal: false, vertical: true)
                if !result.uncertain.isEmpty { Notice(text: "Revisa la Papelera en Finder antes de continuar.") }
                List {
                    ForEach(report.files.filter { result.processed.contains($0.id) || result.pending.contains($0.id) })
                    { f in
                        VStack(alignment: .leading) {
                            Text(
                                result.moved.contains(f.id)
                                    ? "En la Papelera"
                                    : result.changed.contains(f.id)
                                        ? "Cambió o falta una copia segura"
                                        : result.failed.contains(f.id)
                                            ? "Error de traslado"
                                            : result.pending.contains(f.id) ? "Pendiente" : "Sin confirmar"
                            ).font(.headline)
                            Text(f.id).textSelection(.enabled)
                        }
                    }
                }
                HStack {
                    Button("Abrir Papelera") { NSWorkspace.shared.open(URL(string: "trash://")!) }
                    Button("Nueva revisión") { model.resetInventory() }.buttonStyle(PrimaryStyle())
                }
                Text(
                    "Para recuperar un archivo, localízalo en la Papelera y arrástralo a su carpeta. Repite el análisis antes de reintentar."
                )
            } else {
                Text("\(markedLabel(model.plan.chosen.count)) · \(sizeLabel(model.plan.bytes))").font(figure(.title))
                Text("Tamaño lógico. El ahorro real depende de los bloques compartidos y de cuándo vacíes la Papelera.")
                if model.plan.chosen.isEmpty {
                    ContentUnavailableView(
                        "Todavía no hay marcas", systemImage: "checklist",
                        description: Text("Revisa los duplicados o busca archivos por tamaño."))
                } else {
                    List {
                        Section("Se enviarán a la Papelera") {
                            ForEach(model.plan.chosen.values.sorted(by: { $0.id < $1.id })) { f in
                                DiskRow(model: model, report: report, item: f)
                            }
                        }
                        Section("Copias que se conservarán · \(model.plan.kept.count)") {
                            ForEach(report.files.filter { model.plan.kept.contains($0.id) }) { f in
                                DiskRow(model: model, report: report, item: f, allowMark: false)
                            }
                        }
                    }.scrollContentBackground(.hidden)
                }
                HStack {
                    Button("Desmarcar todo") { model.plan.clear() }
                    Spacer()
                    Button("A la Papelera…", role: .destructive) { confirm = true }
                        .buttonStyle(.borderedProminent).tint(.danger).controlSize(.large)
                }.disabled(model.plan.chosen.isEmpty)
            }
        }.padding(20)
            .alert("¿Enviar \(countLabel(model.plan.chosen.count)) a la Papelera?", isPresented: $confirm) {
                Button("Cancelar", role: .cancel) {}
                Button("Enviar a la Papelera", role: .destructive) { model.sendPlan() }
            } message: {
                Text(
                    "Has marcado \(sizeLabel(model.plan.bytes)). También se moverán los archivos únicos que hayas marcado. Cierra las apps afectadas. Podrás recuperarlos desde Finder mientras sigan en la Papelera."
                )
            }
    }
}

struct SpaceMap: View {
    @ObservedObject var model: Model
    let report: Catalog
    @State private var location: URL?
    @State private var first: URL?
    @State private var diff: FolderComparison?
    @State private var repeats = [[String]]()
    @State private var second: URL?
    @State private var rows: [FolderSize] = []
    @State private var direct: [DiskFile] = []
    private struct FolderSize: Identifiable, Sendable {
        let id: String
        let size: Int64
        var url: URL { URL(fileURLWithPath: id, isDirectory: true) }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Button("Inicio", systemImage: "house") { location = nil }
                if let location {
                    Button("Subir", systemImage: "arrow.up") {
                        let parent = location.deletingLastPathComponent()
                        self.location =
                            report.roots.contains(where: { location.path == $0.path }) || parent.path == "/"
                            ? nil : parent
                    }
                    Text(location.path).truncationMode(.middle).lineLimit(1)
                }
            }
            if !repeats.isEmpty {
                DisclosureGroup("Con los mismos archivos visibles · \(repeats.count) grupos") {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Solo se comparan los archivos revisados. No muevas carpetas completas.").font(
                                .callout)
                            ForEach(repeats.indices, id: \.self) { i in
                                Divider()
                                ForEach(repeats[i], id: \.self) { path in
                                    Button(path) { location = URL(fileURLWithPath: path, isDirectory: true) }
                                        .buttonStyle(.link)
                                }
                            }
                        }.frame(maxWidth: .infinity, alignment: .leading)
                    }.frame(maxHeight: 150)
                }
            }
            if let first {
                HStack {
                    Text("A · \(first.lastPathComponent)    B · \(second?.lastPathComponent ?? "Elige carpeta")")
                        .lineLimit(1)
                    Button("Cancelar") {
                        self.first = nil
                        second = nil
                        diff = nil
                    }
                }
            }
            if let diff {
                DisclosureGroup(
                    diff.identical
                        ? "Mismos archivos verificados"
                        : "En ambas: \(diff.both.count) · Distintos: \(diff.different.count) · Solo A: \(diff.onlyA.count) · Solo B: \(diff.onlyB.count)"
                ) {
                    ScrollView {
                        VStack(alignment: .leading) {
                            if diff.incomplete { Notice(text: "Comparación limitada al inventario disponible.") }
                            ForEach(
                                [
                                    ("En ambas", diff.both), ("Distintos", diff.different), ("Solo A", diff.onlyA),
                                    ("Solo B", diff.onlyB),
                                ], id: \.0
                            ) { pair in
                                Text(pair.0).bold()
                                Text(pair.1.joined(separator: "\n")).textSelection(.enabled)
                            }
                        }.frame(maxWidth: .infinity, alignment: .leading)
                    }.frame(maxHeight: 160)
                }
            }
            if !rows.isEmpty {
                GeometryReader { geo in
                    let visible = Array(rows.prefix(8))
                    let total = Double(max(1, visible.reduce(0) { $0 + $1.size }))
                    HStack(spacing: 0) {
                        ForEach(Array(visible.enumerated()), id: \.element.id) { index, row in
                            let width = geo.size.width * Double(row.size) / total
                            Button {
                                location = row.url
                            } label: {
                                ZStack {
                                    [
                                        Color(hex: 0x215F6B), Color(hex: 0x425595), Color(hex: 0x755088),
                                        Color(hex: 0x9B4F23),
                                    ][index % 4]
                                    if width > 68 {
                                        VStack(alignment: .leading) {
                                            Text(row.url.lastPathComponent).font(.headline).lineLimit(1)
                                            Text(sizeLabel(row.size)).font(.callout).lineLimit(1)
                                        }.padding(.horizontal, 6).foregroundStyle(.white)
                                    }
                                }.frame(width: width)
                            }.buttonStyle(.plain).help(row.id).accessibilityLabel(row.id)
                        }
                    }.clipShape(RoundedRectangle(cornerRadius: 12))
                }.frame(height: 74).accessibilityHidden(true)
            }
            List {
                ForEach(rows) { row in
                    HStack {
                        Button {
                            location = row.url
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    Label(
                                        location == nil ? row.id : row.url.lastPathComponent, systemImage: "folder.fill"
                                    )
                                    .lineLimit(1).truncationMode(.middle)
                                    Spacer()
                                    Text(sizeLabel(row.size)).monospacedDigit()
                                }
                                ProgressView(value: Double(row.size), total: Double(max(1, rows.first?.size ?? 1)))
                                    .tint(.pouch)
                            }.contentShape(Rectangle())
                        }.buttonStyle(.plain)
                        Button(first == nil ? "Elegir A" : "Comparar B") {
                            if let first {
                                let target = row.url
                                second = target
                                Task {
                                    let comparison = await Task.detached { report.compare(first, target) }.value
                                    if self.first == first && second == target { diff = comparison }
                                }
                            } else {
                                first = row.url
                            }
                        }.disabled(first?.path == row.id)
                    }.padding(.vertical, 6)
                }
                ForEach(direct) { file in DiskRow(model: model, report: report, item: file) }
            }.scrollContentBackground(.hidden)
        }.padding(.horizontal).padding(.top, 12)
            .task {
                repeats = report.repeatedFolders()
            }
            .task(id: location) {
                let at = location
                let data = await Task.detached { () -> ([FolderSize], [DiskFile]) in
                    var sizes = [String: Int64]()
                    for (folder, size) in report.folders {
                        let path: String
                        if let at {
                            guard folder.hasPrefix(at.path + "/") else { continue }
                            path = at.path + "/" + folder.dropFirst(at.path.count + 1).prefix { $0 != "/" }
                        } else {
                            path =
                                report.roots.first(where: { folder == $0.path || folder.hasPrefix($0.path + "/") })?
                                .path ?? folder
                        }
                        sizes[String(path), default: 0] += size
                    }
                    let direct = at.map { location in report.files.filter { $0.folder.path == location.path } } ?? []
                    return (sizes.map { FolderSize(id: $0.key, size: $0.value) }.sorted { $0.size > $1.size }, direct)
                }.value
                guard !Task.isCancelled else { return }
                rows = data.0
                direct = data.1
            }
    }
}

struct AppGroups: View {
    @ObservedObject var model: Model
    let report: Catalog
    @State private var groups = [String: [DiskFile]]()
    @State private var ignored = Set<String>()
    var body: some View {
        VStack(alignment: .leading) {
            Text("Cachés y registros por carpeta de origen. Las cachés pueden contener datos sin conexión.").font(
                .callout)
            if !ignored.isEmpty { Button("Mostrar omitidos") { ignored.removeAll() } }
            List {
                if groups.isEmpty { Text("Activa las categorías del análisis rápido al elegir carpetas.") }
                ForEach(groups.keys.sorted().filter { !ignored.contains($0) }, id: \.self) { name in
                    let files = groups[name] ?? []
                    DisclosureGroup {
                        Button("Omitir esta vez") {
                            for file in files { model.plan.unmark(file) }
                            ignored.insert(name)
                        }
                        ForEach(files) { file in DiskRow(model: model, report: report, item: file) }
                    } label: {
                        VStack(alignment: .leading) {
                            Text(name).font(.headline)
                            if report.missing.contains(name) {
                                Text("Posible resto · no se ha localizado la app. Verifica qué contiene.").font(
                                    .callout)
                            }
                            Text(
                                "\(countLabel(files.count)) · \(sizeLabel(files.reduce(0) { $0 + $1.size })) · Último cambio: \(files.map(\.date).max()?.formatted(date: .abbreviated,time: .omitted) ?? "—")"
                            )
                        }
                    }
                }
                Section("Proyectos · consultar en Finder") {
                    if report.projectSizes.isEmpty {
                        Text("Activa la medición de desarrollo al analizar. Solo se muestran carpetas existentes.")
                    }
                    ForEach(report.projectSizes.keys.sorted(), id: \.self) { path in
                        HStack {
                            Button(path) { reveal(model.home.appendingPathComponent(path)) }
                            Spacer()
                            Text(sizeLabel(report.projectSizes[path] ?? 0))
                        }
                    }
                }
            }.scrollContentBackground(.hidden)
        }.padding(.horizontal).padding(.top, 12)
            .task {
                groups = await Task.detached {
                    Dictionary(grouping: report.files.filter { $0.app != nil }) { $0.app ?? "Otros" }
                }.value
            }
    }
}

struct SimilarView: View {
    @ObservedObject var model: Model
    let report: Catalog
    @State private var zoom = 160.0
    var body: some View {
        VStack(alignment: .leading) {
            Text("Parecido visual · solo comparación. Comprueba los detalles y el sonido antes de decidir.").font(
                .headline)
            if report.similar.isEmpty {
                ContentUnavailableView(
                    "Sin grupos similares", systemImage: "photo.on.rectangle",
                    description: Text(
                        model.scope.media
                            ? "No se detectaron coincidencias visuales."
                            : "Activa la comparación visual antes de iniciar el análisis."))
            } else {
                Slider(value: $zoom, in: 110...360) { Text("Vista previa") }
                ScrollView {
                    LazyVStack(alignment: .leading) {
                        ForEach(report.similar.indices, id: \.self) { i in
                            Text("Grupo \(i+1)").font(figure(.title3))
                            ScrollView(.horizontal) {
                                HStack(alignment: .top) {
                                    ForEach(report.similar[i], id: \.file.id) { sample in
                                        MediaTile(sample: sample, zoom: zoom)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }.padding(.horizontal)
    }
}

struct MediaTile: View {
    let sample: MediaSample
    let zoom: Double
    @State private var image: NSImage?
    @State private var preview: URL?
    var body: some View {
        VStack(alignment: .leading) {
            Button {
                preview = sample.file.url
            } label: {
                Group {
                    if let image {
                        Image(nsImage: image).resizable().scaledToFit()
                    } else {
                        Image(systemName: "play.rectangle").font(.largeTitle)
                    }
                }.frame(width: zoom * 1.35, height: zoom)
            }.buttonStyle(.plain).quickLookPreview($preview).accessibilityLabel(
                "Vista rápida de \(sample.file.url.lastPathComponent)")
            Text(sample.file.url.lastPathComponent).font(.headline).lineLimit(1)
            Text(sample.detail).font(.callout)
            Text(sizeLabel(sample.file.size) + " · " + sample.file.date.formatted(date: .abbreviated, time: .omitted))
            Button("Mostrar en Finder") { reveal(sample.file.url) }
        }.frame(width: zoom * 1.35, alignment: .leading).panel()
            .task {
                if sample.duration > 0 {
                    let asset = AVURLAsset(url: sample.file.url)
                    let generator = AVAssetImageGenerator(asset: asset)
                    generator.maximumSize = CGSize(width: 720, height: 720)
                    generator.appliesPreferredTrackTransform = true
                    if let frame = try? await generator.image(
                        at: CMTime(seconds: Double(sample.duration) / 2, preferredTimescale: 600))
                    {
                        image = NSImage(cgImage: frame.image, size: .zero)
                    }
                } else if let cg = await Task.detached(operation: { MediaSample.thumbnail(sample.file.url, size: 720) })
                    .value
                {
                    image = NSImage(cgImage: cg, size: .zero)
                }
            }
    }
}
