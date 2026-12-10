import Foundation

enum X6hProtocol {
    static func crc(_ bytes: [UInt8]) -> UInt8 {
        var value: UInt8 = 0
        for byte in bytes { value ^= byte; for _ in 0..<8 { value = (value &<< 1) ^ (value & 128 == 0 ? 0 : 7) } }
        return value
    }
    static func frame(_ command: UInt8, _ bytes: [UInt8]) -> [UInt8] {
        [0x51, 0x78, command, 0, UInt8(bytes.count & 255), UInt8(bytes.count >> 8)] + bytes + [crc(bytes), 255]
    }
    static func literal(_ bytes: [UInt8]) -> [UInt8] {
        var header: [UInt8] = []
        if bytes.count <= 238 { header = [UInt8(17 + bytes.count)] }
        else { header = [0]; var count = bytes.count - 18; while count > 255 { header.append(0); count -= 255 }; header.append(UInt8(count)) }
        return header + bytes + [0x11, 0, 0]
    }
    // LZO1X M3 distance-one matches reduce the large blank areas in a letter.
    // Each match copies an already decoded byte; no printer-specific command changes.
    static func compress(_ bytes: [UInt8]) -> [UInt8] {
        guard !bytes.isEmpty else { return [0x11, 0, 0] }
        var output: [UInt8] = []
        var lastOffset: Int?
        func extensionBytes(_ length: Int) {
            var left = length
            while left > 255 { output.append(0); left -= 255 }
            output.append(UInt8(left))
        }
        func literals(_ start: Int, _ end: Int) {
            let count = end - start
            guard count > 0 else { return }
            if output.isEmpty && count <= 238 {
                output.append(UInt8(17 + count))
            } else if count <= 3, let offset = lastOffset {
                output[offset] |= UInt8(count)
            } else if count <= 18 {
                output.append(UInt8(count - 3))
            } else {
                output.append(0); extensionBytes(count - 18)
            }
            output.append(contentsOf: bytes[start..<end])
        }
        var start = 0
        var index = 1
        while index < bytes.count {
            var end = index
            while end < bytes.count && bytes[end] == bytes[index - 1] { end += 1 }
            let length = end - index
            if length >= 4 {
                literals(start, index)
                if length <= 33 { output.append(UInt8(32 + length - 2)) }
                else { output.append(32); extensionBytes(length - 33) }
                lastOffset = output.count
                output.append(contentsOf: [0, 0]) // distance=1, trailing literals=0
                index = end; start = end
            } else { index = max(index + 1, end) }
        }
        literals(start, bytes.count)
        output.append(contentsOf: [0x11, 0, 0])
        let uncompressed = literal(bytes)
        return output.count < uncompressed.count ? output : uncompressed
    }
    static func chunks(_ pixels: [UInt8]) throws -> [Data] {
        guard !pixels.isEmpty, pixels.count % 384 == 0, pixels.count <= 384 * 2400 else { throw PrintProblem.message("印刷データの大きさを確認してね。") }
        let prepared = [UInt8](repeating: 0, count: 384) + pixels
        var frames: [[UInt8]] = []
        for start in stride(from: 0, to: prepared.count, by: 384 * 20) {
            let end = min(start + 384 * 20, prepared.count)
            var packed: [UInt8] = []
            for i in stride(from: start, to: end, by: 2) { packed.append((prepared[i] & 0xf0) | (prepared[i + 1] >> 4)) }
            let compressed = compress(packed)
            frames.append(frame(0xcf, [UInt8(packed.count & 255), UInt8(packed.count >> 8), UInt8(compressed.count & 255), UInt8(compressed.count >> 8)] + compressed))
        }
        frames.append(frame(0xa1, [64, 0]))
        return frames.flatMap { bytes in stride(from: 0, to: bytes.count, by: 20).map { Data(bytes[$0..<min($0 + 20, bytes.count)]) } }
    }
}
