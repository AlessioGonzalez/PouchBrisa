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
    write(NSBitmapImageRep(cgImage: cg), "Resources/Icon.png")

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
#endif
