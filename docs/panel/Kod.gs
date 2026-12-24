/* Plus Sohbet — mesaj yeri. Panelden yazılanlar senin Google Drive'ındaki "Plus Sohbet mesajları" tablosunda durur.

   Kurulum (bir kez):
   1. script.google.com → Yeni proje → içindekini sil, bu metnin tamamını yapıştır → Kaydet
   2. Dağıt → Yeni dağıtım → "Tür seçin" yanındaki dişli → Web uygulaması
      Yürüten (Execute as): Ben · Erişimi olan (Who has access): Herkes → Dağıt → izin ver
   3. Çıkan …/exec adresini kopyala

   Mesaj gizlemek: tabloda o satırın "Gizle" sütununa x yaz (ya da satırı sil); en geç bir dakikada panelden kalkar.
   Tablodaki yazıyı düzeltmek paneli değiştirmez: panel, gizli "veri" sütununu okur. O sütunu silme.
   Aşağıya şifre yazarsan herkesin mesajını panelin içinden de silebilirsin.

   Bu kodda sonradan bir şey değiştirirsen (şifre dahil): Kaydet → Dağıt → Dağıtımları yönet → kalem → Sürüm: Yeni sürüm → Dağıt.
   Yalnız kaydetmek yetmez. "Yeni dağıtım" deme: adres değişir, siteler eski adreste kalır.
   Tablo silindiyse: Drive çöp kutusundan geri al. Orada da yoksa yukarıdaki listeden yeniTablo'yu seçip Çalıştır'a bas. */

const SAHIP_ADI = 'Ali';   // aşağıya şifre yazarsan bu adı senden başkası kullanamaz
const SAHIP_SIFRE = '';    // en az 10 harf, örnek: 'mavi-kedi-42' → panelde adını  Ali#mavi-kedi-42  diye yazınca adının yanında "Yazar" çıkar

const SINIR = { metin: 2000, ad: 40, oda: 160, liste: 200, okuma: 8, kisiDakika: 8, odaDakika: 60, hepsiDakika: 120, sifreDakika: 20 };

function doGet(e) {
  return cevap_(() => {
    const p = (e && e.parameter) || {}; if (p.is === 'dene') return { ad: 'Plus Sohbet', surum: 1, tablo: dene_() };
    if (p.is !== 'liste') return { ad: 'Plus Sohbet', surum: 1 }; const l = liste_(oda_(p.oda)); return p.iz === l.iz ? { ayni: true } : l;
  });
}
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
function tabloNo_() { /* özellik okumanın günlük sınırı var: numara önbellekte durur */
  const C = CacheService.getScriptCache(); let id = C.get('tablo'); if (!id && (id = PropertiesService.getScriptProperties().getProperty('TABLO'))) C.put('tablo', id, 21600); return id;
}
function sayfa_() {
  const id = tabloNo_(); if (id) { const t = SpreadsheetApp.openById(id); return t.getSheetByName('mesajlar') || t.getSheets()[0]; }
  const t = SpreadsheetApp.create('Plus Sohbet mesajları'), s = t.getSheets()[0]; PropertiesService.getScriptProperties().setProperty('TABLO', t.getId());
  s.setName('mesajlar'); s.appendRow(['Zaman', 'Oda', 'Ad', 'Mesaj', 'Gizle', 'veri (silme)']); s.setFrozenRows(1); s.hideColumns(6); return s;
}
/** Tablo tümden kaybolduysa: düzenleyicide bu işlevi seçip Çalıştır'a bas; ilk mesajda yeni tablo açılır. */
function yeniTablo() { PropertiesService.getScriptProperties().deleteProperty('TABLO'); CacheService.getScriptCache().remove('tablo'); }
/* Kurulum sayfasındaki "Dene": tablo gerçekten açılıyor mu (yoksa oluşturur) */
function dene_() { const L = LockService.getScriptLock(); if (!L.tryLock(10000)) return false; try { sayfa_().getLastRow(); return true; } catch (x) { console.error(x && x.stack || x); return false; } finally { L.releaseLock(); } }
/* Bir odanın son satırları, gizliler dahil, eskiden yeniye. Tablo uzasa da, elle sıralansa da doğru: önce yalnız Zaman ve Oda sütunları, sonra o satırlar okunur */
function odadakiler_(s, oda) {
  const n = s.getLastRow(); if (!n) return [];
  const yer = s.getRange(1, 1, n, 2).getValues().map((r, i) => [Number(r[0]) || 0, String(r[1]), i + 1]).filter((x) => x[1] === oda).sort((a, b) => a[0] - b[0]).slice(-2 * SINIR.liste).map((x) => x[2]).sort((a, b) => a - b);
  let ara = 50, k; do { k = []; yer.forEach((y) => { const son = k[k.length - 1]; if (son && y - son[1] <= ara) son[1] = y; else k.push([y, y]); }); ara *= 4; } while (k.length > SINIR.okuma); /* her okuma zaman alır: satırlar dağınıksa aradakiler de okunur */
  const l = []; k.forEach((x) => s.getRange(x[0], 5, x[1] - x[0] + 1, 2).getValues().forEach((r, i) => {
    let v; try { v = JSON.parse(r[1]); } catch (h) { return; } if (!v || v.oda !== oda) return; v.satir = x[0] + i; v.gizli = r[0] !== false && String(r[0]).trim() !== ''; l.push(v); /* false: işaretsiz onay kutusu */
  })); return l.sort((a, b) => a.z - b.z);
}
const disa_ = (v) => ({ id: v.id, z: v.z, ad: v.ad, metin: v.metin, ust: v.ust || '', no: v.no, sahip: v.sahip === true });
function sahip_(b) { /* yanlış şifre sayılır; sınır dolunca o dakika doğrusu da beklemeli, yoksa deneme-yanılma sürer */
  if (!SAHIP_SIFRE || !b.sifre) return false; const C = CacheService.getScriptCache(); if (Number(C.get(dakika_('s')) || 0) >= SINIR.sifreDakika) throw hata_('yavas');
  if (String(b.sifre) === SAHIP_SIFRE) return true; say_(C, 's', SINIR.sifreDakika, 'yavas'); return false;
}

