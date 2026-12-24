/* Plus Sohbet — mesaj yeri. Panelden yazılanlar senin Google Drive'ındaki "Plus Sohbet mesajları" tablosunda durur.

   Kurulum (bir kez):
   1. script.google.com → Yeni proje → içindekini sil, bu metnin tamamını yapıştır → Kaydet
   2. Dağıt → Yeni dağıtım → Tür: Web uygulaması → Yürüten: Ben → Erişimi olan: Herkes → Dağıt → izin ver
   3. Çıkan …/exec adresini kopyala

   Mesaj gizlemek: tabloda o satırın "Gizle" sütununa x yaz (ya da satırı sil); en geç bir dakikada panelden kalkar.
   Aşağıya şifre yazarsan herkesin mesajını panelin içinden de silebilirsin. */

const SAHIP_ADI = 'Ali';   // aşağıya şifre yazarsan bu adı senden başkası kullanamaz
const SAHIP_SIFRE = '';    // örnek: 'mavi-kedi-42' → panelde adını  Ali#mavi-kedi-42  diye yazınca adının yanında "Yazar" çıkar

const SINIR = { metin: 2000, ad: 40, oda: 160, liste: 200, tara: 5000, kisiDakika: 8, odaDakika: 60 };

function doGet(e) { return cevap_(() => { const p = (e && e.parameter) || {}; if (p.is !== 'liste') return { ad: 'Plus Sohbet', surum: 1 }; const l = liste_(oda_(p.oda)); return p.iz === l.iz ? { ayni: true } : l; }); }
function doPost(e) {
  return cevap_(() => {
    let b; try { b = JSON.parse(e.postData.contents); } catch (x) { throw hata_('istek'); }
    if (b && b.is === 'yaz') return { mesaj: yaz_(b) };
    if (b && b.is === 'sil') return sil_(b);
    throw hata_('istek');
  });
}

function cevap_(is) {
  let o; try { o = Object.assign({ tamam: true }, is()); } catch (x) { o = { hata: x.kod || 'sunucu' }; if (!x.kod) console.error(x && x.stack || x); }
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function hata_(kod) { const x = new Error(kod); x.kod = kod; return x; }

/* ---- tablo: okunur sütunlar yalnız bakmak için; asıl kayıt "veri" sütunundaki tek satır metindir (tablo onu tarihe ya da formüle çeviremez) ---- */
function sayfa_() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty('TABLO');
  if (id) { const t = SpreadsheetApp.openById(id); return t.getSheetByName('mesajlar') || t.getSheets()[0]; }
  const t = SpreadsheetApp.create('Plus Sohbet mesajları'), s = t.getSheets()[0]; P.setProperty('TABLO', t.getId());
  s.setName('mesajlar'); s.appendRow(['Zaman', 'Oda', 'Ad', 'Mesaj', 'Gizle', 'veri']); s.setFrozenRows(1); return s;
}
function satirlar_(s) {
  const n = s.getLastRow(); if (n < 2) return []; const ilk = Math.max(2, n - SINIR.tara + 1);
  return s.getRange(ilk, 5, n - ilk + 1, 2).getValues().map((r, i) => { try { const v = JSON.parse(r[1]); v.satir = ilk + i; v.gizli = String(r[0]).trim() !== ''; return v; } catch (x) { return null; } }).filter(Boolean);
}
const disa_ = (v) => ({ id: v.id, z: v.z, ad: v.ad, metin: v.metin, ust: v.ust || '', no: v.no, sahip: v.sahip === true });
const sahip_ = (b) => !!SAHIP_SIFRE && String(b.sifre || '') === SAHIP_SIFRE;

function liste_(oda) {
  const C = CacheService.getScriptCache(), k = 'l:' + ozet_(oda), eski = C.get(k); if (eski) return JSON.parse(eski);
  const m = PropertiesService.getScriptProperties().getProperty('TABLO') ? satirlar_(sayfa_()).filter((v) => v.oda === oda && !v.gizli).slice(-SINIR.liste).map(disa_) : [];
  const l = { iz: ozet_(JSON.stringify(m)), mesajlar: m }; try { C.put(k, JSON.stringify(l), 25); } catch (x) { /* uzun sohbet önbelleğe sığmaz, tablo okunur */ }
  return l;
}

function yaz_(b) {
  const oda = oda_(b.oda), ad = temiz_(b.ad, SINIR.ad).replace(/\s+/g, ' '), metin = temiz_(b.metin, SINIR.metin), no = String(b.no || ''), kim = String(b.kim || '');
  if (!/^[0-9a-f]{32}$/.test(no) || !/^[0-9a-f]{32}$/.test(kim)) throw hata_('istek');
  if (!metin) throw hata_('bos'); if (!ad) throw hata_('ad');
  const sahip = sahip_(b); if (SAHIP_SIFRE && !sahip && sade_(ad) === sade_(SAHIP_ADI)) throw hata_('korunan');
  const iz = ozet_(kim), C = CacheService.getScriptCache(), L = LockService.getScriptLock(); if (!L.tryLock(10000)) throw hata_('mesgul');
  try {
    const s = sayfa_(), hepsi = satirlar_(s), ayni = hepsi.filter((v) => v.no === no && v.iz === iz)[0]; if (ayni) return disa_(ayni); /* "yeniden dene": aynı mesaj iki kez yazılmaz */
    if (!sahip) say_(C, 'k:' + iz, SINIR.kisiDakika, 'yavas'); say_(C, 'o:' + ozet_(oda), SINIR.odaDakika, 'yogun');
    const v = { id: Utilities.getUuid().replace(/-/g, ''), z: Date.now(), oda: oda, ad: ad, metin: metin, ust: '', no: no, iz: iz }; if (sahip) v.sahip = true;
    if (b.ust && hepsi.some((x) => x.id === b.ust && x.oda === oda)) v.ust = b.ust;
    s.appendRow([new Date(v.z), "'" + oda, "'" + ad, "'" + metin, '', JSON.stringify(v)]); SpreadsheetApp.flush(); C.remove('l:' + ozet_(oda)); return disa_(v);
  } finally { L.releaseLock(); }
}
function sil_(b) {
  const L = LockService.getScriptLock(); if (!L.tryLock(10000)) throw hata_('mesgul');
  try {
    const s = sayfa_(), v = satirlar_(s).filter((x) => x.id === b.id)[0]; if (!v) return {};
    const benim = v.iz === ozet_(String(b.kim || '')); if (!benim && !sahip_(b)) throw hata_('izin');
    s.getRange(v.satir, 5).setValue(benim ? 'yazan sildi' : 'site sahibi sildi'); SpreadsheetApp.flush(); CacheService.getScriptCache().remove('l:' + ozet_(v.oda)); return {};
  } finally { L.releaseLock(); }
}

function oda_(o) { const x = String(o || '').trim(); if (!x || x.length > SINIR.oda || /[\u0000-\u001f]/.test(x)) throw hata_('oda'); return x; }
function temiz_(s, en) { return String(s == null ? '' : s).normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, en); }
function sade_(s) { return String(s).toLocaleLowerCase('tr').normalize('NFKD').replace(/[^a-z0-9ı]/g, '').replace(/ı/g, 'i'); }
function ozet_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 32); }
function say_(C, k, en, kod) { const d = k + ':' + Math.floor(Date.now() / 60000), n = Number(C.get(d) || 0) + 1; if (n > en) throw hata_(kod); C.put(d, String(n), 120); }
