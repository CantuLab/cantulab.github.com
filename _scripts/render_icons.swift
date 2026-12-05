// Renders the grape favicon (assets/img/favicon.svg) to the PNG icons used by
// browsers and iOS. Uses macOS's own graphics, so it needs no installs.
//
// Usage (from the site folder):
//   swift _scripts/render_icons.swift assets/img/favicon.svg assets/img
import AppKit

let args = CommandLine.arguments
guard args.count == 3, let svg = NSImage(contentsOf: URL(fileURLWithPath: args[1])) else {
    fatalError("usage: swift render_icons.swift <favicon.svg> <output folder>")
}
let outDir = URL(fileURLWithPath: args[2])

func render(size: Int, padding: CGFloat, background: NSColor?, name: String) {
    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0
    ) else { fatalError("could not create bitmap") }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let side = CGFloat(size)
    if let bg = background {
        bg.setFill()
        NSRect(x: 0, y: 0, width: side, height: side).fill()
    }
    let inset = side * padding
    svg.draw(in: NSRect(x: inset, y: inset, width: side - 2 * inset, height: side - 2 * inset),
             from: .zero, operation: .sourceOver, fraction: 1)
    NSGraphicsContext.restoreGraphicsState()
    guard let png = rep.representation(using: .png, properties: [:]) else { fatalError("PNG encoding failed") }
    try! png.write(to: outDir.appendingPathComponent(name))
    print("wrote \(name) (\(size)x\(size))")
}

// Browser tab icons: transparent background.
render(size: 32, padding: 0, background: nil, name: "favicon-32.png")
render(size: 48, padding: 0, background: nil, name: "favicon-48.png")
// iPhone/iPad home-screen icon: iOS needs an opaque background, so use the site's stone colour.
render(size: 180, padding: 0.14,
       background: NSColor(srgbRed: 0xF3 / 255.0, green: 0xED / 255.0, blue: 0xE8 / 255.0, alpha: 1),
       name: "apple-touch-icon.png")
