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

const SINIR = { metin: 2000, ad: 40, oda: 160, liste: 200, son: 100, ozet: 300, okuma: 8, kisiDakika: 8, odaDakika: 60, hepsiDakika: 120, sifreDakika: 20 };

function doGet(e) {
  return cevap_(() => {
    const p = (e && e.parameter) || {}; if (p.is === 'dene') return { ad: 'Plus Sohbet', surum: 1, tablo: dene_() };
    if (p.is === 'sayi') return { sayi: sayi_(oda_(p.site)) };
    if (p.is === 'son') return { son: son_(oda_(p.site)) };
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
  const t = SpreadsheetApp.create('Plus Sohbet mesajları', 1000, 6), s = t.getSheets()[0]; PropertiesService.getScriptProperties().setProperty('TABLO', t.getId());
  s.setName('mesajlar'); s.appendRow(['Zaman', 'Oda', 'Gizle', 'veri (silme)', 'Ad', 'Mesaj']); s.setFrozenRows(1); s.hideColumns(4); return s; /* gizli sütun ortada: görünen sütunlar seçilip sıralanınca o da satırıyla birlikte taşınır */
}
/** Tablo tümden kaybolduysa: düzenleyicide bu işlevi seçip Çalıştır'a bas; ilk mesajda yeni tablo açılır. */
function yeniTablo() { PropertiesService.getScriptProperties().deleteProperty('TABLO'); CacheService.getScriptCache().removeAll(['tablo', 'dene']); }
/* Kurulum sayfasındaki "Dene": tablo açılıyor ve yazılabiliyor mu (yoksa oluşturur). İlk hücreye kendi değeri geri yazılır, tablo değişmez */
function dene_() {
  const C = CacheService.getScriptCache(); if (C.get('dene')) return true; const L = LockService.getScriptLock(); if (!L.tryLock(10000)) return false;
  try { const h = sayfa_().getRange(1, 1, 1, 1); h.setValue(h.getValues()[0][0]); SpreadsheetApp.flush(); C.put('dene', '1', 60); return true; } catch (x) { console.error(x && x.stack || x); return false; } finally { L.releaseLock(); }
}
/* Bir odanın son satırları, gizliler dahil, eskiden yeniye. Tablo uzasa da, elle sıralansa da doğru: önce yalnız Zaman, Oda ve Gizle sütunları, sonra o satırlar okunur */
function odadakiler_(s, oda) {
  const n = s.getLastRow(), o = duz_(oda); if (!n) return [];
  const t = s.getRange(1, 1, n, 3).getValues().map((r, i) => [Number(r[0]) || 0, duz_(r[1]), i + 1, gizli_(r[2])]).filter((x) => x[1] === o).sort((a, b) => a[0] - b[0]);
  /* gizlenenler görünenlerin yerini kaplamaz: yüzlerce mesaj gizlense de eski yorumlar panelde kalır. Son gizliler de okunur: "yeniden dene" onları tanır */
  const son = (l) => l.slice(-2 * SINIR.liste), yer = [...new Set(son(t).concat(son(t.filter((x) => !x[3]))).map((x) => x[2]))].sort((a, b) => a - b);
  return kayitlar_(s, yer).filter((v) => v.oda === oda);
}
/* Satır numaraları (küçükten büyüğe) verilen kayıtlar, eskiden yeniye. Her okuma zaman alır: satırlar en çok 8 parçada okunur, yalnız büyük boşluklar atlanır */
function kayitlar_(s, yer) {
  const bol = yer.slice(1).map((y, i) => [y - yer[i], y]).filter((x) => x[0] > 500).sort((a, b) => b[0] - a[0]).slice(0, SINIR.okuma - 1).map((x) => x[1]), k = [];
  yer.forEach((y) => { if (k.length && bol.indexOf(y) < 0) k[k.length - 1][1] = y; else k.push([y, y]); });
  const l = []; k.forEach((x) => s.getRange(x[0], 3, x[1] - x[0] + 1, 2).getValues().forEach((r, i) => {
    let v; try { v = JSON.parse(r[1]); } catch (h) { return; } if (!v || !v.oda) return; v.satir = x[0] + i; v.gizli = gizli_(r[0]); l.push(v);
  })); return l.sort((a, b) => a.z - b.z);
}
const gizli_ = (x) => x !== false && String(x).trim() !== ''; /* false: işaretsiz onay kutusu */
const duz_ = (x) => String(x).replace(/^'+/, ''); /* metin işareti ( ' ) hücrede kalmış olsa da oda bulunur; asıl denetim kayıttaki ad */
const disa_ = (v) => ({ id: v.id, z: v.z, ad: v.ad, metin: v.metin, ust: v.ust || '', no: v.no, sahip: v.sahip === true });
function sahip_(b) { /* yanlış şifre sayılır; sınır dolunca o dakika doğrusu da beklemeli, yoksa deneme-yanılma sürer */
  if (!SAHIP_SIFRE || !b.sifre) return false; const C = CacheService.getScriptCache(); if (Number(C.get(dakika_('s')) || 0) >= SINIR.sifreDakika) throw hata_('yavas');
  if (String(b.sifre) === SAHIP_SIFRE) return true; say_(C, 's', SINIR.sifreDakika, 'yavas'); return false;
}

/* Liste kısa süre önbellekte durur ve odanın damgasını taşır. Damga her yazmada değişir: mesaj yazılırken okunmuş eski liste bir daha kullanılmaz */
function liste_(oda) {
  const C = CacheService.getScriptCache(), k = 'l:' + ozet_(oda), damga = C.get('y:' + ozet_(oda)) || '', eski = JSON.parse(C.get(k) || 'null'); if (eski && eski[0] === damga) return eski[1];
  const m = tabloNo_() ? odadakiler_(sayfa_(), oda).filter((v) => !v.gizli).slice(-SINIR.liste).map(disa_) : [];
  const l = { iz: ozet_(JSON.stringify(m)), mesajlar: m }; try { C.put(k, JSON.stringify([damga, l]), 25); } catch (x) { /* uzun sohbet önbelleğe sığmaz, tablo okunur */ }
  return l;
}
/* Yazı kartlarındaki yorum sayıları: bir sitenin yazıları tek istekte ({ '/2026/12/yazi.html': 3 }), en yeni 400'ü. İki dakika önbellekte durur, tablo her ziyarette okunmaz */
function sayi_(site) {
  const C = CacheService.getScriptCache(), k = 'n:' + ozet_(site), eski = C.get(k); if (eski) return JSON.parse(eski); const say = new Map(), on = site.replace(/\/+$/, '') + '/';
  if (tabloNo_()) { const s = sayfa_(), n = s.getLastRow(); if (n) s.getRange(1, 1, n, 3).getValues().forEach((r) => { const o = duz_(r[1]); if (o.indexOf(on) !== 0 || gizli_(r[2])) return; const y = o.slice(on.length - 1), a = say.get(y) || 0; say.delete(y); say.set(y, a + 1); }); }
  const l = Object.fromEntries([...say].slice(-400)); try { C.put(k, JSON.stringify(l), 120); } catch (x) { /* önbelleğe sığmadı: tablo yeniden okunur */ } return l;
}
/* "Son yorumlar": bir sitenin bütün yazılarındaki son 100 yorum, Genel dahil; uzun yazıların başı. Bir dakika önbellekte durur */
function son_(site) {
  const C = CacheService.getScriptCache(), k = 's:' + ozet_(site), eski = C.get(k); if (eski) return JSON.parse(eski); const on = site.replace(/\/+$/, '') + '/', bu = (o) => o === 'genel' || o.indexOf(on) === 0; let l = [];
  if (tabloNo_()) { const s = sayfa_(), n = s.getLastRow(); if (n) {
    const t = s.getRange(1, 1, n, 3).getValues().map((r, i) => [Number(r[0]) || 0, i + 1, bu(duz_(r[1])) && !gizli_(r[2])]).filter((x) => x[2]).sort((a, b) => a[0] - b[0]).slice(-SINIR.son);
    l = kayitlar_(s, t.map((x) => x[1]).sort((a, b) => a - b)).filter((v) => !v.gizli && bu(v.oda)).slice(-SINIR.son).map((v) => Object.assign(disa_(v), { oda: v.oda, metin: temiz_(v.metin, SINIR.ozet) }));
  } }
  try { C.put(k, JSON.stringify(l), 60); } catch (x) { /* önbelleğe sığmadı: tablo yeniden okunur */ } return l;
}
const degisti_ = (C, oda) => C.put('y:' + ozet_(oda), Utilities.getUuid(), 21600);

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
    if (b.ust && (l.some((x) => x.id === b.ust) || /^b\d{1,24}$/.test(b.ust))) v.ust = String(b.ust); /* b…: Blogger'ın eski yorumuna yanıt; o yorum tabloda değil, blogda durur */
    s.appendRow([new Date(v.z), "'" + oda, '', JSON.stringify(v), "'" + ad, "'" + metin]); SpreadsheetApp.flush(); degisti_(C, oda); return disa_(v);
  } finally { L.releaseLock(); }
}
function sil_(b) {
  const oda = oda_(b.oda), C = CacheService.getScriptCache(), L = LockService.getScriptLock(); if (!L.tryLock(10000)) throw hata_('mesgul');
  try {
    say_(C, 'h', SINIR.hepsiDakika, 'yogun'); if (!tabloNo_()) return {}; const s = sayfa_(), v = odadakiler_(s, oda).filter((x) => x.id === b.id)[0]; if (!v || v.gizli) return {};
    const benim = v.iz === ozet_(String(b.kim || '')); if (!benim && !sahip_(b)) throw hata_('izin');
    s.getRange(v.satir, 3).setValue(benim ? 'yazan sildi' : 'site sahibi sildi'); SpreadsheetApp.flush(); degisti_(C, oda); return {};
  } finally { L.releaseLock(); }
}

function oda_(o) { const x = String(o || '').trim(); if (!x || x.length > SINIR.oda || /[\u0000-\u001f]/.test(x)) throw hata_('oda'); return x; }
function temiz_(s, en) { return String(s == null ? '' : s).normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, en).replace(/\p{Cs}/gu, ''); /* sınıra denk gelip yarım kalan emoji atılır */ }
function sade_(s) { return String(s).toLocaleLowerCase('tr').normalize('NFKD').replace(/[^a-z0-9ı]/g, '').replace(/ı/g, 'i'); }
function ozet_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 32); }
const dakika_ = (k) => k + ':' + Math.floor(Date.now() / 60000);
function say_(C, k, en, kod) { const d = dakika_(k), n = Number(C.get(d) || 0) + 1; if (n > en) throw hata_(kod); C.put(d, String(n), 120); }
