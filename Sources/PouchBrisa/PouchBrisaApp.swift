import SwiftUI
import AppKit
import PouchBrisaCore

@main
struct PouchBrisaApp: App {
    @NSApplicationDelegateAdaptor private var delegate: AppDelegate

    var body: some Scene {
        Window("PouchBrisa", id: "main") {
            RootView(model: delegate.model)
                .modifier(ThemeSync())
                .defaultAppStorage(delegate.model.defaults)
                .environment(\.locale, Locale(identifier: "es_ES"))
        }
        .defaultSize(width: 1000, height: 680)
        .windowResizability(.contentMinSize)
        .commands {
            CommandGroup(replacing: .newItem) {}
            CleanCommands(model: delegate.model)
        }
        Settings {
            SettingsView(model: delegate.model)
                .modifier(ThemeSync())
                .defaultAppStorage(delegate.model.defaults)
                .environment(\.locale, Locale(identifier: "es_ES"))
        }
    }
}

/// Crea el modelo y evita salir mientras hay una operación en curso.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    let model: Model
    #if DEBUG
    private let preview: PreviewData?
    #endif

    override init() {
        #if DEBUG
        if CommandLine.arguments.contains("--render-artwork") {
            let data = PreviewData.make()
            preview = data
            model = Model(defaults: data.defaults, home: data.home)
        } else {
            preview = nil
            model = Model()
        }
        #else
        model = Model()
        #endif
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        #if DEBUG
        if let preview { Task { await renderArtwork(model: model, preview: preview) } }
        #endif
    }

    /// Si cierras la ventana durante una operación, la app sigue viva y se reabre desde el Dock o el menú Ventana.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { !model.busy }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard model.busy else { return .terminateNow }
        let alert = NSAlert()
        alert.messageText = "¿Salir de PouchBrisa?"
        alert.informativeText = model.moving
            ? "Hay un traslado en curso. Si sales, se detiene. Lo que ya se ha movido sigue en la Papelera y puedes recuperarlo desde Finder."
            : "Hay un análisis en curso. Si sales, se detiene. No se ha movido ningún archivo."
        alert.addButton(withTitle: "Seguir aquí")
        alert.addButton(withTitle: "Salir")
        guard alert.runModal() == .alertSecondButtonReturn else { return .terminateCancel }
        model.quitting = true
        model.cancel()
        guard model.moving else { return .terminateNow }
        // Espera a que acabe el traslado: así se guarda el historial y se devuelven los archivos sustituidos.
        Task { @MainActor in
            while model.moving { try? await Task.sleep(for: .milliseconds(50)) }
            NSApp.reply(toApplicationShouldTerminate: true)
        }
        return .terminateLater
    }
}

struct CleanCommands: Commands {
    @ObservedObject var model: Model
    var body: some Commands {
        CommandMenu("Limpieza") {
            Button("Analizar") { if case .explore = model.page { model.analyze() } else { model.scan() } }
                .keyboardShortcut("r")
                .disabled(model.busy)
            Button("Cancelar operación") { model.cancel() }
                .keyboardShortcut(".")
                .disabled(!model.busy)
            Divider()
            Button("A la Papelera…") {
                // En un campo de texto, ⌘⌫ sigue borrando hasta el principio de la línea.
                if NSApp.keyWindow?.firstResponder is NSText {
                    NSApp.sendAction(#selector(NSResponder.deleteToBeginningOfLine(_:)), to: nil, from: nil)
                } else {
                    model.confirmation = true
                }
            }
            .keyboardShortcut(.delete, modifiers: .command)
            .disabled(!model.onFiles || model.selected.isEmpty || model.hiddenSelection > 0 || model.busy)
        }
    }
}

struct RootView: View {
    @ObservedObject var model: Model

    private var selection: Binding<Page?> {
        Binding(get: { model.page }, set: { if let page = $0 { model.navigate(page) } })
    }

    var body: some View {
        NavigationSplitView {
            Sidebar(model: model, selection: selection)
                .navigationSplitViewColumnWidth(min: 180, ideal: 210, max: 240)
        } detail: {
            switch model.page {
            case .explore(let area): Explorer(model: model, area: area).id(area)
            case .tool(let tool): ToolPage(model: model, tool: tool).id(tool)
            case .overview: Overview(model: model)
            case .files(let group): Review(model: model, group: group)
            case .history: HistoryView(model: model)
            }
        }
        .frame(minWidth: 760, minHeight: 520)
        .tint(.pouch)
        .alert("¿Enviar \(countLabel(model.selected.count)) a la Papelera?", isPresented: $model.confirmation) {
            Button("Cancelar", role: .cancel) {}
            Button("Enviar a la Papelera", role: .destructive) { model.moveSelection() }
        } message: {
            let one = model.selected.count == 1
            Text("""
            \(one ? "Se enviará" : "Se enviarán") \(countLabel(model.selected.count)) (\(sizeLabel(model.selectionSize))). \
            Puedes recuperar\(one ? "lo" : "los") desde la Papelera de Finder mientras no la vacíes.

            El tamaño es una estimación. El espacio se libera al vaciar la Papelera.

            Cierra antes las apps afectadas.
            """)
        }
        .alert(model.messageTitle, isPresented: Binding(get: { model.message != nil }, set: { if !$0 { model.message = nil } })) {
            Button("Aceptar") { model.message = nil }
        } message: { Text(model.message ?? "") }
    }
}
