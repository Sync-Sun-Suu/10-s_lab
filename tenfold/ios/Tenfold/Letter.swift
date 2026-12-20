import Foundation
import UIKit

struct Letter: Codable, Identifiable {
    let id: String
    let title: String
    let body: String
    let signature: String
    let style: String
    var state: String
    var claim: String?
    var fontSize: Int?
    var design: String?
    var paperDate: String?
    var createdAt: Double?
    var updatedAt: Double?
    var error: String?
    var textSize: CGFloat { CGFloat([18,22,26,30].contains(fontSize ?? 22) ? fontSize ?? 22 : 22) }
}

enum PaperStyle: String, CaseIterable {
    case letter, note, research, postscript, scribble, digital, handletter
    var label: String { switch self {
    case .letter: return "The Letter"
    case .note: return "Soft Note"
    case .research: return "Lab Notes"
    case .postscript: return "Afterthought"
    case .scribble: return "10’s Scribble"
    case .digital: return "Digital"
    case .handletter: return "Dear Sumie"
    } }
    var subtitle: String { switch self {
    case .letter: return "気持ちを、ゆっくり書く。"
    case .note: return "なんでもない日の、ひとこと。"
    case .research: return "本日の小さな発見。"
    case .postscript: return "もう少しだけ、言いたくて。"
    case .scribble: return "字はさておき、気持ちは書いた。"
    case .digital: return "本日の記録。"
    case .handletter: return "今日の嬉しさを、一枚に。"
    } }
    var font: UIFont { font(at:22) }
    func font(at size: CGFloat) -> UIFont {
        if self == .handletter, let pen = UIFont(name:"TenfoldInk-Regular",size:size) { return pen }
        if self == .digital, let digital = UIFont(name:"DotGothic16-Regular",size:size) { return digital }
        if self == .scribble, let handwriting = UIFont(name:"Yomogi-Regular",size:size) { return handwriting }
        let design: UIFontDescriptor.SystemDesign = self == .note ? .rounded : self == .research ? .monospaced : .serif
        let base = UIFont.systemFont(ofSize: size)
        let descriptor = base.fontDescriptor.withDesign(design) ?? base.fontDescriptor
        let styled = self == .postscript ? descriptor.withSymbolicTraits(.traitItalic) ?? descriptor : descriptor
        return UIFont(descriptor: styled, size: base.pointSize)
    }
}

enum PrintProblem: LocalizedError {
    case message(String)
    var errorDescription: String? { if case let .message(s) = self { return s }; return nil }
}

