import XCTest
import UIKit
@testable import Tenfold

final class LetterTests: XCTestCase {
    private func letter(style: String = "handletter", signature: String = "10", design: String = "together", size: Int = 22) -> Letter {
        Letter(id:"test", title:"A little more.", body:"なんでもない日の、\nなんでもないひとことを。\n\n紙になったら、\n少しだけ特別になる。", signature:signature, style:style, state:"queued", fontSize:size, design:design, paperDate:"2026-12-10")
    }
    func testTransferCurvesAndSavedPreference() throws {
        let id = "test.ink." + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: id))
        defer { defaults.removePersistentDomain(forName: id) }
        XCTAssertEqual(PrintDensity.current(in: defaults), .standard)
        defaults.set("invalid", forKey: PrintDensity.key)
        XCTAssertEqual(PrintDensity.current(in: defaults), .standard)
        let ramp = (0...255).map { UInt8($0) }
        XCTAssertEqual(PrintDensity.light.apply(to: ramp), ramp)
        var previous = ramp
        var levels = Set<UInt8>()
        for density in PrintDensity.allCases {
            defaults.set(density.rawValue, forKey: PrintDensity.key)
            XCTAssertEqual(PrintDensity.current(in: defaults), density)
            let result = density.apply(to: ramp)
            XCTAssertEqual(result.first, 0)
            XCTAssertEqual(result.last, 255)
            XCTAssertEqual(result, result.sorted())
            XCTAssertTrue(zip(result, previous).allSatisfy { $0.0 >= $0.1 })
            levels.insert(result[64] >> 4)
            previous = result
        }
        XCTAssertEqual(levels.count, 4)
    }
    @MainActor func testInkLevelsSurviveFourBitPacking() throws {
        let job = letter()
        let original = try LetterRenderer.pixels(job, density: .light)
        var last = -1
        for density in PrintDensity.allCases {
            let pixels = try LetterRenderer.pixels(job, density: density)
            XCTAssertEqual(pixels.count, original.count)
            XCTAssertTrue(pixels == density.apply(to: original))
            let total = pixels.reduce(0) { $0 + Int($1 >> 4) }
            XCTAssertGreaterThan(total, last)
            last = total
            let chunks = try X6hProtocol.chunks(pixels)
            XCTAssertLessThan(Double(chunks.count) * 0.008, 15)
            print("Tenfold \(density.rawValue): \(total) ink units, \(chunks.count) chunks")
        }
    }
    @MainActor func testSingleComparisonStrip() throws {
        let proof = try InkProof.pixels()
        XCTAssertEqual(proof.count, 384 * (32 + 4 * InkProof.rowHeight))
        XCTAssertFalse(try X6hProtocol.chunks(proof).isEmpty)
        var last = 0
        for index in 0..<4 {
            let start = 16 + index * InkProof.rowHeight
            let sample = proof[((start + 32) * 384)..<((start + 78) * 384)]
            let total = sample.reduce(0) { $0 + Int($1 >> 4) }
            XCTAssertGreaterThan(total, last)
            last = total
        }
        keepProof(proof, name: "Tenfold density comparison")
    }
    @MainActor func testFontsAndPaperDesignsProducePrintableRows() throws {
        for style in PaperStyle.allCases {
            for design in ["plain","grid","frame","coffee","together"] {
                let pixels=try LetterRenderer.pixels(letter(style:style.rawValue,design:design))
                XCTAssertEqual(pixels.count % 384, 0)
                XCTAssertGreaterThan(pixels.filter{$0 > 128}.count, 500)
                XCTAssertLessThanOrEqual(pixels.count, 384*2400)
                XCTAssertFalse(try X6hProtocol.chunks(pixels).isEmpty)
            }
        }
        XCTAssertEqual(PaperStyle.handletter.font.fontName, "TenfoldInk-Regular")
        for name in ["TenfoldInk-Regular","DotGothic16-Regular","Yomogi-Regular"] {
            XCTAssertNotNil(UIFont(name:name,size:22), "Bundled Japanese font must load: \(name)")
        }
    }
    @MainActor func testNoSignatureRemovesSpaceAndSizeChangesPrintedRows() throws {
        let unsigned=try LetterRenderer.pixels(letter(signature:""))
        let signed=try LetterRenderer.pixels(letter(signature:"10より ♡"))
        XCTAssertLessThan(unsigned.count,signed.count)
        let small=try LetterRenderer.pixels(letter(size:18))
        let large=try LetterRenderer.pixels(letter(size:30))
        XCTAssertLessThan(small.count,large.count)
    }
    @MainActor func testRenderedLetterFitsTransferBudgetAndKeepProof() throws {
        let pixels=try LetterRenderer.pixels(letter())
        let chunks=try X6hProtocol.chunks(pixels)
        let pacing=Double(chunks.count)*0.008
        // This measures only the deliberate pacing, not real radio or HTTP latency.
        XCTAssertLessThan(pacing,15,"This short letter must leave room within the push execution budget")
        print("TENFOLD native sample: \(pixels.count/384) rows, \(chunks.count) chunks, \(pacing)s minimum pacing")
        keepProof(pixels, name: "Tenfold native print proof")
    }
    @MainActor private func keepProof(_ pixels: [UInt8], name: String) {
        let gray=pixels.map{255-$0}
        let provider=CGDataProvider(data:Data(gray) as CFData)!
        let image=CGImage(width:384,height:gray.count/384,bitsPerComponent:8,bitsPerPixel:8,bytesPerRow:384,space:CGColorSpaceCreateDeviceGray(),bitmapInfo:CGBitmapInfo(rawValue:0),provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent)!
        let proof=XCTAttachment(image:UIImage(cgImage:image));proof.name=name;proof.lifetime = .keepAlways
        add(proof)
    }
    @MainActor func testOversizedLetterFailsBeforeBluetooth() {
        let tooLong=Letter(id:"long",title:"Long",body:String(repeating:"あいうえお",count:1000),signature:"",style:"digital",state:"queued",fontSize:30)
        XCTAssertThrowsError(try LetterRenderer.pixels(tooLong))
    }
    @MainActor func testPrintedRowsKeepTopAndBottomInOrder() throws {
        let format=UIGraphicsImageRendererFormat();format.scale=1;format.opaque=true
        let image=UIGraphicsImageRenderer(size:CGSize(width:384,height:10),format:format).image { ctx in
            UIColor.white.setFill();ctx.fill(CGRect(x:0,y:0,width:384,height:10))
            UIColor.black.setFill();ctx.fill(CGRect(x:0,y:0,width:384,height:2))
        }
        let pixels=try LetterRenderer.darkness(image)
        XCTAssertEqual(Array(pixels.prefix(384)),[UInt8](repeating:255,count:384))
        XCTAssertEqual(Array(pixels.suffix(384)),[UInt8](repeating:0,count:384))
    }
}
