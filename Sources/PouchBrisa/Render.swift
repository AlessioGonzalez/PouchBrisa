#if DEBUG
import SwiftUI
import AppKit
import PouchBrisaCore

/// Carpeta personal temporal con archivos ficticios. Nunca se toca la carpeta real.
struct PreviewData {
    let home: URL
    let defaults: UserDefaults

    static func make() -> PreviewData {
        let fm = FileManager.default
        let home = fm.temporaryDirectory.appendingPathComponent("PouchBrisa-vista-" + UUID().uuidString, isDirectory: true)
        let items: [(String, Int, Int)] = [
            // ruta relativa, KB, días de antigüedad
            ("Library/Caches/com.ejemplo.Cuaderno/imagenes/previa-0001.cache", 18_400, 212),
            ("Library/Caches/com.ejemplo.Cuaderno/imagenes/previa-0002.cache", 9_200, 190),
            ("Library/Caches/com.ejemplo.Fotos/miniaturas/lote-a.thumbs", 22_000, 140),
            ("Library/Caches/com.ejemplo.Fotos/miniaturas/lote-b.thumbs", 14_800, 96),
            ("Library/Caches/com.ejemplo.Mapas/teselas/region-norte.tiles", 31_500, 260),
            ("Library/Caches/com.ejemplo.Mapas/teselas/region-sur.tiles", 12_700, 75),
            ("Library/Caches/com.ejemplo.Musica/audio/temporal-3318.part", 6_400, 58),
            ("Library/Caches/com.ejemplo.Editor/compilados/modulo.bin", 3_100, 44),
            ("Library/Caches/com.ejemplo.Editor/compilados/indice.bin", 2_300, 120),
            ("Library/Logs/Cuaderno/cuaderno.log", 5_200, 88),
            ("Library/Logs/Cuaderno/cuaderno.1.log.gz", 1_900, 170),
            ("Library/Logs/Mapas/sincronizacion.log", 3_600, 64),
            ("Library/Logs/Editor/editor.log", 800, 51),
            ("Library/Logs/DiagnosticReports/Cuaderno-2026-03-14-101530.ips", 4_200, 190),
            ("Library/Logs/DiagnosticReports/Mapas-2026-05-02-183011.ips", 3_800, 130),
            ("Library/Logs/DiagnosticReports/Editor-2026-06-21-092244.crash", 2_600, 80),
            ("Downloads/Cuaderno-2.4.dmg", 40_000, 150),
            ("Downloads/Mapas-Instalador-1.9.pkg", 26_000, 110),
            ("Downloads/Editor-5.0.dmg", 33_000, 70),
        ]
        let now = Date()
        for (path, kb, days) in items {
            let url = home.appendingPathComponent(path)
            try? fm.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            var block = Data(count: 1024)
            for i in 0..<block.count { block[i] = UInt8(truncatingIfNeeded: i &* 7 &+ kb) }
            fm.createFile(atPath: url.path, contents: nil)
            if let handle = try? FileHandle(forWritingTo: url) {
                for _ in 0..<(kb / 8) { try? handle.write(contentsOf: Data(repeating: block[3], count: 8 * 1024)) }
                try? handle.close()
            }
            try? fm.setAttributes([.modificationDate: now.addingTimeInterval(-Double(days) * 86_400)], ofItemAtPath: url.path)
        }
        let defaults = UserDefaults(suiteName: "PouchBrisa.preview." + UUID().uuidString)!
        let past: [(Int, Int, Int64, Int)] = [(2, 12, 180_000_000, 0), (9, 31, 640_000_000, 1), (17, 7, 52_000_000, 0),
                                              (26, 44, 1_300_000_000, 2), (41, 18, 310_000_000, 0), (60, 25, 480_000_000, 0)]
        let history = past.map { Entry(date: now.addingTimeInterval(-Double($0.0) * 86_400), count: $0.1, bytes: $0.2, skipped: $0.3) }
        defaults.set(try? JSONEncoder().encode(history), forKey: "history")
        return PreviewData(home: home, defaults: defaults)
    }
}

