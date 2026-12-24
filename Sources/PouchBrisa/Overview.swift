import SwiftUI
import Charts
import PouchBrisaCore

/// Botón principal de la familia Pouch. El texto cambia con la apariencia para mantener el contraste.
struct PrimaryStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(Color.onPouch)
            .padding(.horizontal, 16).padding(.vertical, 7)
            .background(Color.pouch.opacity(configuration.isPressed ? 0.8 : 1), in: Capsule())
            .opacity(enabled ? 1 : 0.45)
    }
}

/// Aviso con el color solo en el icono; el texto mantiene el contraste.
struct Notice: View {
    let text: String
    var symbol = "exclamationmark.triangle.fill"
    var body: some View {
        Label {
            Text(text).foregroundStyle(.primary)
        } icon: {
            Image(systemName: symbol).foregroundStyle(.orange)
        }
    }
}

/// Cifra grande con tipografía redondeada.
func figure(_ style: Font.TextStyle) -> Font { .system(style, design: .rounded).weight(.bold) }

struct Sidebar: View {
    @ObservedObject var model: Model
    @Binding var selection: Page?

    var body: some View {
        List(selection: $selection) {
            Label { Text("Resumen") } icon: { Image(systemName: "chart.pie").foregroundStyle(.primary) }.tag(Page.overview)
            Label { Text("Archivos") } icon: { Image(systemName: "folder").foregroundStyle(.primary) }
                .accessibilityValue(countLabel(model.files.count))
                .badge(model.files.count)
                .tag(Page.files(nil))
            Label { Text("Actividad") } icon: { Image(systemName: "clock.arrow.circlepath").foregroundStyle(.primary) }.tag(Page.history)
            Section("Categorías") {
                ForEach(FileGroup.allCases) { group in
                    Label {
                        Text(group.title)
                    } icon: {
                        Image(systemName: group.symbol).foregroundStyle(group.tint)
                    }
                    .accessibilityValue(countLabel(model.stats[group]?.count ?? 0))
                    .badge(model.stats[group]?.count ?? 0)
                    .tag(Page.files(group))
                }
            }
            Section("Almacenamiento") {
                ForEach(Area.allCases, id: \.self) { area in
                    Label { Text(area.rawValue) } icon: { Image(systemName: area.symbol).foregroundStyle(Color.pouch) }
                        .badge(model.badge(area))
                        .tag(Page.explore(area))
                }
            }
            Section("Mantenimiento") {
                ForEach(Tool.allCases, id: \.self) { tool in
                    Label { Text(tool.rawValue) } icon: { Image(systemName: tool.symbol).foregroundStyle(Color.pouch) }
                        .tag(Page.tool(tool))
                }
            }
        }
        .listStyle(.sidebar)
        .safeAreaInset(edge: .top, spacing: 0) {
            HStack(spacing: 8) {
                Logo().frame(width: 26, height: 26)
                Text("PouchBrisa").font(.system(.title3, design: .rounded).weight(.bold))
                Spacer()
            }
            .padding(.horizontal, 16).padding(.vertical, 8)
        }
    }
}

struct Slice: Identifiable {
    let group: FileGroup
    let bytes: Int64
    var id: FileGroup { group }
}

/// Anillo con el reparto del espacio estimado por categoría.
struct SpaceRing: View {
    @ObservedObject var model: Model
    var open: (FileGroup) -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var slices: [Slice] {
        FileGroup.allCases.compactMap { group in
            guard model.options.categories.contains(group), let bytes = model.stats[group]?.bytes, bytes > 0 else { return nil }
            return Slice(group: group, bytes: bytes)
        }
    }

