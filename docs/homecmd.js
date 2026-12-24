/* Sohbet kutusu ana sayfadayken yazılan komut nerede yapılır? (saf; Node'da sınanır)
   here : deftere bağlı değil → olduğu yerde yapılır; yazılacak bir cevabı varsa "Genel sohbet" açılır ve orada görünür
   ask  : bir defterin içindeki iş → içinde o iş için bir şey olan tek defter varsa orada, birden çoksa sohbette "Hangi defterde?" diye sorulur
   chat : sohbet ister (soru, üretim, kart, hızlı not, defter silme onayı, ekran izleme…) → "Genel sohbet" defteri */
import { WIPES } from './jarvis.js';

/** Defter açan adımlar: ardındaki adımlar o defterde yapılır ("Biyoloji defterini aç ve notlarımı göster"). */
const INTO = new Set(['nbOpen', 'nbCreate', 'newNb']);
export const HOME_HERE = new Set(['stop', 'help', 'theme', 'time', 'date', 'calc', 'timer', 'timerOff', 'home', 'newNb', 'fullscreen', 'exitFullscreen', 'openUrl',
  'memAdd', 'memList', 'memDel', 'memClear', 'undo', 'log', 'top', 'bottom', 'voiceOff', 'screenOff', 'camOff',
  'nbOpen', 'nbList', 'nbCreate', 'nbSort', 'dataSearch', 'zoom', 'themeSys', 'themeFlip', 'accent', 'open', 'usage', 'cant']);
export const HOME_ASK = new Set(['sources', 'readLast', 'copyLast', 'todoList', 'todoDone', 'todoDel', 'todoClear',
  'srcAdd', 'srcAddText', 'srcBib', 'srcAll', 'srcOnly', 'srcRename', 'srcSearch', 'srcDel', 'srcToggle', 'srcOpen', 'srcList',
  'noteList', 'noteExport', 'noteDel', 'noteOpen', 'chatExport', 'chatSearch', 'pane', 'pins', 'pinLast', 'regen', 'delLast', 'editLast']);
export const HOME_CHAT = new Set(['settings', 'models', 'newChat', 'chat', 'note', 'noteNew', 'todoAdd', 'todoPlan', 'screenOn', 'camOn', 'voiceOn']);
/** Adıyla yazılınca belli olan, adsız yazılınca hangi defter olduğu sorulan işler. Adıyla silme sohbete gider: onay kartı orada çıkar. */
export const HOME_NAMED = new Set(['nbRename', 'nbPin', 'nbDelete']);

const placeOf = (c) => (HOME_NAMED.has(c.act) ? (!c.id && !c.name ? 'ask' : c.act === 'nbDelete' ? 'chat' : 'here') : HOME_HERE.has(c.act) ? 'here' : HOME_ASK.has(c.act) ? 'ask' : 'chat');
/** İş hangi içeriği olan defterde yapılabilir? new: her defter olur, hiç yoksa yenisi açılır (kaynak ekleme) */
const needOf = (c) => (c.act === 'srcAdd' || c.act === 'srcAddText' ? 'new' : HOME_NAMED.has(c.act) ? 'any' : c.act === 'sources' || c.act.startsWith('src') ? 'src' : c.act.startsWith('note') ? 'note' : c.act.startsWith('todo') ? 'todo' : 'chat');
const wipesIn = (steps) => steps.some((c) => WIPES.has(c.act) && placeOf(c) === 'ask');
/** İş için uygun defter yoksa sohbette yazılan cevap (need). */
export const HOME_NONE = {
  src: 'Hiçbir defterde kaynak yok. Eklemek için “kaynak ekle” yaz ya da ataş düğmesiyle dosya ekle.', note: 'Henüz not yok. Almak için “not al: …” yaz.',
  todo: 'Yapılacaklar listen boş. Eklemek için “… yapılacaklara ekle” yaz.', chat: 'Henüz bir sohbet yok. Başlamak için sorunu yaz.', any: 'Henüz not defterin yok. Açmak için “yeni defter” yaz.' };

/** plan: planFor(cümle) ({ steps, rest }) ya da null → { place, need, wipe }
    need: place 'ask' iken hangi içerik aranır ('src' | 'note' | 'todo' | 'chat' | 'any' | 'new')
    wipe: defterden bir şey siler; tek defter olsa bile hangisi olduğu sorulur */
export function homePlace(plan) {
  const steps = plan?.steps || [], out = (place, c) => ({ place, need: place === 'ask' ? needOf(c) : '', wipe: place !== 'here' && wipesIn(steps) });
  if (!steps.length) return out('chat');
  let open = false; /* bu adımda artık bir defter açık mı */
  for (const c of steps) {
    if (c.act === 'home') { open = false; continue; }
    if (open) continue;
    const p = placeOf(c); if (p !== 'here') return out(p, c);
    if (INTO.has(c.act)) open = true;
  }
  /* "Biyoloji defterini sil ama emin değilim": hiçbir şey yapılmaz, sohbetteki kart sorar (riskCard) */
  if (plan.rest && steps.some((c) => WIPES.has(c.act))) return out('chat');
  return out('here');
}

/** Komut olmayan ama kaynaklara dayanan soru: "kaynaklarıma göre hücre nedir", "kaynaklardaki tarihler neler" → hangi defterin kaynakları? */
const FROM_SRC = /(?:^|\s)kaynaklar(?:ım|ımız)?(?:a|ıma|ımıza)?\s+göre(?=\s|$)|(?:^|\s)kaynaklar(?:ım|ımız)?(?:da|dan|daki|ımda|ımdan|ımdaki|ımızda|ımızdan|ımızdaki)(?=\s|$)/u;
export const fromSources = (t) => FROM_SRC.test(String(t || '').toLocaleLowerCase('tr'));
