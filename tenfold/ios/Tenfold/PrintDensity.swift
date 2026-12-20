import UIKit

// Transfer curves operate on the finished coverage mask. A pure white
// dot stays white, and the original glyph positions and layout never move.
enum PrintDensity: String, CaseIterable {
    case light, standard, dark, blackCoffee
    static let key = "tenfold.printDensity"
    static func current(in defaults: UserDefaults = .standard) -> Self {
        defaults.string(forKey: key).flatMap { Self(rawValue: $0) } ?? .standard
    }
    var label: String {
        switch self {
        case .light: return "薄め"
        case .standard: return "標準"
        case .dark: return "濃いめ"
        case .blackCoffee: return "ブラックコーヒー"
        }
    }
    var swatch: Double { Double(curve[64]) / 255.0 }
    private var curve: [UInt8] {
        // Preserve the pale graph paper. For text, choose the point at
        // which a partially covered pixel becomes saturated black.
        let saturation: Int
        switch self {
        case .light: saturation = 255
        case .standard: saturation = 165
        case .dark: saturation = 108
        case .blackCoffee: saturation = 64
        }
        return (0...255).map { value -> UInt8 in
            if value <= 20 { return UInt8(value) }
            let scaled = 20 + (value - 20) * 235 / (saturation - 20)
            return UInt8(clamping: scaled)
        }
    }
    func apply(to pixels: [UInt8]) -> [UInt8] {
        guard self != .light else { return pixels }
        let table = curve
        return pixels.map { table[Int($0)] }
    }
}

enum InkProof {
    static let width = 384
    static let rowHeight = 80

    // Repeat the exact same 22px handwriting on one short strip.
    // Bold reference labels stay legible even when the sample is faint.
    @MainActor static func pixels() throws -> [UInt8] {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let size = CGSize(width: CGFloat(width), height: CGFloat(rowHeight))
        let renderer = UIGraphicsImageRenderer(size: size, format: format)
        let sample = renderer.image { context in
            UIColor.white.setFill()
            context.fill(CGRect(origin: .zero, size: size))
            ("珈琲を、ふたり分。　10" as NSString).draw(at: CGPoint(x: 24, y: 32),
                withAttributes: [.font: PaperStyle.handletter.font(at: 22), .foregroundColor: UIColor.black])
        }
        let original = try LetterRenderer.darkness(sample)
        var strip = [UInt8](repeating: 0, count: width * 16)
        for (index, density) in PrintDensity.allCases.enumerated() {
            let label = renderer.image { context in
                UIColor.white.setFill()
                context.fill(CGRect(origin: .zero, size: size))
                ("0\(index + 1)   \(density.label)" as NSString).draw(at: CGPoint(x: 24, y: 7),
                    withAttributes: [.font: UIFont.boldSystemFont(ofSize: 17), .foregroundColor: UIColor.black])
            }
            let reference = try LetterRenderer.darkness(label)
            let row = density.apply(to: original)
            strip += zip(reference, row).map { max($0.0, $0.1) }
        }
        return strip + [UInt8](repeating: 0, count: width * 16)
    }
}
