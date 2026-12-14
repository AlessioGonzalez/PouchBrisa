import SwiftUI
import AppKit

extension Color {
    init(hex: Int) {
        self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255,
                  blue: Double(hex & 255) / 255)
    }

    /// Color que cambia con la apariencia del sistema.
    static func adaptive(light: Int, dark: Int) -> Color {
        Color(nsColor: NSColor(name: nil) { appearance in
            let isDark = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
            let hex = isDark ? dark : light
            return NSColor(srgbRed: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
                           blue: CGFloat(hex & 255) / 255, alpha: 1)
        })
    }

    /// Acento de la familia Pouch: verde azulado.
    static let pouch = adaptive(light: 0x2F6F73, dark: 0x6FC2C6)
    /// Texto sobre un fondo de acento (contraste AA en ambos modos).
    /// Rojo de las acciones destructivas (contraste AA con texto blanco).
    static let danger = adaptive(light: 0xC4281C, dark: 0xCC3329)
    /// Icono sobre un fondo de color de categoría.
    static let onTint = adaptive(light: 0xFFFFFF, dark: 0x101418)
    /// Fondo de la app: degradado sutil con un toque de verde azulado.
    static let canvasTop = adaptive(light: 0xF4F9F9, dark: 0x182026)
    static let canvasBottom = adaptive(light: 0xE4EDEF, dark: 0x0F1417)
    static let card = adaptive(light: 0xFFFFFF, dark: 0x1D262C)
    static let cardLine = adaptive(light: 0xD3E0E3, dark: 0x2B373E)
    static let onPouch = adaptive(light: 0xFFFFFF, dark: 0x0B2A2C)
}

/// Fondo con profundidad: degradado y un brillo verde azulado arriba a la derecha.
/// Sigue los ajustes de Apariencia: estilo de fondo y color del brillo.
struct Backdrop: View {
    @AppStorage(Prefs.background) private var style = BackgroundStyle.landscape
    @AppStorage(Prefs.glow) private var glow = Glow.pouch

    var body: some View {
        ZStack {
            if style == .plain {
                Color(nsColor: .windowBackgroundColor)
            } else {
                LinearGradient(colors: [.canvasTop, .canvasBottom], startPoint: .top, endPoint: .bottom)
                if let tint = glow.color {
                    RadialGradient(colors: [tint.opacity(0.18), .clear], center: .topTrailing,
                                   startRadius: 20, endRadius: 520)
                }
            }
        }
        .ignoresSafeArea()
    }
}