    var body: some View {
        ZStack {
            if model.busy {
                ScanningRing(reduceMotion: reduceMotion)
            } else if slices.isEmpty {
                Circle().strokeBorder(Color.primary.opacity(0.1), lineWidth: 28)
            } else {
                Chart(slices) { slice in
                    SectorMark(angle: .value("Tamaño", slice.bytes), innerRadius: .ratio(0.72), angularInset: 2.5)
                        .cornerRadius(5)
                        .foregroundStyle(slice.group.tint)
                }
                .chartLegend(.hidden)
                // Solo al pulsar: en macOS `chartAngleSelection` también reacciona al pasar el puntero.
                .chartOverlay { proxy in
                    GeometryReader { geo in
                        Rectangle().fill(.clear).contentShape(Rectangle())
                            .gesture(SpatialTapGesture().onEnded { tap in
                                guard let plot = proxy.plotFrame else { return }
                                if let group = group(at: tap.location, in: geo[plot]) { open(group) }
                            })
                    }
                }
                .animation(reduceMotion ? nil : .smooth, value: model.total)
            }
            center
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(model.lastScan == nil ? "Sin analizar"
            : "Espacio estimado: \(sizeLabel(model.total)) en \(countLabel(model.files.count))")
    }

    /// Categoría bajo el punto pulsado, o nada si cae en el hueco o fuera del anillo.
    private func group(at point: CGPoint, in frame: CGRect) -> FileGroup? {
        let dx = point.x - frame.midX, dy = point.y - frame.midY
        let radius = min(frame.width, frame.height) / 2
        let distance = (dx * dx + dy * dy).squareRoot()
        guard distance >= radius * 0.68, distance <= radius else { return nil }
        var turn = atan2(dx, -dy) / (2 * .pi)
        if turn < 0 { turn += 1 }
        let total = slices.reduce(0.0) { $0 + Double($1.bytes) }
        var sum = 0.0
        for slice in slices {
            sum += Double(slice.bytes)
            if turn * total <= sum { return slice.group }
        }
        return slices.last?.group
    }

    private var center: some View {
        VStack(spacing: 2) {
            if model.busy {
                Text("Analizando").font(figure(.title2))
            } else if model.lastScan == nil {
                Text("Sin analizar").font(figure(.title2))
                Text("Pulsa Analizar el Mac").font(.callout).foregroundStyle(.secondary)
            } else {
                Text(sizeLabel(model.total)).font(figure(.largeTitle)).monospacedDigit()
                    .minimumScaleFactor(0.5).lineLimit(1)
                Text("estimados").font(.callout).foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 44)
        .multilineTextAlignment(.center)
    }
}

/// Anillo que gira mientras se analiza. Con «Reducir movimiento» queda fijo.
struct ScanningRing: View {
    var reduceMotion: Bool
    private var arc: some View {
        Circle().trim(from: 0, to: 0.3)
            .stroke(AngularGradient(colors: FileGroup.allCases.map(\.tint), center: .center,
                                    startAngle: .degrees(0), endAngle: .degrees(108)),
                    style: StrokeStyle(lineWidth: 28, lineCap: .round))
    }
    var body: some View {
        ZStack {
            Circle().stroke(Color.primary.opacity(0.1), lineWidth: 28)
            if reduceMotion {
                arc.rotationEffect(.degrees(-90))
            } else {
                TimelineView(.animation) { context in
                    arc.rotationEffect(.degrees(context.date.timeIntervalSinceReferenceDate * 180))
                }
            }
        }
        .padding(14)
    }
}

struct LegendRow: View {
    let group: FileGroup
    @ObservedObject var model: Model
    var action: () -> Void
    @State private var hover = false

    private var active: Bool { model.options.categories.contains(group) }
    private var scanned: Bool { model.lastScan != nil }

    var body: some View {
        let stats = model.stats[group] ?? Stats()
        Button(action: action) {
            HStack(spacing: 12) {
                Image(systemName: group.symbol)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(active ? Color.onTint : group.tint)
                    .frame(width: 34, height: 34)
                    .background {
                        if active {
                            RoundedRectangle(cornerRadius: 9).fill(group.tint)
                        } else {
                            RoundedRectangle(cornerRadius: 9).strokeBorder(group.tint, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
                        }
                    }
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) {
                    Text(group.title).font(.headline)
                    Text(!active ? "Inactiva · Actívala en Ajustes"
                         : (scanned ? countLabel(stats.count) : group.detail))
                        .font(.callout).foregroundStyle(.primary.opacity(0.78))
                        .lineLimit(2).fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 8)
                if active && scanned {
                    VStack(alignment: .trailing, spacing: 0) {
                        Text(sizeLabel(stats.bytes)).font(.system(.title3, design: .rounded).weight(.semibold)).monospacedDigit()
                        Text(share(stats.bytes)).font(.caption).foregroundStyle(.primary.opacity(0.78)).monospacedDigit()
                    }
                }
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, 12).padding(.vertical, 9)
            .background(Color.card.opacity(hover ? 1 : 0.8), in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(hover ? group.tint.opacity(0.7) : Color.cardLine))
            .contentShape(RoundedRectangle(cornerRadius: 14))
        }
        .buttonStyle(.plain)
        .onHover { hover = $0 }
        .disabled(model.busy)
        .accessibilityElement(children: .combine)
        .accessibilityHint(active ? "Abre la lista de archivos" : "Abre los ajustes")
    }

    private func share(_ bytes: Int64) -> String {
        guard model.total > 0 else { return "" }
        return (Double(bytes) / Double(model.total)).formatted(.percent.precision(.fractionLength(0)).locale(Locale(identifier: "es_ES")))
    }
}

struct Overview: View {
    @ObservedObject var model: Model
    @Environment(\.openSettings) private var openSettings
    @Environment(\.colorScheme) private var scheme
    @AppStorage(Prefs.background) private var background = BackgroundStyle.landscape
    private var scanned: Bool { model.lastScan != nil }

    /// Paisaje como fondo sutil, solo con el estilo «Paisaje».
    private var landscape: some View {
        Landscape()
            .frame(height: 190)
            .mask(LinearGradient(colors: [.black, .black.opacity(0.0)], startPoint: .top, endPoint: .bottom))
            .mask(LinearGradient(stops: [.init(color: .clear, location: 0.3), .init(color: .black, location: 0.7)],
                                 startPoint: .leading, endPoint: .trailing))
            .opacity(scheme == .dark ? 0.7 : 0.42)
            .ignoresSafeArea(edges: .top)
            .allowsHitTesting(false)
    }

    var body: some View {
        ZStack(alignment: .top) {
            Backdrop()
            if background == .landscape { landscape }
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    ViewThatFits(in: .horizontal) {
                        HStack(alignment: .center, spacing: 40) { ring(270); info.frame(minWidth: 330) }
                        VStack(spacing: 22) { ring(220); info }
                    }
                    if model.inaccessible > 0 {
                        Notice(text: "Análisis parcial. " + routesSkippedLabel(model.inaccessible))
                            .font(.callout)
                            .padding(10)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(.orange.opacity(0.14), in: RoundedRectangle(cornerRadius: 10))
                    }
                    Label("Todo ocurre en tu Mac. Tú eliges qué se envía a la Papelera.", systemImage: "lock")
                        .font(.callout).foregroundStyle(.secondary)
                }
                .padding(.horizontal, 28).padding(.top, 54).padding(.bottom, 28)
                .frame(maxWidth: 940)
                .frame(maxWidth: .infinity)
            }
        }
        .navigationTitle("Resumen")
    }

