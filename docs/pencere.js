/* pencere.js — <dialog> pencerelerinin ortak davranışı. Yüklenirken sayfaya dokunmaz (Node testleri de içe aktarır). */
/** Pencerenin dışına (karartmaya) tıklayınca kapatır. İçeride basıp dışarıda bırakmak (yazı seçerken) kapatmaz: tarayıcı o tıklamayı da pencereye yollar. Tam ekranken (sheet.js) dışı yoktur. */
export function outsideClose(d, close, isOut = (t) => t === d) {
  let down = null;
  d.addEventListener('pointerdown', (e) => { down = e.target; }, true);
  d.addEventListener('click', (e) => { if (e.target === down && isOut(e.target) && !d.classList.contains('tam')) close(); });
}