@MainActor
func renderArtwork(model: Model, preview: PreviewData) async {
    defer { try? FileManager.default.removeItem(at: preview.home) }

    func pause(_ seconds: Double) async { try? await Task.sleep(for: .seconds(seconds)) }
    func write(_ rep: NSBitmapImageRep, _ path: String) {
        guard let data = rep.representation(using: .png, properties: [:]) else { fatalError("No se pudo codificar \(path)") }
        do { try data.write(to: URL(fileURLWithPath: path)) } catch { fatalError(error.localizedDescription) }
        print("Escrito \(path) (\(rep.pixelsWide)×\(rep.pixelsHigh))")
    }

    // Icono: 1024 × 1024 con el margen de macOS.
    let renderer = ImageRenderer(content: Logo(shadow: true).frame(width: 824, height: 824).padding(100))
    renderer.scale = 1
    renderer.isOpaque = false
    guard let cg = renderer.cgImage else { fatalError("No se pudo dibujar el icono") }
    let review = CommandLine.arguments.contains("--review-library")
    let upkeep = CommandLine.arguments.contains("--review-maintenance")
    if !review && !upkeep { write(NSBitmapImageRep(cgImage: cg), "Resources/Icon.png") }

    // Ventana real de la app, con datos ficticios.
    var window: NSWindow?
    for _ in 0..<50 {
        window = NSApp.windows.filter { $0.isVisible && $0.contentView != nil && $0.frame.width > 400 }.first
        if window != nil { break }
        await pause(0.1)
    }
    guard let window else { fatalError("No se abrió la ventana") }
    NSApp.setActivationPolicy(.regular)
    NSApp.activate(ignoringOtherApps: true)
    window.setContentSize(NSSize(width: 1000, height: 680))
    window.setFrameOrigin(NSPoint(x: 80, y: 80))

    model.apply(ScanOptions(days: 30, categories: Set(FileGroup.allCases)))
    model.scan()
    for _ in 0..<200 where model.lastScan == nil { await pause(0.1) }
    guard model.lastScan != nil else { fatalError("El análisis ficticio no terminó") }
    let chosen = model.files.filter { $0.category == .cache }.prefix(4)
    model.select(Array(chosen), true)

    func capture(_ path: String, dark: Bool, page: Page, in target: NSWindow? = nil) async {
        let window = target ?? window
        NSApp.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
        model.navigate(page)
        if page == .files(nil) { model.filter.selectedOnly = false }
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        await pause(1.5)
        guard let frame = window.contentView?.superview,
              let rep = frame.bitmapImageRepForCachingDisplay(in: frame.bounds)
        else { fatalError("No se pudo capturar la ventana") }
        frame.cacheDisplay(in: frame.bounds, to: rep)
        write(rep, path)
    }
    if review {
        let fm = FileManager.default
        let a = preview.home.appendingPathComponent("Documentos")
        let b = preview.home.appendingPathComponent("Descargas")
        try! fm.createDirectory(at: a, withIntermediateDirectories: true)
        try! fm.createDirectory(at: b, withIntermediateDirectories: true)
        for (i,name) in ["Costa norte.mov","Travesía.jpg","Guion final.pdf"].enumerated() {
            let bytes = Data(repeating: UInt8(i+2),count:(4-i)*1_000_000)
            try! bytes.write(to:a.appendingPathComponent(name))
            try! bytes.write(to:b.appendingPathComponent("Copia de " + name))
        }
        await capture("../Portada.png",dark:false,page:.overview)
        model.invalidateQuick()
        model.scope.roots = [a,b]
        model.scope.protected = [a]
        await capture("../inicio.png",dark:false,page:.explore(.scope))
        model.analyze()
        for _ in 0..<200 where model.busy { await pause(0.1) }
        guard let r = model.catalog, r.groups.count == 3 else { fatalError("Inventario de prueba incorrecto") }
        await capture("../resumen.png",dark:false,page:.explore(.scope))
        for group in r.groups {
            let kept = group.first(where: { $0.reason != nil })!
            model.plan.keep(kept,true,in:r)
            for f in group { model.plan.mark(f,in:r) }
        }
        await capture("../duplicados-claro.png",dark:false,page:.explore(.copies))
        await capture("../duplicados.png",dark:true,page:.explore(.copies))
        await capture("../mapa.png",dark:false,page:.explore(.map))
        await capture("../plan.png",dark:false,page:.explore(.plan))
        window.setContentSize(NSSize(width:760,height:520))
        await capture("../pequena.png",dark:true,page:.explore(.files))
        try? fm.removeItem(at:preview.home)
        exit(0)
    }
    if upkeep {
        await renderMaintenance(model: model, home: preview.home, window: window) { path, dark, page in
            await capture(path, dark: dark, page: page)
        }
        try? FileManager.default.removeItem(at: preview.home)
        exit(0)
    }
    await capture("docs/PouchBrisa.png", dark: false, page: .overview)
    await capture("docs/PouchBrisa-oscuro.png", dark: true, page: .overview)
    await capture("docs/PouchBrisa-archivos.png", dark: false, page: .files(nil))
    await capture("docs/PouchBrisa-archivos-oscuro.png", dark: true, page: .files(nil))
    // Estados extra (solo para revisar): sin analizar con una categoría inactiva, y con datos.
    let scratch = FileManager.default.temporaryDirectory.appendingPathComponent("PouchBrisa-revision").path + "/"
    try? FileManager.default.createDirectory(atPath: scratch, withIntermediateDirectories: true)
    model.apply(ScanOptions(days: 30))
    await capture(scratch + "estado-sin-analizar.png", dark: false, page: .overview)
    model.scan()
    for _ in 0..<200 where model.lastScan == nil { await pause(0.1) }
    await capture(scratch + "estado-inactiva.png", dark: true, page: .overview)
    await capture(scratch + "estado-actividad.png", dark: false, page: .history)
    await capture(scratch + "estado-actividad-oscuro.png", dark: true, page: .history)
    // Ajustes de apariencia y sus variantes (solo para revisar).
    let host = NSHostingView(rootView: SettingsView(model: model, tab: .appearance)
        .defaultAppStorage(preview.defaults)
        .environment(\.locale, Locale(identifier: "es_ES")))
    let settings = NSWindow(contentRect: NSRect(origin: .zero, size: host.fittingSize),
                            styleMask: [.titled, .closable], backing: .buffered, defer: false)
    settings.title = "Apariencia"
    settings.contentView = host
    settings.setFrameOrigin(NSPoint(x: 1200, y: 80))
    await capture(scratch + "ajustes-apariencia.png", dark: false, page: .overview, in: settings)
    await capture(scratch + "ajustes-apariencia-oscuro.png", dark: true, page: .overview, in: settings)
    settings.orderOut(nil)
    let variants: [(String, String, String, Bool, Page)] = [
        ("fondo-degradado-violeta.png", "gradient", "violet", false, .overview),
        ("fondo-liso-oscuro.png", "plain", "pouch", true, .overview),
        ("fondo-paisaje-ambar-oscuro.png", "landscape", "amber", true, .overview),
    ]
    for (file, style, glow, dark, page) in variants {
        preview.defaults.set(style, forKey: Prefs.background)
        preview.defaults.set(glow, forKey: Prefs.glow)
        await capture(scratch + file, dark: dark, page: page)
    }
    preview.defaults.set("compact", forKey: Prefs.density)
    await capture(scratch + "lista-compacta.png", dark: false, page: .files(nil))
    try? FileManager.default.removeItem(at: preview.home)
    exit(0)
}

