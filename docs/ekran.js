/* ekran.js — ekran türü tek yerden sorulur.
   Telefon düzeni: 900 px ve altı, ya da yan çevrilmiş telefon (dokunmatik ve kısa; genişliği 932 px'i bulabilir, önceden bilgisayar düzenine düşüyordu).
   En az genişlik: dik telefonda klavye açılınca yükseklik düşer, yan çevrilmiş sanılmasın. style.css ve plusui.css aynı koşulu kullanır (tests/stil.test.mjs). */
export const LAND_Q = '(pointer:coarse) and (max-height:500px) and (min-width:560px)';
export const PHONE_Q = '(max-width:900px),' + LAND_Q;
const L = matchMedia(LAND_Q), P = matchMedia(PHONE_Q);
/** Telefon yan çevrilmiş: menü solda, çubuklar ince. */
export const land = () => L.matches;
/** Telefon düzeni (alttan sayfalar, alt ya da sol menü). */
export const phone = () => P.matches;
/** Bilgisayar düzeni (sol ray, yan yana sütunlar). */
export const wide = () => !P.matches;
