/* Testler için küçük, geçerli SWF dosyaları üretir (ActionScript yok): sahne boyutu, kare hızı, arka plan rengi. */
import zlib from 'node:zlib';

function rect(w, h) {
  const v = [0, w * 20, 0, h * 20]; const nb = Math.max(...v.map((x) => x.toString(2).length)) + 1;
  const bits = [...nb.toString(2).padStart(5, '0')].map(Number);
  for (const x of v) bits.push(...[...(x >>> 0).toString(2).padStart(nb, '0').slice(-nb)].map(Number));
  while (bits.length % 8) bits.push(0);
  return Buffer.from(Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2)));
}
const tag = (code, body = Buffer.alloc(0)) => {
  if (body.length < 0x3f) return Buffer.concat([Buffer.from([((code << 6) | body.length) & 0xff, (code << 6 | body.length) >> 8]), body]);
  const h = Buffer.alloc(6); h.writeUInt16LE((code << 6) | 0x3f, 0); h.writeUInt32LE(body.length, 2); return Buffer.concat([h, body]);
};
/** { w, h, fps, frames, bg: [r,g,b], as3, version, compress: 'zlib' | false, title } → Buffer */
export function makeSwf({ w = 320, h = 240, fps = 24, frames = 1, bg = [255, 51, 0], as3 = false, version = 10, compress = false, title = '' } = {}) {
  const fr = Buffer.from([Math.round((fps % 1) * 256), Math.floor(fps)]);
  const fc = Buffer.alloc(2); fc.writeUInt16LE(frames, 0);
  const tags = [];
  if (version >= 8) tags.push(tag(69, Buffer.from([as3 ? 0x08 | (title ? 0x10 : 0) : title ? 0x10 : 0, 0, 0, 0])));
  if (title) tags.push(tag(77, Buffer.from(`<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${title}</dc:title></rdf:Description></rdf:RDF>`)));
  tags.push(tag(9, Buffer.from(bg)));
  for (let i = 0; i < frames; i++) tags.push(tag(1));
  tags.push(tag(0));
  const body = Buffer.concat([rect(w, h), fr, fc, ...tags]);
  const len = Buffer.alloc(4); len.writeUInt32LE(8 + body.length, 0);
  if (compress === 'zlib') return Buffer.concat([Buffer.from('CWS'), Buffer.from([version]), len, zlib.deflateSync(body)]);
  return Buffer.concat([Buffer.from('FWS'), Buffer.from([version]), len, body]);
}
