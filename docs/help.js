/* Tek yardım: "yardım", "komutlar", "?" ya da + → Neler yapabilirim?
   Sohbete bir kart düşer: konu seçilir, örneğe dokununca yazı kutusuna gelir (gönderilmez). Modele gitmez.
   Örneklerin hepsi gerçekten tanınan cümlelerdir (tests/help.test.mjs her birini dener). */

/** [kimlik, ad, örnekler, kısa açıklama] */
export const HELP = [
  { id: 'defter', name: 'Defter', ex: ['Biyoloji defterini aç', 'Tarih adında defter oluştur', 'defterlerimi göster', 'defterin adını Fizik yap', 'defteri sabitle', 'defteri sil'],
    note: 'Bir deftere bağlı olmayan soruların yeri “Genel sohbet”: ana sayfadaki düğmesiyle açılır. Defter silmeden önce hep sorarım.' },
  { id: 'kaynak', name: 'Kaynak', ex: ['kaynak ekle', 'kaynaklarım', 'yalnız Hücre kaynağını kullan', 'tüm kaynakları seç', 'kaynaklarda mitokondri ara', '2. kaynağı kaldır'],
    note: 'Dosyayı + → Dosya ekle ile de ekleyebilirsin (PDF, Word, metin, görsel, ses). “Dosya” da diyebilirsin: “dosyalarımı göster”, “son dosyayı sil”.' },
  { id: 'uret', name: 'Hazırla', ex: ['quiz hazırla', 'bilgi kartları yap', 'kaynaklardan özet çıkar', 'zihin haritası çıkar', 'sesli özet hazırla', 'çalışma rehberi hazırla', 'bir kedi resmi çiz', 'son cevabı seslendir'],
    note: 'Bu işleri ajanlar yapar; başlamadan önce sana sorarlar.' },
  { id: 'not', name: 'Not ve liste', ex: ['not al: sınav cuma günü', 'son cevabı notlara kaydet', 'notlarımı göster', 'ödevi yapılacaklara ekle', 'yapılacaklar', '2. madde bitti', 'sınav için plan yap'],
    note: '' },
  { id: 'sohbet', name: 'Sohbet', ex: ['yeni sohbet', 'sohbetlerim', 'Fizik sohbetini aç', 'bu sohbetin adını Fizik yap', 'sohbetlerde sınav ara', 'bu sohbeti sil', 'sohbeti indir', 'sohbeti sıkıştır'],
    note: 'Silinen sohbet “geri al” ile döner. Sıkıştırınca mesajlar silinmez; model kısa bir özetle devam eder.' },
  { id: 'cevap', name: 'Cevap ve ses', ex: ['yeniden üret', 'son cevabı kopyala', 'cevabı sesli oku', 'sesli konuşalım', 'son mesajı sabitle', 'sabitlenenler', 'bu sohbette enerji ara', 'son mesajı sil'],
    note: '' },
  { id: 'gorunum', name: 'Görünüm', ex: ['koyu temaya geç', 'yazıları büyüt', 'tema rengini mavi yap', 'tam ekran', 'hangi modeli kullanıyorsun', 'modelleri aç', 'ayarlar'],
    note: '' },
  { id: 'hatirlat', name: 'Hatırlatma', ex: ['5 dakika sonra çayı hatırlat', 'saat kaç', '12 çarpı 7 kaç', 'hatırla: sınavım 12 Ocak’ta', 'neleri hatırlıyorsun'],
    note: '' },
  { id: 'diger', name: 'Diğer', ex: ['geri al', 'ne yaptın', 'defterlerde sınav ara', 'ekranımı izle', 'yedek al', 'cihaz yöneticisi', 'mini ajan oluştur', 'yeni cihaza geç'],
    note: 'Birkaç işi tek cümlede yazabilirsin: “koyu temaya geç ve 10 dakika sonra mola hatırlat”.' },
];
export const HELP_LEAD = 'Sorunu düz yaz ya da yapılacak işi söyle. Örneğe dokununca yazı kutusuna gelir; istediğin gibi değiştirip gönderirsin.';
/** Sesli sohbette okunan kısa karşılık */
export const HELP_SAY = 'Sorunu sorabilir ya da iş yaptırabilirsin. Örneğin: Biyoloji defterini aç, quiz hazırla, not al, beş dakika sonra çayı hatırlat, koyu temaya geç. Bütün örnekler sohbette yazıyor.';

/** Aynı içerik düz metin olarak: sohbet indirilince, aranınca ve kart çizilemeyince bu okunur. */
export function helpText() {
  return `**Neler yapabilirim?** ${HELP_LEAD}\n\n${HELP.map((g) => `**${g.name}:** ${g.ex.map((x) => `“${x}”`).join(' · ')}${g.note ? `\n_${g.note}_` : ''}`).join('\n\n')}`;
}

let last = HELP[0].id; /* son bakılan konu: sohbet yeniden çizilince kart başa dönmez */
/** Sohbetteki kart. ctx: { el, md, fill(cümle) } */
export function helpNode({ el, md, fill }) {
  const head = el('div', { className: 'hpHead' }); head.innerHTML = md(`**Neler yapabilirim?**\n\n${HELP_LEAD}`);
  const tabs = el('div', { className: 'hpTabs', role: 'group', ariaLabel: 'Konu seç' }), ex = el('div', { className: 'hpEx', role: 'group' });
  const show = (id) => {
    const g = HELP.find((x) => x.id === id) || HELP[0]; last = g.id;
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.id === g.id));
    ex.setAttribute('aria-label', `${g.name}: örnekler`);
    ex.replaceChildren(...g.ex.map((t) => el('button', { type: 'button', className: 'hpBtn', textContent: t, title: 'Yazı kutusuna getir', onclick: (e) => { e.stopPropagation(); fill(t); } })),
      ...(g.note ? [el('span', { className: 'hpNote', textContent: g.note })] : []));
  };
  tabs.append(...HELP.map((g) => { const b = el('button', { type: 'button', className: 'hpTab', textContent: g.name, onclick: (e) => { e.stopPropagation(); show(g.id); } }); b.dataset.id = g.id; return b; }));
  show(last);
  return el('div', { className: 'hpCard' }, head, tabs, ex);
}
