import SwiftUI
import AppKit

/// Claves de las preferencias de apariencia. Se aplican al momento, sin «Guardar».
enum Prefs {
    static let theme = "appearance.theme"
    static let background = "appearance.background"
    static let glow = "appearance.glow"
    static let density = "appearance.density"
}

enum Theme: String, CaseIterable, Identifiable {
    case system, light, dark
    var id: Self { self }
    var title: String {
        switch self {
        case .system: "Automático"
        case .light: "Claro"
        case .dark: "Oscuro"
        }
    }
    var appearance: NSAppearance? {
        switch self {
        case .system: nil
        case .light: NSAppearance(named: .aqua)
        case .dark: NSAppearance(named: .darkAqua)
        }
    }
}

enum BackgroundStyle: String, CaseIterable, Identifiable {
    case landscape, gradient, plain
    var id: Self { self }
    var title: String {
        switch self {
        case .landscape: "Paisaje"
        case .gradient: "Degradado"
        case .plain: "Liso"
        }
    }
    var detail: String {
        switch self {
        case .landscape: "Degradado con el paisaje nocturno en el Resumen."
        case .gradient: "Degradado suave, sin ilustración."
        case .plain: "El fondo normal de las ventanas de macOS."
        }
    }
}

enum Glow: String, CaseIterable, Identifiable {
    case pouch, blue, violet, amber, none
    var id: Self { self }
    var title: String {
        switch self {
        case .pouch: "Verde azulado"
        case .blue: "Azul"
        case .violet: "Violeta"
        case .amber: "Ámbar"
        case .none: "Sin brillo"
        }
    }
    var color: Color? {
        switch self {
        case .pouch: .pouch
        case .blue: .adaptive(light: 0x2A6FDB, dark: 0x4A8DF0)
        case .violet: .adaptive(light: 0x7A4FD0, dark: 0x9B7BEA)
        case .amber: .adaptive(light: 0xD08A1E, dark: 0xE0A040)
        case .none: nil
        }
    }
}

enum Density: String, CaseIterable, Identifiable {
    case comfortable, compact
    var id: Self { self }
    var title: String {
        switch self {
        case .comfortable: "Cómoda"
        case .compact: "Compacta"
        }
    }
}

/// Muestra de color: los menús de macOS pintan los iconos en gris, así que se usan botones.
struct GlowSwatch: View {
    let option: Glow
    let chosen: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            ZStack {
                if let color = option.color {
                    Circle().fill(color)
                } else {
                    Circle().strokeBorder(Color.secondary, style: StrokeStyle(lineWidth: 1.5, dash: [3, 2]))
                    Image(systemName: "slash.circle").font(.caption).foregroundStyle(.secondary)
                }
            }
            .frame(width: 22, height: 22)
            .padding(3)
            .overlay(Circle().strokeBorder(chosen ? Color.primary : .clear, lineWidth: 2))
        }
        .buttonStyle(.plain)
        .help(option.title)
        .accessibilityLabel(option.title)
        .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
    }
}

/// Aplica el tema elegido a todas las ventanas de la app.
struct ThemeSync: ViewModifier {
    @AppStorage(Prefs.theme) private var theme = Theme.system

    func body(content: Content) -> some View {
        content
            .onAppear { NSApp.appearance = theme.appearance }
            .onChange(of: theme) { _, value in NSApp.appearance = value.appearance }
    }
}

struct AppearanceSettings: View {
    @AppStorage(Prefs.theme) private var theme = Theme.system
    @AppStorage(Prefs.background) private var background = BackgroundStyle.landscape
    @AppStorage(Prefs.glow) private var glow = Glow.pouch
    @AppStorage(Prefs.density) private var density = Density.comfortable

    var body: some View {
        Form {
            Section {
                Picker("Tema", selection: $theme) {
                    ForEach(Theme.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                Text("Automático sigue la apariencia de macOS.")
                    .font(.callout).foregroundStyle(.secondary)
            }
            Section("Fondo") {
                Picker("Estilo", selection: $background) {
                    ForEach(BackgroundStyle.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                Text(background.detail).font(.callout).foregroundStyle(.secondary)
                LabeledContent("Brillo de color") {
                    HStack(spacing: 10) {
                        ForEach(Glow.allCases) { option in
                            GlowSwatch(option: option, chosen: glow == option) { glow = option }
                        }
                    }
                }
                .disabled(background == .plain)
                .opacity(background == .plain ? 0.5 : 1)
                if background == .plain {
                    Text("El fondo liso no lleva brillo.").font(.callout).foregroundStyle(.secondary)
                }
            }
            Section("Lista de archivos") {
                Picker("Densidad", selection: $density) {
                    ForEach(Density.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                Text(density == .compact
                     ? "Una línea por archivo. La carpeta aparece al pasar el puntero."
                     : "Nombre y carpeta en dos líneas.")
                    .font(.callout).foregroundStyle(.secondary)
            }
            Section {
                HStack {
                    Spacer()
                    Button("Restablecer") {
                        theme = .system; background = .landscape; glow = .pouch; density = .comfortable
                    }
                    .disabled(theme == .system && background == .landscape && glow == .pouch && density == .comfortable)
                }
            }
        }
        .formStyle(.grouped)
        .frame(width: 480)
        .fixedSize(horizontal: false, vertical: true)
    }
}