/// Pantallas de mantenimiento con apps y proyectos ficticios. Se guardan en `PB_REVIEW` para revisarlas.
@MainActor
private func renderMaintenance(
    model: Model, home: URL, window: NSWindow, capture: (String, Bool, Page) async -> Void
) async {
    let fm = FileManager.default
    let out = (ProcessInfo.processInfo.environment["PB_REVIEW"] ?? fm.temporaryDirectory.path) + "/"
    func add(_ path: String, _ kb: Int, days: Double = 0, text: String? = nil) {
        let url = home.appendingPathComponent(path)
        try! fm.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try! (text.map { Data($0.utf8) } ?? Data(repeating: 9, count: kb * 1024)).write(to: url)
        let date = Date(timeIntervalSinceNow: -days * 86_400)
        var parent = url
        while parent.path.count > home.path.count {
            try? fm.setAttributes([.modificationDate: date], ofItemAtPath: parent.path)
            parent.deleteLastPathComponent()
        }
    }
    for (name, version, kb) in [("Cuaderno", "2.4", 9_000), ("Mapas de costa", "1.9", 14_000), ("Editor", "5.0", 3_000)] {
        let id = "com.ejemplo." + name.replacingOccurrences(of: " ", with: "")
        add("Applications/\(name).app/Contents/Info.plist", 0, text: """
            <?xml version="1.0"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>\(id)</string>
            <key>CFBundleExecutable</key><string>programa</string><key>CFBundlePackageType</key><string>APPL</string>
            <key>CFBundleShortVersionString</key><string>\(version)</string></dict></plist>
            """)
        add("Applications/\(name).app/Contents/Resources/datos.bin", kb)
        // Un ejecutable válido y un icono propio, para que Finder no la dibuje como app dañada.
        let app = home.appendingPathComponent("Applications/\(name).app")
        try! fm.createDirectory(at: app.appendingPathComponent("Contents/MacOS"), withIntermediateDirectories: true)
        try! fm.copyItem(
            at: URL(fileURLWithPath: "/usr/bin/true"), to: app.appendingPathComponent("Contents/MacOS/programa"))
        let (symbol, group): (String, FileGroup) =
            name == "Editor" ? ("pencil.and.outline", .logs)
            : name == "Cuaderno" ? ("book.closed.fill", .installers) : ("map.fill", .reports)
        let icon = ImageRenderer(
            content: Image(systemName: symbol).font(.system(size: 210)).foregroundStyle(.white)
                .frame(width: 420, height: 420)
                .background(group.tint.gradient, in: RoundedRectangle(cornerRadius: 96)).padding(46))
        if let image = icon.nsImage { NSWorkspace.shared.setIcon(image, forFile: app.path) }
        add("Library/Preferences/\(id).plist", 4)
        add("Library/Containers/\(id)/Data/Documents/notas.db", kb / 4)
        add("Library/Application Support/\(id)/datos.db", kb / 6)
    }
    for (project, folder, manifest, kb, days) in [
        ("tienda-web", "node_modules", "package.json", 21_000, 94.0), ("motor", "target", "Cargo.toml", 34_000, 41.0),
        ("notas", "node_modules", "package.json", 8_000, 3.0), ("analisis", ".venv", "pyproject.toml", 12_000, 120.0),
    ] {
        add("src/\(project)/\(manifest)", 0, days: days, text: manifest == "package.json" ? "{}" : "[package]\nname = \"a\"\n")
        if folder == ".venv" { add("src/\(project)/.venv/pyvenv.cfg", 0, days: days, text: "home = /usr/bin\n") }
        if folder == "target" { add("src/\(project)/target/CACHEDIR.TAG", 0, days: days, text: "Signature: 8a477f597d28d172789f06886806bc55\n") }
        add("src/\(project)/\(folder)/contenido.bin", kb, days: days)
    }
    add("Library/Application Support/zz.antigua.Dibujo/lienzo.db", 7_000, days: 200)
    add("Library/Caches/zz.antigua.Dibujo/previas.cache", 5_000, days: 200)
    add("Library/LaunchAgents/zz.antigua.Dibujo.ayuda.plist", 0, days: 200, text: """
        <?xml version="1.0"?><plist version="1.0"><dict><key>Label</key><string>zz.antigua.Dibujo.ayuda</string>
        <key>ProgramArguments</key><array><string>/Applications/ZZ Dibujo antiguo.app/Contents/MacOS/ayuda</string></array></dict></plist>
        """)
    func settle() async { for _ in 0..<300 where model.busy { try? await Task.sleep(for: .milliseconds(100)) } }

    await capture(out + "apps-inicio.png", false, .tool(.apps))
    model.setProjectRoots(Model.startingRoots(model.defaults, home: home))
    await capture(out + "proyectos-inicio.png", true, .tool(.projects))
    model.search(.apps)
    await settle()
    await capture(out + "apps.png", false, .tool(.apps))
    if let app = model.tools[.apps]?.rows.first { model.inspect(app) }
    await settle()
    await capture(out + "apps-detalle.png", true, .tool(.apps))
    await capture(out + "apps-detalle-claro.png", false, .tool(.apps))
    model.search(.orphans)
    await settle()
    await capture(out + "restos.png", false, .tool(.orphans))
    model.search(.projects)
    await settle()
    model.mark(model.idle(model.tools[.projects]?.rows ?? []), true, in: .projects)
    await capture(out + "proyectos.png", false, .tool(.projects))
    await capture(out + "proyectos-oscuro.png", true, .tool(.projects))
    StatusPage.example = { i in
        let wave = sin(Double(i) / 4) * 9 + sin(Double(i) / 1.7) * 4
        let loads = [("Editor", 41.0, 1_900, 6), ("Mapas de costa", 18.0, 1_240, 3), ("Cuaderno", 7.0, 620, 2)].map {
            #"{"name":"\#($0.0)","cpu":\#($0.1),"memory":\#($0.2 * 1_000_000),"count":\#($0.3)}"#
        }.joined(separator: ",")
        let json = """
            {"cpu":\(24 + wave),"cores":[62,41,30,22,18,12,9,6],"memory":17179869184,"used":9800000000,"swap":0,
            "pressure":1,"down":\(900_000 + wave * 42_000),"up":\(210_000 - wave * 9_000),"uptime":2937600,
            "by_cpu":[\(loads)],"by_memory":[\(loads)],"ready":true}
            """
        return try! JSONDecoder().decode(SystemSample.self, from: Data(json.utf8))
    }
    model.navigate(.tool(.status))
    try? await Task.sleep(for: .seconds(9))
    await capture(out + "estado.png", false, .tool(.status))
    await capture(out + "estado-oscuro.png", true, .tool(.status))
    window.setContentSize(NSSize(width: 760, height: 520))
    await capture(out + "proyectos-pequena.png", true, .tool(.projects))
    await capture(out + "apps-detalle-pequena.png", false, .tool(.apps))
    await capture(out + "estado-pequena.png", false, .tool(.status))
}
#endif
