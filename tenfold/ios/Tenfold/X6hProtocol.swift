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
    static func chunks(_ pixels: [UInt8]) throws -> [Data] {
        guard !pixels.isEmpty, pixels.count % 384 == 0, pixels.count <= 384 * 2400 else { throw PrintProblem.message("印刷データの大きさを確認してね。") }
        let prepared = [UInt8](repeating: 0, count: 384) + pixels
        var frames: [[UInt8]] = []
        for start in stride(from: 0, to: prepared.count, by: 384 * 20) {
            let end = min(start + 384 * 20, prepared.count)
            var packed: [UInt8] = []
            for i in stride(from: start, to: end, by: 2) { packed.append((prepared[i] & 0xf0) | (prepared[i + 1] >> 4)) }
            let compressed = literal(packed)
            frames.append(frame(0xcf, [UInt8(packed.count & 255), UInt8(packed.count >> 8), UInt8(compressed.count & 255), UInt8(compressed.count >> 8)] + compressed))
        }
        frames.append(frame(0xa1, [64, 0]))
        return frames.flatMap { bytes in stride(from: 0, to: bytes.count, by: 20).map { Data(bytes[$0..<min($0 + 20, bytes.count)]) } }
    }
}
