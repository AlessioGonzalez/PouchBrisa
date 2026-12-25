import Charts
import PouchBrisaCore
import SwiftUI

struct StatusPage: View {
    let home: URL
    #if DEBUG
    /// Medidas inventadas para las capturas. Las reales enseñarían las apps de quien las hace.
    static var example: ((Int) -> SystemSample)?
    #endif
    private struct Point: Identifiable {
        let id: Int
        let cpu, down, up: Double
    }
    @State private var sample: SystemSample?
    @State private var points = [Point]()
    @State private var disk: DiskSpace?
    @State private var battery: Battery?
    @State private var health: MacHealth?
    @State private var byMemory = false
    @State private var failed = false

    private static let length = 60

    var body: some View {
        ScrollView {
            if let sample, let health {
                VStack(alignment: .leading, spacing: 16) {
                    summary(sample, health)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 250), spacing: 16, alignment: .top)], spacing: 16) {
                        processor(sample)
                        memory(sample)
                        if let disk { storage(disk) }
                        network(sample)
                        if let battery { power(battery) }
                    }
                    loads(sample)
                }
                .padding(24).frame(maxWidth: 940).frame(maxWidth: .infinity)
            } else if failed {
                ContentUnavailableView("No se pudo leer el estado", systemImage: "gauge.with.needle").padding(.top, 80)
            } else {
                ProgressView("Tomando medidas…").padding(.top, 160)
            }
        }
        .task { await watch() }
    }

    /// Runs while the page is on screen. The first reading has no rates, so it is not shown.
    private func watch() async {
        #if DEBUG
        if let example = Self.example {
            disk = DiskSpace(total: 494_000_000_000, free: 162_000_000_000)
            battery = Battery(charge: 82, cycles: 143, health: 94, plugged: false, charging: false)
            for i in 0..<Self.length {
                let value = example(i)
                points.append(Point(id: i, cpu: value.cpu, down: value.down, up: value.up))
                sample = value
            }
            health = MacHealth(
                cpu: 24, pressure: 1, disk: disk, battery: battery, thermal: .nominal, uptime: 34 * 86_400)
            return
        }
        #endif
        let sampler = StatusSampler()
        var tick = 0
        while !Task.isCancelled {
            if NSApp.occlusionState.contains(.visible) || tick < 2 {
                do {
                    let value = try await sampler.sample()
                    if tick % 15 == 0 {
                        disk = DiskSpace(at: home)
                        battery = Battery.read()
                    }
                    if value.ready {
                        points.append(Point(id: tick, cpu: value.cpu, down: value.down, up: value.up))
                        points = Array(points.suffix(Self.length))
                        // Half a minute on average, so a short peak does not change the score.
                        let recent = points.suffix(15).map(\.cpu)
                        health = MacHealth(
                            cpu: recent.reduce(0, +) / Double(recent.count), pressure: value.pressure, disk: disk,
                            battery: battery, thermal: ProcessInfo.processInfo.thermalState, uptime: value.uptime)
                        sample = value
                    }
                    failed = false
                } catch { failed = sample == nil }
            }
            tick += 1
            try? await Task.sleep(for: .seconds(tick == 1 ? 0.5 : 2))
        }
    }

    private func color(_ score: Int) -> Color {
        score >= 80 ? FileGroup.reports.tint : score >= 55 ? FileGroup.logs.tint : .danger
    }

    private func summary(_ sample: SystemSample, _ health: MacHealth) -> some View {
        HStack(spacing: 22) {
            ZStack {
                Circle().stroke(Color.primary.opacity(0.1), lineWidth: 11)
                Circle().trim(from: 0, to: Double(health.score) / 100)
                    .stroke(color(health.score), style: StrokeStyle(lineWidth: 11, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                Text("\(health.score)").font(figure(.largeTitle)).monospacedDigit()
            }
            .frame(width: 104, height: 104)
            .accessibilityElement().accessibilityLabel("Salud del Mac: \(health.score) de 100")
            VStack(alignment: .leading, spacing: 5) {
                Text(health.score >= 80 ? "Todo va bien" : health.score >= 55 ? "Conviene revisarlo" : "Necesita atención")
                    .font(figure(.title))
                if health.notes.isEmpty {
                    Text("Sin avisos de disco, memoria, temperatura ni batería.")
                }
                ForEach(health.notes, id: \.self) { Notice(text: $0) }
                Text("Encendido desde hace \(duration(sample.uptime))").font(.callout).foregroundStyle(.secondary)
            }
            Spacer(minLength: 0)
        }
        .panel()
    }

    private func card(_ title: String, _ symbol: String, _ value: String, @ViewBuilder _ content: () -> some View)
        -> some View
    {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Label(title, systemImage: symbol).font(.headline)
                Spacer()
                Text(value).font(figure(.title3)).monospacedDigit()
            }
            content()
            Spacer(minLength: 0)
        }
        .frame(minHeight: 112, alignment: .top)
        .panel()
        .accessibilityElement(children: .combine)
    }
    private func meter(_ part: Int64, of total: Int64) -> some View {
        Capsule().fill(Color.primary.opacity(0.1)).frame(height: 6)
            .overlay(alignment: .leading) {
                GeometryReader { box in
                    Capsule().fill(Color.pouch)
                        .frame(width: box.size.width * min(1, max(0, Double(part) / Double(max(1, total)))))
                }
            }
            .accessibilityHidden(true)
    }
    private func note(_ text: String) -> some View { Text(text).font(.callout).foregroundStyle(.secondary) }

    private func processor(_ sample: SystemSample) -> some View {
        card("Procesador", "cpu", percent(sample.cpu)) {
            Chart(points) { point in
                AreaMark(x: .value("Momento", point.id), y: .value("Uso", point.cpu))
                    .foregroundStyle(Color.pouch.opacity(0.22))
                LineMark(x: .value("Momento", point.id), y: .value("Uso", point.cpu)).foregroundStyle(Color.pouch)
            }
            .chartYScale(domain: 0...100).chartXAxis(.hidden).chartYAxis(.hidden).frame(height: 44)
            .accessibilityHidden(true)
            note("\(sample.cores.count) núcleos · el más ocupado al \(percent(sample.cores.max() ?? 0))")
        }
    }
    private func memory(_ sample: SystemSample) -> some View {
        card("Memoria", "memorychip", sizeLabel(sample.used)) {
            meter(sample.used, of: sample.memory)
            note(
                "de \(sizeLabel(sample.memory)) · presión "
                    + (sample.pressure >= 4 ? "alta" : sample.pressure >= 2 ? "media" : "normal"))
            if sample.swap > 0 { note("\(sizeLabel(sample.swap)) de intercambio en disco") }
        }
    }
    private func storage(_ disk: DiskSpace) -> some View {
        card("Disco", "internaldrive", sizeLabel(disk.free)) {
            meter(disk.total - disk.free, of: disk.total)
            note("libres de \(sizeLabel(disk.total)), con lo que macOS puede purgar")
        }
    }
    private func network(_ sample: SystemSample) -> some View {
        card("Red", "arrow.up.arrow.down", "") {
            Chart(points) { point in
                LineMark(
                    x: .value("Momento", point.id), y: .value("Velocidad", point.down),
                    series: .value("Sentido", "Bajada")
                ).foregroundStyle(FileGroup.cache.tint)
                LineMark(
                    x: .value("Momento", point.id), y: .value("Velocidad", point.up),
                    series: .value("Sentido", "Subida")
                ).foregroundStyle(FileGroup.logs.tint)
            }
            .chartXAxis(.hidden).chartYAxis(.hidden).frame(height: 44).accessibilityHidden(true)
            HStack(spacing: 14) {
                speed("Bajada", "arrow.down", sample.down, FileGroup.cache.tint)
                speed("Subida", "arrow.up", sample.up, FileGroup.logs.tint)
            }
        }
    }
    private func speed(_ title: String, _ symbol: String, _ value: Double, _ tint: Color) -> some View {
        Label {
            Text(sizeLabel(Int64(value)) + "/s").monospacedDigit()
        } icon: {
            Image(systemName: symbol).foregroundStyle(tint)
        }
        .font(.callout).accessibilityLabel("\(title): \(sizeLabel(Int64(value))) por segundo")
    }
    private func power(_ battery: Battery) -> some View {
        card("Batería", battery.charging ? "battery.100.bolt" : "battery.75", percent(Double(battery.charge))) {
            meter(Int64(battery.charge), of: 100)
            note(
                (battery.health.map { "Capacidad: \($0) % · " } ?? "")
                    + (battery.cycles == 1 ? "1 ciclo" : "\(battery.cycles) ciclos"))
            note(battery.charging ? "Cargando" : battery.plugged ? "Conectada a la corriente" : "Usando la batería")
        }
    }

    private func loads(_ sample: SystemSample) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Qué está usando el Mac").font(figure(.title3))
                Spacer()
                Picker("Ordenar por", selection: $byMemory) {
                    Text("Procesador").tag(false)
                    Text("Memoria").tag(true)
                }
                .pickerStyle(.segmented).labelsHidden().fixedSize()
            }
            ForEach(byMemory ? sample.by_memory : sample.by_cpu) { load in
                Divider()
                HStack {
                    Text(load.name).lineLimit(1)
                    if load.count > 1 { note("\(load.count) procesos") }
                    Spacer()
                    Text(percent(load.cpu)).frame(width: 74, alignment: .trailing)
                    Text(sizeLabel(load.memory)).frame(width: 90, alignment: .trailing)
                }
                .monospacedDigit().accessibilityElement(children: .combine)
            }
            note("El porcentaje es sobre un núcleo, como en Monitor de Actividad. Con varios núcleos puede pasar del 100 %.")
        }
        .panel()
    }

    private func percent(_ value: Double) -> String { "\(Int(value.rounded())) %" }
    private func duration(_ seconds: Double) -> String {
        let hours = Int(seconds) / 3600
        let (days, rest) = (hours / 24, hours % 24)
        func unit(_ n: Int, _ name: String) -> String { n == 1 ? "1 \(name)" : "\(n) \(name)s" }
        if days > 0 { return rest > 0 ? "\(unit(days, "día")) y \(unit(rest, "hora"))" : unit(days, "día") }
        return hours > 0 ? unit(hours, "hora") : unit(Int(seconds) / 60, "minuto")
    }
}
