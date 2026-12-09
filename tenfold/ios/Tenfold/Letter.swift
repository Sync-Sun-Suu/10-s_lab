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
    var createdAt: Double?
    var updatedAt: Double?
    var textSize: CGFloat { CGFloat([18,22,26,30].contains(fontSize ?? 22) ? fontSize ?? 22 : 22) }
}

enum PaperStyle: String, CaseIterable {
    case letter, note, research, postscript, scribble
    var label: String { switch self {
    case .letter: return "The Letter"
    case .note: return "Soft Note"
    case .research: return "Lab Notes"
    case .postscript: return "Afterthought"
    case .scribble: return "10’s Scribble"
    } }
    var subtitle: String { switch self {
    case .letter: return "気持ちを、ゆっくり書く。"
    case .note: return "なんでもない日の、ひとこと。"
    case .research: return "本日の小さな発見。"
    case .postscript: return "もう少しだけ、言いたくて。"
    case .scribble: return "字はさておき、気持ちは書いた。"
    } }
    var font: UIFont { font(at:22) }
    func font(at size: CGFloat) -> UIFont {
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
    // Exact typesetting, not generated artwork. Printer darkness is 0=white.
    @MainActor static func pixels(_ letter: Letter) throws -> [UInt8] {
        let style = PaperStyle(rawValue: letter.style) ?? .letter
        let paragraph = NSMutableParagraphStyle()
        paragraph.lineSpacing = style == .research ? 7 : 12
        paragraph.lineBreakMode = .byWordWrapping
        let text = NSMutableAttributedString(string: letter.title + "\n\n", attributes: [.font: style.font(at:letter.textSize + 6), .foregroundColor: UIColor.black, .paragraphStyle: paragraph])
        text.append(NSAttributedString(string: letter.body + "\n\n" + letter.signature, attributes: [.font: style.font(at:letter.textSize), .foregroundColor: UIColor.black, .paragraphStyle: paragraph]))
        let bounds = text.boundingRect(with: CGSize(width: 328, height: 10000), options: [.usesLineFragmentOrigin, .usesFontLeading], context: nil)
        let height = Int(ceil(bounds.height)) + 64
        guard height <= 2400 else { throw PrintProblem.message("手紙が長すぎるので、二通に分けてね。") }
        let format = UIGraphicsImageRendererFormat(); format.scale = 1; format.opaque = true
        let image = UIGraphicsImageRenderer(size: CGSize(width: 384, height: CGFloat(height)), format: format).image { context in
            UIColor.white.setFill(); context.fill(CGRect(x: 0, y: 0, width: 384, height: CGFloat(height)))
            text.draw(in: CGRect(x: 28, y: 28, width: 328, height: CGFloat(height - 56)))
        }
        var gray = [UInt8](repeating: 255, count: 384 * height)
        let converted = gray.withUnsafeMutableBytes { buffer -> Bool in
            guard let ctx = CGContext(data: buffer.baseAddress, width: 384, height: height, bitsPerComponent: 8, bytesPerRow: 384, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue), let cg = image.cgImage else { return false }
            ctx.translateBy(x: 0, y: CGFloat(height)); ctx.scaleBy(x: 1, y: -1)
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: 384, height: CGFloat(height)))
            return true
        }
        guard converted else { throw PrintProblem.message("印刷する紙を組めなかった。") }
        return gray.map { 255 - $0 }
    }
}
