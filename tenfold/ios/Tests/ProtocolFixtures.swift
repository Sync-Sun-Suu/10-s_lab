import Foundation

// Compile with the production encoder. The verifier uses liblzo's independent decoder.
enum PrintProblem: Error { case message(String) }

@main struct ProtocolFixtures {
    static func main() throws {
        var cases: [[String: Any]] = []
        var seed: UInt64 = 10718
        func randomByte() -> UInt8 {
            seed = seed &* 6364136223846793005 &+ 1
            return UInt8(truncatingIfNeeded: seed >> 32)
        }
        for length in [1,2,3,4,5,18,19,33,34,238,239,255,256,288,289,384,3840] {
            for kind in 0..<4 {
                let bytes = (0..<length).map { i -> UInt8 in
                    switch kind {
                    case 0: return 0
                    case 1: return UInt8(i % 256)
                    case 2: return i % 97 < 80 ? 0 : randomByte()
                    default: return randomByte()
                    }
                }
                cases.append(["name":"block-\(length)-\(kind)", "input":Data(bytes).base64EncodedString(), "compressed":Data(X6hProtocol.compress(bytes)).base64EncodedString()])
            }
        }
        // Exercise trailing literal counts 0..4 and consecutive matches.
        for length in 0...4 {
            var bytes = [UInt8](repeating:0,count:40)
            bytes.append(contentsOf:(0..<length).map{UInt8($0+1)})
            bytes.append(contentsOf:[UInt8](repeating:255,count:80))
            bytes.append(contentsOf:(0..<length).map{UInt8($0+2)})
            cases.append(["name":"tail-\(length)", "input":Data(bytes).base64EncodedString(), "compressed":Data(X6hProtocol.compress(bytes)).base64EncodedString()])
        }
        var images: [[String: Any]] = []
        for height in [1,19,20,21,39,40,41,640,2400] {
            let pixels = (0..<(384*height)).map { i -> UInt8 in
                let x=i%384, y=i/384
                return y%40 < 20 && x>24 && x<360 && x%12<6 ? UInt8(255) : 0
            }
            let chunks=try X6hProtocol.chunks(pixels)
            images.append(["height":height,"pixels":Data(pixels).base64EncodedString(),"wire":chunks.reduce(into:Data()){$0.append($1)}.base64EncodedString(),"chunks":chunks.count])
        }
        let data=try JSONSerialization.data(withJSONObject:["blocks":cases,"images":images],options:[.sortedKeys])
        FileHandle.standardOutput.write(data)
    }
}
