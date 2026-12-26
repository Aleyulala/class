/* Sohbette mesajlar yazı kutusunun ve alt menünün arkasından kayar (görünümü pano.css, "DEFTER VE SOHBET").
   Kutunun boyu değiştiği için (uzun yazı, ek, yanıt çubuğu) altta kaplanan pay burada ölçülür ve --gx-kutu olarak yazılır. */
const $ = (s, r = document) => r.querySelector(s);
const pay = () => {
  const p = $('#cols>#panelChat'), m = $('#msgs'); if (!p || !p.offsetHeight) return;
  let v = 0;
  if (getComputedStyle(p).getPropertyValue('--gx-bin').trim() === '1') {
    const b = p.getBoundingClientRect(), z = b.height / p.offsetHeight || 1; /* z: iri yazı ayarındaki büyütme */
    const ust = [...p.querySelectorAll(':scope>:is(#composer,#replyBar,#attList,.vcBar)')].map((e) => e.getBoundingClientRect()).filter((r) => r.height).map((r) => r.top);
    if (ust.length) v = Math.max(0, Math.round((b.bottom - Math.min(...ust)) / z));
  }
  if (p.dataset.kutu === String(v)) return;
  const sonda = m && m.scrollHeight - m.scrollTop - m.clientHeight < 4; p.dataset.kutu = v; p.style.setProperty('--gx-kutu', v + 'px');
  if (sonda) m.scrollTop = m.scrollHeight; /* sondaki okur yine sonda kalır */
};
const kur = () => {
  const p = $('#cols>#panelChat'); if (!p) return;
  const g = new ResizeObserver(pay); for (const s of ['#composer', '#replyBar', '#attList']) if ($(s)) g.observe($(s)); g.observe(p);
  new MutationObserver(pay).observe(p, { childList: true, attributes: true, attributeFilter: ['class', 'data-pane'] });
  addEventListener('resize', pay); document.addEventListener('class-gen', () => requestAnimationFrame(pay)); pay();
};
/* Ana sayfa en üstteyken üst çubuk saydamdır (bandın ışığı görünür); 40 piksel kayınca camı belirir. İşaret yalnız eşik geçilince yazılır */
const ust = () => {
  const h = $('#home'), t = $('#top'); if (!h || !t) return;
  const bak = () => { const u = h.scrollTop <= 40; if (u !== t.hasAttribute('data-ust')) t.toggleAttribute('data-ust', u); };
  h.addEventListener('scroll', bak, { passive: true }); new MutationObserver(bak).observe(h, { attributes: true, attributeFilter: ['hidden'] }); bak();
};
ust();
if (window.defterApp) kur(); else document.addEventListener('defter-ready', kur, { once: true });