/// Icono: bolsa («pouch») con una brisa que la cruza.
struct Logo: View {
    var shadow = false
    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 100, y: size.height / 100)
            let tile = Path(roundedRect: CGRect(x: 0, y: 0, width: 100, height: 100), cornerRadius: 22.5)
            var layer = context
            if shadow { layer.addFilter(.shadow(color: .black.opacity(0.28), radius: 2.4, x: 0, y: 1.6)) }
            layer.fill(tile, with: .linearGradient(
                Gradient(colors: [Color(hex: 0x3F9298), Color(hex: 0x1E5459)]),
                startPoint: .zero, endPoint: CGPoint(x: 30, y: 100)))
            var body = Path()
            body.move(to: CGPoint(x: 39, y: 31))
            body.addLine(to: CGPoint(x: 61, y: 31))
            body.addCurve(to: CGPoint(x: 83, y: 62), control1: CGPoint(x: 74, y: 33), control2: CGPoint(x: 83, y: 46))
            body.addCurve(to: CGPoint(x: 50, y: 81), control1: CGPoint(x: 83, y: 74), control2: CGPoint(x: 68, y: 81))
            body.addCurve(to: CGPoint(x: 17, y: 62), control1: CGPoint(x: 32, y: 81), control2: CGPoint(x: 17, y: 74))
            body.addCurve(to: CGPoint(x: 39, y: 31), control1: CGPoint(x: 17, y: 46), control2: CGPoint(x: 26, y: 33))
            body.closeSubpath()
            context.fill(body, with: .color(.white))
            context.fill(Path(roundedRect: CGRect(x: 33, y: 23, width: 34, height: 11), cornerRadius: 5.5),
                         with: .color(.white.opacity(0.78)))
            let teal = Color(hex: 0x23666B)
            for (y, from, to, lift) in [(58.0, 28.0, 72.0, 9.0), (70.0, 36.0, 64.0, 6.0)] {
                var wind = Path()
                wind.move(to: CGPoint(x: from, y: y))
                wind.addCurve(to: CGPoint(x: to, y: y - 2), control1: CGPoint(x: from + 14, y: y - lift),
                              control2: CGPoint(x: to - 14, y: y + lift))
                context.stroke(wind, with: .color(teal), style: StrokeStyle(lineWidth: 4.2, lineCap: .round))
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

/// Paisaje nocturno de la cabecera del Resumen. Es el único momento de color de la app.
struct Landscape: View {
    var body: some View {
        Canvas { c, size in
            let w = size.width, h = size.height
            c.fill(Path(CGRect(origin: .zero, size: size)), with: .linearGradient(
                Gradient(colors: [Color(hex: 0x192656), Color(hex: 0x4376BD), Color(hex: 0x8EE7DD)]),
                startPoint: .zero, endPoint: CGPoint(x: 0, y: h * 0.73)))
            let scale = max(h / 224, w / 1000)
            c.translateBy(x: w - 720 * scale, y: 0)
            c.scaleBy(x: scale, y: scale)
            func point(_ x: Double, _ y: Double) -> CGPoint { .init(x: x, y: y) }
            func polygon(_ coords: [(Double,Double)]) -> Path {
                var shape = Path()
                shape.addLines(coords.map(point))
                shape.closeSubpath()
                return shape
            }
            func noise(_ index: Int) -> Double {
                let n = sin(Double(index) * 73.914) * 37001.29
                return n - floor(n)
            }
            for i in 1...96 {
                let radius = noise(i) * 1.6 + 0.4
                let x = 278 + noise(i+109) * 442, y = noise(i+503) * 105
                c.fill(Path(ellipseIn: CGRect(x: x,y: y,width: radius,height: radius)),
                       with: .color(.white.opacity(0.25 + 0.65 * noise(i+703))))
            }
            let moon = point(563,71)
            c.fill(Path(CGRect(x: 360,y: -100,width: 400,height: 360)),
                   with: .radialGradient(Gradient(colors: [.white.opacity(0.52), .clear]),
                                         center: moon, startRadius: 12, endRadius: 123))
            c.fill(Path(ellipseIn: CGRect(x: 536,y: 44,width: 54,height: 54)),
                   with: .color(Color(hex: 0xFFF9E6)))
            func ridge(_ coords: [(Double,Double)], _ top: Int, _ bottom: Int) {
                c.fill(polygon(coords + [(730,163),(-400,163)]),
                       with: .linearGradient(Gradient(colors: [Color(hex: top),Color(hex: bottom)]),
                                              startPoint: point(0,90),endPoint: point(0,163)))
            }
            ridge([(-400,120),(330,87),(400,106),(455,85),(500,111),(537,95),(552,108),(608,87),(682,109),(730,70)],0x759ECD,0x93DBD9)
            ridge([(-400,80),(331,121),(366,110),(427,62),(464,97),(476,93),(539,128),(589,116),(656,68),(730,101)],0x415F9B,0x62B6C5)
            c.fill(polygon([(427,62),(464,97),(448,89),(454,101),(427,80),(414,90)]),with: .color(Color(hex: 0xA8D8E9)))
            c.fill(polygon([(656,68),(644,98),(639,91),(621,110),(628,95),(589,116)]),with: .color(Color(hex: 0xAFE4ED).opacity(0.62)))
            ridge([(-400,120),(322,57),(383,106),(415,111),(477,137),(550,145),(618,122),(683,100),(730,95)],0x223A73,0x33889B)
            c.fill(Path(CGRect(x: -400,y: 153,width: 1130,height: 80)),
                   with: .linearGradient(Gradient(colors: [Color(hex: 0x75DDD9),Color(hex: 0x1C6283),Color(hex: 0x192E58)]),
                                          startPoint: point(0,153),endPoint: point(0,224)))
            for i in 0...110 {
                let width = noise(i+91) * 43 + 3
                let x = i < 30 ? 563 + 32 * (noise(i)-0.5) : 325 + noise(i) * 400
                let y = 154 + noise(i+142) * 61
                c.fill(Path(roundedRect: CGRect(x: x-width/2,y: y,width: width,height: noise(i+44)*1.6),cornerRadius: 1),
                       with: .color(.white.opacity(i < 30 ? 0.45 : 0.16)))
            }
            func shore(_ start: Int, _ end: Int, _ level: Double, _ slope: Double, _ color: Int) {
                let direction = end > start ? 1 : -1
                let edge = point(Double(start),level)
                let far = point(Double(end),level-Double(abs(end-start))*slope)
                c.fill(polygon([(edge.x,level),(far.x,far.y),(far.x,level+23)]),with: .color(Color(hex: color)))
                for x in stride(from: start, to: end, by: direction * 3) {
                    let dist = Double(abs(x-start))
                    let height = 1 + (0.03 + noise(abs(x)+4)*0.32)*dist
                    let y = level - dist*slope + 1
                    let px = Double(x)
                    for j in 0...2 {
                        let top = y-height + Double(j)*height*0.23
                        let r = height*(0.095 + 0.035*Double(j))
                        c.fill(polygon([(px,top),(px-r,top+height*0.55),(px+r,top+height*0.55)]),
                               with: .color(Color(hex: color)))
                    }
                }
            }
            shore(513,222,158,0.22,0x18446A)
            shore(582,730,166,0.27,0x184C68)
            shore(489,202,183,0.19,0x112A4B)
            shore(541,730,204,0.24,0x0C253E)
            c.fill(polygon([(-400,130),(272,142),(391,185),(460,208),(513,224),(-400,224)]), with: .color(Color(hex: 0x101F39)))
        }
        .accessibilityHidden(true)
    }
}
