/* Bir komut nereye ait? (saf; Node'da sınanır) İki yerde sorulur: Genel sohbet'ten yazılan defter işi ("notlarımı göster") ve sesli sohbet
   sürerken ana sayfaya dönülmesi. Ana sayfada yazı kutusu yoktur.
   here : deftere bağlı değil → olduğu yerde yapılır
   ask  : bir defterin içindeki iş → uygun defter Genel sohbet değilse "Hangi defterde?" diye sorulur
   chat : sohbet ister (soru, üretim, kart, hızlı not, defter silme onayı, ekran izleme…) */
import { WIPES } from './jarvis.js';

/** Defter açan adımlar: ardındaki adımlar o defterde yapılır ("Biyoloji defterini aç ve notlarımı göster"). */
const INTO = new Set(['nbOpen', 'nbCreate', 'newNb']);
export const HOME_HERE = new Set(['stop', 'help', 'modelInfo', 'theme', 'time', 'date', 'calc', 'timer', 'timerOff', 'home', 'newNb', 'fullscreen', 'exitFullscreen', 'openUrl',
  'memAdd', 'memList', 'memDel', 'memClear', 'undo', 'log', 'top', 'bottom', 'voiceOff', 'screenOff', 'camOff',
  'nbOpen', 'nbList', 'nbCreate', 'nbSort', 'dataSearch', 'zoom', 'themeSys', 'themeFlip', 'accent', 'open', 'usage', 'cant']);
export const HOME_ASK = new Set(['sources', 'readLast', 'copyLast', 'todoList', 'todoDone', 'todoDel', 'todoClear',
  'srcAdd', 'srcAddText', 'srcBib', 'srcAll', 'srcOnly', 'srcRename', 'srcSearch', 'srcDel', 'srcToggle', 'srcOpen', 'srcList',
  'noteList', 'noteExport', 'noteDel', 'noteOpen', 'chatDel', 'chatExport', 'chatSearch', 'pane', 'pins', 'pinLast', 'regen', 'delLast', 'editLast']);
export const HOME_CHAT = new Set(['settings', 'models', 'newChat', 'chat', 'chatList', 'chatOpen', 'chatNew', 'chatRename', 'chatFind', 'note', 'noteNew', 'todoAdd', 'todoPlan', 'screenOn', 'camOn', 'voiceOn']);
/** Adıyla yazılınca belli olan, adsız yazılınca hangi defter olduğu sorulan işler. Adıyla silme sohbete gider: onay kartı orada çıkar. */
export const HOME_NAMED = new Set(['nbRename', 'nbPin', 'nbDelete']);

const placeOf = (c) => (HOME_NAMED.has(c.act) ? (!c.id && !c.name ? 'ask' : c.act === 'nbDelete' ? 'chat' : 'here') : HOME_HERE.has(c.act) ? 'here' : HOME_ASK.has(c.act) ? 'ask' : 'chat');
/** İş hangi içeriği olan defterde yapılabilir? new: her defter olur, hiç yoksa yenisi açılır (kaynak ekleme) */
const needOf = (c) => (c.act === 'srcAdd' || c.act === 'srcAddText' ? 'new' : HOME_NAMED.has(c.act) ? 'any' : c.act === 'sources' || c.act.startsWith('src') ? 'src' : c.act.startsWith('note') ? 'note' : c.act.startsWith('todo') ? 'todo' : 'chat');
const wipesIn = (steps) => steps.some((c) => WIPES.has(c.act) && placeOf(c) === 'ask');
/** plan: planFor(cümle) ({ steps, rest }) ya da null → { place, need, wipe }
    need: place 'ask' iken hangi içerik aranır ('src' | 'note' | 'todo' | 'chat' | 'any' | 'new')
    wipe: defterden bir şey siler; defter açık değilken yapılmaz (hangisi olduğu belli değildir) */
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