function liste_(oda) {
  const C = CacheService.getScriptCache(), k = 'l:' + ozet_(oda), eski = C.get(k); if (eski) return JSON.parse(eski);
  const m = tabloNo_() ? odadakiler_(sayfa_(), oda).filter((v) => !v.gizli).slice(-SINIR.liste).map(disa_) : [];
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
    if (!sahip) say_(C, 'k:' + iz, SINIR.kisiDakika, 'yavas'); say_(C, 'o:' + ozet_(oda), SINIR.odaDakika, 'yogun'); say_(C, 'h', SINIR.hepsiDakika, 'yogun');
    const s = sayfa_(), l = odadakiler_(s, oda), ayni = l.filter((v) => v.no === no && v.iz === iz)[0]; if (ayni) return disa_(ayni); /* "yeniden dene": aynı mesaj, sonradan gizlenmiş bile olsa, iki kez yazılmaz */
    const v = { id: Utilities.getUuid().replace(/-/g, ''), z: Date.now(), oda: oda, ad: ad, metin: metin, ust: '', no: no, iz: iz }; if (sahip) v.sahip = true;
    if (b.ust && l.some((x) => x.id === b.ust)) v.ust = String(b.ust);
    s.appendRow([new Date(v.z), "'" + oda, "'" + ad, "'" + metin, '', JSON.stringify(v)]); SpreadsheetApp.flush(); C.remove('l:' + ozet_(oda)); return disa_(v);
  } finally { L.releaseLock(); }
}
function sil_(b) {
  const oda = oda_(b.oda), C = CacheService.getScriptCache(), L = LockService.getScriptLock(); if (!L.tryLock(10000)) throw hata_('mesgul');
  try {
    say_(C, 'h', SINIR.hepsiDakika, 'yogun'); if (!tabloNo_()) return {}; const s = sayfa_(), v = odadakiler_(s, oda).filter((x) => x.id === b.id)[0]; if (!v || v.gizli) return {};
    const benim = v.iz === ozet_(String(b.kim || '')); if (!benim && !sahip_(b)) throw hata_('izin');
    s.getRange(v.satir, 5).setValue(benim ? 'yazan sildi' : 'site sahibi sildi'); SpreadsheetApp.flush(); C.remove('l:' + ozet_(oda)); return {};
  } finally { L.releaseLock(); }
}

function oda_(o) { const x = String(o || '').trim(); if (!x || x.length > SINIR.oda || /[\u0000-\u001f]/.test(x)) throw hata_('oda'); return x; }
function temiz_(s, en) { return String(s == null ? '' : s).normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, en); }
function sade_(s) { return String(s).toLocaleLowerCase('tr').normalize('NFKD').replace(/[^a-z0-9ı]/g, '').replace(/ı/g, 'i'); }
function ozet_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 32); }
const dakika_ = (k) => k + ':' + Math.floor(Date.now() / 60000);
function say_(C, k, en, kod) { const d = dakika_(k), n = Number(C.get(d) || 0) + 1; if (n > en) throw hata_(kod); C.put(d, String(n), 120); }
