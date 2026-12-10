"""Decode production Swift packets with liblzo, checking every row and nibble."""
import base64
import ctypes
import ctypes.util
import json
import sys

lib = ctypes.CDLL(sys.argv[2] if len(sys.argv) > 2 else ctypes.util.find_library('lzo2'))
decode = lib.lzo1x_decompress_safe
decode.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_void_p, ctypes.POINTER(ctypes.c_size_t), ctypes.c_void_p]
decode.restype = ctypes.c_int

def unpack(data, size):
    out = ctypes.create_string_buffer(size)
    length = ctypes.c_size_t(size)
    assert decode(data, len(data), out, ctypes.byref(length), None) == 0
    assert length.value == size
    return out.raw

fixtures = json.load(open(sys.argv[1]))
for case in fixtures['blocks']:
    data, compressed = (base64.b64decode(case[k]) for k in ['input', 'compressed'])
    assert unpack(compressed, len(data)) == data, case['name']

def crc(data):
    value = 0
    for byte in data:
        value ^= byte
        for _ in range(8):
            value = ((value << 1) ^ (7 if value & 128 else 0)) & 255
    return value

for case in fixtures['images']:
    wire = base64.b64decode(case['wire'])
    pixels = bytes(384) + base64.b64decode(case['pixels'])
    expected = bytes((pixels[i] & 240) | (pixels[i+1] >> 4) for i in range(0, len(pixels), 2))
    offset = 0
    decoded = b''
    commands = []
    while offset < len(wire):
        assert wire[offset:offset+2] == bytes([0x51, 0x78])
        command = wire[offset+2]
        size = int.from_bytes(wire[offset+4:offset+6], 'little')
        payload = wire[offset+6:offset+6+size]
        assert wire[offset+6+size] == crc(payload)
        assert wire[offset+7+size] == 255
        commands.append(command)
        if command == 0xcf:
            raw_size = int.from_bytes(payload[:2], 'little')
            assert int.from_bytes(payload[2:4], 'little') == len(payload)-4
            decoded += unpack(payload[4:], raw_size)
        else:
            assert command == 0xa1 and payload == bytes([64, 0])
        offset += size + 8
    assert decoded == expected, f"All rows including final row, height={case['height']}"
    assert commands[-1] == 0xa1 and commands.count(0xa1) == 1
    if case['height'] == 640:
        assert len(wire) < len(expected) // 2
        print(f"640-row text-pattern fixture: {len(expected)} raw bytes -> {len(wire)} wire bytes, {case['chunks']*0.008:.2f}s pacing (not a Bluetooth measurement)")
print(f"PASS: {len(fixtures['blocks'])} LZO blocks and {len(fixtures['images'])} complete print streams independently decoded")
