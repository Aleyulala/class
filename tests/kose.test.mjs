/* Kalıcı tasarım kuralı (CLAUDE.md): kare ve dikdörtgen her kutu sitedeki etiket kutuları gibidir — 4px köşe, düz dolgu, görünür kenar çizgisi yok.
   Yuvarlak kalabilenler: kişi resimleri, nokta ve çizgi göstergeleri, aç/kapa anahtarları, seçim işaretleri, diskler, ilerleme halkası; selam karesindeki güneş resmi. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const oku = (f) => readFileSync(new URL('../docs/' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const DOSYA = ['style.css', 'hizala.css', 'godmode.css', 'plusui.css', 'pano.css', 'discover-ui.js', 'jarvis-ui.js'];
const YUVARLAK = /\.dot\b|\.spin\b|#focusDot|\.mAv|\.ctAv|\.ctChip i|\.stTg|\.hbOff>i|\.cpDisc|\.tcDot|\.prfTopRow \.im|VIpgJd|\.agStep|\.plIc::after|\.vcDot|\.ccSide b::before|\.adSt|\.cnDot|\.m3uDot|\.ccTick|\.ccBusy|input\.chk|\.dmDot|\.msDlChip::before|\.vtrSpin|\.vtrDisc|\.vtrGrip|\.tTb|#endBtn\.new::after|\.msB\.ok::before|\.ramLive i|pkHex::before|\.pu-av|scrollbar|slider-|\.tpCap|jvDot|\.hiT::after|\.ftrAv/;
const kurallar = function* () { for (const f of DOSYA) for (const m of oku(f).matchAll(/([^{}]*)\{([^{}]*)\}/g)) yield { f, sec: m[1].replace(/\s+/g, ' ').trim(), ic: m[2] }; };

test('kutuların köşesi 4px’i geçmez', () => {
  const kotu = [];
  for (const { f, sec, ic } of kurallar()) {
    if (YUVARLAK.test(sec)) continue; const boy = /(?<![-\w])height\s*:\s*(\d+)(px|%)/.exec(ic), cizgi = boy && (boy[2] === '%' || +boy[1] <= 10);
    for (const r of ic.matchAll(/border(?:-[a-z]+)*-radius\s*:\s*([^;}]+)/g)) { if (cizgi && /9{2,}px|50%/.test(r[1])) continue; if (/%|\d{3,}px/.test(r[1]) || [...r[1].matchAll(/([\d.]+)px/g)].some((x) => +x[1] > 4)) kotu.push(`${f}: ${sec.slice(-70)} → ${r[1]}`); }
  }
  assert.deepEqual(kotu, []);
  for (const [, ad, v] of oku('style.css').matchAll(/--(rb|rt|rp|rbs|hgR|hgRL):([^;}]+)/g)) assert.equal(v, '4px', '--' + ad);
});

test('kutularda görünür kenar çizgisi yok; üzerine gelince, odakta ve yüksek karşıtlıkta görünür', () => {
  const kotu = []; for (const { f, sec, ic } of kurallar()) if (/(?<![-\w])border:1px solid var\(--(?:line|pkL|pu-ln|spBd|spLn)\)/.test(ic) && !/\.mdTbl|\.pdfPg|::before|::after/.test(sec)) kotu.push(`${f}: ${sec.slice(-70)}`);
  assert.deepEqual(kotu, []); const s = oku('style.css');
  assert.match(s, /--bl:transparent/); assert.match(s, /:hover\{--bl:var\(--ac\)\}/); assert.match(s, /:focus-visible\{--bl:var\(--ac\)\}/); assert.match(s, /prefers-contrast[^{]*\{[\s\S]{0,400}--bl:rgba/);
});
