"""Validate the browser encoder with FFmpeg's independent LZO1X decoder."""
import ctypes,ctypes.util,json,subprocess
lib=ctypes.CDLL(ctypes.util.find_library('avutil'))
f=lib.av_lzo1x_decode;f.argtypes=[ctypes.c_void_p,ctypes.POINTER(ctypes.c_int),ctypes.c_void_p,ctypes.POINTER(ctypes.c_int)];f.restype=ctypes.c_int
source="""import {lzoLiteral,imageCommands} from './paper-post/x6h.mjs';
const lengths=[1,3,4,18,19,238,239,273,274,528,3840];
const cases=lengths.map(n=>{const raw=Uint8Array.from({length:n},(_,i)=>i%256);return {raw:[...raw],encoded:[...lzoLiteral(raw)]}});
const pixels=Uint8Array.from({length:384*40},(_,i)=>i===384*40-1?240:0);
const frames=[...imageCommands(pixels)].filter(f=>f[2]===0xcf);
console.log(JSON.stringify({cases,frames:frames.map(f=>[...f])}));"""
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',source]))
def decode(encoded,size):
 buf=ctypes.create_string_buffer(bytes(encoded)+bytes(16));out=ctypes.create_string_buffer(size+16);ilen=ctypes.c_int(len(encoded));olen=ctypes.c_int(size)
 result=f(out,ctypes.byref(olen),buf,ctypes.byref(ilen));assert result==0,(result,size);assert olen.value==0
 return out.raw[:size]
for case in data['cases']:assert decode(case['encoded'],len(case['raw']))==bytes(case['raw'])
packed=b''.join(decode(frame[10:-2],frame[6]+256*frame[7]) for frame in data['frames'])
assert packed==bytes(384*41//2-1)+b'\x0f'
print('PASS: 11 boundary lengths decoded by FFmpeg; all 40 image rows and leading white row preserved')