    private func ring(_ size: CGFloat) -> some View {
        SpaceRing(model: model) { model.navigate(.files($0)) }
            .frame(width: size, height: size)
            .frame(maxWidth: .infinity)
    }

    private var title: String {
        if model.busy { return model.moving ? "Enviando a la Papelera" : "Analizando" }
        if !scanned { return "Listo para analizar" }
        if model.inaccessible > 0 { return "Análisis incompleto" }
        return model.files.isEmpty ? "Todo en orden" : countLabel(model.files.count) + " para revisar"
    }

    private var subtitle: String {
        if model.busy { return model.status ?? "" }
        if !scanned { return "Busca archivos con más de \(model.options.days) días en las categorías activas." }
        if model.inaccessible > 0 { return "Revisa los permisos y vuelve a analizar. " + model.incomplete.joined(separator: ", ") }
        return model.files.isEmpty ? "No hay archivos antiguos en las categorías activas."
                                   : "El espacio se libera al vaciar la Papelera."
    }

    private var info: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(figure(.title)).fixedSize(horizontal: false, vertical: true)
                Text(subtitle).font(.callout).foregroundStyle(.primary)
            }
            actions
            if !model.busy {
                Button { model.navigate(.explore(.scope)) } label: {
                    Label(model.catalog == nil ? "Buscar duplicados…" : "Volver al inventario", systemImage: "doc.on.doc")
                }.buttonStyle(.link)
            }
            HStack {
                Text("Categorías").font(.headline)
                Spacer()
                Button { openSettings() } label: { Label("Ajustes…", systemImage: "slider.horizontal.3") }
                    .buttonStyle(.link)
                    .disabled(model.busy)
            }
            .padding(.top, 4)
            VStack(spacing: 8) {
                ForEach(FileGroup.allCases) { group in
                    LegendRow(group: group, model: model) {
                        if model.options.categories.contains(group) { model.navigate(.files(group)) } else { openSettings() }
                    }
                }
            }
        }
    }

    @ViewBuilder private var actions: some View {
        HStack(spacing: 10) {
            if model.busy {
                Button("Cancelar") { model.cancel() }
            } else if scanned && !model.files.isEmpty {
                Button { model.navigate(.files(nil)) } label: { Label("Revisar archivos", systemImage: "list.bullet") }
                    .buttonStyle(PrimaryStyle())
                Button { model.scan() } label: { Label("Volver a analizar", systemImage: "arrow.clockwise") }
            } else {
                Button { model.scan() } label: {
                    Label(scanned ? "Volver a analizar" : "Analizar el Mac", systemImage: "magnifyingglass")
                }.buttonStyle(PrimaryStyle())
            }
        }
    }
}
