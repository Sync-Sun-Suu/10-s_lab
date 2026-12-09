// X6h framing and 4-bit raster format documented by Maksim Nazarov.
// See THIRD_PARTY_NOTICES.md. Only normal image/feed commands are emitted.
export const WIDTH=384;
export function crc8(bytes){let crc=0;for(const b of bytes){crc^=b;for(let n=0;n<8;n++)crc=((crc<<1)^((crc&128)?7:0))&255}return crc}
export function command(id,payload){
 if(payload.length>65535)throw Error('Packet too large');
 return Uint8Array.from([0x51,0x78,id,0,payload.length&255,payload.length>>8,...payload,crc8(payload),255]);
}
// A valid LZO1X literal-only stream. Avoid native compression in the phone browser.
export function lzoLiteral(bytes){
 if(bytes.length<1)throw Error('Empty block');const header=[];
 if(bytes.length<=238)header.push(17+bytes.length);
 else{header.push(0);let n=bytes.length-18;while(n>255){header.push(0);n-=255}header.push(n)}
 return Uint8Array.from([...header,...bytes,0x11,0,0]);
}
export function* imageCommands(pixels){
 if(!(pixels instanceof Uint8Array)||pixels.length===0||pixels.length%WIDTH)throw Error('Use a 384-pixel-wide image');
 if(pixels.length>WIDTH*2400)throw Error('This first print is limited to 30 cm. Shorten the letter.');
 const prepared=new Uint8Array(pixels.length+WIDTH);prepared.set(pixels,WIDTH);
 for(let start=0;start<prepared.length;start+=WIDTH*20){
  const end=Math.min(start+WIDTH*20,prepared.length),packed=new Uint8Array((end-start)/2);
  for(let i=start;i<end;i+=2)packed[(i-start)/2]=(prepared[i]&0xf0)|(prepared[i+1]>>4);
  const compressed=lzoLiteral(packed);
  yield command(0xcf,Uint8Array.from([packed.length&255,packed.length>>8,compressed.length&255,compressed.length>>8,...compressed]));
 }
 yield command(0xa1,Uint8Array.of(64,0));
}
export async function transmit(characteristic,pixels,{signal,onProgress=()=>{},pause=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const frames=[...imageCommands(pixels)],total=frames.reduce((n,b)=>n+b.length,0);let sent=0;
 for(const frame of frames)for(let i=0;i<frame.length;i+=20){
  if(signal?.aborted)throw new DOMException('Stopped','AbortError');
  const chunk=frame.slice(i,i+20);
  if(characteristic.properties?.writeWithoutResponse&&characteristic.writeValueWithoutResponse)await characteristic.writeValueWithoutResponse(chunk);
  else if(characteristic.properties?.write&&characteristic.writeValueWithResponse)await characteristic.writeValueWithResponse(chunk);
  else if(characteristic.writeValue)await characteristic.writeValue(chunk);
  else throw Error('This browser cannot write to the printer');
  sent+=chunk.length;onProgress(sent/total);await pause(8);
 }
 return {bytesSent:sent}; // Transport completion is not proof of physical printing.
}
