import XCTest
import UIKit
@testable import Tenfold

final class LetterTests: XCTestCase {
    private func letter(style: String = "handletter", signature: String = "10", design: String = "together", size: Int = 22) -> Letter {
        Letter(id:"test", title:"A little more.", body:"なんでもない日の、\nなんでもないひとことを。\n\n紙になったら、\n少しだけ特別になる。", signature:signature, style:style, state:"queued", fontSize:size, design:design, paperDate:"2026-12-10")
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
        let gray=pixels.map{255-$0}
        let provider=CGDataProvider(data:Data(gray) as CFData)!
        let image=CGImage(width:384,height:gray.count/384,bitsPerComponent:8,bitsPerPixel:8,bytesPerRow:384,space:CGColorSpaceCreateDeviceGray(),bitmapInfo:CGBitmapInfo(rawValue:0),provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent)!
        let proof=XCTAttachment(image:UIImage(cgImage:image));proof.name="Tenfold native print proof";proof.lifetime = .keepAlways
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
