/* Testler için küçük dosyalar: gerçek ZIP (deflate) içinde .xlsx ve elle yazılmış tek sayfalık PDF. */
import zlib from 'node:zlib';

/** { 'yol/ad.xml': metin | bayt } → ZIP */
export function zipOf(files) {
  const body = [], dir = []; let off = 0;
  for (const [name, v] of Object.entries(files)) {
    const n = Buffer.from(name), raw = Buffer.from(v), z = zlib.deflateRawSync(raw), crc = zlib.crc32?.(raw) ?? 0;
    const h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt32LE(crc, 10); h.writeUInt32LE(z.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(n.length, 22);
    body.push(Buffer.from('PK\x03\x04', 'latin1'), h, n, z);
    const d = Buffer.alloc(16); d.writeUInt32LE(off, 12);
    dir.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h.subarray(0, 24), Buffer.alloc(2), d.subarray(2), n);
    off += 30 + n.length + z.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22), k = Object.keys(files).length;
  end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(k, 8); end.writeUInt16LE(k, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...body, cd, end]);
}
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', OFF = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const colName = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
/** Hücre biçimleri (s): 1 = yerleşik tarih (14), 2 = özel tarih, 3 = saat, 4 = tarih + saat, 5 = para birimi yazılı sayı */
const STYLES = '<styleSheet xmlns="' + NS + '"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy;@"/><numFmt numFmtId="165" formatCode="d\\ mmmm\\ yyyy\\ hh:mm"/><numFmt numFmtId="166" formatCode="#,##0.00\\ &quot;USD&quot;;[Red]\\-#,##0.00"/></numFmts>'
  + '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="14" fontId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0"/><xf numFmtId="14" fontId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0"><alignment horizontal="left"/></xf><xf numFmtId="20" fontId="0"/><xf numFmtId="165" fontId="0"/><xf numFmtId="166" fontId="0"/></cellXfs></styleSheet>';
/** sheets: [{ name, rows: [[hücre…]] }] · hücre: metin | sayı | null (boş) | { n: sayı, s: biçim } | { xml: '<c …>' }. Dosya adları sayfa sırasının tersinedir (sıra workbook.xml'den okunmalı). */
export function xlsxOf(sheets, { date1904 = false } = {}) {
  const N = sheets.length, shared = [], idx = new Map(), str = (t) => { if (!idx.has(t)) { idx.set(t, shared.length); shared.push(`<si><t xml:space="preserve">${esc(t)}</t></si>`); } return idx.get(t); };
  const cell = (c, r, i) => { const at = colName(i) + (r + 1);
    return c == null ? '' : c.xml ? c.xml : typeof c === 'number' ? `<c r="${at}"><v>${c}</v></c>` : typeof c === 'string' ? `<c r="${at}" t="s"><v>${str(c)}</v></c>` : `<c r="${at}" s="${c.s}"><v>${c.n}</v></c>`; };
  const files = {};
  sheets.forEach((s, k) => { files[`xl/worksheets/sheet${N - k}.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="${NS}"><sheetData>${s.rows.map((row, r) => (row.length ? `<row r="${r + 1}" spans="1:${row.length}">${row.map((c, i) => cell(c, r, i)).join('')}</row>` : '')).join('')}</sheetData></worksheet>`; });
  return zipOf({
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>${[['workbook', 'sheet.main'], ['styles', 'styles'], ['sharedStrings', 'sharedStrings'], ...sheets.map((_, k) => [`worksheets/sheet${N - k}`, 'worksheet'])].map(([f, t]) => `<Override PartName="/xl/${f}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${REL}"><Relationship Id="rId1" Type="${OFF}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${NS}" xmlns:r="${OFF}">${date1904 ? '<workbookPr date1904="1"/>' : '<workbookPr/>'}<sheets>${sheets.map((s, k) => `<sheet name="${esc(s.name)}" sheetId="${k + 1}" r:id="rId${k + 7}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${REL}">${sheets.map((s, k) => `<Relationship Id="rId${k + 7}" Type="${OFF}/worksheet" Target="${k % 2 ? '/xl/' : ''}worksheets/sheet${N - k}.xml"/>`).join('')}<Relationship Id="rId1" Type="${OFF}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${OFF}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/styles.xml': STYLES, 'xl/sharedStrings.xml': `<sst xmlns="${NS}" count="${shared.length}" uniqueCount="${shared.length}">${shared.join('')}</sst>`, ...files,
  });
}
/** Tek sayfalık PDF. text boşsa "taranmış" (yazısız) sayfa; locked: parola ister. */
export function pdfOf(text = '', { locked = false } = {}) {
  const draw = text ? `BT /F1 14 Tf 60 700 Td (${text.replace(/[()\\]/g, '\\$&')}) Tj ET` : '0.5 g 60 60 400 600 re f';
  const obj = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  if (locked) obj.push(`<< /Filter /Standard /V 1 /R 2 /P -44 /O <${'5a'.repeat(32)}> /U <${'a5'.repeat(32)}> >>`);
  let s = '%PDF-1.4\n'; const at = obj.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), x = s.length;
  s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R${locked ? ` /Encrypt 6 0 R /ID [<${'11'.repeat(16)}> <${'11'.repeat(16)}>]` : ''} >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(s, 'latin1');
}
/** Türkçe metin → Windows-1254 baytları */
export const win1254 = (s) => Buffer.from([...s].map((c) => ({ ğ: 0xf0, ı: 0xfd, ş: 0xfe, Ğ: 0xd0, İ: 0xdd, Ş: 0xde }[c] ?? c.charCodeAt(0))));