enum LetterRenderer {
    private static func drawCup(_ cg: CGContext, x: CGFloat, y: CGFloat, mirrored: Bool) {
        cg.saveGState(); defer { cg.restoreGState() }
        cg.translateBy(x: x, y: y); cg.scaleBy(x: mirrored ? -0.6 : 0.6, y: 0.6)
        cg.setLineWidth(2); cg.setStrokeColor(UIColor.black.cgColor); cg.setFillColor(UIColor.black.cgColor)
        cg.move(to: CGPoint(x: 0, y: 14))
        cg.addCurve(to: CGPoint(x: 44, y: 14), control1: CGPoint(x: 0, y: 58), control2: CGPoint(x: 44, y: 58)); cg.strokePath()
        cg.strokeEllipse(in: CGRect(x: 0, y: 9, width: 44, height: 12))
        cg.fillEllipse(in: CGRect(x: 5, y: 12, width: 34, height: 6))
        cg.move(to: CGPoint(x: 44, y: 17)); cg.addCurve(to: CGPoint(x: 41, y: 35), control1: CGPoint(x: 64, y: 9), control2: CGPoint(x: 66, y: 37)); cg.strokePath()
        cg.strokeEllipse(in: CGRect(x: -5, y: 46, width: 55, height: 7))
        cg.move(to: CGPoint(x: 14, y: 4)); cg.addCurve(to: CGPoint(x: 14, y: -6), control1: CGPoint(x: 8, y: 0), control2: CGPoint(x: 20, y: -2)); cg.strokePath()
    }
    // Exact typesetting, not generated artwork. Printer darkness is 0=white.
    @MainActor static func pixels(_ letter: Letter, density: PrintDensity = .standard) throws -> [UInt8] {
        let style = PaperStyle(rawValue: letter.style) ?? .letter
        let paragraph = NSMutableParagraphStyle()
        paragraph.lineSpacing = style == .research ? 7 : 12
        paragraph.lineBreakMode = .byWordWrapping
        let dated = (letter.paperDate ?? "").replacingOccurrences(of: "-", with: ".")
        let decorated = letter.design == "coffee" || letter.design == "together"
        let text = NSMutableAttributedString(string: dated.isEmpty ? "" : dated + "\n\n", attributes: [.font: UIFont.monospacedSystemFont(ofSize: 14, weight: .regular), .foregroundColor: UIColor.black, .paragraphStyle: paragraph])
        text.append(NSAttributedString(string: letter.title + "\n\n", attributes: [.font: style.font(at:letter.textSize + 6), .foregroundColor: UIColor.black, .paragraphStyle: paragraph]))
        text.append(NSAttributedString(string: letter.body + (letter.signature.isEmpty ? "" : "\n\n" + letter.signature), attributes: [.font: style.font(at:letter.textSize), .foregroundColor: UIColor.black, .paragraphStyle: paragraph]))
        let bounds = text.boundingRect(with: CGSize(width: 328, height: 10000), options: [.usesLineFragmentOrigin, .usesFontLeading], context: nil)
        let height = Int(ceil(bounds.height)) + 64 + (decorated ? 64 : 0)
        guard height <= 2400 else { throw PrintProblem.message("手紙が長すぎるので、二通に分けてね。") }
        let format = UIGraphicsImageRendererFormat(); format.scale = 1; format.opaque = true
        let image = UIGraphicsImageRenderer(size: CGSize(width: 384, height: CGFloat(height)), format: format).image { context in
            UIColor.white.setFill(); context.fill(CGRect(x: 0, y: 0, width: 384, height: CGFloat(height)))
            let cg = context.cgContext
            if letter.design == "grid" {
                cg.setStrokeColor(UIColor(white: 0.86, alpha: 1).cgColor); cg.setLineWidth(0.5)
                for x in stride(from: 12, through: 372, by: 24) {
                    cg.move(to: CGPoint(x: CGFloat(x), y: 12)); cg.addLine(to: CGPoint(x: CGFloat(x), y: CGFloat(height - 12)))
                }
                for y in stride(from: 12, through: height - 12, by: 24) {
                    cg.move(to: CGPoint(x: 12, y: CGFloat(y))); cg.addLine(to: CGPoint(x: 372, y: CGFloat(y)))
                }
                cg.strokePath()
            } else if letter.design == "frame" {
                cg.setStrokeColor(UIColor(white: 0.5, alpha: 1).cgColor); cg.setLineWidth(1)
                for inset in [12, 16] {
                    cg.stroke(CGRect(x: CGFloat(inset), y: CGFloat(inset), width: CGFloat(384 - 2 * inset), height: CGFloat(height - 2 * inset)))
                }
            }
            if decorated {
                cg.setStrokeColor(UIColor.black.cgColor); cg.setLineWidth(1)
                for (x, y, dx, dy) in [(12, 12, 1, 1), (372, 12, -1, 1), (12, height-12, 1, -1), (372, height-12, -1, -1)] {
                    cg.move(to: CGPoint(x: CGFloat(x+14*dx), y: CGFloat(y)))
                    cg.addLine(to: CGPoint(x: CGFloat(x), y: CGFloat(y)))
                    cg.addLine(to: CGPoint(x: CGFloat(x), y: CGFloat(y+14*dy)))
                }
                cg.strokePath()
                drawCup(cg, x: letter.design == "together" ? 188 : 171, y: CGFloat(height-70), mirrored: letter.design == "together")
                if letter.design == "together" { drawCup(cg, x: 196, y: CGFloat(height-70), mirrored: false) }
            }
            text.draw(in: CGRect(x: 28, y: 28, width: 328, height: CGFloat(height - 56)))
        }
        return density.apply(to: try darkness(image))
    }
    static func darkness(_ image: UIImage) throws -> [UInt8] {
        guard let cg = image.cgImage else { throw PrintProblem.message("印刷する紙を組めなかった。") }
        let width=cg.width, height=cg.height
        var gray = [UInt8](repeating: 255, count: width * height)
        let converted = gray.withUnsafeMutableBytes { buffer -> Bool in
            guard let ctx = CGContext(data: buffer.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
            // CGImage rows already have the required order. Flipping this context
            // would send the bottom of the letter to the printer first.
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: CGFloat(width), height: CGFloat(height)))
            return true
        }
        guard converted else { throw PrintProblem.message("印刷する紙を組めなかった。") }
        return gray.map { 255 - $0 }
    }
}
