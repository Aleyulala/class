// Class — tarayıcıda çalışan, kaynaklarla sohbet eden yerel yapay zekâ arayüzü.
// Motor hep yereldir: tarayıcıda wllama (WASM/WebGPU), Class sunucusu ya da bilgisayarındaki Ollama / LM Studio (localonly.js).
// Veriler bu cihazda saklanır; sohbet yalnız seçtiğin yerel modele gider.

import { readDoc, readText, pdfWhy, pdfScanned, toWav16k, DOC_RX, MEDIA_RX } from './extract.js';
import { TYPES, parseJson, normalize, demo } from './rich.js';
import { renderOutput } from './viewers.js';
import { card as mediaCard } from './player.js';
import { open as openVitrin, close as closeVitrin, mark as markVitrin } from './vitrin.js';
import { sheetize } from './sheet.js';
import { outsideClose } from './pencere.js';
import { createAgent, settle, streamFault, streamEnd, dropped, outLimit, onServer, isContinue, resumeParts, resumeNote } from './agent.js';
import { alternateRoles } from './roles.js';
import { modelFetch, ownServerLocal, localModels, localizeCfg, localAddress, cloudModel, learnRemote } from './localonly.js';
import { cloudErrorMessage, PROVIDER_PRESETS, serverId, serverName, serverLabel, ownLabel, plainModel } from './providers.js';
import { parseSettingCommand, keyIn, redactSecrets, YES_RX, NO_RX, placeAsk, providerName, agentLabel, accusative, agentKind, jobName, slideIntent, godmodeIntent } from './chatcmd.js';
import { createUsage, mountUsageHome, mountRamPanel, estimateTokens } from './usage.js';
import { STORES, same, msgKey, mergeTabs, readBackup, mergeBackup, undoMerge, backupSay } from './storage.js';
import { createSearch } from './srcsearch.js';
import { sendFit } from './fitreq.js';
import { createPerf } from './perf.js';
import { LANGUAGES, detectLanguage, chunkCode, codeHtml, codeKey } from './code.js';
import { createStopGuard, raceAbort } from './stop.js';
import { editRequest } from './agents/intent.js';
import { planFor, describe, GATES, WIPES, pickMmproj, screenNote, todoAdd, textMatch, todoMarkdown, todoSummary, planSteps, clockAsk } from './jarvis.js';
import { trRestore, toolMatch, hubMatch, studioOpen, natMatch, STT_BARE, URL_ADD, URL_VERB, CONV_RX, torrentIntent, waybackIntent, sourceIntent, srcFindIntent, reachIntent } from './agents/route.js';
import { syncNote } from './srcadd.js';
import { ksysPasted, ksysTarget, ksysMessages, ksysAudit } from './agents/ksys.js';
import { explainError, errorMarkdown, errorKind, hide } from './errtext.js';
import { outline, enough } from './rich.js';
import { outputOpen } from './agents/route.js';
import { identifyFile, describeFile } from './agents/filekind.js';
import { srcClass, srcUrl, srcLink, srcMeta, srcMatch } from './srcmeta.js';
import { notify, notifyStatus, refreshNotes, noteText } from './notify.js';
import { createDlQueue, jobText, summaryText } from './dlqueue.js';
import { mountSrcEdit } from './srcedit.js';
import { extractDoi, citeHtml } from './citation.js';
import { researchNode, SI as SCI_IC } from './research-ui.js';
import { openBubble, closeBubble } from './bubble.js';
import { STEPS as ONB, matchOption, isSkip, isFinish, isQuestion, providerFrom, searchWords, pickByText, fold } from './onboard.js';
import { sciIntent, MODES as SCI_MODES } from './scholar.js';
import { stepMatch, stepDanger, stepTwin } from './steps.js';
import { translateIntent, detectLang, builtinAvail, builtinTranslate, builtinDetect, chunkText as mtChunks, lineChunks, runChunks, mtMessages, cleanOut, langName, langById, dative, pairLabel, pickLang, defaultTarget, LANGS, MT_MODEL, nllbCode, mtFileUrl } from './translate-chat.js';
import { devIntent, memProfile, autoProfileId } from './devmgr.js';
import { miniIntent } from './miniagents.js';
import { personalIntent, shortcutFind, badgeView, safeSettings, VIBES } from './personal.js';
import { mediaIntent, exifInfo, stripMeta, hasPersonal } from './exif.js';
import { flashIntent, isSwfName } from './flash.js';
import { settingsIntent, quickItem, maybeSetting } from './setchat.js';
import { reasoningOf, thinkSplitter, dropThinkHead, idleLimits, idleState, thinkLabel, timeoutText, emptyAnswerText, hintText } from './thinkstream.js';
import { browserIntent } from './browser.js';
import { createBrowserChat } from './browser-ui.js';
import { model3dIntent, model3dInstallIntent, model3dMessages, extractProgram, fileSlug, fmtSize as fmt3dSize } from './agents/model3d.js';
import { compactIntent, budgets as sumBudgets, summarizable, isChatter, transcriptChunks, summaryPrompt, cleanSummary, digest as sumDigest, summaryNote, lastSumIndex, contextWindow, promptLimit, fitMessages, compactStat, promptProfile, isSmallTalk, isAck, readingLabel, speedNote, autoDue, AUTO_MIN, leanIntent, trimUrl } from './compact.js';
import { restoreRemoved, sameChat, undoOnce, retryIntent, storable, cutRow, splitOverflow, windowStart, capHist, saveGap, heavyBytes, CHAT_MAX, HIST_MAX } from './chatsafe.js';
import { attachIntent, attachHelp } from './attachcmd.js';
import { nameOf, stampName, cleanName, chatTitle, firstLine, findChats } from './chatlist.js';
import { genEmpty } from './genchat.js';
import { APP_ACTS, APP_MODEL_OK, APP_MOVES, almostApp, pickByName, hasExt, flatName, countHits, snippetOf, pickColor } from './appcmd.js';
import { rulesFor } from './sysrules.js';
import { homePlace } from './homecmd.js';
import { pullLinks, LINK_MARK } from './links.js';
import { createLists, isItem, indentOf } from './mdlist.js';
import { helpNode, helpText, HELP_SAY } from './help.js';
import { phone } from './ekran.js';

const $ = (s, r = document) => r.querySelector(s);
/* Telefon klavyesi: Android Chrome (108+) ve iOS Safari klavye açılınca yalnız görünür alanı (visualViewport)
   küçültür; sabit (position:fixed) alt pencereler klavyenin arkasında kalır, tarayıcı yazı kutusunu göstermek için
   sayfayı kaydırır ve ekran zıplar. Burada görünür alanın yüksekliği (--vvh) ve klavyenin kapladığı alt pay
   (--vvBottom) CSS'e verilir; klavye açıkken <html class="kbOpen"> olur ve alt pencereler klavyenin üstüne oturur. */
(() => {
  const vv = window.visualViewport, root = document.documentElement;
  const NOKB = /^(checkbox|radio|range|button|submit|reset|file|color|image|hidden)$/i;
  const editable = (e) => !!e && (e.isContentEditable || e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !NOKB.test(e.type || '')));
  let prev = '';
  const set = () => {
    const H = Math.max(root.clientHeight || 0, innerHeight); /* sabit öğelerin dayandığı yerleşim alanı (adres çubuğu gizliyken büyür) */
    const zoom = vv ? vv.scale || 1 : 1;
    const h = vv ? (zoom > 1.05 ? H : vv.height) : innerHeight; /* iki parmakla yakınlaştırınca sayfa küçülmesin */
    const below = vv && zoom <= 1.05 ? Math.max(0, Math.round(H - vv.height - vv.offsetTop)) : 0;
    const kb = !!vv && zoom <= 1.05 && H - vv.height > 120 && editable(document.activeElement);
    const key = `${Math.round(h)}|${below}|${kb}`;
    if (key === prev) return; prev = key;
    root.style.setProperty('--vvh', Math.round(h) + 'px');
    root.style.setProperty('--vvBottom', below + 'px');
    root.classList.toggle('kbOpen', kb);
  };
  /* Pencere içindeki yazı kutusu klavye yerleştikten sonra görünür alanda değilse yalnız pencerenin kaydırma alanı
     kaydırılır (scrollIntoView taşması gizli pencerenin kendisini de kaydırıp tutamacı/alt çubuğu kaydırabiliyordu) */
  const scroller = (e) => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n; } return null; };
  const reveal = (e) => {
    if (!editable(e) || !e.isConnected || document.activeElement !== e) return;
    if (!e.closest('dialog[open], .cSheet, .hubSheet')) return;
    const sc = scroller(e); if (!sc) return;
    const r = e.getBoundingClientRect(), s = sc.getBoundingClientRect();
    const vt = vv ? vv.offsetTop : 0, top = Math.max(s.top, vt), bot = Math.min(s.bottom, vt + (vv ? vv.height : innerHeight));
    if (bot - top < 40 || (r.top >= top + 8 && r.bottom <= bot - 8)) return;
    sc.scrollTop += r.height > (bot - top) * 0.6 ? r.top - top - 8 : r.top + r.height / 2 - (top + bot) / 2;
  };
  let tmr = 0;
  const settle = (e) => { clearTimeout(tmr); tmr = setTimeout(() => { set(); reveal(e || document.activeElement); }, 320); };
  set();
  if (vv) { vv.addEventListener('resize', () => { set(); settle(); }); vv.addEventListener('scroll', set); }
  else window.addEventListener('resize', set);
  /* Klavye açıkken bir düğmeye dokununca odak düğmeye geçer; düzen o anda değişirse düğme parmağın altından kayar ve dokunuş boşa giderdi (Gönder, +, ataş): önce dokunuş biter */
  document.addEventListener('focusin', (ev) => { if (editable(ev.target)) { set(); settle(ev.target); } else setTimeout(set, 60); });
  document.addEventListener('focusout', () => setTimeout(set, 60));
})();
/* Stüdyo simgeleri: Görsel / Ses şeridiyle aynı çizgi stili */
const sic = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SIC = {
  podcast: sic('<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2.5" y="14" width="5" height="7" rx="2"/><rect x="16.5" y="14" width="5" height="7" rx="2"/>'),
  map: sic('<circle cx="12" cy="12" r="2.6"/><circle cx="4.5" cy="5" r="2"/><circle cx="19.5" cy="5" r="2"/><circle cx="4.5" cy="19" r="2"/><circle cx="19.5" cy="19" r="2"/><path d="m6.2 6.4 3.9 3.8m7.7-3.8-3.9 3.8m-7.7 7.2 3.9-3.8m7.7 3.8-3.9-3.8"/>'),
  infographic: sic('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 16.5v-3M12 16.5v-9M16.5 16.5v-5.5"/>'),
  cards: sic('<rect x="3" y="7" width="13" height="14" rx="3"/><path d="M7 3.5h10.5A3.5 3.5 0 0 1 21 7v10.5"/>'),
  quiz: sic('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12.5 2.8 2.8L16.5 9"/>'),
  ozet: sic('<path d="M14 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
  fikir: sic('<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>'),
  sss: sic('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.6v.4M12 17h.01"/>'),
  rehber: sic('<path d="M4 19V6a3 3 0 0 1 3-3h13v14H7a3 3 0 0 0-3 3 2 2 0 0 0 2 2h14"/><path d="M9 7.5h7M9 11h4.5"/>'),
  note: sic('<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="m14.5 7.5 3 3"/>'),
  sistem: sic('<rect x="9" y="3" width="6" height="4.5" rx="1.2"/><rect x="3" y="16.5" width="6" height="4.5" rx="1.2"/><rect x="15" y="16.5" width="6" height="4.5" rx="1.2"/><path d="M12 7.5V12M6 16.5V12h12v4.5"/>'),
};
const NOTE_IC = { '📄': 'ozet', '💡': 'fikir', '❓': 'sss', '📚': 'rehber', '🧭': 'sistem' };
/* Kaynak kartı simgeleri (tür sınıfı: srcmeta.js srcClass; renkleri style.css [data-k]) */
const KIC = {
  pdf: sic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h4.5"/>'),
  web: sic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  media: sic('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),
  slides: sic('<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M12 16v4M8 20h8"/>'),
  sheet: sic('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M3 14.5h18M9 4v16"/>'),
  doc: sic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 12h7M8.5 15h7M8.5 18h4"/>'),
  book: sic('<path d="M4 19V6a3 3 0 0 1 3-3h13v14H7a3 3 0 0 0-3 3 2 2 0 0 0 2 2h14"/><path d="M9 7.5h7"/>'),
  paper: sic('<path d="m2.5 9 9.5-5 9.5 5-9.5 5z"/><path d="M6.5 11.2V16c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.8M21.5 9v5"/>'),
  text: sic('<path d="M5 6h14M5 10h14M5 14h10M5 18h7"/>'),
  code: sic('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>'),
  file: sic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
};
const noteIc = (n) => SIC[NOTE_IC[n.icon]] || SIC.note;
const el = (t, props = {}, ...kids) => { const e = Object.assign(document.createElement(t), props); kids.flat().forEach((k) => { if (k != null && k !== false) e.append(k); }); return e; }; /* boş alan (null) yazı olarak görünmez */
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const params = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches || phone() || (navigator.deviceMemory && navigator.deviceMemory <= 4);

/* ---------------- Simgeler, açılır menü, tema ---------------- */
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const IC = {
  speak: svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>'), refresh: svg('<path d="M20 11a8 8 0 0 0-14.9-3M4 5v4h4M4 13a8 8 0 0 0 14.9 3M20 19v-4h-4"/>'), star: svg('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'), expand: svg('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  menu: svg('<polyline points="2 17 7 12 2 7"/><path d="M8 5h14M12 12h10M8 19h14"/>'), install: svg('<path d="M12 3v12M7 10l5 5 5-5M5 19h14"/>'), win: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18"/>'), min: svg('<path d="M6 12h12"/>'), max: svg('<rect x="5" y="5" width="14" height="14" rx="2"/>'),
  back: svg('<path d="M19 12H5M12 19l-7-7 7-7"/>'), search: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), chat: svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>'),
  act: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'), topics: svg('<rect x="3" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="16" width="7" height="5" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><path d="M6.5 8v8.5a1.5 1.5 0 0 0 1.5 1.5H14M6.5 12H14"/>'),
  share: svg('<path d="M12 16V4M7 9l5-5 5 5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>'), more: svg('<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  caret: svg('<path d="M6 9l6 6 6-6"/>', 'width="16" height="16"'), sort: svg('<path d="M4 7h16M7 12h10M10 17h4"/>'), close: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>'), globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', 'width="18" height="18"'), paste: svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 13.5h7M8.5 17h4"/>', 'width="18" height="18"'), tune: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>', 'width="18" height="18"'), up: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  stop: svg('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>'), pin: svg('<path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7"/>', 'width="18" height="18"'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>', 'width="18" height="18"'), check: svg('<path d="M5 12l5 5 9-10"/>', 'width="18" height="18"'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>', 'width="18" height="18"'), trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 'width="18" height="18"'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 'width="18" height="18"'),
  moon: svg('<path d="M21 13a8 8 0 1 1-10-10 7 7 0 0 0 10 10z"/>', 'width="18" height="18"'), auto: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', 'width="18" height="18"'),
  cpu: svg('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>', 'width="18" height="18"'),
  smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 14s1.2 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01"/>', 'width="16" height="16"'),
  reply: svg('<path d="M10 8 5 12.5l5 4.5"/><path d="M5 12.5h9a5 5 0 0 1 5 5V19"/>', 'width="16" height="16"'),
  clip: svg('<path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/>', 'width="20" height="20"'),
  jump: svg('<path d="M7 17 17 7M9 7h8v8"/>', 'width="14" height="14"'),
  quote: svg('<path d="M7 7h4v4c0 3-1.5 5-4 6"/><path d="M14 7h4v4c0 3-1.5 5-4 6"/>'),
  book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 7h7M9 11h5"/>'),
  pdf: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>', 'width="22" height="22" style="color:#ef4444"'), txt: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
};
document.querySelectorAll('[data-ic]').forEach((n) => (n.innerHTML = IC[n.dataset.ic] || ''));
function applyTheme(t) { const r = document.documentElement; if (t === 'light' || t === 'dark') r.setAttribute('data-theme', t); else r.removeAttribute('data-theme'); }
const getTheme = () => { try { return localStorage.getItem('defter-theme') || 'dark'; } catch { return 'dark'; } };
const setTheme = (t) => { try { localStorage.setItem('defter-theme', t); } catch {} applyTheme(t); };
applyTheme(getTheme());
try { if (localStorage.getItem('class-dir') === 'rtl') document.documentElement.dir = 'rtl'; } catch {}

let openMenu = null, inPlace = false; /* inPlace: “Diğer…” / “Geri” — pencere kapanıp açılmaz, içi değişir */
function closeMenu() { document.querySelector('.menuScrim')?.remove(); if (openMenu) { openMenu.el.remove(); openMenu.anchor.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', openMenu.out, true); document.removeEventListener('keydown', openMenu.key, true); openMenu = null; } }
function showMenu(anchor, items, { align = 'right', title, body } = {}) {
  const same = openMenu && openMenu.anchor === anchor; closeMenu(); if (same) return;
  const m = el('div', { className: 'menu', role: 'menu' });
  sheetize(m, { title: title || anchor.getAttribute('aria-label') || anchor.title || '', close: () => { if (openMenu?.el === m) closeMenu(); } });
  items.forEach((it) => {
    if (it === '-') { m.append(el('hr')); return; }
    const b = el('button', { type: 'button', role: 'menuitem', className: it.danger ? 'danger' : '' }, el('span', { className: 'mi', innerHTML: it.icon ? IC[it.icon] : '' }), el('span', { className: 'ml' }, it.label, it.sub ? el('small', { textContent: it.sub }) : ''), it.check ? el('span', { className: 'mc', innerHTML: IC.check }) : '');
    if (it.disabled) b.disabled = true;
    b.onclick = () => { closeMenu(); anchor.focus({ preventScroll: true }); inPlace = !!it.page; try { it.run(); } finally { inPlace = false; } }; m.append(b); /* klavyeyle gezinen kaldığı yerden devam eder; odağı kendisi taşıyan iş (Bu sohbette ara) sonra çalışır */
  });
  if (body) m.append(body);
  const scrim = el('div', { className: 'menuScrim', onclick: closeMenu }); if (inPlace) for (const e of [scrim, m]) e.classList.add('stay');
  document.body.append(scrim, m);
  anchor.setAttribute('aria-expanded', 'true');
  const out = (e) => { if (e.target !== scrim && !m.contains(e.target) && !anchor.contains(e.target)) closeMenu(); }; /* karartma kendi tıklamasıyla kapanır: önce kalkarsa aynı dokunuş altındaki defteri açardı */
  const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); anchor.focus(); } };
  document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', key, true);
  openMenu = { el: m, anchor, out, key }; (m.querySelector('button') || m).focus?.();
}

/* ---------------- Depolama (IndexedDB) ---------------- */
const DB = (() => {
  let p = null, wrote = 0, bc = null; try { bc = new BroadcastChannel('class-db'); } catch { /* eski tarayıcı: sekmeler yalnız yazarken birleşir */ }
  const open = () => {
    if (p) return p;
    const me = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('defter', 3);
        r.onupgradeneeded = () => { const d = r.result; for (const n of ['sources', 'notes', 'notebooks', 'outputs']) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'key' }); };
        /* tarayıcı bağlantıyı kendiliğinden kapatabilir (arka planda kalan telefon sekmesi): sıradaki iş yenisini açar */
        r.onsuccess = () => { const d = r.result, gone = () => { if (p === me) p = null; }; d.onversionchange = () => { d.close(); gone(); }; d.onclose = gone; res(d); };
        r.onerror = () => rej(r.error || new Error('Veritabanı açılamadı'));
        r.onblocked = () => rej(new Error('Veritabanı başka bir sekmede açık; o sekmeyi kapatıp tekrar dene.'));
      } catch (e) { rej(e); }
    });
    p = me; me.catch(() => { if (p === me) p = null; }); return me;
  };
  const run = (d, s, mode, fn) => new Promise((res, rej) => {
    const t = d.transaction(s, mode); let out, bad = null;
    const fail = (e) => { bad = e; try { t.abort(); } catch { rej(e); } };
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = t.onabort = (e) => rej(bad || t.error || e.target?.error || new Error('Veritabanına yazılamadı.'));
    try { out = fn(t, fail); } catch (e) { fail(e); }
  });
  /* bağlantı koptuysa iş bir kez yeni bağlantıyla yinelenir; hata buradan Türkçe nedeniyle çıkar (db: true) */
  const LOST = /^(?:InvalidState|Abort|Unknown)Error$/;
  const tx = async (s, mode, fn) => {
    for (let k = 0; ; k++) {
      const me = open();
      try { return await run(await me, s, mode, fn); } catch (e) {
        if (k || !LOST.test(e?.name)) throw Object.assign(new Error(dbErr(e)), { name: e?.name && e.name !== 'AbortError' ? e.name : 'Error', db: true });
        if (p === me) p = null; me.then((d) => d.close()).catch(() => {});
      }
    }
  };
  let tap = () => {};
  const rw = async (s, fn, ch, quiet = false) => { wrote++; try { await tx(s, 'readwrite', fn); } finally { wrote++; } const c = ch(); tap(c); if (c.length && !quiet) try { bc?.postMessage(c); } catch { /* yok say */ } };
  /* commit: tarayıcı başka istek beklemeden kesinleştirir; sayfa o sırada kapansa da yazılan kalır */
  const on = (s, fn) => (t) => { const r = fn(t.objectStore(s)); if (t.mode !== 'readonly') t.commit?.(); return r; };
  return {
    all: (s) => tx([s], 'readonly', on(s, (st) => st.getAll())),
    put: (s, v) => rw([s], on(s, (st) => st.put(v)), () => [[s, v.id ?? v.key]]),
    del: async (s, k) => { await rw([s], on(s, (st) => st.delete(k)), () => [[s, k]]); flushSoon(300); /* yer açıldı */ },
    keys: (s) => tx([s], 'readonly', on(s, (st) => st.getAllKeys())),
    clear: (s) => rw([s], on(s, (st) => st.clear()), () => [[s]]),
    /** Yalnız bu anahtarlar, verilen sırayla (silinmiş olan atlanır). */
    many: async (s, ks) => { const out = []; if (ks.length) await tx([s], 'readonly', on(s, (st) => { ks.forEach((k, i) => { st.get(k).onsuccess = (e) => { out[i] = e.target.result; }; }); })); return out.filter(Boolean); },
    get: async (k) => { const r = await tx(['kv'], 'readonly', on('kv', (st) => st.get(k))); return r ? r.value : undefined; },
    set: async (k, value) => { await rw(['kv'], on('kv', (st) => st.put({ key: k, value })), () => [['kv', k]]); if (k === 'chat:' + chatRec.id && Array.isArray(value)) sawRec(chatRec, value.map(msgKey)); },
    /** Tek işlemde oku-değiştir-yaz: at = [[depo, anahtar] | [depo]], fn(okunanlar) → { puts: [{ s, row }], dels: [{ s, k }] } ya da null. Ya hepsi yazılır ya hiçbiri.
        fn yinelenebilir (bağlantı koparsa bir daha çağrılır). quiet: öbür sekmelere haber verilmez. */
    edit: (at, fn, { quiet = false } = {}) => {
      let ch = [];
      return rw([...new Set(at.map(([s]) => s))], (t, fail) => {
        const got = []; let left = at.length;
        at.forEach(([s, k], i) => {
          const st = t.objectStore(s), r = k === undefined ? st.getAll() : st.get(k);
          r.onsuccess = () => {
            got[i] = r.result; if (--left) return;
            try { const { puts = [], dels = [] } = fn(got) || {}; ch = []; for (const d of dels) { t.objectStore(d.s).delete(d.k); ch.push([d.s, d.k]); } for (const x of puts) { t.objectStore(x.s).put(x.row); ch.push([x.s, x.row.id ?? x.row.key]); } } catch (e) { return fail(e); }
            t.commit?.();
          };
        });
      }, () => ch, quiet);
    },
    writes: () => wrote, /* okuma sırasında bu sekme de yazdıysa okunan eskidir */
    /** fn([[depo, anahtar] | [depo]]): bu sekmede yazılan ve öbür sekmelerden duyulan her değişiklik */
    tap: (fn) => { tap = fn; },
    hear: (fn) => { if (bc) bc.onmessage = (e) => { tap(e.data || []); fn(e.data || []); }; },
    shared: () => !!bc,
    close: async () => { const d = await p; p = null; try { d?.close(); } catch {} },
  };
})();
/* düğmelerden gelen kayıt hatası da sessiz kalmaz: nedeni aynı sade cümleyle söylenir */
addEventListener('unhandledrejection', (e) => { if (e.reason?.db) { e.preventDefault(); toast(e.reason.message); } });

/* Hafif dizin (yalnız bellekte): kayıt hangi defterin, adı ne; sohbette kaç mesaj var. Ana sayfa ve defter açılışı bütün kaynak metinlerini ve sohbetleri
   her seferinde baştan okumaz. Yazılan kayıt (öbür sekmeninki de) dizinden düşer, gerekince yeniden okunur. */
const LITE = (() => {
  let of = { sources: new Map(), notes: new Map(), outputs: new Map() }, msgs = new Map(), seq = 0;
  const forget = () => { seq++; of = { sources: new Map(), notes: new Map(), outputs: new Map() }; msgs = new Map(); };
  DB.tap((ch) => { seq++; for (const [s, k] of ch) if (s === 'kv') { if (k === undefined) msgs.clear(); else if (String(k).startsWith('chat:')) msgs.delete(String(k).slice(5)); } else if (of[s]) { if (k === undefined) of[s].clear(); else of[s].delete(k); } });
  if (!DB.shared()) document.addEventListener('visibilitychange', () => { if (!document.hidden) forget(); }); /* öbür sekmeden haber gelmeyen tarayıcı */
  /* tanınmayan kayıtlar ve istenen defterinkiler okunur; okurken bir şey yazıldıysa baştan */
  const read = async (s, nbId) => {
    for (let n = 0; ; n++) {
      const at = seq, w = DB.writes(), keys = await DB.keys(s), M = of[s], L = new Map(), ask = [];
      for (const k of keys) { const x = M.get(k); if (x) L.set(k, x); if (!x || x.nb === nbId) ask.push(k); }
      const got = await DB.many(s, ask); for (const r of got) L.set(r.id, { nb: r.nbId, title: r.title });
      const still = at === seq && w === DB.writes(); if (still) of[s] = L; if (still || n > 4) return { L, got };
    }
  };
  return {
    /** Defterin kayıtları (tam hâliyle) */
    rows: async (s, nbId) => (await read(s, nbId)).got.filter((r) => r.nbId === nbId),
    /** Ana sayfa: defter başına { src: kaynak sayısı, titles, msg: mesaj sayısı } */
    home: async (ids) => {
      const out = new Map(ids.map((id) => [id, { src: 0, titles: [], msg: 0 }])), at = seq, miss = ids.filter((id) => !msgs.has(id)), M = msgs;
      const [{ L }, C] = await Promise.all([read('sources'), Promise.all(miss.map((id) => DB.get('chat:' + id).then((c) => (Array.isArray(c) ? c.length : 0), () => 0)))]);
      for (const x of L.values()) { const o = out.get(x.nb); if (o) { o.src++; o.titles.push(x.title); } }
      const num = new Map(miss.map((id, i) => [id, C[i]])); if (at === seq) for (const [id, c] of num) M.set(id, c);
      for (const [id, o] of out) o.msg = num.get(id) ?? M.get(id) ?? 0;
      return out;
    },
  };
})();

const usage = createUsage(DB);
const perf = createPerf();

/* ---------------- Metin işleme / arama ---------------- */
/* Kaynak dizini bellekte durur (srcsearch.js). Defter açılınca ya da kaynak değişince boş zamanda azar azar kurulur: ilk soru beklemez. */
const finder = createSearch({ cap: (navigator.deviceMemory || 4) > 4 ? 16e6 : 4e6 }), search = finder.search;
let warmT = 0;
const whenFree = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60));
const warmSoon = () => { clearTimeout(warmT); warmT = setTimeout(() => { if (nb) finder.warm(enabledSources(), { idle: whenFree }).catch(() => {}); }, 700); };

function esc(s) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
/* Sohbette uzun kod kutusu kısaltılmış gelir; "Tümünü göster" açar (iç kaydırma yok). Açılanlar sohbet yeniden çizilince de açık kalır. */
const codeOpen = new Set();
document.addEventListener('click', async (e) => {
  const c = e.target.closest?.('.codeCopy'), code = c?.closest('.codeBlock')?.querySelector('pre code'); if (!code) return;
  const ok = await navigator.clipboard?.writeText(code.textContent).then(() => true, () => false);
  c.textContent = ok ? 'Kopyalandı' : 'Kopyalanamadı'; setTimeout(() => { c.textContent = 'Kopyala'; }, 1400);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.codeMore'); const cb = b?.closest('.codeBlock'); if (!cb) return;
  const open = cb.classList.toggle('open'); const k = cb.dataset.k;
  if (k) { if (open) codeOpen.add(k); else codeOpen.delete(k); }
  b.setAttribute('aria-expanded', String(open)); b.textContent = open ? 'Daralt' : `Tümünü göster (${b.dataset.lines} satır)`;
  if (!open && cb.getBoundingClientRect().top < 0) cb.scrollIntoView({ block: 'start' }); /* daraltınca kutu ekrandan kaçmasın */
});
/* eğik yazı: _metin_ ya da *metin* (sözcük içindeki alt çizgi — dosya_adi — eğik sayılmaz) */
const ITALIC_RX = /(^|[\s(“"'])([_*])(?=\S)([^_*\n]*?\S)\2(?=$|[\s.,;:!?)”"'])/g;
function md(text) {
  const lines = String(text ?? '').split('\n'); let html = '', quote = false, fence = null, fenceIn = 0, codeLines = []; /* fence: açık kod kutusunun dili (adı yazılmamışsa ''), kutu yoksa null */
  const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(ITALIC_RX, '$1<i>$3</i>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[(\d{1,2})\]/g, '<span class="cite-chip" role="button" tabindex="0" data-n="$1" title="Kaynağı göster">$1</span>');
  const inline = (s) => { const { text: t, links } = pullLinks(s); return links.length ? fmt(t).replace(LINK_MARK, (_, i) => { const x = links[i]; return `<a class="mdA" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.url)}">${x.label ? fmt(x.label) : esc(x.url)}</a>`; }) : fmt(t); };
  let tbl = null; /* markdown tablosu: | a | b | satırları (ikinci satır |---|---| ise ilk satır başlık) */
  const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  const flushTbl = () => {
    if (!tbl) return; const [head, ...rows] = tbl.hasHead ? tbl.rows : [null, ...tbl.rows];
    html += '<div class="mdTbl"><table>' + (head ? `<thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : '') +
      `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    tbl = null;
  };
  const lists = createLists(inline), endQuote = () => { if (quote) { html += '</blockquote>'; quote = false; } };
  const close = () => { endQuote(); flushTbl(); html += lists.close(); };
  const renderCode = (hint, code) => {
    const key = String(hint || '').toLowerCase();
    const lang = LANGUAGES.find((l) => l.id === key || l.label.toLowerCase() === key || l.ext.includes(key)) || detectLanguage('', code);
    html += codeHtml(code, lang, lang?.label || hint || 'Kod', { fold: true, copy: true, open: codeOpen.has(codeKey(code)) });
  };
  for (const raw of lines) {
    const fl = raw.match(/^\s*```([\w+-]*)\s*$/);
    if (fl) {
      if (fence !== null) { renderCode(fence, codeLines.join('\n')); fence = null; codeLines = []; }
      else { endQuote(); flushTbl(); fenceIn = indentOf(raw); html += lists.into(fenceIn); fence = fl[1] || ''; codeLines = []; }
      continue;
    }
    if (fence !== null) { const c = raw.replace(/\r$/, ''); codeLines.push(fenceIn ? c.slice(Math.min(fenceIn, c.length - c.trimStart().length)) : c); continue; } /* listedeki kod: maddenin girintisi koda karışmaz */
    const l = raw.trimEnd(); let m;
    if (/^\s*\|.*\|\s*$/.test(l)) {
      if (/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{0,}:?\s*\|?\s*$/.test(l) && tbl && tbl.rows.length === 1) { tbl.hasHead = true; continue; }
      if (!tbl) { endQuote(); html += lists.into(indentOf(l)); }
      (tbl ||= { rows: [], hasHead: false }).rows.push(cells(l)); continue;
    }
    if (tbl && !l.trim()) continue; /* tablo satırları arasındaki boş satır tabloyu bölmez */
    flushTbl();
    if ((m = l.match(/^\s*#{1,4}\s+(.*)/))) { close(); html += `<h4>${inline(m[1])}</h4>`; }
    else if (/^\s*([-*_])(?:\s*\1){2,}$/.test(l)) { close(); html += '<hr>'; }
    else if (isItem(l)) { endQuote(); html += lists.item(l); }
    else if ((m = l.match(/^\s*>\s?(.*)/))) { if (!quote) { html += lists.into(indentOf(l)) + '<blockquote>'; quote = true; } if (m[1].trim()) html += `<p>${inline(m[1])}</p>`; }
    else if (!l.trim()) { endQuote(); lists.blank(); }
    else { endQuote(); html += lists.into(indentOf(l)); html += lists.open ? lists.text(l.trim()) : `<p>${inline(l)}</p>`; }
  }
  if (fence !== null) renderCode(fence, codeLines.join('\n')); /* cevap akarken kod kutusu daha kapanmadı: maddenin içinde kalsın */
  close();
  return html;
}

/* ---------------- Dosya okuma ---------------- */
async function readPdf(file) {
  let out = '', task;
  try {
    const pdfjs = await import('./vendor/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', location.href).href;
    task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const doc = await task.promise;
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      out += tc.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+\n/g, '\n') + '\n\n';
    }
  } catch (e) { throw new Error(pdfWhy(e)); } finally { task?.destroy().catch(() => {}); }
  if (pdfScanned(out)) throw new Error('taranmış PDF: sayfaları resim, içinde okunacak yazı yok. Yazısı seçilebilen sürümünü ekle.');
  return out;
}
/* Yerel sunucu Whisper: ses/video → yazı (gerekirse konuşma motorunu başlatır) */
async function srvJSON(url, opt) { const r = await fetch(url, opt); const t = await r.text(); let j = {}; try { j = JSON.parse(t || '{}'); } catch { throw new Error('Class sunucusu yok ya da geçersiz yanıt verdi (Class’ı başlatıcıyla aç).'); } if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`); return j; }
async function transcribe(blob, { language = 'auto', name = 'ses.wav', onPhase } = {}) {
  const H = window.defterHub;
  if ((await H?.gen?.route?.('stt')) === 'api') { onPhase?.('Yazıya dökülüyor…'); return H.gen.transcribe(blob, { language, name }); }
  onPhase?.('Ses çözülüyor…'); const wav = await toWav16k(blob);
  let st = {}; try { st = await srvJSON('/api/speech/status'); } catch (e) { throw new Error('Ses ve videoyu yazıya dökmek için Class sunucusu gerekir (Whisper). Class’ı windows.bat / linux.sh / mac.sh ile aç.'); }
  let model = st.settings?.model || '';
  if (!st.ready) {
    const ms = (await srvJSON('/api/speech/models')).models || []; const m = ms.find((x) => x.installed !== false) || ms[0];
    if (!m) throw new Error('Sunucuda konuşma (Whisper) modeli yok. Stüdyolar > Modeller’den indirin.');
    model = m.filename || m.id || m.name; onPhase?.('Konuşma motoru başlatılıyor…');
    await srvJSON('/api/speech/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, language }) });
  }
  onPhase?.('Yazıya dökülüyor…');
  const q = new URLSearchParams({ language, filename: name.replace(/\.[^.]+$/, '') + '.wav', ...(model ? { model } : {}) });
  const j = await srvJSON('/api/speech/transcribe?' + q, { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: wav });
  return String(j.transcription?.text || '').trim();
}
async function readFile(file) {
  if (/\.torrent$/i.test(file.name) || file.type === 'application/x-bittorrent') return (await (await import('./srcadd-ui.js')).torrentFileText(file)).text;
  if (MEDIA_RX.test(file.name) || /^(audio|video)\//.test(file.type)) return transcribe(file, { name: file.name, onPhase: (t) => toast(`${file.name}: ${t}`) });
  if (!file.size) throw new Error('dosya boş.');
  const t = DOC_RX.test(file.name) ? await readDoc(file) : /\.pdf$/i.test(file.name) || file.type === 'application/pdf' ? await readPdf(file) : await readText(file, readPdf);
  if (!t.trim()) throw new Error('içinde okunabilir yazı yok.');
  return t;
}

/* ---------------- Model motoru (Google AI Edge Gallery GGUF + Kodlama) ---------------- */
const PRESETS = [
  { id: 'g270', name: 'Gemma 3 270M IT (Google Edge · En Küçük)', note: '≈240 MB · Google Edge Gallery en hafif, anında açılır', repo: 'unsloth/gemma-3-270m-it-GGUF', file: 'gemma-3-270m-it-Q4_K_M.gguf' },
  { id: 'g1b', name: 'Gemma 3 1B IT (Google Edge · Önerilen)', note: '≈750 MB · Google Edge Gallery varsayılan 1B sohbet', repo: 'unsloth/gemma-3-1b-it-GGUF', file: 'gemma-3-1b-it-Q4_K_M.gguf' },
  { id: 'g3n', name: 'Gemma 3n E2B IT (Google Edge · E2B)', note: '≈2.8 GB · Google Edge Gallery güçlü akıl yürütme', repo: 'unsloth/gemma-3n-E2B-it-GGUF', file: 'gemma-3n-E2B-it-Q4_K_M.gguf' },
  { id: 'g4b', name: 'Gemma 3 4B IT (Google Edge · 4B)', note: '≈2.5 GB · Google Edge Gallery araç ve sohbet modeli', repo: 'unsloth/gemma-3-4b-it-GGUF', file: 'gemma-3-4b-it-Q4_K_M.gguf' },
  /* Görür: aynı model + görüntü kodlayıcı (mmproj). Dosya adı indirirken depodan seçilir (pickMmproj); ekran/kamera/foto yerelde görülür */
  { id: 'g4v', name: 'Gemma 3 4B IT · Görür (ekran, kamera, foto)', note: '≈2.5 GB + ≈0.8 GB görüntü kodlayıcı · Jarvis ekran modunda ekranı yerelde görür (PC önerilir)', repo: 'unsloth/gemma-3-4b-it-GGUF', file: 'gemma-3-4b-it-Q4_K_M.gguf', vision: true },
  { id: 'q05', name: 'Qwen2.5 0.5B · Kodlama (Edge Mini)', note: '≈400 MB · Kodlama ve ultra hafif yerel özet', repo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF', file: 'qwen2.5-0.5b-instruct-q4_k_m.gguf' },
  { id: 'q15', name: 'Qwen2.5 1.5B · Kodlama (Edge Dengeli)', note: '≈1 GB · Kodlama ve Türkçe için dengeli', repo: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF', file: 'qwen2.5-1.5b-instruct-q4_k_m.gguf' },
];
const engine = { kind: 'none', wllama: null, label: '', nctx: MOBILE ? 2048 : 4096, hardStopped: false };
/* Ayarlar (Ayarlar panelinden değişir; yalnızca bu tarayıcıda saklanır) */
const CFG_DEF = { temperature: 0.3, maxTokens: MOBILE ? 420 : 700, sys: '', enterSend: true, engine: 'wllama', ctx: MOBILE ? 2048 : 8192, agent: true, autoCompact: false, api: { base: '', key: '', model: '', provider: '' }, media: { image: '', tts: '', voice: '', voice2: '', stt: '' } };
const cfgWas = localizeCfg((() => { try { const c = JSON.parse(localStorage.getItem('class-cfg') || '{}'); return { ...CFG_DEF, ...c, api: { ...CFG_DEF.api, ...(c.api || {}) }, media: { ...CFG_DEF.media, ...(c.media || {}) } }; } catch { return { ...CFG_DEF, api: { ...CFG_DEF.api }, media: { ...CFG_DEF.media } }; } })(), CFG_DEF), CFG = cfgWas.cfg;
function saveCfg() { try { localStorage.setItem('class-cfg', JSON.stringify(CFG)); } catch {} }
/* eski sürümde GodMode bir "motor" olarak seçilebiliyordu; artık yalnız yazıyla çalışır ("godmode: soru") */
if (CFG.engine === 'godmode') { CFG.engine = CFG_DEF.engine; saveCfg(); }
/* Class yalnız yerel modelle çalışır (localonly.js): 2.1.32 ve öncesinden kalan çevrimiçi sağlayıcı, anahtar ve yönlendirici kayıtları silinir; bir defter açılınca bir kez söylenir. */
const LOCAL_NOTE = 'class-local-note';
if (cfgWas.changed) saveCfg();
try {
  for (const k of ['class-router-state', 'class-router-prices']) localStorage.removeItem(k);
  if (cfgWas.keys || cfgWas.online) {
    localStorage.setItem(LOCAL_NOTE, String(cfgWas.keys));
    const task = JSON.parse(localStorage.getItem('class-task-cfg') || '{}'), bad = (v) => !!v && (cfgWas.online || cloudModel(v)); /* görevlerin inceleyici ve karşılaştırma modeli de çevrimiçi bir ad olabilir; sohbet zaten yereldeyse adlar yereldir, kalır */
    if (bad(task.reviewer) || bad(task.compare)) localStorage.setItem('class-task-cfg', JSON.stringify({ ...task, reviewer: bad(task.reviewer) ? '' : task.reviewer, compare: bad(task.compare) ? '' : task.compare }));
  }
} catch {}
/* OpenAI uyumlu akış (Class sunucusu /api/llm/chat, LM Studio, Ollama, llama-server…): SSE "data:" satırları. İstek yalnız yerel adrese gider (modelFetch). */
async function streamSSE(url, headers, body, { signal, onToken, onThink, onFinish, onAct }) {
  const res = await sendFit(`${url}|${body.model || ''}`, body, (b) => modelFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(b), signal }, b.model));
  if (!res.ok) { let t = ''; try { t = await res.text(); } catch {} throw Object.assign(new Error(hide(cloudErrorMessage(t, res.status), CFG.api.key)), { status: res.status, model: body.model }); }
  return readSSE(res, onToken, { onThink, onFinish, onAct });
}
/** Yanıt gövdesi (SSE ya da JSON) → onToken */
/* onThink: akıl yürüten modellerin ayrı alandaki düşüncesi (reasoning_content / reasoning…), onFinish: bitiş nedeni ("length"…),
   onAct: herhangi bir bayt geldi (sunucunun ": ping" satırları dahil) — bekçi zaman aşımını buna göre sayar */
async function readSSE(res, onToken, { onThink, onFinish, onAct } = {}) {
  if (typeof res.body?.getReader !== 'function' || !/event-stream/i.test(res.headers.get('content-type') || '')) {
    const j = await res.json().catch((e) => { if (e?.name === 'SyntaxError') return {}; throw e; }); /* yarıda kopan gövde "boş cevap" sayılmasın */
    const bad = streamFault(j); if (bad) throw bad;
    const c = j?.choices?.[0]; const th = reasoningOf(c?.message || c?.delta); if (th) onThink?.(th);
    const t = c?.message?.content ?? c?.delta?.content ?? c?.text ?? j?.content ?? j?.response ?? '';
    if (t) onToken(typeof t === 'string' ? t : '');
    if (c?.finish_reason) onFinish?.(c.finish_reason);
    return;
  }
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', fin = false, some = false, fault = null;
  const take = (ev) => {
    const data = ev.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n').trim();
    if (!data) return false; if (data === '[DONE]') return (fin = true);
    try {
      const j = JSON.parse(data); if ((fault = streamFault(j))) return true; if (streamEnd(j)) fin = true; const c = j.choices?.[0];
      const th = reasoningOf(c?.delta || c?.message); if (th) onThink?.(th);
      const t = c?.delta?.content ?? c?.message?.content ?? c?.text ?? j.content ?? j.response ?? ''; if (t) { some = true; onToken(typeof t === 'string' ? t : ''); }
      if (c?.finish_reason) onFinish?.(c.finish_reason);
    } catch {}
    return false;
  };
  for (let end = false; !end;) {
    const { done, value } = await rd.read(); buf += dec.decode(value || new Uint8Array(), { stream: !done });
    if (value?.length) onAct?.();
    const evs = buf.split(/\r?\n\r?\n/); buf = evs.pop() || '';
    for (const ev of evs) if (take(ev)) { try { rd.cancel(); } catch {} end = true; buf = ''; break; }
    if (done) break;
  }
  if (buf.trim()) take(buf);
  if (!fin && !fault) { if (some) onFinish?.('net'); else fault = dropped(); } /* bitiş işareti gelmeden kapandı: cevap yarım */
  if (fault) throw fault;
}

/** Cihaz / tarayıcı uygunluğu: model yüklemeden önce anlaşılır bir uyarı için */
const NO_WASM = 'Bu tarayıcıda WebAssembly çalışmıyor, bu yüzden model yüklenemez. Sık nedenler: tarayıcıda "JavaScript JIT / V8 optimizasyonu" kapalı (Chrome: Ayarlar → Site ayarları → JavaScript JIT; Android\'in Gelişmiş Koruma modu), iOS\'ta Lockdown (Kilitleme) modu, sertleştirilmiş tarayıcılar (Vanadium, Cromite, Tor gibi) ya da uygulama içi tarayıcılar. Güncel Chrome/Edge/Firefox\'u normal modda dene. Arayüzü modelsiz görmek için "Demo (model yok)" çalışır.';
function wasmWorks() {
  try { if (typeof WebAssembly === 'undefined') return false; new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); return true; }
  catch { return false; }
}
function capabilityNote() {
  if (!wasmWorks()) return { blocked: true, text: NO_WASM };
  const notes = [];
  if (!navigator.gpu) notes.push('Bu tarayıcıda WebGPU yok; model yalnızca işlemciyle çalışır ve yavaş olur.');
  if (navigator.deviceMemory && navigator.deviceMemory <= 4) notes.push('Cihaz belleği düşük görünüyor (≈' + navigator.deviceMemory + ' GB). "Gemma 3 270M IT" veya "Qwen2.5 0.5B" gibi en küçük Edge modelini seç.');
  return { blocked: false, text: notes.join(' ') };
}
async function getWllama() {
  if (!wasmWorks()) throw new Error(NO_WASM);
  if (engine.wllama) return engine.wllama;
  const mod = await import('./vendor/wllama/index.js');
  engine.wllama = new mod.Wllama({ default: new URL('./vendor/wllama/wllama.wasm', location.href).href }, mod.LoggerWithoutDebug ? { logger: mod.LoggerWithoutDebug } : {});
  steadyList(engine.wllama.modelManager);
  return engine.wllama;
}
/* Bir model inerken önbellek listesi okunur, o sırada başka bir indirme bitip geçici kaydını silerse tarayıcı "dosya bulunamadı" (NotFoundError) der ve
   bütün liste reddedilir: inmiş model "hata" yazıyordu. Liste yeniden okunur. */
function steadyList(mm) {
  const c = mm?.cacheManager; if (typeof c?.list !== 'function') return mm;
  const list = c.list.bind(c);
  c.list = async () => { for (let left = 5; ; left--) try { return await list(); } catch (e) { if (e?.name !== 'NotFoundError' || left <= 0) throw e; } };
  return mm;
}

function hardStopWllama(w = engine.wllama) {
  if (!w) return false;
  if (engine.wllama === w) {
    engine.wllama = null;
    engine.kind = 'none';
    engine.hardStopped = true;
    lastRun = null;
    setModelUi('', 'Model durduruldu — yeniden yükle');
  }
  try { Promise.resolve(w.exit?.()).catch(() => {}); } catch {}
  return true;
}

/* Hata → sohbet mesajı: sunucunun ham İngilizce metni ya da kod yerine ne olduğu + ne yapılacağı (errtext.js);
   ham mesaj "Teknik ayrıntı" altında katlı durur. */
const engineCtx = (e) => ({ kind: engine.kind, provider: engine.kind === 'openai' ? CFG.api.provider : '', base: engine.kind === 'openai' ? CFG.api.base : '', model: e?.model || (engine.kind === 'openai' ? CFG.api.model : ''), key: CFG.api.key });
function errInto(m, e, ctx = engineCtx(e)) {
  const x = explainError(e, ctx); m.err = true; m.text = errorMarkdown(x);
  if (x.detail) m.errDetail = x.detail; else delete m.errDetail;
  return x;
}

/* Yerel model soruyu bu kadarlık dilimlerle okur: her dilimden sonra ilerleme bildirir ve iptale bakar. Varsayılan (2048) dilimle
   uzun bir soru tek parça okunuyor, ilerleme görünmüyor ve iptal okuma bitene dek görülmüyordu.
   Görsel okuyan (mmproj) modelde dilim küçültülmez: çalıştırıcı bir görseli tek dilimde okumak ister, dar dilim görsel ayrıntısını kısar. */
const readBatch = (useGpu, vision = false) => (vision ? undefined : useGpu ? 256 : 128);
/* Okuma sırasında Durdur'dan sonra çalıştırıcının kendiliğinden durması için beklenecek süre (ms): son dilimin 2,5 katı, 1,5–8 sn arası;
   henüz hiçbir dilim bitmediyse 4 sn. */
const readPatience = (stepMs) => Math.min(8000, Math.max(1500, stepMs > 0 ? Math.round(stepMs * 2.5) : 4000));
/* Tarayıcıdaki yerel modelde istek bağlamı aşarsa çalıştırıcı hiç cevap vermez ("request exceeds the available context size").
   Bu yüzden istek gönderilmeden önce modelin kendi sözlüğüyle ölçülür; sığana dek en eski geçmiş atılır, sonra en uzun parça kırpılır
   (compact.js fitMessages). lastFit: son isteğin ölçümü (sohbet durumu ve ipucu için). */
let lastFit = null;
let lastRun = null; /* yerel modelin son cevabındaki hız: okunan / yazılan token ve süreleri (çalıştırıcının kendi ölçümü) */
async function fitLocal(w, messages, maxTokens, turnAt = -1) {
  let nctx = engine.nctx; try { nctx = w.getLoadedContextInfo?.()?.n_ctx || nctx; } catch {}
  const limit = promptLimit(nctx, maxTokens);
  if (!limit) return messages;
  const count = async (t) => { if (!t) return 0; try { return (await w.tokenize(t)).length; } catch { return Math.ceil(t.length / 2.5); } };
  try {
    const r = await fitMessages(messages, { count, limit, turnAt });
    lastFit = { dropped: r.dropped, clipped: r.clipped, tokens: r.tokens, limit, nctx, at: Date.now() };
    return r.messages;
  } catch (e) { console.warn('Bağlama sığdırma atlandı:', e); return messages; }
}
async function chatStream(messages, { maxTokens = CFG.maxTokens, temperature = CFG.temperature, signal, onToken, onUsage, demo, responseFormat, model, onThink, onFinish, onAct, onProgress, speed, turnAt = -1 } = {}) {
  memUse.chat = Date.now(); /* cihaz yöneticisi: sohbet modelinin son kullanımı */
  let out = '';
  /* <think>…</think> (Qwen3, DeepSeek R1, QwQ…) cevaba karışmaz: düşünce onThink'e, cevap onToken'a (thinkstream.js) */
  const sp = thinkSplitter();
  const think = (t) => { if (!signal?.aborted && t) onThink?.(t); };
  const put = (o) => { if (o.think) think(o.think); if (o.text) { out += o.text; onToken?.(o.text); } };
  const emit = (t) => { if (signal?.aborted) return; put(sp.push(t || '')); };
  const side = { onThink: think, onFinish, onAct };
  const done = async () => {
    if (!onUsage) return;
    const input = Array.isArray(messages) ? messages.map((m) => m.content || '').join('\n') : '';
    try {
      const [prompt, completion] = await Promise.all([perf.count(input), perf.count(out)]);
      onUsage({ prompt, completion, engine: perf.state().mode });
    } catch {
      try { onUsage({ prompt: estimateTokens(input), completion: estimateTokens(out) }); } catch {}
    }
  };
  try {
    if (signal?.aborted) throw new DOMException('İptal edildi', 'AbortError');
    /* yerel şablonlar (Gemma…) rolleri sıkı ister: system ilk kullanıcı mesajına katılır, roller sırayla gider */
    if (engine.kind === 'server') await ownServerLocal(signal);
    if (engine.kind === 'server') return await streamSSE('/api/llm/chat', {}, { messages: alternateRoles(messages), stream: true, temperature, max_tokens: maxTokens, ...(responseFormat ? { response_format: responseFormat } : {}) }, { signal, onToken: emit, ...side });
    if (engine.kind === 'openai') {
      const base = CFG.api.base.replace(/\/+$/, ''); await learnRemote(CFG.api, { signal });
      return await streamSSE(base + '/chat/completions', CFG.api.key ? { Authorization: 'Bearer ' + CFG.api.key } : {}, { model: model || CFG.api.model || undefined, messages: alternateRoles(messages), stream: true, temperature, max_tokens: maxTokens, ...(responseFormat ? { response_format: responseFormat } : {}) }, { signal, onToken: emit, ...side });
    }
    if (engine.kind === 'demo') {
      const text = demo || 'Demo kipi: model yüklü değil.';
      for (let i = 0; i < text.length; i += 6) { if (signal?.aborted) break; emit(text.slice(i, i + 6)); await new Promise((r) => setTimeout(r, 12)); }
      return;
    }
    const w = engine.wllama;
    if (!w) throw new Error(engine.hardStopped ? 'Model durduruldu. Model seç → yeniden yükle.' : 'Model yüklü değil. Model seç → Yükle (ya da Demo kipini dene).');
    /* Durdur, model soruyu okurken (henüz sözcük yokken) gelirse: çalıştırıcı iptali okuduğu dilimin sonunda görür. O kadar beklenir ki model
       yüklü kalsın — eskiden hemen kapatılıyor, kullanıcı modeli yeniden seçip yüklemek zorunda kalıyordu. Sabır son dilimin süresine göre
       (1,5–8 sn; ilk dilim bitmeden 4 sn); dolarsa çalıştırıcı yine kapatılır (takılan model için kurtarma). */
    let stepMs = 0, stepAt = 0;
    const guard = createStopGuard({ signal, hasOutput: () => !!out, activeTasks, hardStop: () => hardStopWllama(w), patience: () => readPatience(stepMs) });
    const work = (async () => {
      try {
        const fitted = await fitLocal(w, messages, maxTokens, turnAt); /* turnAt: ajanın araç turlarında kullanıcının sorusunun yeri (soru hiçbir zaman atılmaz) */
        if (signal?.aborted) throw new DOMException('İptal edildi', 'AbortError');
        /* return_progress: çalıştırıcı soruyu okurken kaç sözcük parçasını bitirdiğini bildirir → "Model soruyu okuyor… %N" (bekçi de canlı sayar) */
        const t0 = Date.now(); stepAt = t0;
        const stream = await w.createChatCompletion({ messages: wllamaMedia(alternateRoles(fitted)), stream: true, max_tokens: maxTokens, temperature, abortSignal: signal, return_progress: true, ...(responseFormat ? { response_format: responseFormat } : {}) });
        for await (const chunk of stream) {
          /* İptalden sonra gelen parçalar yok sayılır ama akış sonuna dek okunur: çalıştırıcı iptali kendi hatasıyla bildirir; döngü yarıda
             bırakılırsa o hata sahipsiz kalır (konsolda "Operation aborted"). */
          if (signal?.aborted) continue;
          const pp = chunk?.prompt_progress;
          if (pp) { const now = Date.now(); if (pp.processed > pp.cache) stepMs = now - stepAt; stepAt = now; }
          if (pp && !signal?.aborted) { onAct?.(); onProgress?.({ total: pp.total, cache: pp.cache, processed: pp.processed, elapsedMs: Date.now() - t0 }); }
          /* hız kaydı yalnız sohbet cevabında (speed): özet, çeviri, hız sınaması gibi yan çağrılar "son cevap" satırını ezmesin */
          const tm = chunk?.timings; if (speed && tm && (tm.prompt_n > 0 || tm.predicted_n > 0)) lastRun = { promptN: tm.prompt_n || 0, promptMs: tm.prompt_ms || 0, cacheN: tm.cache_n || 0, outN: tm.predicted_n || 0, outMs: tm.predicted_ms || 0, at: Date.now() };
          const c = chunk?.choices?.[0]; const th = reasoningOf(c?.delta); if (th) think(th); const d = c?.delta?.content; if (d) emit(d); if (c?.finish_reason) onFinish?.(c.finish_reason);
        }
      } finally { guard.markDone(); }
    })();
    try { if (guard.stopped) await Promise.race([work, guard.stopped]); else await work; }
    finally { guard.cleanup(); }
  } finally { if (!signal?.aborted) put(sp.done()); await done(); }
}

/* wllama görsel girişi: OpenAI biçimindeki image_url (data: URL) → { type: 'image', data: bayt } */
const dataUrlBytes = (u) => { const b = atob(String(u).split(',')[1] || ''); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const wllamaMedia = (msgs) => msgs.map((m) => (Array.isArray(m.content) ? { ...m, content: m.content.map((c) => (c?.type === 'image_url' ? { type: 'image', data: dataUrlBytes(c.image_url?.url) } : c)) } : m));
/* ---------------- Durum ---------------- */
let notebooks = [], nb = null, sources = [], notes = [], outputs = [], chat = [], busy = false, abortCtl = null;
let chatGen = 0; /* açık sohbet değişince artar (başka defter, yeni sohbet, eski konu): gecikmeli bir iş yanlış sohbete yazmasın */
/* ---------------- Tarayıcı ajanı (agent-browser, Vercel Labs) — browser-ui.js ----------------
   (erken tanımlı: sohbet çizimi ve gönderim bunu kullanır; içindeki işlevler sonra çağrılır) */
const AB = createBrowserChat({
  el, md, uid, toast, complete, needModel, ask, showInVitrin, YES_RX, NO_RX,
  chat: () => chat, push: (...ms) => chat.push(...ms), nb: () => nb, renderChat, persistChat, chatTask,
  serverOk: async () => { try { return !!(await window.defterHub?.server?.(true))?.ok; } catch { return false; } },
  /* ekran görüntüsü kartı: alt yazısız (başlık kartta), erişilebilir adı sayfanın adı */
  media: (m, alt = 'Ekran görüntüsü') => {
    const mm = withBlob(m); if (!mm.img) return el('span');
    const n = mediaCard({ ...mm, text: '' }, { key: vKey(m, 'media'), onOpen: () => showInVitrin(m, 'media'), onFloat: () => showInVitrin(m, 'media', { floating: true }) });
    const i = n.querySelector('img'); if (i) i.alt = alt; n.querySelector('.cpCard')?.setAttribute('aria-label', `Görseli aç: ${alt}`);
    return n;
  },
});
/* bilimsel araştırma kipi: 'off' | 'fast' | 'deep' (yalnız bu cihazda hatırlanır) */
let sciMode = (() => { try { const v = localStorage.getItem('class-sci'); return v === 'fast' || v === 'deep' ? v : 'off'; } catch { return 'off'; } })();
const activeTasks = new Set();
let stoppedAt = 0; /* cevabın yarıda kesildiği son an (Durdur ya da zaman aşımı): kesilen cevabın ardından otomatik iş başlatılmaz */
const memUse = { chat: 0, mt: 0 }; let mtBusy = 0, chatParked = '', unread = 0; /* unread: arka planda biten işler (rozet) */ /* cihaz yöneticisi: modellerin son kullanımı (ayrıntı: "Cihaz yöneticisi" bölümü) */
let bumpActivity = () => {};
/* Durdur düğmesi yalnız simgedir; yazısı ekran okuyucuda ve üzerine gelince okunur */
function stopTx(p, t) { p.title = t; p.setAttribute('aria-label', t); p.lastElementChild.textContent = t; p.classList.toggle('wait', t !== 'Durdur'); }
function busyUi(on) {
  const s = $('#send'), p = $('#stop'), g = $('#genStop');
  if (s) s.hidden = on;
  if (p) { p.hidden = !on; if (on) stopTx(p, 'Durdur'); }
  if (g && !on) g.textContent = 'Durdur';
}
function beginTask(label = '') {
  if (busy) return null;
  thTag(); taskTh = thr; /* iş sürerken düşen mesajlar işin başladığı konuya gider */
  const ctl = new AbortController();
  ctl.label = label; ctl.startedAt = Date.now();
  activeTasks.add(ctl); abortCtl = ctl; busy = true; busyUi(true);
  return ctl;
}
function endTask(ctl) {
  thTag();
  if (engine.kind === 'wllama') memUse.chat = Date.now();
  activeTasks.delete(ctl);
  taskSignal(ctl);
  if (abortCtl === ctl) abortCtl = activeTasks.size ? [...activeTasks].at(-1) : null;
  busy = activeTasks.size > 0;
  busyUi(busy);
}
function abortTasks(reason = 'Kullanıcı durdurdu') {
  const pending = [...activeTasks].filter((ctl) => !ctl.signal.aborted);
  if (!pending.length) return false;
  stoppedAt = Date.now();
  for (const ctl of pending) ctl.abort(reason);
  const p = $('#stop'), g = $('#genStop');
  if (p && !p.hidden) stopTx(p, 'Durduruluyor…');
  if (g && !g.hidden) g.textContent = 'Durduruluyor…';
  return true;
}
const enabledSources = () => sources.filter((s) => s.enabled !== false);
const ctxAuto = () => !CFG.ctxSet && CFG.ctx === CFG_DEF.ctx; /* Ayarlar → Bağlam "Otomatik": kullanıcı bir boy seçmemiş */
const budgetChars = (reserve = 0) => Math.max(1500, Math.round((engine.nctx - 900) * 2.4) - reserve);

/* ---------------- Görünüm ---------------- */
/* Kaynak kartı: tür rengindeki simge, ad, alt satırda (varsa) yazar-yıl, alan adı/tür ve boyut; karta dokununca kaynak okunur.
   ⋯ menüsü: Aç, Bilgileri düzenle, Atıf, Yalnız bunu seç, Kopyala, Kaldır; kaldırınca birkaç saniye "Geri al" çıkar.
   Her değişiklik önce veritabanına (IndexedDB) yazılır; yazılamazsa ekran eski haline döner ve hata bildirilir. */
let srcUndo = [], srcQuery = '', srcQueryNb = null;
const srcJobs = new Map(); /* okunan / kaydedilen dosyalar: id → { nbId, name, state: busy|ok|err, msg } */
function dbErr(e) {
  if (e?.db) return e.message;
  const n = e?.name || '', m = String(e?.message || e || '');
  if (n === 'QuotaExceededError' || /quota|depolama dolu/i.test(m)) return 'Tarayıcı depolama alanı dolu. Kullanmadığın kaynakları ya da not defterlerini silip tekrar dene.';
  if (n === 'InvalidStateError' || /başka bir sekmede|closing|closed/i.test(m)) return 'Veritabanına şu an yazılamıyor (sayfa başka sekmede güncelleniyor ya da tarayıcı depolamayı kısıtlıyor). Sayfayı yenileyip tekrar dene.';
  if (!m || /^(?!Error$)\w+(?:Error|Exception)$/.test(n)) return 'Cihazdaki kayda ulaşılamadı. Sayfayı yenileyip tekrar dene.'; /* tarayıcının İngilizce cümlesi gösterilmez */
  return m;
}
async function saveSrc(s) { try { await DB.put('sources', s); } catch (e) { throw new Error(dbErr(e)); } }
/* Seçim değişikliği: hepsi yazılamazsa geri alınır */
async function setEnabled(list, on) {
  const changed = list.filter((s) => (s.enabled !== false) !== on);
  for (const s of changed) s.enabled = on;
  try { for (const s of changed) await saveSrc(s); }
  catch (e) { for (const s of changed) { s.enabled = !on; DB.put('sources', s).catch(() => {}); } notify(`Seçim kaydedilemedi: ${e.message}`, { kind: 'err' }); }
  renderSources();
}
function srcCard(s) {
  const on = s.enabled !== false, k = srcClass(s), meta = srcMeta(s), url = srcUrl(s), link = srcLink(s);
  const cb = el('input', { type: 'checkbox', className: 'chk', checked: on, ariaLabel: `${s.title}: sohbette kullan` });
  cb.onchange = () => setEnabled([s], cb.checked);
  const more = el('button', { type: 'button', className: 'sMore', title: 'Diğer', ariaLabel: `${s.title}: seçenekler`, innerHTML: IC.more });
  more.onclick = (e) => { e.stopPropagation(); showMenu(more, [
    { icon: 'expand', label: 'Aç', run: () => openSource(s) },
    { icon: 'edit', label: s.cite ? 'Bilgileri düzenle' : 'Künye ekle / düzenle', sub: s.cite ? '' : 'Yazar, yıl, dergi, DOI', run: () => srcEd.edit(s) },
    { icon: 'quote', label: 'Atıf', sub: s.cite || url ? 'APA, MLA, Chicago, Harvard, IEEE, BibTeX, RIS' : 'Önce künye girilmeli', run: () => srcEd.openBib(s) },
    ...(link ? [{ icon: 'jump', label: url ? 'Sayfayı yeni sekmede aç' : 'DOI sayfasını aç', run: () => window.open(link, '_blank', 'noopener') }] : []),
    { icon: 'check', label: 'Yalnız bunu seç', run: () => onlySource(s) },
    { icon: 'copy', label: 'Metni kopyala', run: () => navigator.clipboard?.writeText(s.text).then(() => notify(`“${s.title}” metni kopyalandı.`, { kind: 'ok' }), () => notify('Kopyalanamadı: tarayıcı panoya izin vermedi.', { kind: 'err' })) },
    '-', { icon: 'trash', label: 'Kaldır', danger: true, run: () => removeSource(s) },
  ], { title: s.title }); };
  const open = el('button', { type: 'button', className: 'sOpen', title: `${s.title}\n${meta}${s.addedAt ? `\nEklendi: ${fmtDate(s.addedAt)}` : ''}`, ariaLabel: `${s.title} kaynağını aç (${meta})` },
    el('b', { textContent: s.title }), el('small', { textContent: meta }));
  const li = el('li', { className: 'srcItem' + (on ? '' : ' off') }, el('span', { className: 'sIc', innerHTML: KIC[k] || KIC.file }), open, more, el('label', { className: 'sChk' }, cb));
  li.dataset.k = k; li.dataset.id = s.id;
  li.onclick = (e) => { if (!e.target.closest('.sMore,.sChk')) openSource(s); };
  return li;
}
function srcUndoRow(u) {
  const b = el('button', { type: 'button', textContent: 'Geri al' }); b.onclick = () => undoRemove(u); u.btn = b;
  return el('li', { className: 'srcUndo', role: 'status' }, el('span', { textContent: `“${u.s.title}” kaldırıldı` }), b);
}
const srcPendRow = (j) => el('li', { className: 'srcPend', ariaBusy: 'true' }, el('span', { className: 'spin', ariaHidden: 'true' }), el('span', { className: 'spT' }, el('b', { textContent: j.name }), el('small', { textContent: j.msg })));
function renderJobs() {
  const ul = $('#srcJobs'); if (!ul) return;
  const js = [...srcJobs.values()].filter((j) => j.nbId === nb?.id);
  ul.hidden = !js.length;
  ul.replaceChildren(...js.map((j) => el('li', { className: 'adJob ' + j.state }, el('span', { className: j.state === 'busy' ? 'spin' : 'adSt', ariaHidden: 'true', textContent: j.state === 'ok' ? '✓' : j.state === 'err' ? '!' : '' }),
    el('span', { className: 'spT' }, el('b', { textContent: j.name }), el('small', { textContent: j.msg })))));
}
const setSrcQuery = (v) => { srcQuery = v; const i = $('#srcQ'); if (i && i.value !== v) i.value = v; renderSources(); };
/* Genel sohbette aynı sayfanın adı Dosyalar'dır: düğmesi ve yazılı cevaplar da öyle der */
function srcWords(W) {
  const p = $('#panelSources'); if (p.dataset.w === W.n) return; p.dataset.w = W.n; const file = W.n === 'dosya';
  for (const e of [p, $('#srcList')]) e.setAttribute('aria-label', W.S); p.querySelector('h2').textContent = W.S;
  $('#addFile span').textContent = file ? 'Dosya ekle' : 'Kaynak ekle'; $('#srcHint b').textContent = `Henüz ${W.n} yok`;
  $('#srcQ').placeholder = `${W.S}da ara`; $('#srcQ').setAttribute('aria-label', `${W.S}da ara (ad, yazar, yıl, dergi, DOI)`);
}
function renderSources() {
  const ul = $('#srcList'), W = srcSay(); srcWords(W);
  if (srcQueryNb !== (nb?.id ?? null)) { srcQueryNb = nb?.id ?? null; srcQuery = ''; const i = $('#srcQ'); if (i) i.value = ''; }
  const had = ul.contains(document.activeElement) ? document.activeElement : null, focusId = had?.closest('li')?.dataset.id, focusCls = had?.className;
  const q = srcQuery.trim(), shown = q ? sources.filter((s) => srcMatch(s, q)) : sources;
  const rows = shown.map(srcCard);
  /* art arda kaldırılanlar: en son kaldırılan önce yerine konur, sıra ancak böyle tutar */
  if (!q) for (const u of [...srcUndo].reverse()) if (u.nbId === nb?.id) rows.splice(Math.min(u.at, rows.length), 0, srcUndoRow(u));
  const busy = [...srcJobs.values()].filter((j) => j.state === 'busy' && j.nbId === nb?.id);
  rows.unshift(...busy.map(srcPendRow));
  if (q && !shown.length) {
    const clr = el('button', { type: 'button', textContent: 'Aramayı temizle' }); clr.onclick = () => { setSrcQuery(''); $('#srcQ')?.focus(); };
    rows.push(el('li', { className: 'srcNone', role: 'status' }, el('span', { textContent: `“${q}” ile eşleşen ${W.n} yok.` }), clr));
  }
  ul.replaceChildren(...rows); warmSoon();
  ul.setAttribute('aria-busy', String(busy.length > 0));
  /* yeniden çizimde odak kaybolmasın (klavyeyle seçip geçerken) */
  if (focusId) ul.querySelector(`li[data-id="${CSS.escape(focusId)}"] ${focusCls?.includes('chk') ? 'input.chk' : focusCls?.includes('sMore') ? '.sMore' : '.sOpen'}`)?.focus({ preventScroll: true });
  const on = enabledSources().length;
  $('#srcCount').textContent = q ? `${shown.length}/${sources.length} ${W.n}` : `${sources.length} ${W.n} · ${on} seçili`;
  $('#srcHint').hidden = sources.length > 0 || busy.length > 0;
  $('#srcTools').hidden = !sources.length;
  const sa = $('#panelSources .selall'); sa.hidden = !shown.length;
  sa.querySelector('span').textContent = q ? 'Görünenlerin tümünü seç' : 'Tümünü seç';
  const onShown = shown.filter((s) => s.enabled !== false).length;
  $('#selAll').checked = shown.length > 0 && onShown === shown.length;
  $('#selAll').indeterminate = onShown > 0 && onShown < shown.length;
  paintBoxHint();
  renderSideTags();
  renderJobs();
}
function openSource(s) {
  const d = $('#citeDlg'), body = $('#citeBody'), meta = $('#citeMeta'), url = srcUrl(s), link = srcLink(s), ref = $('#citeRef'), ed = $('#citeEdit');
  $('#citeTitle').textContent = s.title;
  meta.replaceChildren(srcMeta(s) + (s.addedAt ? ` · ${fmtDate(s.addedAt)}` : ''));
  if (link) meta.append(' · ', el('a', { href: link, target: '_blank', rel: 'noopener noreferrer', textContent: url ? 'Sayfayı aç' : 'DOI sayfası' }));
  meta.hidden = false;
  /* künye: APA 7 (kaçışlı HTML) */
  ref.hidden = !s.cite; ref.innerHTML = s.cite ? citeHtml({ ...s.cite, title: s.cite.title || s.title }, 'apa') : '';
  ed.hidden = false; ed.textContent = s.cite ? 'Bilgileri düzenle' : 'Künye ekle'; ed.onclick = () => { d.close(); srcEd.edit(s); };
  body.classList.toggle('prose', !s.lang);
  if (s.lang) body.innerHTML = codeHtml(s.text, s.lang, s.title); else body.textContent = s.text;
  if (!d.open) d.showModal();
  body.scrollTop = 0;
}
async function onlySource(s) {
  const prev = sources.map((x) => [x, x.enabled !== false]);
  try { for (const x of sources) { const want = x === s; if ((x.enabled !== false) !== want) { x.enabled = want; await saveSrc(x); } } }
  catch (e) { for (const [x, v] of prev) { if ((x.enabled !== false) !== v) { x.enabled = v; DB.put('sources', x).catch(() => {}); } } notify(`Seçim kaydedilemedi: ${e.message}`, { kind: 'err' }); }
  renderSources();
}
async function removeSource(s) {
  const at = sources.indexOf(s); if (at < 0) return;
  try { await DB.del('sources', s.id); } catch (e) { notify(`“${s.title}” kaldırılamadı: ${dbErr(e)}`, { kind: 'err' }); return; }
  sources = sources.filter((x) => x !== s);
  /* satır 8 sn sonra gider; kayıt “geri al” geçmişinde kalır */
  const u = { s, at, nbId: s.nbId, undo: trashUndo('sources', s, at) };
  srcUndo.push(u); setTimeout(() => { if (!srcUndo.includes(u)) return; srcUndo = srcUndo.filter((x) => x !== u); if ($('#srcList .srcUndo')) renderSources(); }, 8000);
  renderSources(); touchNb();
  if (srcQuery.trim()) trashNote(`“${qt(s.title, 50)}” kaldırıldı.`, u.undo); /* arama açıkken satır listede görünmez */
  else u.btn?.focus({ preventScroll: true });
}
async function undoRemove(u) {
  try { await u.undo(); } catch (e) { notify(`Geri alınamadı: ${e.message}`, { kind: 'err' }); return; }
  $(`#srcList li[data-id="${CSS.escape(u.s.id)}"] .sOpen`)?.focus({ preventScroll: true });
}
/* Künye penceresinin kaydı: önce veritabanı, sonra liste */
async function updateSource(next) {
  const i = sources.findIndex((x) => x.id === next.id);
  if (i < 0) throw new Error('Kaynak bu not defterinde bulunamadı (kaldırılmış olabilir)');
  await saveSrc(next); sources[i] = next; renderSources(); touchNb();
  return next;
}
function renderNotes() { renderOutputs(); }
async function delNote(n) { await DB.del('notes', n.id); notes = notes.filter((x) => x.id !== n.id); renderOutputs(); }
/* Düğmeyle silme (not, çıktı, kaynak) soru sormaz; kaydın kendisi ve listedeki yeri saklanır. Bildirimdeki “Geri al” ile sohbete yazılan “geri al”
   aynı işi yapar (record → undoOnce). Kayıt delNote'un içinde tutulmaz: geri alma işleri de onu çağırıyor. */
const TRASH = { notes: ['notunu sil', 'Notu sil'], outputs: ['çıktısını sil', 'Çıktıyı sil'], sources: ['kaynağını kaldır', 'Kaynağı kaldır'] };
const trashNote = (text, undo) => notify(text, { action: { label: 'Geri al', run: () => undo().catch((e) => notify(`Geri alınamadı: ${e?.message || e}`, { kind: 'err' })) } });
function trashUndo(store, x, at) {
  const undo = () => putBack(store, x, at);
  return window.defterJarvis?.record?.({ said: `${qt(x.title, 50)} ${TRASH[store][0]}`, label: TRASH[store][1], undo }) || undo;
}
async function trashItem(store, x) {
  const at = (store === 'notes' ? notes : outputs).findIndex((y) => y.id === x.id); if (at < 0) return;
  try { if (store === 'notes') await delNote(x); else { await DB.del('outputs', x.id); outputs = outputs.filter((y) => y.id !== x.id); renderOutputs(); } }
  catch (e) { notify(`“${qt(x.title, 50)}” silinemedi: ${dbErr(e)}`, { kind: 'err' }); return; }
  if (chat.some((m) => m.outId === x.id)) renderStay(); /* sohbetteki kartı */
  trashNote(`“${qt(x.title, 50)}” silindi.`, trashUndo(store, x, at)); touchNb();
}
async function putBack(store, x, at) {
  if (!notebooks.some((n) => n.id === x.nbId)) throw new Error('o defter silinmiş');
  if (x.todo && (await DB.all('notes')).some((n) => n.todo && n.nbId === x.nbId)) return; /* liste bu arada değişti: Yapılacaklar notu kendiliğinden yeniden yazıldı */
  try { await DB.put(store, x); } catch (e) { throw new Error(dbErr(e)); }
  if (store === 'sources') srcUndo = srcUndo.filter((u) => u.s !== x);
  if (nb?.id !== x.nbId) return; /* başka defter açık: kayıt kendi defterine döndü, açık listeye karışmaz */
  const L = store === 'sources' ? sources : store === 'notes' ? notes : outputs;
  if (!L.some((y) => y.id === x.id)) L.splice(Math.min(at, L.length), 0, x);
  if (store === 'sources') renderSources(); else renderOutputs();
  if (chat.some((m) => m.outId === x.id)) renderStay();
  touchNb();
}
function openNote(n) {
  const dlg = $('#vwDlg'); const actions = $('#vwActions'); vwCleanup?.(); vwCleanup = null;
  $('#vwTitle').textContent = n.title;
  actions.replaceChildren(
    el('button', { className: 'btn sm', type: 'button', textContent: 'Sohbette göster', onclick: () => { dlg.close(); noteToChat(n); } }),
    el('button', { className: 'btn sm', type: 'button', textContent: 'Kopyala', onclick: (e) => { navigator.clipboard?.writeText(n.text); e.currentTarget.textContent = 'Kopyalandı'; } }),
    el('button', { className: 'btn sm', type: 'button', textContent: 'Sil', onclick: () => { dlg.close(); trashItem('notes', n); } }));
  const body = el('div', { className: 'vwNote mBd' }); body.innerHTML = md(n.text); $('#vwBody').replaceChildren(body);
  if (!dlg.open) dlg.showModal();
}
function noteToChat(n) { chat.push({ id: uid(), role: 'assistant', text: `**${n.icon || '📝'} ${n.title}**\n\n${n.text}`, at: Date.now() }); renderChat(); persistChat(); setTab('chat'); }
function outToChat(o) { chat.push({ id: uid(), role: 'assistant', kind: 'slides', outId: o.id, text: `${TYPES[o.type].emoji} ${o.title} (${TYPES[o.type].label})`, at: Date.now() }); renderChat(); persistChat(); setTab('chat'); }
let foldOld = true; /* sıkıştırılmış sohbette özetten önceki mesajlar katlı mı (yalnız görünüm; "Sohbeti sıkıştır" bölümü) */
const longHint = new Set(); /* "sohbet uzadı" ipucu defter başına bir kez */
/* katlamanın başladığı yer: özetten önceki son iki içerik mesajı (soru + cevap) görünür kalır; önceki bir özet varsa ondan öncesi katlıdır */
function foldStart(sumAt) {
  let seen = 0, at = sumAt;
  for (let i = sumAt - 1; i >= 0 && seen < 2; i--) {
    const m = chat[i]; if (thRoot(m)) continue;
    if (m.sum) break;
    at = i;
    if (!m.err && !m.card && !m.live && !isChatter(m, chat[i + 1])) seen++;
  }
  return at;
}
/* katlama açılıp kapanınca satır görünür kalır (önceden liste en başa atlıyordu); düğmeyle yapıldıysa odak da satırda kalır */
/* Ekranda katlamanın başladığı sıra (-1: katlama yok). İki nedenle katlanır: sıkıştırma özeti (özetlenen eski mesajlar) ve uzun sohbet
   (hız için yalnız son mesajlar çizilir). İkisinde de mesajlar silinmez; aynı satırdan açılır. bySum: sınırı özet belirledi. */
function foldPoint() {
  const s = lastSumIndex(chat); const sumFold = s > 0 ? foldStart(s) : -1;
  let at = windowStart(chat.length, { sumFold });
  while (at > 0 && at < chat.length && thRoot(chat[at])) at++; /* sınır konu yanıtına denk gelmesin (ana akışta çizilmez) */
  if (at >= chat.length) at = -1;
  return { at, bySum: sumFold > 0 && at === sumFold };
}
function showFold(focus) { const r = $('#msgs .foldRow'); if (!r) return; r.scrollIntoView({ block: foldOld ? 'start' : 'center' }); if (focus) r.focus({ preventScroll: true }); }
/* Değişmeyen düz mesajın balonu yeniden kurulmaz, yerinde kalır: her mesajda bütün sohbeti baştan çizmek uzun sohbette telefonu yarım saniye donduruyordu.
   Yalnız bu alanlardan oluşan mesajlar; kart, dosya, görsel, çalışma ve süren cevap her seferinde yeniden çizilir. */
const PLAIN = new Set(['id', 'at', 'role', 'text', 'cmd', 'th', 'reply', 'via', 'rx', 'pin', 'route' /* 2.1.32 ve öncesinden kalan alan; çizilmez */, 'cites', 'title', 'steps', 'stopped', 'incomplete', 'why', 'err', 'errDetail', 'model', 'shownAt', 'chatName']);
const drawn = new WeakMap(); /* mesaj → { n: balonu, k: görünüşünü belirleyen her şey } */
function plainKey(m, i, day) {
  if (m.live || !m.id) return ''; for (const f in m) if (!PLAIN.has(f) && m[f] !== undefined) return '';
  const R = thReplies(m.id), last = R.filter((x) => !x.live).at(-1) || R.at(-1);
  return JSON.stringify([i, day, m.id, m.at, m.role, m.text, m.cmd, m.th, m.reply, m.via, m.rx, m.pin, m.steps, m.stopped, m.incomplete, m.why, m.err, m.errDetail, retryable(m), goable(m), !!(halfOf(m) && askedOf(m)), R.length, last?.role, snip(last?.text || last?.atts?.map((a) => a.name).join(', ') || '', 52)]);
}
function mainNode(m, i, day) {
  const k = plainKey(m, i, day), old = k && drawn.get(m); if (old?.k === k) return old.n;
  const n = msgNode(m, i); if (k) drawn.set(m, { n, k }); return n;
}
/** Kutunun içini istenen sıraya getirir; yerinde duran öğeye dokunmaz. */
function place(box, want) {
  const keep = new Set(want); for (const n of [...box.childNodes]) if (!keep.has(n)) n.remove();
  let at = box.firstChild; for (const n of want) if (n === at) at = at.nextSibling; else box.insertBefore(n, at);
}
function renderChat() {
  const box = $('#msgs'), want = [];
  if (thr && !byId(thr)) { thr = null; replyTo = null; paintReplyBar(); } /* kök mesaj gitti (sohbet değişti / silindi) */
  thTag();
  box.classList.toggle('inTopic', !!thr); $('#panelChat')?.classList.toggle('inTopic', !!thr); /* konuda üst arama + şerit gizli (XML: bttTopSearchBar) */
  if (pane !== 'chat') renderPane();
  $('#panelChat')?.classList.toggle('chEmpty', !thr && !chat.length); /* boş sohbette aranacak mesaj yok: üst arama gizli */
  paintSearch();
  if (thr) { box.replaceChildren(); renderThread(box); markVitrin(); toLast(box); updateChatRail(); return; }
  if (!chat.length) {
    /* boş sohbet: kısa karşılama + tek sıra komut (dokununca sohbete gider). Bütün örnekler yardım kartında (help.js). Genel sohbetin boş ekranı genchat.js'te */
    const w = nb?.general ? genEmpty() : el('div', { className: 'welcome', innerHTML: '<h3>Kaynaklarınla sohbet et</h3><p>Sorunu yaz ya da ataş düğmesiyle dosya ekle (PDF, Word, metin, görsel).</p><p class="small">Yapabildiklerimi görmek için <span class="nw">“yardım” yaz.</span></p>' });
    if (!nb?.general) w.append(cmdSlide()); want.push(w);
  }
  /* sıkıştırılmış sohbet: özetlenen eski mesajlar tek satıra katlanır (silinmez; arama sırasında hepsi görünür).
     Sınır özetin kendisi değil, ondan önceki son soru-cevabın başıdır: az önce okunan cevap bir anda kaybolmaz (model de o iki mesajı görmeye devam eder). */
  const { at: foldAt, bySum } = foldPoint();
  const fold = foldOld && !chatF.q ? foldAt : -1, day = new Date().toDateString(); let folded = 0;
  chat.forEach((m, i) => { if (thRoot(m)) return; if (i < fold) { folded++; return; } const n = mainNode(m, i, day); n.hidden = !chatVisible(m); want.push(n); });
  if (foldAt > 0 && !chatF.q) {
    const n = chat.slice(0, foldAt).filter((m) => !thRoot(m)).length;
    const row = el('button', { type: 'button', className: 'foldRow', ariaExpanded: String(!folded), title: bySum ? 'Bu mesajlar özetlendi: model artık özeti ve yeni mesajları görüyor. Mesajlar silinmedi.' : 'Sohbet uzun olduğu için eski mesajlar gizlendi. Mesajlar silinmedi.', onclick: () => { foldOld = !foldOld; renderChat(); showFold(true); } },
      el('span', { className: 'foldN', textContent: `${n} eski mesaj` }), el('span', { className: 'foldGo', textContent: folded ? 'Göster' : 'Gizle' }));
    if (folded) want.unshift(row); else { const k = want.findIndex((x) => x.dataset.mid === chat[foldAt].id); if (k >= 0) want.splice(k, 0, row); }
  }
  place(box, want);
  paintNoHit(); paintLast(box);
  markVitrin(); /* oynayan ses / videonun kartında yeniden "Oynatılıyor" */
  toLast(box); updateChatRail(); genTell();
}
/** İşlem düğmeleri hep açık duran mesaj: en alttaki görünür cevap. */
function paintLast(box = $('#msgs')) {
  const all = [...box.querySelectorAll(':scope > .msg:not(.me):not([hidden])')], last = all.reverse().find((n) => n.querySelector(':scope > .acts'));
  for (const n of box.querySelectorAll(':scope > .msg.lastA')) if (n !== last) n.classList.remove('lastA');
  last?.classList.add('lastA');
}
/** Az mesajlı sohbette "Mesajlarda ara" gizlidir (yazıyla: "sohbette … ara"); arama açıkken hep görünür. Genel sohbette sayıya bakılmaz: yalnız istenince gelir. */
const FEW = 8;
function paintSearch() { $('#panelChat')?.classList.toggle('chFew', !chatF.q && !$('#chSearch')?.value && document.activeElement?.id !== 'chSearch' && (nb?.general || chat.length <= FEW)); }
/** Sohbetin arama kutusunu açar ve yazmaya hazırlar (Genel sohbet: başlık menüsü). */
function openChatSearch() { if (thr) closeThread(); setPane('chat'); $('#panelChat').classList.remove('chFew', 'chEmpty'); $('#chSearch')?.focus(); }
/* ---------- Konu görünümü (Blogger şablonu: #cmHolder.btt-in-topic-view, #bttTopicPageNav, .btt-topic-replies-divider) ----------
   Sohbette bir mesaja dokununca o mesaj ve yanıtları listelenir; yazma kutusu o konuya yanıt yazar (cevap da konuya gelir).
   Konudaki mesajlar m.th = kök mesajın kimliği taşır; ana akışta görünmez, kökün altında "N Yanıt · Son yanıt @…" çubuğu durur.
   Konunun içinde bir yanıta Yanıtla denince yanıt yine aynı konuya düşer, üstünde "@kime" alıntısı görünür (Blogger tek kat). */
let thr = null;      /* açık konunun kök mesajı */
let taskTh = null;   /* süren iş hangi konuda başladı */
const thSeen = new WeakSet();
const byId = (id) => (id ? chat.find((x) => x.id === id) : null);
const thRoot = (m) => (m.th && byId(m.th) ? m.th : null); /* kökü silinmiş yanıt ana akışa döner */
const thReplies = (id) => chat.filter((x) => x.th === id);
const thOk = (m) => !m.live && !m.card && !['cmds', 'help', 'topics'].includes(m.kind) && !thRoot(m);
const whoOf = (m) => (m.role === 'user' ? 'Sen' : 'Class');
/* Sohbeti kaydıran öğe: çoğu ekranda #msgs; alçak ekranda (yan çevrilmiş telefon, kısa pencere) sohbet tek parça kayar, o zaman panel ya da sütunlar.
   Önceden her yer #msgs'i kaydırıyordu: alçak ekranda defter en eski mesajdan açılıyor, yeni cevap ekranın altında kalıyordu. */
function chatScr() {
  const b = $('#msgs');
  for (let n = b; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n; }
  return b;
}
/* Cevap akarken yukarı kaydıran kişi yerinde kalır; sona dönünce akış yeniden izlenir. Yalnız uzaklığa bakmak yetmiyordu: her yeni kelime,
   sona 160 px'ten yakın olanı aşağı çektiği için yavaş kaydıran hiç yukarı çıkamıyordu */
let off = false, offY = 0, offH = 0;
const gap = (b) => b.scrollHeight - b.scrollTop - b.clientHeight;
const nearEnd = (px = 160, b = chatScr()) => !b || (!off && gap(b) < px);
let atEnd = true; /* kullanıcı sohbetin sonunda mı: klavye açılınca ya da telefon dönünce de sonda kalsın */
let scrNow = null, scrH = 0; /* son ölçülen kaydırma alanı: boyu ya da kendisi değiştiyse gelen "scroll" kullanıcıdan değildir */
const noteEnd = () => {
  const b = chatScr(); if (scrNow && (b !== scrNow || b.clientHeight !== scrH)) return; const y = b.scrollTop, h = b.scrollHeight;
  if (y < offY - 1 && h >= offH) off = gap(b) > 1; else if (gap(b) < (y > offY + 8 ? 160 : 24)) off = false; /* yazı kısalınca tarayıcının kendi kaydırması kullanıcıdan sayılmaz */
  offY = y; offH = h; atEnd = gap(b) < 160; endSync(b);
};
function toEnd() { const b = chatScr(); b.scrollTop = b.scrollHeight; atEnd = true; off = false; }
/* "En alta in": sohbette yukarıdayken yazı kutusunun üstünde çıkar; altta cevap yazılıyorsa noktası yanar */
const endBtn = el('button', { type: 'button', id: 'endBtn', className: 'pu-ib', title: 'En alta in', ariaLabel: 'En alta in', hidden: true, innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>', onclick: (e) => { toEnd(); endSync(); if (!e.detail && !matchMedia('(pointer: coarse)').matches) $('#q').focus({ preventScroll: true }); } }); /* klavyeyle (Enter) basılınca düğme gizlenir: odak kaybolmasın, kutuya geçsin */
const endSync = (b = chatScr()) => { const far = pane === 'chat' && gap(b) > 320; endBtn.hidden = !far; endBtn.classList.toggle('new', far && chat.some((m) => m.live)); };
endBtn.onmousedown = (e) => e.preventDefault(); /* odak yazı kutusunda kalır: telefonda klavye kapanıp açılmaz */
$('#composer').append(endBtn);
/** Çizim bitince görünecek yer: son mesaj. Ekrandan uzun yardım kartı başından gösterilir (başlık ve konu düğmeleri üstte kalmasın). */
function toLast(box) {
  toEnd();
  const n = byKind(box, 'help'), b = n && chatScr(); if (!n || n.offsetHeight <= b.clientHeight - 8) return;
  n.scrollIntoView({ block: 'start' }); atEnd = false;
}
const byKind = (box, kind) => { const m = chat[chat.length - 1]; return m?.kind === kind && !m.live ? box.querySelector(`.msg[data-mid="${CSS.escape(m.id || '')}"]`) : null; };
for (const s of ['#msgs', '#panelChat', '#cols']) $(s)?.addEventListener('scroll', noteEnd, { passive: true });
if (typeof ResizeObserver === 'function') {
  const ro = new ResizeObserver((es) => { const b = chatScr(), moved = b !== scrNow || b.clientHeight !== scrH; scrNow = b; scrH = b.clientHeight; if (nb && atEnd && moved && es.length) toEnd(); });
  for (const s of ['#msgs', '#panelChat', '#cols']) if ($(s)) ro.observe($(s));
}
const quoteOf = (m) => ({ id: m.id, who: whoOf(m), text: snip(m.text || m.atts?.map((a) => a.name).join(', ')) });
/* yeni düşen mesajı o anki konuya bağla: iş sürüyorsa işin başladığı konu, yoksa açık konu */
function thTag() {
  const th = busy ? taskTh : thr;
  for (const m of chat) { if (thSeen.has(m)) continue; thSeen.add(m); if (th && !m.th && m.id !== th && byId(th)) m.th = th; }
}
function openThread(id, { focus = false } = {}) {
  const m = byId(id); if (!m) return false;
  thTag(); thr = m.id; replyTo = quoteOf(m); paintReplyBar(); if (pane !== 'chat') setPane('chat');
  renderChat(); setTab('chat'); atEnd = false; chatScr().scrollTop = 0; $('#msgs .tpNav')?.scrollIntoView({ block: 'start' });
  if (focus) $('#q').focus({ preventScroll: true });
  return true;
}
function closeThread() {
  if (!thr) return; const id = thr;
  thTag(); thr = null; replyTo = null; paintReplyBar(); renderChat();
  const n = $('#msgs').querySelector(`[data-mid="${CSS.escape(id)}"]`); if (n) n.scrollIntoView({ block: 'center' });
}
function renderThread(box) {
  const root = byId(thr); const roots = chat.filter(thOk); const k = roots.indexOf(root);
  const prev = k > 0 ? roots[k - 1] : null, next = k >= 0 && k < roots.length - 1 ? roots[k + 1] : null;
  const dash = (cls, t, to) => el('button', { type: 'button', className: 'tpDash ' + cls, title: t, ariaLabel: t, disabled: !to, onclick: () => to && openThread(to.id) }, el('span', { className: 'tpCap', innerHTML: svg(cls === 'prev' ? '<path d="m15 5-7 7 7 7"/>' : '<path d="m9 5 7 7-7 7"/>', 'width="20" height="20"') }));
  const nav = el('div', { className: 'tpNav', role: 'navigation', ariaLabel: 'Konu' },
    el('button', { type: 'button', className: 'tpBack', title: 'Sohbete dön', ariaLabel: 'Sohbete dön', innerHTML: IC.back, onclick: closeThread }),
    el('div', { className: 'tpSlider' }, el('span', { className: 'tpStatus', textContent: k >= 0 ? `Konu ${k + 1} / ${roots.length}` : 'Konu' }),
      el('div', { className: 'tpDashes' }, dash('prev', 'Önceki konu', prev), dash('next', 'Sonraki konu', next))));
  const reps = thReplies(thr);
  const div = el('div', { className: 'tpDiv' + (reps.length ? '' : ' empty') }, el('span', { className: 'tpBadge', textContent: `${reps.length} Yanıt` }),
    el('span', { className: 'tpDivTx', textContent: reps.length ? 'Bu konudaki tüm yanıtlar sırayla listelendi:' : 'Bu mesaja henüz yanıt yazılmamış. İlk yanıtı aşağıdaki kutudan gönderebilirsin:' }));
  const rn = msgNode(root, chat.indexOf(root)); rn.classList.add('tpRoot');
  box.append(nav, rn, div, ...reps.map((m) => { const n = msgNode(m, chat.indexOf(m)); n.classList.add('tpRep'); n.hidden = !chatVisible(m); return n; }));
}
/* Ana akışta yanıtı olan mesajın altındaki çubuk (XML: .btt-card-open-bar + .btt-open-topic-pill) */
function threadBar(m) {
  const reps = thReplies(m.id); if (!reps.length) return '';
  const last = reps.filter((x) => !x.live).at(-1) || reps.at(-1);
  return el('button', { type: 'button', className: 'tpOpen', title: 'Konuyu aç: mesaj ve yanıtları', ariaLabel: `Konuyu aç, ${reps.length} yanıt`, onclick: (e) => { e.stopPropagation(); openThread(m.id); } },
    el('span', { className: 'tpPill', innerHTML: IC.chat }, el('b', { textContent: String(reps.length) })),
    el('span', { className: 'tpCntTx', textContent: `${reps.length} Yanıt` }),
    el('span', { className: 'tpLast' }, document.createTextNode('Son yanıt '), el('b', { textContent: '@' + whoOf(last) }), document.createTextNode(`: “${snip(last.text || last.atts?.map((a) => a.name).join(', ') || '…', 52)}”`)));
}
/* yazma kutusunun üstü: konuda "@Class konusuna yanıt yazıyorsun"; bir yanıta yanıtta alıntı + ✕ */
function paintReplyBar() {
  const bar = $('#replyBar');
  if (!replyTo) { bar.hidden = true; bar.replaceChildren(); return; }
  if (thr && replyTo.id === thr) bar.replaceChildren(el('div', { className: 'tpHead' }, el('span', { className: 'tpHeadIc', innerHTML: IC.reply }), el('span', { className: 'tpHeadTx' }, el('b', { textContent: '@' + replyTo.who }), document.createTextNode(' konusuna yanıt yazıyorsun'))));
  else bar.replaceChildren(quoteRef(replyTo), el('button', { type: 'button', className: 'attRm', title: thr ? 'Konuya yanıta dön' : 'Yanıtı iptal et', ariaLabel: thr ? 'Konuya yanıta dön' : 'Yanıtı iptal et', textContent: '✕', onclick: () => { replyTo = null; cancelReply(); } }));
  bar.hidden = false;
}
/* modele giden geçmiş: ana akışın son 6 içerik mesajı (araya giren uygulama komutları pencereyi doldurmaz; sohbet sıkıştırıldıysa
   özetten sonrası — compact.js contextWindow); konudaysa kökten önceki mesaj + kök + konunun son yanıtları.
   P: istek profili — telefondaki küçük modelde (yalın) geçmiş her iki görünümde de 4 mesajla sınırlıdır. */
const noWord = (m) => m.incomplete === 'stopped' && !m.stopped; /* "(Durduruldu.)": cevap değil, modele geçmiş diye gitmez */
let regenOf = null; /* süren "Yeniden üret": { gen, text: soru, had: başlarken duran mesajlar, off: yenilenen soru ve sonrası — yeni isteğin geçmişine girmez } */
const ctxMain = () => chat.filter((m) => !thRoot(m) && !m.err && !m.card && !m.live && !noWord(m) && !regenOf?.off.has(m));
function ctxPool(P = promptProfile(engine)) {
  const main = ctxMain();
  if (!thr) return contextWindow(main, P.keep, 2, P.cap, { dropChatter: P.dropChatter }).pool;
  const k = main.findIndex((m) => m.id === thr);
  const replies = thReplies(thr).filter((m) => !m.err && !m.live && !noWord(m) && !regenOf?.off.has(m));
  return P.lite ? [...main.slice(Math.max(0, k), k + 1), ...replies.slice(-(P.keep - 1))] : [...main.slice(Math.max(0, k - 1), k + 1), ...replies.slice(-5)];
}
/* Alıntılı gönderim ("Yanıtla" ya da konu görünümü): modele "şu mesaja yanıt" ön eki. Yalın istekte alıntı kısadır; konu kökü zaten geçmişin
   başında gittiği için yinelenmez (önceden kök 600 karakterle iki kez gidiyor, telefonda istek yeniden binlerce karaktere çıkıyordu). */
function withQuote(question, rq) {
  if (!rq) return question;
  const P = promptProfile(engine);
  if (P.lite && thr && rq.id === thr) return question;
  return `(${rq.who} mesajına yanıt: "${(chat.find((m) => m.id === rq.id)?.text || rq.text || '').slice(0, P.lite ? 200 : 600)}")\n\n${question}`;
}
/* sıkıştırılmış sohbetin özeti (yoksa ''): sistem notuna girer; konu görünümünde kullanılmaz */
const ctxSummary = () => (thr ? '' : contextWindow(ctxMain(), 6).summary);
/* Komutlar ve Konular sohbetin içinde: "komutlar" yazınca, Konular'a dokununca ya da "konular" yazınca (üstte Komutlar sekmesi yok)
   sohbete kaydırmalı bir şerit düşer (Konular şeridiyle aynı görünüm, .chRail). Komuta dokununca komut yazılmış gibi
   gönderilir (aynı onay kartı / ajan yolu, cevap sohbete); konuya dokununca o sohbet açılır. Sabit bir yerde durmaz. */
const cic = {
  video: sic('<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10.5 5-3v9l-5-3z"/>'),
  music: sic('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  image: sic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.6"/><path d="m21 16-5-5-8.5 9"/>'),
  speak: sic('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>'),
  web: sic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  chip: sic('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>'),
  team: sic('<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.3"/><path d="M15.5 14.6A4.5 4.5 0 0 1 21 19"/>'),
  bolt: sic('<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>'),
  pin: sic('<path d="M12 21s-6.5-5.4-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/><path d="m4 4 16 16"/>'),
  move: sic('<rect x="2.5" y="6" width="8" height="12" rx="2"/><rect x="13.5" y="6" width="8" height="12" rx="2"/><path d="M9 12h6m-2-2 2 2-2 2"/>'),
  game: sic('<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r=".9"/><circle cx="17.8" cy="13.8" r=".9"/>'),
  gear: sic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
};
const CMDS = [['zihin haritası çıkar', SIC.map], ['sesli özet hazırla', SIC.podcast], ['bilgi kartları yap', SIC.cards], ['quiz hazırla', SIC.quiz], ['görsel özet oluştur', SIC.infographic],
  ['ana fikirleri çıkar', SIC.fikir], ['SSS hazırla', SIC.sss], ['çalışma rehberi hazırla', SIC.rehber], ['bilgi sistemi çıkar', SIC.sistem], ['kaynaklardan özet çıkar', SIC.ozet], ['deniz kenarında gün batımı videosu oluştur', cic.video],
  ['sakin piyano müziği yap', cic.music], ['bir kedi resmi çiz', cic.image], ['son cevabı seslendir', cic.speak], ["web'de yapay zeka haberleri ara", cic.web],
  ['cihaz yöneticisi', cic.chip], ['mini ajan oluştur', cic.team], ['ajanlarım', cic.team], ['kısayol ekle', cic.bolt], ['konum gizliliği', cic.pin], ['yeni cihaza geç', cic.move],
  ['flash oynat', cic.game], ['ayarlar', cic.gear]];
function sendCmd(t) {
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; }
  if (q.value.trim()) { toast('Kutuda yazdığın bir şey var; önce onu gönder ya da sil.'); q.focus(); return; } /* taslak ezilmez */
  q.value = t; q.dispatchEvent(new Event('input'));
  $('#composer').requestSubmit();
}
const slideBtn = (label, ic, onclick, extra = {}) => el('button', { type: 'button', className: 'cmdB', innerHTML: ic || '', onclick, ...extra }, el('span', { textContent: label }));
function cmdSlide() {
  return el('div', { className: 'chRail mSlide', role: 'toolbar', ariaLabel: 'Komutlar: dokununca sohbete gönderilir' },
    ...CMDS.map(([t, ic]) => slideBtn(t, ic, () => sendCmd(t), { title: `“${t}” sohbete gönderilir`, ariaLabel: t })));
}
const topicLabel = (t) => { t = String(t || 'Sohbet'); return t.length > 34 ? t.slice(0, 32).trimEnd() + '…' : t; };
function topicSlide(m) {
  const list = m.topics || [];
  return el('div', { className: 'chRail mSlide', role: 'toolbar', ariaLabel: 'Konular: dokununca o sohbet açılır' },
    slideBtn('Yeni sohbet', IC.plus, () => newChat(), { title: 'Açık sohbet Konular’a taşınır, yeni sohbet başlar' }),
    ...list.map((it) => slideBtn(topicLabel(it.title), IC.chat, () => openTopic(it), { title: `${it.title} · ${fmtDate(it.at)} · ${it.n} mesaj`, ariaLabel: `${it.title}, ${it.n} mesaj` })),
    ...(list.length ? [slideBtn('Düzenle', IC.edit, () => openHist(), { title: 'Konuları silmek için listeyi aç' })] : []));
}
function slideNode(m) {
  const head = el('div'); head.innerHTML = md(m.text || '');
  return el('div', { className: 'slideMsg' }, head, topicSlide(m));
}
/** Yardım kartındaki örnek yazı kutusuna gelir (gönderilmez). Kutuda kullanıcının kendi yazısı varsa ezilmez. */
let helpFill = '';
function fillBox(t) {
  if (q.value.trim() && q.value !== helpFill) { toast('Kutuda yazdığın bir şey var; önce onu gönder ya da sil.'); q.focus(); return false; }
  helpFill = t; q.value = t; q.dispatchEvent(new Event('input')); q.focus(); q.setSelectionRange(t.length, t.length); return true;
}
const helpCard = () => helpNode({ el, md, fill: fillBox });
const topicsMsg = (h) => ({ topics: h.map((x) => ({ id: x.id, title: x.title, at: x.at, n: x.n })),
  text: h.length ? `**Konular** · ${h.length} eski sohbet. Dokununca o sohbet açılır; açık sohbet Konular’a taşınır.` : '**Konular** · henüz eski sohbet yok. **Yeni sohbet** ile başlayınca açık sohbet buraya taşınır.' });
/** Sohbete kart düşür: "cmds" → yardım kartı (help.js) | "topics" → konular şeridi; cmd: kullanıcının yazdığı (ya da dokunduğu) */
async function postSlide(kind, cmd) {
  if (!nb) { toast('Önce bir not defteri aç.'); return ''; }
  if (kind === 'topics' && nb.general) { const r = await appOp({ act: 'chatList' }); toast(r.text); return r.text; } /* Genel sohbette kart düşmez, soldaki liste açılır */
  let text, extra = {};
  if (kind === 'topics') ({ text, topics: extra.topics } = topicsMsg(await loadHist(nb.id)));
  else text = helpText();
  chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: cmd || (kind === 'topics' ? 'konular' : 'komutlar') });
  chat.push({ id: uid(), role: 'assistant', via: kind === 'topics' ? 'Konular' : 'Komutlar', at: Date.now(), kind: kind === 'topics' ? kind : 'help', text, ...extra });
  renderChat(); persistChat(); setTab('chat');
  return kind === 'topics' ? 'Konuları sohbete yazdım.' : HELP_SAY;
}
/* Sohbet: üstte arama; solda Blogger şablonundaki 3 simgeli ray (.cmPkr). Yeni sohbet ve önceki sohbetler Tartışma Konuları sekmesinde. */
const chatF = { q: '' };
const nq = (s) => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
function chatVisible(m) { if (chatF.q && !nq(m.text).includes(nq(chatF.q))) return false; if (regenOf?.gen === chatGen && m.role === 'user' && m.text === regenOf.text && !regenOf.had.has(m)) return false; /* yeniden üretilirken soru ikinci kez görünmez */ return true; }
/* Sohbet / Son Aktiviteler / Tartışma Konuları seçimi üstteki ⋮ menüsünde; menü her açılışta durumu okur (sabit ray yok) */
function updateChatRail() { const pc = $('#panelChat'); if (pc) pc.dataset.pane = pane; endSync(); }
function applyChatFilter() { for (const n of $('#msgs').children) { const m = n.classList.contains('msg') && !n.classList.contains('tpRoot') && byId(n.dataset.mid); if (m) n.hidden = !chatVisible(m); } paintNoHit(); paintLast(); paintSearch(); updateChatRail(); }
/* arama doluyken hiçbir mesaj uymuyorsa boş ekran yerine tek satır: ne arandığı ve aramayı temizleme düğmesi */
function paintNoHit() {
  const box = $('#msgs'); box.querySelector(':scope > .chNone')?.remove();
  if (!chatF.q || thr || !chat.length) return;
  if ([...box.children].some((n) => n.classList.contains('msg') && !n.hidden)) return;
  box.append(el('div', { className: 'chNone', role: 'status' }, el('span', { textContent: `“${chatF.q}” için sonuç yok.` }), el('button', { type: 'button', className: 'btn sm', textContent: 'Aramayı temizle', onclick: () => { clearChatFilter(); renderChat(); } })));
}
/* Arama süzgeci yeni mesaj gönderilince, sohbet ya da defter değişince kendiliğinden temizlenir (yoksa yeni mesaj ve cevabı görünmez, başka defter boş görünür). */
function clearChatFilter() { const inp = $('#chSearch'); const had = !!chatF.q || !!inp?.value; chatF.q = ''; if (inp) inp.value = ''; paintSearch(); return had; }
/* ---------- ⋮ menüsü: Geri al + Jarvis işleri (tek dokunuşla; sonuç sohbete yazılır, yazı kutusundaki taslak korunur) ---------- */
Object.assign(IC, {
  hist: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'),
  brain: svg('<path d="M9 4a3 3 0 0 0-3 3v.2A3 3 0 0 0 4 10a3 3 0 0 0 1 2.2A3 3 0 0 0 6 17a3 3 0 0 0 3 3V4z"/><path d="M15 4a3 3 0 0 1 3 3v.2a3 3 0 0 1 2 2.8 3 3 0 0 1-1 2.2 3 3 0 0 1-1 4.8 3 3 0 0 1-3 3V4z"/>'),
  todo: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>'),
  link: svg('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  timerOff: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4M9 2h6M4 4l16 16"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.8-2.4 2.3-2.4 3.8M12 17.5h.01"/>'),
  up: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'), down: svg('<path d="M12 5v14M19 12l-7 7-7-7"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
});
async function railCmd(text) {
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; }
  if (pane !== 'chat') setPane('chat');
  const draft = q.value; try { await jarvisCmd(text); } finally { if (draft && !q.value) { q.value = draft; q.dispatchEvent(new Event('input')); } }
}
/** Geri alınabilecek son iş (⋮ menüsündeki Geri al öğesi bunu gösterir); yoksa null. */
function undoInfo() {
  const J = window.defterJarvis;
  const e = J ? [...J.history()].reverse().find((h) => !h.undone && h.steps.some((x) => x.ok && x.undoable)) : null;
  return e ? `“${e.said.length > 60 ? e.said.slice(0, 58) + '…' : e.said}”` : null;
}
const paintUndo = () => {}; /* eski çağrılar için: Geri al artık menü açılınca hesaplanır */
/** Üstteki ⋮ menüsü: sık kullanılanlar. Ötekiler "Diğer…" altında; hepsi yazıyla da yapılır (help.js). */
function chatMenuItems() {
  const J = window.defterJarvis; const tm = J?.timers?.() || 0; const u = undoInfo();
  const n = chat.filter((m) => !m.card).length;
  return [
    { label: 'Sohbet', sub: `${n} mesaj`, icon: 'chat', check: pane === 'chat', run: () => setPane('chat') },
    { label: 'Son Aktiviteler', sub: 'Tüm mesajlar, en yeniden eskiye', icon: 'act', check: pane === 'act', run: () => setPane('act') },
    { label: 'Tartışma Konuları', sub: 'Konular ve önceki sohbetler', icon: 'topics', check: pane === 'top', run: () => setPane('top') },
    '-',
    { icon: 'plus', label: 'Yeni sohbet', sub: 'Açık sohbet Tartışma Konuları’na taşınır', run: () => paneNewChat() },
    { label: 'Geri al', sub: u || 'Geri alınacak iş yok', icon: 'undo', disabled: !u, run: () => railCmd('geri al') },
    ...(tm ? [{ label: 'Zamanlayıcıları iptal et', sub: `${tm} zamanlayıcı kurulu`, icon: 'timerOff', run: () => railCmd('zamanlayıcıyı iptal et') }] : []),
    { label: 'Neler yapabilirim?', sub: 'Örnek komutlar', icon: 'help', run: () => railCmd('neler yapabilirsin') },
    '-',
    { icon: 'share', label: 'Sohbeti indir (.md)', run: () => $('#expChat').click() },
    { icon: 'more', label: 'Diğer…', sub: 'Yapılacaklar, hafıza, son işlemler, başlık', run: () => showMenu($('#moreBtn'), moreMenuItems(), { title: 'Diğer' }), page: true },
    '-', { icon: 'trash', label: 'Not defterini sil', danger: true, run: () => nb && deleteNb(nb) },
  ];
}
function moreMenuItems() {
  return [
    { icon: 'back', label: 'Geri', page: true, run: () => openMore() },
    '-',
    ...(nb?.general ? [] : [{ label: 'Yapılacaklar', sub: 'Bu defterin listesi', icon: 'todo', run: () => railCmd('yapılacaklar') },
      { label: 'Hafıza', sub: '“hatırla: …” dediklerin', icon: 'brain', run: () => railCmd('neleri hatırlıyorsun') }]),
    { label: 'Son işlemler', sub: 'Bu oturumda yaptıklarım', icon: 'hist', run: () => railCmd('ne yaptın') },
    '-',
    nb?.general ? { icon: 'edit', label: 'Defterin adını değiştir', sub: nb.title, run: () => renameNb(nb) }
      : { icon: 'edit', label: 'Başlığı düzenle', run: () => { $('#nbTitle').focus(); $('#nbTitle').select(); } },
    { icon: 'share', label: 'Notları indir (.md)', run: () => $('#expNotes').click() },
    { label: 'En üste çık', icon: 'up', run: () => { setPane('chat'); chatScr().scrollTo({ top: 0, behavior: busy ? 'auto' : 'smooth' }); } }, /* yumuşak kaymayı akan cevap yarıda kesiyordu */
    { label: 'En alta in', icon: 'down', run: () => { setPane('chat'); toEnd(); endSync(); } },
    ...(window.defterShell?.wide?.() ? [{ icon: 'win', label: 'Pencere düzeni', check: window.defterShell?.dockOn?.(), run: () => window.defterShell?.toggleWm?.() }] : []),
    ...(nb?.general ? ['-', { icon: 'trash', label: 'Genel sohbeti tümüyle sil', sub: 'Bütün sohbetler, dosyalar ve notlar', danger: true, run: () => nb && deleteNb(nb) }] : []),
  ];
}
/** Genel sohbetin ⋮ menüsü: üst çubukta düğmesi kalmayan her şey. Sohbetin kendi işleri (adı, silme, indirme) adına dokununca açılan menüdedir (genchat.js). */
function genMenuItems() {
  const tm = window.defterJarvis?.timers?.() || 0, u = undoInfo(), dark = themeShown() !== 'light';
  return [
    { icon: 'undo', label: 'Geri al', sub: u || 'Geri alınacak iş yok', disabled: !u, run: () => railCmd('geri al') },
    ...(tm ? [{ label: 'Zamanlayıcıları iptal et', sub: `${tm} zamanlayıcı kurulu`, icon: 'timerOff', run: () => railCmd('zamanlayıcıyı iptal et') }] : []),
    { icon: 'help', label: 'Neler yapabilirsin?', sub: 'Örnek cümleler', run: () => railCmd('neler yapabilirsin') },
    '-',
    { icon: 'todo', label: 'Yapılacaklar', run: () => railCmd('yapılacaklar') },
    { icon: 'brain', label: 'Hafıza', sub: '“hatırla: …” dediklerin', run: () => railCmd('neleri hatırlıyorsun') },
    { icon: 'act', label: 'Son Aktiviteler', sub: 'Bütün sohbetlerdeki mesajlar', check: pane === 'act', run: () => setPane(pane === 'act' ? 'chat' : 'act') },
    '-',
    { icon: 'win', label: 'Görünüm', sub: dark ? 'Koyu tema' : 'Açık tema', run: () => $('#themeBtn')?.click() },
    ...($('#transBtn') ? [{ icon: 'link', label: 'Dili çevir', run: () => $('#transBtn').click() }] : []),
    ...($('#authorsBtn') ? [{ icon: 'smile', label: 'Yazarlar', run: () => $('#authorsBtn').click() }] : []),
    { icon: 'more', label: 'Diğer…', sub: 'Son işlemler, notları indir', run: () => showMenu(moreAt(), moreMenuItems(), { title: 'Diğer' }), page: true },
  ];
}
/** ⋮ menüsünün bağlı olduğu düğme: Genel sohbette kendi üst çubuğundaki. */
const moreAt = () => (nb?.general && $('#genMore')) || $('#moreBtn');
const openMore = () => showMenu(moreAt(), nb?.general ? genMenuItems() : chatMenuItems(), { title: 'Daha fazla' });

/* ---------- Son Aktiviteler / Tartışma Konuları (XML: #bttPanelActivity, #bttPanelTopics, .btt-panel-card) ----------
   Şablondaki gibi bütün "sayfalar" (bu defterin açık sohbeti + önceki sohbetleri) tek panelde:
   Son Aktiviteler: tüm mesajlar en yeniden eskiye; rozet hangi sohbette olduğunu söyler; dokununca o sohbet açılır ve mesaja gidilir.
   Tartışma Konuları: "+ Yeni Konu" (yeni sohbet) + "Bu sohbette" (her ana mesaj bir konu) + "Önceki sohbetler" (Düzenle ile silinir).
   Arama bütün kartlarda; ararken bölüm başlıkları gizlenir. Kartlar 30'ar 30'ar yüklenir (XML: .btt-infinite-scroll-sentinel). */
let pane = 'chat';
const paneQ = { act: '', top: '' };
const PANE_BATCH = 30;
let paneTok = 0, paneIO = null;
function setPane(p) {
  if (!['chat', 'act', 'top'].includes(p)) p = 'chat';
  pane = p; const pc = $('#panelChat'); if (pc) pc.dataset.pane = p;
  $('#msgs').hidden = p !== 'chat'; $('#chPane').hidden = p === 'chat';
  if (p !== 'chat') renderPane(); else { paneIO?.disconnect(); paneIO = null; }
  updateChatRail();
}
const pvText = (t) => String(t || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>|~]+/g, '').replace(/\s+/g, ' ').trim();
const msgPreview = (m) => pvText(m.text) || (m.atts?.length ? m.atts.map((a) => a.name).join(', ') : m.img || m.blob ? 'Medya' : '…');
const paneMsgOk = (m) => m && !m.live && !m.card && !['cmds', 'help', 'topics'].includes(m.kind);
/* Bir sohbet "sayfası": mesajları, adı ve nasıl açılacağı (açık sohbet ya da arşivden) */
const curPage = () => ({ cur: true, msgs: chat, title: 'Bu sohbet', open: async () => true });
const histPage = (it) => ({ cur: false, msgs: it.msgs || [], title: it.title || 'Sohbet', it, open: () => openTopic(it) });
function cardHead(who, role, at) {
  return el('div', { className: 'pcHd' },
    el('span', { className: 'mAv ' + (role === 'user' ? 'u' : 'a'), textContent: who[0], 'aria-hidden': 'true' }),
    el('div', { className: 'pcMeta' }, el('b', { textContent: '@' + who }), el('time', { textContent: msgWhen(at) })));
}
function cardGo(card, go) { card.onclick = go; card.onkeydown = (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } }; }
function paneCard(m, kind, pg = curPage()) {
  const by = (id) => (id ? pg.msgs.find((x) => x.id === id) : null);
  const who = whoOf(m); const r = m.th && by(m.th) ? m.th : null;
  const card = el('div', { className: 'pcCard ' + (m.role === 'user' ? 'me' : '') + (pg.cur ? '' : ' old'), tabIndex: 0, role: 'button', ariaLabel: `@${who}: ${snip(msgPreview(m), 80)}${pg.cur ? '' : ' · ' + pg.title}` });
  card.dataset.mid = m.id;
  card.append(cardHead(who, m.role, m.at));
  card.append(el('div', { className: 'pcBadges' }, el('span', { className: 'pcPage', textContent: topicLabel(pg.title), title: pg.cur ? 'Açık sohbet' : pg.title }),
    r || !nb?.general ? el('span', { className: 'pcType', textContent: r ? 'Yanıt' : 'Ana Yorum' }) : '', m.rx ? el('span', { className: 'pcRx', textContent: m.rx }) : '', m.pin ? el('span', { className: 'pcPin', title: 'Sabitlendi', innerHTML: IC.star }) : ''));
  if (kind === 'act' && r) { /* yanıtın kime olduğu (XML: .btt-activity-quote-ref) */
    const to = m.reply && m.reply.id !== r && by(m.reply.id) ? by(m.reply.id) : by(r);
    card.append(el('div', { className: 'pcQuote' }, el('span', { innerHTML: IC.reply }), el('b', { textContent: '@' + whoOf(to) + ':' }), el('span', { className: 'pcQTx', textContent: `“${snip(msgPreview(to), 90)}”` })));
  }
  card.append(el('div', { className: 'pcTx', textContent: snip(msgPreview(m), 320) }));
  const open = async () => { if (!(await pg.open())) return false; setPane('chat'); return true; };
  if (kind === 'act') {
    const lnk = el('button', { type: 'button', className: 'rxBtn ghost', title: 'Mesaj bağlantısını kopyala', ariaLabel: 'Mesaj bağlantısını kopyala', innerHTML: LK });
    lnk.onclick = (e) => { e.stopPropagation(); navigator.clipboard?.writeText(location.href.split('#')[0] + '#msg-' + m.id).then(() => { lnk.innerHTML = IC.check; setTimeout(() => (lnk.innerHTML = LK), 1200); }).catch(() => {}); };
    const rp = el('button', { type: 'button', className: 'rxBtn ghost', title: 'Bu mesajı yanıtla', ariaLabel: 'Bu mesajı yanıtla', innerHTML: IC.reply, onclick: async (e) => { e.stopPropagation(); if (await open()) { const x = byId(m.id); if (x) startReply(x); } } });
    card.append(el('div', { className: 'pcFt' }, lnk, rp));
  } else {
    const reps = pg.msgs.filter((x) => x.th === m.id); const last = reps.filter((x) => !x.live).at(-1);
    card.append(el('div', { className: 'pcFt top' }, el('span', { className: 'tpPill', innerHTML: IC.chat }, el('b', { textContent: String(reps.length) })),
      el('span', { className: 'tpCntTx', textContent: `${reps.length} Yanıt` }),
      last ? el('span', { className: 'tpLast' }, document.createTextNode('• Son yanıt: '), el('b', { textContent: '@' + whoOf(last) })) : ''));
  }
  cardGo(card, async () => { if (!(await open())) return; if (kind === 'top') openThread(m.id); else flashMsg(m.id); });
  return card;
}
/* Önceki sohbet kartı (XML'deki başka sayfanın konusu gibi): başlık, son mesaj, "N mesaj • Son: @X"; dokununca o sohbet açılır */
function histCard(it) {
  const msgs = (it.msgs || []).filter(paneMsgOk); const first = msgs.find((m) => m.role === 'user') || msgs[0]; const last = msgs.at(-1);
  const roots = msgs.filter((m) => !(m.th && msgs.some((x) => x.id === m.th))).length;
  const card = el('div', { className: 'pcCard hist', tabIndex: 0, role: 'button', ariaLabel: `Önceki sohbet: ${it.title}, ${it.n} mesaj` });
  card.dataset.hid = it.id;
  card.append(cardHead(first ? whoOf(first) : 'Sen', first?.role || 'user', it.at));
  card.append(el('div', { className: 'pcBadges' }, el('span', { className: 'pcPage', textContent: topicLabel(it.title), title: it.title }), el('span', { className: 'pcType', textContent: 'Önceki sohbet' })));
  card.append(el('div', { className: 'pcTx', textContent: snip(it.title, 200) }));
  if (last && last !== first) card.append(el('div', { className: 'pcQuote' }, el('span', { innerHTML: IC.reply }), el('b', { textContent: '@' + whoOf(last) + ':' }), el('span', { className: 'pcQTx', textContent: `“${snip(msgPreview(last), 90)}”` })));
  card.append(el('div', { className: 'pcFt top' }, el('span', { className: 'tpPill', innerHTML: IC.chat }, el('b', { textContent: String(it.n || msgs.length) })),
    el('span', { className: 'tpCntTx', textContent: `${it.n || msgs.length} mesaj · ${roots} konu` }),
    last ? el('span', { className: 'tpLast' }, document.createTextNode('• Son: '), el('b', { textContent: '@' + whoOf(last) })) : ''));
  cardGo(card, async () => { if (await openTopic(it)) { setPane('chat'); toast('Sohbet açıldı; önceki açık sohbet Önceki sohbetler’e taşındı.'); } });
  return card;
}
async function paneNewChat() { if (thr) closeThread(); setPane('chat'); await newChat(); $('#q')?.focus(); }
/* sekme hemen (bilinen geçmişle) çizilir; önceki sohbetler okununca yalnız değiştiyse yeniden çizilir */
let paneHist = { id: '', sig: '', list: [] };
function renderPane() {
  const box = $('#chPane'); if (!box || pane === 'chat') return;
  const id = nb?.id || ''; if (paneHist.id !== id) paneHist = { id, sig: '', list: [] };
  const tok = ++paneTok; const which = pane;
  drawPane(box, which, paneHist.list);
  (nb ? loadHist(nb.id) : Promise.resolve([])).catch(() => []).then((h) => {
    if (tok !== paneTok || pane !== which || (nb?.id || '') !== id) return;
    const sig = h.map((x) => `${x.id}:${x.n}:${x.at}`).join('|');
    if (sig === paneHist.sig) return;
    paneHist = { id, sig, list: h }; drawPane(box, which, h);
  });
}
function drawPane(box, which, hist) {
  const act = which === 'act';
  const ico = el('span', { innerHTML: IC[act ? 'act' : 'topics'] });
  /* satırlar: { sec?, make(), search } — kartlar ancak göründükçe kurulur */
  const rows = [];
  if (act) {
    const all = [...chat.filter(paneMsgOk).map((m) => ({ m, pg: null })), ...hist.flatMap((it) => { const pg = histPage(it); return pg.msgs.filter(paneMsgOk).map((m) => ({ m, pg })); })];
    all.sort((a, b) => (b.m.at || 0) - (a.m.at || 0));
    for (const { m, pg } of all) rows.push({ make: () => paneCard(m, 'act', pg || curPage()), search: nq(`${whoOf(m)} ${pg ? pg.title : 'bu sohbet'} ${nb?.title || ''} ${m.text || ''} ${m.atts?.map((a) => a.name).join(' ') || ''}`) });
  } else {
    const lastAt = (m) => Math.max(m.at || 0, ...thReplies(m.id).map((x) => x.at || 0));
    const tops = chat.filter(thOk).sort((a, b) => lastAt(b) - lastAt(a));
    if (hist.length) rows.push({ sec: ['Bu sohbette', tops.length + ' konu'] });
    if (!tops.length && hist.length) rows.push({ sec: null, make: () => el('p', { className: 'pnNote muted', textContent: 'Açık sohbette henüz konu yok. Bir mesaj yaz; her mesaj bir konudur.' }), note: true });
    for (const m of tops) rows.push({ make: () => paneCard(m, 'top'), search: nq(`${whoOf(m)} bu sohbet ${m.text || ''} ${thReplies(m.id).map((x) => x.text || '').join(' ')}`) });
    if (hist.length) {
      rows.push({ sec: ['Önceki sohbetler', hist.length + ' sohbet'], edit: true });
      for (const it of hist) rows.push({ make: () => histCard(it), search: nq(`${it.title} ${(it.msgs || []).map((x) => x.text || '').join(' ')}`) });
    }
  }
  const nCards = rows.filter((r) => r.search != null).length;
  const head = el('div', { className: 'pnTb' }, el('button', { type: 'button', className: 'pnBack', title: 'Sohbete dön', ariaLabel: 'Sohbete dön', innerHTML: IC.back, onclick: () => setPane('chat') }), el('span', { className: 'pnTitle' }, ico,
    document.createTextNode(act ? ' Son Aktiviteler ' : ' Tartışma Konuları '), el('span', { className: 'pnCnt', textContent: act ? `(${nCards})` : `(${chat.filter(thOk).length} Konu)` })));
  if (!act) head.append(el('button', { type: 'button', className: 'pnNew', title: 'Yeni sohbet başlat: açık sohbet Önceki sohbetler’e taşınır', onclick: paneNewChat }, el('span', { innerHTML: IC.plus }), el('span', { textContent: 'Yeni Konu' })));
  if (!nCards) {
    box.replaceChildren(head, el('div', { className: 'pnEmpty' }, el('span', { innerHTML: IC.chat }),
      el('b', { textContent: act ? 'Henüz aktivite yok.' : 'Henüz başlatılmış bir konu yok.' }),
      el('small', { textContent: act ? 'İlk mesajı yazarak sohbeti sen başlat!' : 'İlk konuyu açarak tartışmayı başlatabilirsin: bir mesaj yaz ya da “Yeni Konu”ya dokun.' })));
    return;
  }
  const had = document.activeElement?.classList?.contains('pnQ') && document.activeElement.closest('#chPane');
  const input = el('input', { type: 'search', className: 'pnQ', placeholder: act ? (nb?.general ? 'Mesajlarda ara' : 'Yazar, sayfa veya mesaj ara…') : 'Konularda veya başlıklarda ara…', ariaLabel: act ? 'Aktivitelerde ara' : 'Konularda ara', autocomplete: 'off', value: paneQ[which] });
  const list = el('div', { className: 'pnList' });
  const more = el('button', { type: 'button', className: 'pnMore', textContent: 'Daha fazla göster' });
  const none = el('p', { className: 'pnNone muted', textContent: act ? 'Aramanızla eşleşen aktivite bulunamadı.' : 'Aramanızla eşleşen konu bulunamadı.', hidden: true });
  let limit = PANE_BATCH;
  const paint = () => {
    const q = nq(input.value.trim()); paneQ[which] = input.value;
    const match = rows.filter((r) => (q ? r.search != null && r.search.includes(q) : true));
    let cards = 0; const out = [];
    for (const r of match) {
      if (r.search != null && ++cards > limit) break;
      if (r.sec) { if (!q) out.push(el('div', { className: 'pnSec' }, el('b', { textContent: r.sec[0] }), el('small', { textContent: r.sec[1] }), r.edit ? el('button', { type: 'button', className: 'pnEdit', textContent: 'Düzenle', title: 'Önceki sohbetleri silmek için listeyi aç', onclick: () => openHist() }) : '')); continue; }
      if (r.note) { if (!q) out.push(r.make()); continue; }
      out.push(r._n || (r._n = r.make()));
    }
    list.replaceChildren(...out);
    const total = match.filter((r) => r.search != null).length;
    none.hidden = total > 0; more.hidden = total <= limit;
    more.textContent = `Daha fazla göster (${total - Math.min(limit, total)})`;
  };
  more.onclick = () => { limit += PANE_BATCH; paint(); };
  input.addEventListener('input', () => { limit = PANE_BATCH; paint(); });
  paneIO?.disconnect(); paneIO = null;
  if (typeof IntersectionObserver === 'function') { paneIO = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !more.hidden) { limit += PANE_BATCH; paint(); } }); paneIO.observe(more); }
  box.replaceChildren(head, el('label', { className: 'chSearch pnSearch' }, el('span', { innerHTML: IC.search }), input), list, more, none);
  paint();
  if (had) { input.focus(); const n = input.value.length; try { input.setSelectionRange(n, n); } catch {} }
}
$('#chSearch').addEventListener('input', (e) => {
  const was = !!chatF.q; chatF.q = e.target.value.trim();
  /* sıkıştırılmış sohbette katlanan mesajlar ekranda yoktur: arama başlarken hepsi çizilir, arama bitince yeniden katlanır */
  if (was !== !!chatF.q && !thr && foldOld && foldPoint().at > 0) renderChat(); else applyChatFilter();
});
$('#chSearch').addEventListener('blur', () => setTimeout(paintSearch, 150)); /* boş bırakılıp çıkılırsa az mesajlı sohbette yeniden gizlenir */
const RX = ['👍', '❤️', '🔥', '😂', '🎉', '🚀', '👀', '💯'];
const fmtSize = (b) => (b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
const snip = (t, n = 90) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
/* Medya vitrini (vitrin.js): sohbetteki görsel, video, ses, 3D model, PDF ve diğer her dosya aynı tam ekranda açılır.
   Önceki / Sonraki o an görünen sohbetteki (konu açıksa konudaki) bütün medya ve dosyaları sırayla gezer. */
const vKey = (m, sub) => `${m.id}|${sub}`;
const ATT_GONE = 'Bu ekin dosyası artık bu cihazda yok (200 MB üstüydü ya da veriler silindi).';
const attItem = (a, key) => ({ key, get: () => attBlob(a), name: a.name, title: a.name, type: a.type || '', missing: ATT_GONE });
function msgItems(m) {
  const out = []; if (!m || m.card) return out;
  const cap = snip(m.text, 80);
  if (m.blob instanceof Blob && m.kind === 'model3d') { const d = m.m3d || {}, name = d.fname || 'model.glb'; out.push({ key: vKey(m, '3d'), blob: m.blob, name, title: d.subject || name, kind: '3d' }); }
  else if (m.blob instanceof Blob) { const name = m.fname || blobName(m.blob); out.push({ key: vKey(m, 'media'), blob: m.blob, name, title: cap || name }); }
  else if (m.img || m.video || m.audio) {
    const f = m.img ? 'img' : m.video ? 'video' : 'audio';
    const name = m.fname || { img: 'class-gorsel.png', video: 'class-video.mp4', audio: 'class-ses.wav' }[f];
    out.push({ key: vKey(m, 'media'), url: m[f], name, title: cap || name, kind: f === 'img' ? 'image' : f });
  }
  if (m.kind === 'files') for (const f of m.files || []) if (f.blob || f.url) out.push({ key: vKey(m, 'file:' + f.name), blob: f.blob instanceof Blob ? f.blob : undefined, url: f.blob ? undefined : f.url, name: f.name, title: f.name });
  for (const a of m.atts || []) if (a.bid && !isSwfName(a.name)) out.push(attItem(a, vKey(m, 'att:' + a.bid)));
  return out;
}
function chatItems() {
  const seen = new Set(), out = [];
  for (const d of $('#msgs')?.querySelectorAll('.msg[data-mid]') || []) { const id = d.dataset.mid; if (d.hidden || seen.has(id)) continue; seen.add(id); out.push(...msgItems(byId(id))); }
  return out;
}
/** Sohbetteki bir dosyayı vitrinde açar. sub: 'media' | '3d' | 'file:<ad>' | 'att:<id>'; o: { floating, info } */
function showInVitrin(m, sub, o = {}) {
  const key = vKey(m, sub);
  let list = chatItems(), i = list.findIndex((x) => x.key === key);
  if (i < 0) { list = msgItems(m); i = list.findIndex((x) => x.key === key); }
  if (i < 0) { toast('Bu dosya artık sohbette yok.'); return; }
  openVitrin(list, i, o);
}
/* Gönderilen ekler önizleme için bu cihazda saklanır ('att:<id>'); 200 MB üstü yalnız bu oturumda (bellekte) kalır */
const ATT_MAX = 200 << 20;
const attMem = new Map();
function keepAtt(file) {
  const bid = uid(); attMem.set(bid, file);
  if (file.size <= ATT_MAX) DB.set('att:' + bid, file).catch(() => {});
  return bid;
}
const blobName = (b) => b.name || `class-dosya.${({ 'audio/mpeg': 'mp3', 'image/jpeg': 'jpg', 'video/quicktime': 'mov', 'image/svg+xml': 'svg', 'audio/x-wav': 'wav' })[b.type] || (b.type.split('/')[1] || 'bin').split(/[;+]/)[0]}`;
async function attBlob(a) { if (!a?.bid) return null; return attMem.get(a.bid) || (await DB.get('att:' + a.bid).catch(() => null)) || null; }
async function openAtt(a, m = null) {
  if (!a.bid) { toast('Bu ek eski bir mesajda; dosyası saklanmadığı için önizlenemez.'); return; }
  if (isSwfName(a.name)) { const b = await attBlob(a); if (b) flashCmd({ kind: 'play' }, '', null, { file: b, name: a.name, fromAtt: true }); else toast(ATT_GONE); return; } /* Flash: sohbette yeniden oynar */
  if (m) showInVitrin(m, 'att:' + a.bid); else openVitrin([attItem(a, 'att|' + a.bid)], 0);
}
/* Sohbetlerde artık geçmeyen ek dosyalarını siler (açılıştan biraz sonra, bir kez) */
async function gcAtts() {
  try {
    const keys = (await DB.keys('kv')).map(String); const att = keys.filter((k) => k.startsWith('att:')); if (!att.length) return;
    const used = new Set(attMem.keys());
    for (const k of keys) if (k.startsWith('chat:') || k.startsWith('chats:')) {
      const v = await DB.get(k); const lists = k.startsWith('chats:') ? (v || []).map((h) => h?.msgs || h?.chat || h?.messages || []) : [v || []];
      for (const l of lists) for (const m of Array.isArray(l) ? l : []) for (const a of m?.atts || []) if (a?.bid) used.add(a.bid);
    }
    for (const k of att) if (!used.has(k.slice(4))) await DB.del('kv', k);
  } catch {}
}
const isImgName = (a) => /^image\//.test(a.type || '') || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(a.name || '');
/* XML: .btt-cr-att-row / .btt-cr-att-card — bilgi solda, küçük önizleme sağda; tıklayınca önizleyici */
function attCard(a, onRemove, onOpen) {
  const thumb = el('div', { className: 'attThumb' });
  const ext = () => { thumb.textContent = (a.name.split('.').pop() || '').slice(0, 4).toUpperCase(); };
  if (a.url) thumb.append(el('img', { src: a.url, alt: '' }));
  else if (a.bid && isImgName(a)) { ext(); attBlob(a).then((b) => { if (b) thumb.replaceChildren(el('img', { src: makeBlobUrl(b), alt: '' })); }); }
  else ext();
  const info = el('div', { className: 'attInfo' }, el('span', { className: 'attTitle', textContent: a.name }), el('span', { className: 'attSub', textContent: a.sub || fmtSize(a.size) }));
  const card = onOpen ? el('button', { type: 'button', className: 'attCard', title: `${a.name}: önizle (codec, boyut, içerik)`, onclick: onOpen }, info, thumb) : el('div', { className: 'attCard' }, info, thumb);
  const row = el('div', { className: 'attRow' }, card);
  if (onRemove) row.append(el('button', { type: 'button', className: 'attRm', title: 'Eki kaldır', ariaLabel: 'Eki kaldır', textContent: '✕', onclick: onRemove }));
  return row;
}
/* XML: .btt-reply-quote-ref — basınca yanıtlanan mesaja gider ve parlatır */
function quoteRef(r) {
  const b = el('button', { type: 'button', className: 'rqRef', title: 'Yanıtlanan mesaja gitmek için tıklayın' },
    el('span', { className: 'rqTx' }, el('b', { textContent: '@' + r.who }), document.createTextNode(' ' + r.text)), el('span', { className: 'rqJump', innerHTML: IC.jump }));
  b.onclick = (e) => { e.stopPropagation(); flashMsg(r.id); };
  return b;
}
function flashMsg(id) {
  if (pane !== 'chat') setPane('chat');
  const m = byId(id);
  if (m && !$('#msgs').querySelector(`[data-mid="${CSS.escape(id)}"]`)) { const r = thRoot(m); if (r) openThread(r); else if (thr) closeThread(); }
  if (m && foldOld && !$('#msgs').querySelector(`[data-mid="${CSS.escape(id)}"]`)) { foldOld = false; renderChat(); } /* sıkıştırmayla katlanmış eski mesaj */
  const t = $('#msgs').querySelector(`[data-mid="${CSS.escape(id)}"]`); if (!t) { toast('Yanıtlanan mesaj artık sohbette yok.'); return; }
  t.scrollIntoView({ behavior: busy ? 'auto' : 'smooth', block: 'center' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 3200);
}
const LK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 10.9c2.3 2.3 2.3 5.9 0 8.1s-5.9 2.3-8.1 0c-2.2-2.2-2.2-5.8 0-8.1"/><path d="M10.6 13.4c-2.3-2.3-2.3-6.1 0-8.5s6.1-2.3 8.5 0c2.3 2.3 2.3 6.1 0 8.5"/></svg>';
/* mesaj satırında kısa saat: bugünse yalnız "13:08", değilse "9 Ara 2026 • 13:08"; tam tarih title'da (basılı tut / üzerine gel) */
const DTF = {}; let dtfZone = null;
/** Tarih/saat yazımı. Biçimleyici saklanır (her mesajda yeniden kurmak uzun sohbette telefonu bekletiyordu); saat dilimi değişirse yenilenir. */
function dtf(kind, t) {
  const d = new Date(t), z = new Date().getTimezoneOffset(); if (t == null || Number.isNaN(d.getTime())) return ''; /* tarihi olmayan eski kayıt: boş kalır */
  if (z !== dtfZone) { dtfZone = z; for (const k of Object.keys(DTF)) delete DTF[k]; }
  return (DTF[kind] ||= new Intl.DateTimeFormat('tr-TR', { saat: { hour: '2-digit', minute: '2-digit' }, gun: { day: 'numeric', month: 'short', year: 'numeric' }, kisa: { day: 'numeric', month: 'short' } }[kind])).format(d);
}
function msgClock(t) { if (!t) return ''; const d = new Date(t); return d.toDateString() === new Date().toDateString() ? dtf('saat', t) : msgWhen(t); }
function msgWhen(t) { if (!t) return ''; const d = new Date(t); return `${d.toDateString() === new Date().toDateString() ? 'Bugün' : fmtDate(t)} • ${dtf('saat', t)}`; }
/* XML: .cmBd > .cmAv + .cmCh (.aNm + rozet + .cmTi) — avatar, ad, rozet, tarih */
function liveBadge() {
  return el('span', { className: 'mLive', role: 'status', ariaLabel: 'Yanıt bekleniyor', title: 'Yanıt bekleniyor' },
    el('span', { className: 'spin', ariaHidden: 'true' }),
    el('span', { className: 'mLiveSec', textContent: '0 sn' }));
}
function msgHead(m, me, i) {
  const more = el('button', { type: 'button', className: 'mMore', title: 'Mesaj işlemleri', ariaLabel: 'Mesaj işlemleri', ariaHaspopup: 'menu', innerHTML: IC.more });
  more.onclick = (e) => { e.stopPropagation(); msgMenu(more, m, i); };
  /* rozet yalnız bir şey söylüyorsa: aracın adı, slayt, komut. Düz soru ve cevapta yazmaz (balonun yeri zaten kimin yazdığını gösterir) */
  const G = genView(), what = m.via && m.via !== 'Class' ? m.via : m.kind === 'slides' ? 'Slayt' : me && m.cmd && !G ? 'Komut' : '', badge = what ? el('span', { className: 'mBadge', textContent: what }) : '';
  const pin = m.pin ? el('span', { className: 'mPin', title: 'Sabitlendi', innerHTML: IC.star }) : '';
  /* Class mesajında saniye sayacı adın yanında, "Yanıt" etiketi sağda (yer değiştirdiler); Sen mesajı aynı kalır */
  const nm = me ? el('div', { className: 'mNm' }, el('b', { textContent: 'Sen' }), badge, pin)
    : el('div', { className: 'mNm' }, el('b', { textContent: 'Class' }), ...(m.live ? [liveBadge()] : halfOf(m) ? [el('span', { className: 'mStop', title: m.stopped ? 'Bu cevap tamamlanmadan durdu (durduruldu ya da sayfa kapandı).' : 'Bu cevap tamamlanmadı.', textContent: 'Yarım kaldı' })] : []), pin);
  /* Genel sohbet: ad ve saat görünmez (saat ⋮ menüsünde); söyleyecek bir şeyi olmayan satır yer kaplamaz (bare). ⋮ mesajın altındaki düğmelerdedir */
  const bare = G && !m.live && !m.pin && !badge && !halfOf(m);
  return el('div', { className: 'mHd' + (bare ? ' bare' : '') }, el('span', { className: 'mAv ' + (me ? 'u' : 'a'), textContent: me ? 'S' : 'C', 'aria-hidden': 'true' }),
    el('div', { className: 'mWho' }, nm, el('time', { className: 'mTi', textContent: msgClock(m.at), title: msgWhen(m.at), dateTime: m.at ? new Date(m.at).toISOString() : '' })),
    me ? '' : badge, G ? '' : more); /* ad zaten "Class": rozet ikinci kez yazılmaz */
}
/** Genel sohbetin sade görünümü (içinde açılan eski konu ekranı defterlerdeki gibidir). */
const genView = () => !!nb?.general && !thr;
/* Mesaj işlemleri: hepsi ⋮ menüsünde. Son cevabın altında ayrıca düğme olarak durur (msgNode). */
/** Yanıtla, tepki, kopyala, nota kaydet: süren, hatalı ve boş mesajda yoktur. */
const canAct = (m) => !m.live && !m.err && !m.card && !!(m.text || m.atts?.length);
const msgUrl = (m) => location.href.split('#')[0] + '#msg-' + m.id;
const copyText = (t, done = 'Kopyalandı.') => navigator.clipboard?.writeText(t).then(() => toast(done)).catch(() => toast('Pano izni yok; metni seçip kopyalayabilirsin.'));
const noteMsg = (m) => saveNote(m.title || (chat[chat.indexOf(m) - 1]?.text || 'Not').slice(0, 60), m.text);
let speakingId = null;
function speak(m) {
  if (!('speechSynthesis' in window)) { toast('Bu tarayıcı sesli okumayı desteklemiyor.'); return; }
  if (speakingId === m.id) { speechSynthesis.cancel(); speakingId = null; return; }
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(m.text).replace(/[*_`#>]/g, '')); u.lang = 'tr-TR'; u.onend = u.onerror = () => { if (speakingId === m.id) speakingId = null; };
  speakingId = m.id; speechSynthesis.speak(u);
}
/** "Yeniden üret" bu cevapta var mı? Özet mesajında yok: özeti silip yeniden yazdırmak, sınırın dışında kalan eski mesajların tek kaydını kaybettirebilir
    ("sıkıştırmayı geri al" açıkça sorar). Uygulama komutunun cevabında da yok ("Not alındı"…): komutu modele soru diye gönderirdi. */
/* uygulama komutunun cevabı yeniden üretilmez: komut modele soru diye gider, uydurduğu yazı gerçek sonucun yerine geçerdi (ajan ve stüdyo işleri yeniden çalışır) */
const CMD_VIA = new Set(['Jarvis', 'Ayarlar', 'Class', 'Model', 'Komutlar', 'Kurulum', 'Konular', 'Kaynaklar', 'Çeviri ajanı', 'Sıkıştırma']);
const canRegen = (m, i) => m.role !== 'user' && !m.err && !m.live && !m.card && !m.sum && m.via !== 'Sıkıştırma' && !(chat[i - 1]?.cmd && CMD_VIA.has(m.via)) && m.kind !== 'slides' && chat[i - 1]?.role === 'user';
const editMsg = (m) => { $('#q').value = m.text; $('#q').dispatchEvent(new Event('input')); $('#q').focus(); setTab('chat'); };
function msgMenu(anchor, m, i) {
  const me = m.role === 'user', last = i === chat.length - 1 || (i === chat.length - 2 && chat[chat.length - 1].role !== 'user');
  const items = [];
  if (canAct(m)) {
    items.push({ icon: 'reply', label: 'Yanıtla', run: () => startReply(m) });
    if (m.text) items.push({ icon: 'copy', label: 'Kopyala', run: () => copyText(m.text) });
    if (!me) items.push({ icon: 'pin', label: 'Nota kaydet', run: () => noteMsg(m) });
  }
  items.push({ icon: 'star', label: m.pin ? 'Sabitlemeyi kaldır' : 'Sabitle', run: () => { m.pin = !m.pin; if (!m.pin) delete m.pin; keepScroll(renderChat); persistChat(); } });
  if (canAct(m)) items.push({ icon: 'smile', label: m.rx ? 'Tepkiyi değiştir' : 'Tepki ekle', run: () => openRx(anchor, m) }, { icon: 'link', label: 'Bağlantıyı kopyala', run: () => copyText(msgUrl(m), 'Mesaj bağlantısı kopyalandı.') });
  if (m.text && !m.live) items.push({ icon: 'speak', label: speakingId === m.id ? 'Okumayı durdur' : 'Sesli oku', run: () => speak(m) });
  if (me && m.text) items.push({ icon: 'edit', label: 'Düzenle', sub: 'Metni yazma alanına al', run: () => editMsg(m) });
  if (canRegen(m, i) && !busy) items.push({ icon: 'refresh', label: 'Yeniden üret', run: () => regenMsg(m) });
  if (m.blob instanceof Blob) items.push({ icon: 'search', label: 'Önizle ve ayrıntılar', sub: 'Codec, çözünürlük, meta veri', run: () => showInVitrin(m, m.kind === 'model3d' ? '3d' : 'media', { info: true }) });
  if (m.atts?.length === 1 && m.atts[0].bid) items.push({ icon: 'search', label: 'Eki önizle', sub: m.atts[0].name, run: () => openAtt(m.atts[0], m) });
  if (m.kind === 'slides') items.push({ icon: 'expand', label: 'Tam ekranda aç', run: () => { const o = outputs.find((x) => x.id === m.outId); if (o) openOutput(o); else toast('Bu çıktı silinmiş.'); } });
  items.push('-', { icon: 'trash', label: 'Mesajı sil', sub: thReplies(m.id).length ? `${thReplies(m.id).length} yanıtıyla birlikte` : '', danger: true, run: () => deleteMsg(m) });
  showMenu(anchor, items, { title: [genView() && m.at && msgWhen(m.at), `“${snip(msgPreview(m), 60)}”`].filter(Boolean).join(' • ') }); /* hangi mesajın menüsü olduğu başlıkta (defterde saat mesajın altında zaten yazar) */
}
/* yeniden çizimde görünüm en alta fırlamasın (sabitle, sil, geri al) */
const keepScroll = (fn) => { const b = chatScr(), y = b.scrollTop, o = off; fn(); b.scrollTop = y; off = o; noteEnd(); };
/* cevap bitince / araç adımı değişince liste yeniden çizilir: kullanıcı yukarıda okuyorsa yerinde kalır, alta yakınsa sona iner */
const renderStay = () => (nearEnd() ? renderChat() : keepScroll(renderChat));
/* Mesajı sil: onay sorulmaz; silinen mesaj (ve konu yanıtları) birkaç saniye "Geri al" ile eski yerine döner. */
/** Mesajı (konuysa yanıtlarıyla) siler. Dönen: geri alan işlev; hem bildirimdeki düğme hem sohbete yazılan "geri al" onu kullanır.
    cmd: silme yazılı komutla geldi; işlem geçmişine Jarvis yürütücüsü yazar (yoksa buradan yazılır). */
function deleteMsg(m, { cmd = false } = {}) {
  if (busy && m.live) return null;
  const gone = (x) => x === m || x.th === m.id;
  const removed = []; chat.forEach((x, i) => { if (gone(x)) removed.push({ m: x, i, next: chat.slice(i + 1).find((y) => !gone(y))?.id || '' }); });
  if (!removed.length) return null;
  const nbId = nb?.id, n = removed.length - 1;
  chat = chat.filter((x) => !gone(x));
  const left = new Set(chat.map((x) => x.id));
  keepScroll(renderChat); persistChat();
  const put = undoOnce(() => {
    stay(nbId);
    /* "geri al" cümlesi ve ardından gelenler de sohbettedir: boş kalmış sohbette yalnız komut satırları varsa hâlâ aynı sohbettir */
    if (!sameChat(chat, left) && !(!left.size && chat.every((x) => x.cmd || x.via === 'Jarvis'))) throw new Error('silindiği sohbet artık açık değil');
    chat = restoreRemoved(chat, removed); keepScroll(renderChat); persistChat();
  });
  const text = n ? `Mesaj ve ${n} yanıtı silindi.` : 'Mesaj silindi.';
  if (!cmd) window.defterJarvis?.record?.({ said: 'mesajı sil', label: 'Mesajı sil', undo: put });
  notify(text, { action: { label: 'Geri al', run: () => put().catch((e) => toast('Geri konamadı: ' + (e?.message || e))) } });
  return put;
}
/* Hata veren cevap: sorusu bir önceki mesajsa "Yeniden dene" aynı soruyu yeniden gönderir (hata ve soru yerinde yenilenir). */
const retryable = (m) => { if (!m?.err || m.live) return false; const i = chat.indexOf(m), p = i > 0 ? chat[i - 1] : null; return !!(p && p.role === 'user' && (p.th || null) === (m.th || null) && (p.text || p.atts?.length)); };
/** Yarım kalmış cevap: 'net' | 'length' | 'stopped', değilse ''. stopped işareti 2.1.31 ve öncesinin kaydında ve cevap sürerken kapanan sayfada (chatsafe storable) tek başınadır. */
const halfOf = (m) => (!m || m.role === 'user' || m.live || m.err || noWord(m) ? '' : m.incomplete || (m.stopped ? 'stopped' : ''));
/* düğmeler yalnız en alttaki cevapta: ortadaki yarım cevabı sürdürmek akışı karıştırır (soru kartları sayılmaz) */
const lastIn = () => { const list = (thr ? thReplies(thr) : chat.filter((x) => !thRoot(x))).filter((x) => !x.card); return list[list.length - 1] || null; };
const goable = (m) => !!halfOf(m) && !m.via && !m.kind && lastIn() === m;
const lastErr = () => { const list = thr ? thReplies(thr) : chat.filter((x) => !thRoot(x)); const m = list[list.length - 1]; return m && (retryable(m) || (halfOf(m) && askedOf(m))) ? m : null; };
/* ---- "Yeniden üret" ve yarım cevapta "Yeniden dene": yeni cevap gelene kadar eskisi yerinde durur ----
   Soru yeniden gönderilir, yeni cevap altta yazılır (sorunun yinelenen balonu gizlidir). Tamamlanınca eskisinin yerine geçer; gelmezse kaldırılır, eskisi kalır.
   Yeni cevap da yarım kaldıysa ya da arada sohbet değiştiyse ikisi de durur: hiçbir şey silinmez. */
const askedOf = (m) => { const i = chat.indexOf(m), p = i > 0 ? chat[i - 1] : null; return p?.role === 'user' && (p.th || null) === (m.th || null) && (p.text || p.atts?.length) ? p : null; };
/** Sorunun ekleri modele yeniden anlatılır: dosya saklanan ekten, metni defterdeki kaynağından okunur (saklanmayan büyük dosyada yalnız kaynağından). */
async function fileCtxOf(p) {
  const files = [], read = [];
  for (const a of p?.atts || []) {
    const b = await attBlob(a), src = sources.find((x) => x.title === a.name), ok = b instanceof Blob; if (!ok && !src) continue;
    files.push({ name: a.name, ...(ok ? { file: b instanceof File ? b : new File([b], a.name, { type: a.type || b.type }) } : {}) });
    if (src) read.push({ name: a.name, text: src.text });
  }
  return files.length ? fileContext(files, read).catch(() => '') : '';
}
const swapMsg = (m, x) => { for (const k of Object.keys(m)) delete m[k]; return Object.assign(m, x); };
/** Dönen: { undo } (cevap yenilendi) | null (eskisi duruyor). */
async function regen(m) {
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return null; }
  const p = askedOf(m); if (!p) return null;
  if (!p.cmd) { await unparkChat(); if (!gmReady() && needModel()) return null; } /* yenilemeden sonra tarayıcı modeli yüklü olmayabilir */
  const gen = chatGen, kept = nb?.id, fileCtx = p.cmd ? '' : await fileCtxOf(p);
  if (busy || gen !== chatGen || !chat.includes(m)) return null;
  const had = new Set(chat); regenOf = { gen, text: p.text, had, off: new Set(chat.slice(chat.indexOf(p))) };
  try { await (p.cmd ? redo(p.text) : ask(p.text, { reply: p.reply, atts: p.atts, fileCtx })); }
  catch (e) { console.warn('Yeniden üretme:', e); }
  finally { regenOf = null; }
  const now = gen === chatGen && chat.includes(m) ? chat.filter((x) => !had.has(x)) : [], a = now[now.length - 1];
  if (now.length !== 2 || now[0].role !== 'user' || a.role === 'user' || a.live || a.card || halfOf(a)) { if (now.length) renderStay(); return null; }
  chat = chat.filter((x) => had.has(x));
  if (a.err || noWord(a)) {
    keepScroll(renderChat); persistChat();
    const why = a.err ? String(a.text || '').split('\n')[0].replace(/[*_`]/g, '').trim() : '';
    notify(a.err ? `Yeni cevap alınamadı; eskisi duruyor. ${why}` : 'Durduruldu; eski cevap duruyor.', { kind: a.err ? 'err' : 'info' });
    return null;
  }
  const old = { ...m }; swapMsg(m, { ...a, id: old.id, ...(old.th ? { th: old.th } : {}), ...(old.pin ? { pin: true } : {}) }); if (!old.th) delete m.th;
  renderStay(); persistChat();
  if (chat[chat.length - 1] !== m) $(`#msgs .msg[data-mid="${old.id}"]`)?.scrollIntoView({ block: 'start' }); /* ortadaki cevap yenilendi: yeni hâli yerinde gösterilir */
  return { undo: undoOnce(() => {
    stay(kept); const x = byId(old.id); if (!x) throw new Error('yenilenen cevap artık bu sohbette değil');
    swapMsg(x, old); keepScroll(renderChat); persistChat();
  }) };
}
async function regenMsg(m) {
  const r = await regen(m); if (!r) return;
  window.defterJarvis?.record?.({ said: 'yeniden üret', label: 'Yeniden üret', undo: r.undo });
  notify('Cevap yenilendi.', { action: { label: 'Geri al', run: () => r.undo().catch((e) => toast('Geri konamadı: ' + (e?.message || e))) } });
}
/** "Devam et" düğmesi: yazılmış gibi sohbete düşer; modele cevabın son sözleri de gider (buildChatMessages). */
async function goOn() {
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; }
  await unparkChat(); if (!gmReady() && needModel()) return;
  const t0 = Date.now(); await ask('Devam et'); afterAnswer({ stopped: stoppedAt >= t0 });
}
function retryErr(m) {
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return false; }
  if (halfOf(m) && askedOf(m)) { regenMsg(m); return true; } /* yarım cevap, yenisi gelene kadar durur */
  if (!retryable(m)) return false;
  const i = chat.indexOf(m), p = chat[i - 1];
  chat.splice(i - 1, 2); renderChat();
  /* yeniden gönderim hiç başlayamazsa (hata verirse ya da sohbete hiçbir şey eklemeden biterse) eski soru ve hata yerine konur: soru ortadan
     kaybolmaz. Karar yeni mesaj gelip gelmediğine bakar (kimlikle): aynı yazıyla daha önce sorulmuş başka bir soru ya da bu arada eski bölümün
     Konular’a taşınması bu denetimi yanıltmasın. Cevap geldiyse iş bitmiştir; bu arada yeni sohbet ya da başka defter açıldıysa oraya yazılmaz
     (önceden "Yeniden dene"nin hemen ardından açılan boş sohbete eski soru ve hatası düşüyordu). */
  const had = new Set(chat), gen = chatGen, came = () => chat.some((x) => !had.has(x));
  const back = (quiet) => { if (busy || gen !== chatGen || chat.includes(p) || came()) return; chat.splice(Math.min(i - 1, chat.length), 0, p, m); renderChat(); persistChat(); if (!quiet) toast('Yeniden deneme başlatılamadı.'); };
  try {
    const r = p.cmd ? redoCmd(p.text) : p.atts?.length ? fileCtxOf(p).then((fileCtx) => (busy || gen !== chatGen ? null : ask(p.text, { reply: p.reply, atts: p.atts, fileCtx }))) : ask(p.text, { reply: p.reply });
    Promise.resolve(r).then(() => { if (!came()) setTimeout(() => back(true), 1500); }, (e) => { console.warn('Yeniden deneme:', e); back(); });
  } catch (e) { console.warn('Yeniden deneme:', e); back(); }
  return true;
}
/* Komut balonunun yeniden denenmesi: komut, yazı kutusundan gönderilmiş gibi kendi yolundan geçer. Önceden doğrudan ajan eşleştiricisine
   veriliyordu; "sohbeti sıkıştır", "çevir: …" gibi komutlar orada tanınmadığından modele soru diye gidiyordu (çeviri ajanına verilen metin
   sohbet modeline). Düğmeyle başlatılan Stüdyo işleri (balonda araç adı yazar) doğrudan çalışır. Kutudaki yarım
   yazı ve bekleyen ekler komuta karışmaz: yazı, komut kutudan alınınca; ekler, iş bitince geri gelir. */
async function redoCmd(t) {
  const st = STUDIO.find((x) => x.label === t); if (st) return studio(st);
  const ty = Object.keys(TYPES).find((k) => TYPES[k].label === t); if (ty) return makeRich(ty);
  const draft = q.value, held = pending; pending = []; if (held.length) renderPending();
  qKeep = draft; q.value = t;
  try { await onSend(); }
  finally {
    qKeep = null;
    const now = q.value.trim();
    if (draft.trim() && (!now || now === String(t).trim())) { q.value = draft; q.dispatchEvent(new Event('input')); } /* komut kutuyu boşaltmadan bitti ya da yazı sonradan silindi */
    else if (now === String(t).trim()) clearQ();
    if (held.length) { pending = [...held, ...pending]; renderPending(); }
  }
}
/* ---- Sohbet içi slaytlar: Stüdyo çıktıları yatay kaydırılan kartlar olarak sohbette ---- */
function slidesFor(o) {
  const d = o.data;
  if (o.type === 'cards') return d.cards.map((c, k) => ({ k: `Kart ${k + 1}/${d.cards.length}`, t: c.front, s: c.back, flip: true }));
  if (o.type === 'quiz') return d.questions.map((q, k) => ({ k: `Soru ${k + 1}/${d.questions.length}`, t: q.q, opts: q.options, ans: q.answer, ex: q.explanation }));
  if (o.type === 'infographic') return [...d.points.map((p) => ({ k: p.emoji, t: p.title, s: p.text })), ...(d.takeaway ? [{ k: '💡', t: 'Çıkarım', s: d.takeaway }] : [])];
  if (o.type === 'podcast') return d.turns.map((t) => ({ k: t.speaker, t: t.text }));
  return d.branches.map((b) => ({ k: 'Dal', t: b.title, list: b.children }));
}
/* Kart mesajının yazısı burada tamamlanır (yeni, eski ve ajanın eklediği kartlarda yalnız başlık var). Ekranda görünmez, kart çizilir; kopya, not, sohbet
   dosyası ve modele giden geçmiş bunu okur: “3. soruyu açıkla” çalışsın. */
function cardText(m, o) {
  const full = [`${TYPES[o.type].emoji} ${o.title} (${TYPES[o.type].label})`, outline(o.type, o.data)].filter(Boolean).join('\n\n');
  if ((m.text || '').length < full.length) m.text = full; m.title ||= o.title;
}
const sldAt = new Map(); /* mesaj → açık duran kart: yeniden çizilince (yeni mesaj) başa dönmesin */
function slidesNode(m) {
  const o = outputs.find((x) => x.id === m.outId); const wrap = el('div', { className: 'sld' });
  if (!o) { wrap.append(el('div', { className: 'sldGone', textContent: 'Bu çıktı silinmiş.' })); return wrap; }
  cardText(m, o);
  const T = TYPES[o.type]; const sl = slidesFor(o);
  wrap.append(el('div', { className: 'sldHd' }, el('span', { className: 'tIc', innerHTML: SIC[o.type] || '' }), el('b', { textContent: o.title }), el('small', { textContent: `${T.label} · ${sl.length} slayt` }),
    el('button', { type: 'button', className: 'btn sm sldGo', textContent: o.type === 'podcast' ? 'Dinle' : 'Aç', title: o.type === 'podcast' ? 'Baştan dinle' : 'Tam ekranda aç', onclick: () => openOutput(o, o.type === 'podcast') })));
  const track = el('div', { className: 'sldTrack', tabIndex: 0, role: 'group', ariaLabel: 'Slaytlar: sağa sola kaydırın' });
  sl.forEach((s, i) => {
    const c = el('div', { className: 'sldCard' }, el('span', { className: 'sldK', textContent: s.k }), el('b', { className: 'sldQ', textContent: s.t }));
    if (s.flip) { const back = el('p', { className: 'sldS', textContent: s.s, hidden: true }); c.append(back, el('button', { type: 'button', className: 'sldBtn', textContent: 'Cevabı göster', onclick: (e) => { back.hidden = !back.hidden; e.currentTarget.textContent = back.hidden ? 'Cevabı göster' : 'Gizle'; } })); }
    else if (s.s) c.append(el('p', { className: 'sldS', textContent: s.s }));
    if (s.list) c.append(el('ul', { className: 'sldUl' }, ...s.list.map((x) => el('li', { textContent: x }))));
    if (s.opts) {
      const ex = el('p', { className: 'sldS', hidden: true, textContent: s.ex || '' }), row = el('div', { className: 'sldO' });
      const mark = (j) => { [...row.children].forEach((b, x) => { b.disabled = true; b.classList.toggle('ok', x === s.ans); b.classList.toggle('bad', x === j && j !== s.ans); }); ex.hidden = !s.ex; };
      /* verilen cevap çıktının kaydında durur: yeni mesajda ve sayfa yenilenince kaybolmaz (silinmiş çıktı yeniden yazılmaz) */
      row.append(...s.opts.map((t, j) => el('button', { type: 'button', textContent: t, onclick: () => { mark(j); sldAt.set(m.id, i); if (outputs.includes(o)) { (o.ans ||= {})[i] = j; DB.put('outputs', o).catch(() => {}); } } })));
      if (o.ans?.[i] != null) mark(o.ans[i]);
      c.append(row, ex);
    }
    track.append(c);
  });
  /* kart kaldığı yerden sürer; yenilemeden sonra cevaplanmamış ilk soru açılır */
  const wide = () => track.children[0].offsetWidth + 10, at = sldAt.get(m.id) ?? (o.ans ? Math.max(0, sl.findIndex((_, k) => o.ans[k] == null)) : 0);
  if (at) requestAnimationFrame(() => { track.scrollLeft = at * wide(); });
  track.addEventListener('scroll', () => { if (track.isConnected) sldAt.set(m.id, Math.round(track.scrollLeft / wide())); }, { passive: true });
  /* altta çizgi/nokta dizisi yok: yalnız "1 / 10" ve iki ok */
  const simdi = () => Math.max(0, Math.min(sl.length - 1, Math.round(track.scrollLeft / (track.children[0].offsetWidth + 10))));
  const git = (k) => track.children[k]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  const ok = (yon, ad) => el('button', { type: 'button', className: 'sldOk', title: ad, ariaLabel: ad, innerHTML: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${yon < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`, onclick: () => git(simdi() + yon) });
  const on = ok(-1, 'Önceki slayt'), son = ok(1, 'Sonraki slayt'), say = el('span', { className: 'sldSay' });
  const yaz = (k) => { say.textContent = `${k + 1} / ${sl.length}`; on.disabled = !k; son.disabled = k === sl.length - 1; }; yaz(at);
  track.addEventListener('scroll', () => yaz(simdi()), { passive: true });
  const dots = el('div', { className: 'sldNav', hidden: sl.length < 2 }, on, say, son);
  wrap.append(track, dots); return wrap;
}
/** Hata mesajının altında katlı "Teknik ayrıntı": servisin kendi (çoğu zaman İngilizce) mesajı ve kodu; anahtarlar gizli. */
const errDetailNode = (t) => el('details', { className: 'mErrDet' }, el('summary', { textContent: 'Teknik ayrıntı' }), el('p', { textContent: t }));
function msgNode(m, i) {
  if (!m.id) m.id = uid();
  const me = m.role === 'user';
  const d = el('div', { className: `msg c ${me ? 'me' : ''} ${m.err ? 'err' : ''}` }); d.dataset.mid = m.id;
  d.append(msgHead(m, me, i));
  const bd = el('div', { className: 'mBd' }); d.append(bd);
  if (m.card) { d.classList.add('ccMsg'); bd.append(cardNode(m)); return d; }
  if (m.sum) d.classList.add('sumMsg');
  if (m.steps?.length && !m.live) d.insertBefore(el('div', { className: 'agSteps', 'aria-label': 'Asistanın yaptıkları' }, ...m.steps.map((t) => el('span', { className: 'agStep', textContent: t }))), bd);
  const mm = withBlob(m);
  if ((mm.audio || mm.video || mm.img) && m.kind !== 'browser') bd.append(mediaCard(mm, { key: vKey(m, 'media'), onOpen: () => showInVitrin(m, 'media'), onFloat: () => showInVitrin(m, 'media', { floating: true }) }));
  if (m.kind === 'slides') bd.append(slidesNode(m));
  else if (m.kind === 'web') bd.append(webNode(m));
  else if (m.kind === 'research') bd.append(researchNode(m, sciDeps));
  else if (m.kind === 'files') bd.append(filesNode(m));
  else if (m.kind === 'model3d' || m.m3dInstall) bd.append(model3dNode(m));
  else if (m.kind === 'browser' || m.kind === 'abTask' || m.abInstall) bd.append(AB.render(m));
  else if (m.kind === 'todo') bd.append(todoNode(m));
  else if (m.kind === 'jplan') bd.append(jplanNode(m));
  else if (m.kind === 'godmode') bd.append(window.defterGodmode ? window.defterGodmode.renderChatMessage(m, { md, saveNote, toast, uid }) : el('div', { textContent: m.text }));
  else if (m.kind === 'm3u') bd.append(window.defterM3U ? window.defterM3U.renderCard(m, { saveNote, addSource, toast, persistChat }) : el('div', { textContent: m.text }));
  else if (m.kind === 'topics') bd.append(slideNode(m));
  else if (m.kind === 'help' || m.kind === 'cmds') bd.append(helpCard()); /* 'cmds': 2.1.31 ve öncesinin komut şeridi */
  else if (m.kind === 'picks') bd.append(picksNode(m));
  else if (mm.img || mm.audio || mm.video) {}
  else if (me) { if (m.reply && !(m.th && m.reply.id === m.th)) bd.append(quoteRef(m.reply)); if (m.text) bd.append(el('span', { className: 'mTx', textContent: m.text })); if (m.atts?.length) bd.append(el('div', { className: 'atts' }, ...m.atts.map((a) => attCard(a, null, () => openAtt(a, m))))); }
  else bd.innerHTML = md(m.text);
  if (m.err && m.errDetail) bd.append(errDetailNode(m.errDetail));
  if (retryable(m)) bd.append(el('button', { type: 'button', className: 'btn sm errRetry', textContent: 'Yeniden dene', onclick: (e) => { e.stopPropagation(); retryErr(m); } }));
  if (m.why && !m.err) bd.append(el('div', { className: 'mWhy', innerHTML: md(m.why) }));
  if (goable(m)) {
    const btn = (t, run) => el('button', { type: 'button', className: 'btn sm', textContent: t, onclick: (e) => { e.stopPropagation(); run(); } });
    bd.append(el('div', { className: 'mGo' }, btn('Devam et', goOn), ...(halfOf(m) === 'net' && askedOf(m) ? [btn('Yeniden dene', () => retryErr(m))] : [])));
  }
  if (m.pick) bd.append(el('button', { type: 'button', className: 'btn sm primary pickBtn', textContent: 'Dosya seç', onclick: (e) => { e.stopPropagation(); $('#chatFile').click(); } })); /* "dosya ekle" komutunun kartı */
  if (m.offer && !m.live) bd.append(offerNode(m));
  if (m.live) d.append(el('div', { className: 'mWait', role: 'status', hidden: !m.note }));
  if (!thr && thOk(m)) { const bar = threadBar(m); if (bar) d.append(bar); }
  if (genView()) { genActs(d, m, i); return d; }
  if (!thr && thOk(m)) {
    /* XML: ana akışta mesaj kartına dokununca konu sayfası açılır (bağlantı, düğme, medya, kod hariç) */
    d.classList.add('tpCard');
    d.addEventListener('click', (e) => {
      if (e.target.closest('a,button,[role="button"],.cite-chip,input,textarea,select,label,details,summary,video,audio,img,canvas,iframe,pre,table,.mdTbl,.mSlide,.atts,.sldTrack,.rxBub,.gmMsgCard,.m3uCard,.pvInline,[contenteditable]')) return;
      if (String(window.getSelection?.() || '').trim()) return; /* yazı seçiliyorsa açma */
      openThread(m.id);
    });
  }
  if (!canAct(m)) return d;
  /* Son cevabın altında hep açık; öteki mesajlarda bilgisayarda üzerine gelince görünür, dokunmatikte yalnız ⋮ menüsündedir (style.css .lastA) */
  if (m.rx) d.classList.add('hasRx');
  const rxWrap = el('span', { className: 'rxWrap' });
  if (m.rx) rxWrap.append(el('button', { type: 'button', className: 'rxPill', title: 'Tepkiyi kaldır', ariaLabel: 'Tepkiyi kaldır', onclick: () => setRx(m, m.rx) }, el('span', { className: 'rxEmo', textContent: m.rx }), el('span', { className: 'rxCount', textContent: '1' })));
  const trig = el('button', { type: 'button', className: 'rxBtn', title: 'Tepki Ekle', ariaLabel: 'Tepki ekle', innerHTML: IC.smile, ariaExpanded: 'false' });
  trig.onclick = (e) => { e.stopPropagation(); openRx(trig, m); };
  rxWrap.append(trig);
  const reply = el('button', { type: 'button', className: 'rxBtn ghost', title: 'Yanıtla', ariaLabel: 'Yanıtla', innerHTML: IC.reply, onclick: () => startReply(m) });
  const lnk = el('button', { type: 'button', className: 'rxBtn ghost', title: 'Mesaj bağlantısını kopyala', ariaLabel: 'Mesaj bağlantısını kopyala', innerHTML: LK });
  lnk.onclick = () => { navigator.clipboard?.writeText(msgUrl(m)).then(() => { lnk.innerHTML = IC.check; setTimeout(() => (lnk.innerHTML = LK), 1200); }).catch(() => {}); };
  const acts = el('div', { className: 'acts' }, rxWrap, lnk, reply);
  if (m.role !== 'user') {
    const save = el('button', { className: 'rxBtn ghost', title: 'Nota kaydet', ariaLabel: 'Nota kaydet', innerHTML: IC.pin });
    save.onclick = () => noteMsg(m);
    const copy = el('button', { className: 'rxBtn ghost', title: 'Kopyala', ariaLabel: 'Kopyala', innerHTML: IC.copy });
    copy.onclick = () => { navigator.clipboard?.writeText(m.text).then(() => { copy.innerHTML = IC.check; setTimeout(() => (copy.innerHTML = IC.copy), 1200); }).catch(() => {}); };
    acts.append(save, copy);
  }
  d.append(acts);
  return d;
}
/** Genel sohbette mesajın altındaki düğmeler: cevapta Kopyala, Sesli oku, Yeniden üret; soruda Kopyala, Düzenle. Geri kalan her şey ⋮ menüsünde.
    Son cevapta hep açık; ötekilerde bilgisayarda üzerine gelince, telefonda mesaja dokununca görünür (style.css body.gen). */
function genActs(d, m, i) {
  if (m.live) return;
  const me = m.role === 'user', acts = el('div', { className: 'acts' });
  const b = (ic, label, run, cls = '') => { const x = el('button', { type: 'button', className: 'rxBtn ghost' + cls, title: label, ariaLabel: label, innerHTML: IC[ic] }); x.onclick = (e) => { e.stopPropagation(); run(x); }; acts.append(x); return x; };
  if (m.rx) { d.classList.add('hasRx'); acts.append(el('button', { type: 'button', className: 'rxPill', title: 'Tepkiyi kaldır', ariaLabel: 'Tepkiyi kaldır', onclick: () => setRx(m, m.rx) }, el('span', { className: 'rxEmo', textContent: m.rx }))); }
  if (canAct(m) && m.text) b('copy', 'Kopyala', (x) => navigator.clipboard?.writeText(m.text).then(() => { x.innerHTML = IC.check; setTimeout(() => (x.innerHTML = IC.copy), 1200); }).catch(() => toast('Pano izni yok; metni seçip kopyalayabilirsin.')));
  if (me && m.text) b('edit', 'Düzenle', () => editMsg(m));
  if (!me && canAct(m) && m.text && 'speechSynthesis' in window) b('speak', 'Sesli oku', () => speak(m));
  if (canRegen(m, i)) b('refresh', 'Yeniden üret', () => regenMsg(m));
  b('more', 'Mesaj işlemleri', (x) => msgMenu(x, m, i), ' mMore').setAttribute('aria-haspopup', 'menu');
  d.append(acts);
  d.addEventListener('click', (e) => {
    if (!matchMedia('(hover:none)').matches || e.target.closest('a,button,[role="button"],input,textarea,select,label,details,summary,video,audio,img,canvas,iframe,pre,table,.mSlide,.atts,[contenteditable]')) return;
    if (String(window.getSelection?.() || '').trim()) return;
    const on = d.classList.contains('sel'); for (const n of $('#msgs').querySelectorAll('.msg.sel')) n.classList.remove('sel'); d.classList.toggle('sel', !on);
  });
}
/* Tepki balonu (Discord gibi): 😊 düğmesinin hemen üstünde (yer yoksa altında) küçük bir emoji şeridi açılır.
   Sayfanın üstünde durur (body'ye eklenir), böylece sohbetin kaydırma alanı onu kesmez; ekran kenarına taşmaz. */
let rxBub = null;
function closeRx() { if (!rxBub) return; rxBub.t.setAttribute('aria-expanded', 'false'); rxBub.el.remove(); rxBub = null; }
function placeRx() {
  if (!rxBub) return;
  const { el: b, t } = rxBub; if (!t.isConnected) { closeRx(); return; }
  const r = t.getBoundingClientRect(), W = innerWidth, H = innerHeight, g = 8;
  const bw = b.offsetWidth, bh = b.offsetHeight;
  const mine = !!t.closest('.msg.me');
  let left = mine ? r.right - bw : r.left; left = Math.max(g, Math.min(W - bw - g, left));
  const up = r.top - bh - g >= g;
  const top = up ? r.top - bh - g : Math.min(H - bh - g, r.bottom + g);
  b.style.left = left + 'px'; b.style.top = top + 'px';
  b.style.setProperty('--ax', Math.max(14, Math.min(bw - 14, r.left + r.width / 2 - left)) + 'px');
  b.classList.toggle('up', up); b.classList.toggle('down', !up);
}
function openRx(t, m) {
  if (rxBub?.t === t) { closeRx(); return; }
  closeRx(); closeMenu();
  const b = el('div', { className: 'rxBub', role: 'menu', ariaLabel: 'Tepki ekle' }, ...RX.map((x) => el('button', { type: 'button', role: 'menuitemradio', className: 'rxOpt' + (m.rx === x ? ' on' : ''), ariaChecked: String(m.rx === x), textContent: x, ariaLabel: 'Tepki: ' + x, title: x, onclick: (e) => { e.stopPropagation(); closeRx(); setRx(m, x); } })));
  document.body.append(b); rxBub = { el: b, t }; t.setAttribute('aria-expanded', 'true'); placeRx();
  if (!matchMedia('(pointer: coarse)').matches) (b.querySelector('.rxOpt.on') || b.querySelector('.rxOpt')).focus({ preventScroll: true });
}
document.addEventListener('pointerdown', (e) => { if (rxBub && !e.target.closest('.rxBub') && e.target.closest('.rxBtn') !== rxBub.t) closeRx(); }, true);
/* Klavye: Esc yalnız balonu kapatır (nav.js'in Esc = geri kısayoluna gitmez), ← → emojiler arasında gezer, Tab çıkar */
document.addEventListener('keydown', (e) => {
  if (!rxBub) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); const t = rxBub.t; closeRx(); t.focus({ preventScroll: true }); return; }
  if (!rxBub.el.contains(e.target)) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault(); e.stopImmediatePropagation();
    const all = [...rxBub.el.querySelectorAll('.rxOpt')]; const k = all.indexOf(document.activeElement);
    all[(k + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]?.focus();
  } else if (e.key === 'Tab') closeRx();
}, true);
document.addEventListener('scroll', (e) => { if (rxBub && !rxBub.el.contains(e.target)) closeRx(); }, true);
addEventListener('resize', () => closeRx());
/* + balonu (sohbet kutusu): Dosya ekle / Kamera / Ekran / Model / Bilim tek düğmede (Discord'daki + gibi).
   Düğmenin hemen üstünde açılır; dışarı dokununca, Esc ile ya da bir seçenek seçilince kapanır. ↑ ↓ ile gezilir.
   Model ve Bilim seçimi sohbette kart olarak açıldığı için alt çubukta ayrı düğmeleri yok. */
const plusBtn = $('#plusBtn'), plusPop = $('#plusPop');
const plusItems = () => (plusPop ? [...plusPop.querySelectorAll('.plusItem')].filter((b) => !b.hidden && !b.disabled) : []);
function closePlus(focus = false) {
  if (!plusPop || plusPop.hidden) return;
  plusPop.hidden = true; plusBtn.setAttribute('aria-expanded', 'false'); plusBtn.classList.remove('on');
  if (focus) plusBtn.focus({ preventScroll: true });
}
function openPlus() {
  closeRx(); closeMenu();
  plusPop.hidden = false; plusBtn.setAttribute('aria-expanded', 'true'); plusBtn.classList.add('on');
  /* dar ekranda balon sağa taşmasın (açılış hareketi ölçümü küçültmesin diye ölçerken durur) */
  plusPop.style.animation = 'none';
  plusPop.style.removeProperty('--px'); const r = plusPop.getBoundingClientRect(); const over = r.right - (innerWidth - 8);
  if (over > 0) plusPop.style.setProperty('--px', -Math.ceil(over) + 'px');
  plusPop.style.animation = '';
  if (!matchMedia('(pointer: coarse)').matches) plusItems()[0]?.focus({ preventScroll: true });
}
if (plusBtn && plusPop) {
  plusBtn.onclick = (e) => { e.stopPropagation(); plusPop.hidden ? openPlus() : closePlus(); };
  /* seçenek seçilince balon kapanır (yakalama evresinde: models-ui'nin Model dinleyicisinden önce çalışır) */
  document.addEventListener('click', (e) => { if (!plusPop.hidden && e.target.closest?.('#plusPop .plusItem')) closePlus(); }, true);
  document.addEventListener('pointerdown', (e) => { if (!plusPop.hidden && !e.target.closest('.plusWrap')) closePlus(); }, true);
  document.addEventListener('keydown', (e) => {
    if (plusPop.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePlus(true); return; }
    if (!plusPop.contains(e.target)) return;
    const all = plusItems(), k = all.indexOf(document.activeElement);
    const go = { ArrowDown: k + 1, ArrowUp: k - 1 + all.length, Home: 0, End: all.length - 1 }[e.key];
    if (go != null) { e.preventDefault(); e.stopImmediatePropagation(); all[go % all.length]?.focus(); }
    else if (e.key === 'Tab') closePlus();
  }, true);
}
function setRx(m, e) { m.rx = m.rx === e ? '' : e; if (!m.rx) delete m.rx; keepScroll(renderChat); persistChat(); }

/* Yanıtla (XML: bttNativeReply): ana akışta mesajın konusunu açar ve yazma kutusuna geçer;
   konunun içinde köke Yanıtla → konuya yanıt, bir yanıta Yanıtla → alıntılı yanıt (yine aynı konuda) */
let replyTo = null;
function startReply(m) {
  const root = thRoot(m) || m.id;
  if (!genView() && thr !== root) openThread(root); /* Genel sohbette konu açılmaz: alıntı kutunun üstünde durur, cevap aynı akışa gelir */
  replyTo = quoteOf(m); paintReplyBar(); setTab('chat'); $('#q').focus();
}
/* gönderince / ✕ ile: konudaysa yeniden konuya yanıta döner, değilse alıntı kalkar */
function cancelReply() { const r = thr && byId(thr); replyTo = r ? quoteOf(r) : null; paintReplyBar(); }

/* Sohbete dosya ekleme: önizle, gönderince kaynak olarak ekle */
let pending = [];
/* "dosya ekle" yazınca: seçme penceresi + sohbette kısa açıklama ve "Dosya seç" düğmesi (pencere açılmadıysa oradan açılır) */
function attachCmd(said) {
  /* dosya penceresi yalnız dokunma / tuş basışıyla açılır (tarayıcı kuralı): sesle söylendiyse açılmaz, karttaki düğme gösterilir */
  let picker = !navigator.userActivation || navigator.userActivation.isActive;
  if (picker) { try { $('#chatFile').click(); } catch { picker = false; } }
  userSaid(said);
  chat.push({ id: uid(), role: 'assistant', via: 'Komutlar', at: Date.now(), pick: true, text: attachHelp({ picker }) });
  renderChat(); persistChat();
  return picker;
}
function renderPending() { const box = $('#attList'); box.replaceChildren(...pending.map((f, i) => attCard(f, () => { if (f.url) URL.revokeObjectURL(f.url); pending.splice(i, 1); renderPending(); }, () => openVitrin(pending.map((p, j) => ({ key: 'pend|' + j, blob: p.file, name: p.name, title: p.name })), i)))); box.hidden = !pending.length; }
/* Sohbet ekleri Kaynaklar paneliyle aynı dosyaları okur (belge, kod, PDF, ses/video → Whisper).
   Görseller ancak görüntü girişi doğrulanmış bir modele gider; yoksa bu açıkça yazılır. */
const visionKey = () => (engine.kind === 'openai' ? `openai:${CFG.api.model}` : '');
const localSees = () => { try { return engine.kind === 'wllama' && !!engine.wllama?.supportInputModality?.('image'); } catch { return false; } };
const visionOk = () => { if (localSees()) return true; try { const k = visionKey(); return !!(k && JSON.parse(localStorage.getItem('class-model-verified') || '{}')[k]?.image); } catch { return false; } };
const isImageFile = (f) => /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name || '');
function readableAttachment(f) {
  if (isImageFile(f)) return false;
  return /\.(pdf|txt|md|markdown|csv|html?|json|xml|ya?ml|toml|ini|log|srt|vtt|m3u8?)$/i.test(f.name) || /^text\//.test(f.type) || DOC_RX.test(f.name) || MEDIA_RX.test(f.name) || /^(audio|video)\//.test(f.type) || !!detectLanguage(f.name, '');
}
function addPending(files) {
  for (const f of files) {
    const swf = isSwfName(f.name) || f.type === 'application/x-shockwave-flash';
    const ok = !swf && readableAttachment(f), img = isImageFile(f);
    const media = MEDIA_RX.test(f.name) || /^(audio|video)\//.test(f.type);
    const sub = swf ? 'Flash (SWF) · gönderince sohbette oynar' : img ? (visionOk() ? 'görsel · modele gönderilecek (görüntü girişi doğrulandı)' : engine.kind === 'openai' ? 'görsel · model görmez (görüntü girişi doğrulanmadı; Model → “Görüntü girişini test et”)' : 'görsel · model görmez (“model seç” yazıp adında “Görür” olan bir model seç)')
      : ok ? (media ? 'yazıya dökülüp kaynak olarak eklenecek (Whisper)' : nb?.general ? 'model okur' : 'kaynak olarak eklenecek · model okur') : 'okunamaz, yalnızca ad gider';
    const p = { file: f, name: f.name, size: f.size, sub: fmtSize(f.size) + ' · ' + sub, ok, img, swf, url: img ? URL.createObjectURL(f) : '' };
    pending.push(p);
    if (img && CFG.privacy?.geo !== false && (/^image\/(jpeg|png|webp)$/.test(f.type || '') || /\.(jpe?g|png|webp)$/i.test(f.name || ''))) p.strip = privStrip(p, sub);
  }
  renderPending(); setTab('chat'); $('#q').focus();
}
/* Fotoğraf gizliliği (CFG.privacy.geo, varsayılan açık): sohbete eklenen JPEG/PNG/WEBP'den konum, cihaz ve tarih bilgisi
   modele ya da başka bir yere gitmeden, tarayıcıda silinir. Görüntü yeniden kodlanmaz; JPEG'in yönü korunur. Asıl dosya p.orig'te kalır
   ("konum bilgisini göster" onu okur). Gönderme bu iş bitmeden yapılmaz (pendingReady). */
async function privStrip(p, sub) {
  try {
    const u8 = new Uint8Array(await p.file.arrayBuffer());
    const info = exifInfo(u8) || []; const r = stripMeta(u8);
    if (!r || (!info.length && r.blob.size === p.file.size)) return;
    const clean = new File([r.blob], p.file.name, { type: p.file.type || r.blob.type, lastModified: p.file.lastModified });
    p.orig = p.file; p.file = clean; p.size = clean.size;
    p.cleaned = hasPersonal(info) ? 'konum ve cihaz bilgisi silindi' : '';
    if (p.cleaned) p.sub = `${fmtSize(clean.size)} · ${sub} · 🔒 ${p.cleaned}`;
    if (pending.includes(p)) renderPending();
  } catch { /* okunamayan dosya olduğu gibi kalır; görsel modele zaten yalnız doğrulanmışsa gider */ } finally { delete p.strip; }
}
const pendingReady = async () => { const xs = pending.map((p) => p.strip).filter(Boolean); if (xs.length) await Promise.all(xs); };
async function saveNote(title, text, icon) { const n = { id: uid(), nbId: nb.id, title, text, addedAt: Date.now(), ...(icon ? { icon } : {}) }; await DB.put('notes', n); if (nb?.id === n.nbId) { notes.push(n); renderNotes(); } touchNb(n.nbId); toast('Nota kaydedildi'); return n; }
/* Bildirim sohbet kutusunun içinde görünür (yer tutucu yazının yerinde); kutu görünmüyorsa açılır bildirim (notify.js) */
const ERR_RX = /(hata|başarısız|açılamadı|yüklenemedi|indirilemedi|bulunamadı|yapılamadı|kaydedilemedi|okunamadı|eklenemedi|olmadı)/i;
function toast(t) { t = String(t ?? '').trim(); if (t) notify(t, { kind: ERR_RX.test(t) ? 'err' : 'info' }); }
/* bağlam bilgisi ("3 kaynak parçası kullanıldı"): boşsa bir şey yazılmaz */
const ctxSay = (t) => { if (t) notify(t, { kind: 'info' }); };
/* Motor değişince: gizli etiket, Model çipinin ipucu, + balonundaki "Model seç"in alt satırı ve modeli bekleyen kartlar güncellenir */
const engineWatch = new Set();
const engineChanged = () => { for (const f of [...engineWatch]) try { f(); } catch {} };
let modelNow = { state: '', label: '' }, modelState = ''; /* 'ok' · 'busy' (yükleniyor) · '' (model yok / yüklenemedi) */
function setModelUi(state, label) {
  modelState = state; modelNow = { state, label: label || '' };
  const dot = $('#modelDot'); if (dot) dot.className = `dot ${state}`; const ml = $('#modelLabel'); if (ml) ml.textContent = label;
  const chip = $('#tuneBtn'), sub = $('#tuneSub');
  if (chip) chip.title = label && label !== 'Model yüklenmedi' ? `${label} — model seçimi` : 'Model seçimi';
  if (sub) sub.textContent = label || 'Model yüklenmedi';
  engineChanged(); genTell();
}
/** Sohbeti yazabilecek gerçek bir model açık mı (deneme motoru sayılmaz) */
const chatReady = () => ['wllama', 'server', 'openai'].includes(engine.kind);

/* ---------------- Üretim akışı ---------------- */
function needModel() {
  if (engine.kind === 'demo' || chatReady()) return false;
  const dl = presetDl(); if (dl) { toast(`${dl.label} iniyor; bitince sohbet açılır.`); return true; }
  if (modelState === 'busy') { toast('Model açılıyor; birazdan yeniden gönder.'); return true; }
  if (onbAlive()) { toast('Sohbet için önce bir model gerekiyor; sohbetteki karttan seç.'); onbShow(setupCard.m); return true; }
  toast(nb ? 'Model seçilmedi; model seçimi sohbette açıldı. Modelsiz denemek için “demo kipi” yaz.' : 'Model seçilmedi; model penceresi açıldı.');
  (window.defterModels ? window.defterModels.open() : $('#modelDlg').showModal()); return true;
}
/* ---------------- Konular (sohbet geçmişi): defter başına önceki sohbetler ----------------
   Açık sohbet 'chat:<defter>' anahtarında kalır; "Yeni sohbet" onu 'chats:<defter>' arşivine taşır,
   arşivden seçilen sohbet yeniden açık sohbet olur. */
const histKey = (id) => 'chats:' + id;
const loadHist = async (id) => { const a = (await DB.get(histKey(id))) || []; for (const x of a) if (x?.title?.startsWith('**Merhaba, ben Class.')) x.title = firstLine(x.title); return a; };
/* Açık sohbete kullanıcının verdiği ad ('': verilmedi, ilk sorudan yazılır). Kaydedilirken ilk mesaja geçer (chatlist.js stampName). */
let chatNm = '';
/* Daha hiç mesajı olmayan sohbete verilen ad ("yeni sohbet: Fizik"): ad ilk mesajda saklandığı için o yazılana dek bu cihazda ayrıca durur */
const NAME_KEEP = 'class-chat-name';
const namePut = (id, name) => { if (name) lsPut(NAME_KEEP, JSON.stringify({ id, name })); else if (nameGet(id)) lsPut(NAME_KEEP, null); };
const nameGet = (id) => { try { const x = JSON.parse(lsRaw(NAME_KEEP) || 'null'); return x?.id === id ? cleanName(x.name) : ''; } catch { return ''; } };
/* Konular tek kayıtta durur: oku-değiştir-yaz işleri sıraya girer (eski bölüm taşınırken "Yeni sohbet" ya da Konular’da silme araya girip
   öbürünün yazdığını ezmesin). */
let histQ = Promise.resolve();
const histLock = (fn) => { const r = histQ.then(fn); histQ = r.catch(() => {}); return r; };
/* Konular’daki eski sohbetlerde duran mesajların kimlikleri */
const histIds = async (id) => { const s = new Set(); for (const h of await loadHist(id)) for (const m of h.msgs || []) if (m && m.id) s.add(m.id); return s; };
/* Açık sohbeti Konular’a yazar. Dönen: sınır yüzünden listeden çıkan sohbet varsa bunu söyleyen cümle (çağıran kendi bildirimine ekler). */
async function archiveCurrent() {
  stampName(chat, chatNm); const msgs = storable(chat.filter((m) => !m.live));
  if (!nb || !msgs.length) return '';
  const id = nb.id;
  return histLock(async () => {
    const h = await loadHist(id);
    /* arşive sohbetin tamamı gider (önceden yalnız son 60 mesaj gidiyor, "N mesaj" sayısı ise hepsini sayıyordu) */
    h.unshift({ id: uid(), title: chatTitle(msgs), at: msgs[msgs.length - 1].at || Date.now(), n: msgs.length, msgs });
    return saveHist(id, h);
  });
}
/* Konular en çok HIST_MAX eski sohbet tutar (hepsi tek kayıtta durur); sınır aşılırsa en eskisi düşer. Bunu söyleyen cümle döner: ayrı bir
   bildirim, çağıranın hemen ardından verdiği bildirimin ("Yeni sohbet başladı", "Sohbet uzadı…") altında kalıp hiç görünmüyordu. */
async function saveHist(id, h) {
  const { keep, dropped } = capHist(h);
  await DB.set(histKey(id), keep);
  return dropped.length ? `Konular en çok ${HIST_MAX} eski sohbet tutar: en eski ${dropped.length} sohbet listeden çıktı (“${topicLabel(dropped[0].title)}”).` : '';
}
/* Eski sohbetlerin yalnız adı, tarihi ve sayısı (Genel sohbetin listesi bunları gösterir); mesajları bellekte tutulmaz */
let histLite = { nb: '', rows: [] };
async function updateHistN() {
  if (pane !== 'chat') renderPane(); if (!nb) return; const id = nb.id, h = await loadHist(id); if (nb?.id !== id) return;
  histLite = { nb: id, rows: h.map(({ id: k, title, at, n }) => ({ id: k, title, at, n })) }; genTell();
  const b = $('#histN'); if (b) { b.textContent = h.length; b.hidden = !h.length; }
}
/** Açık sohbeti boşaltır; keep: önce Konular’a yazılır. Önce kayıt: yazılamazsa açık sohbet olduğu gibi durur. Öbür sekmede yazılmış mesajlar da birlikte gider;
    tam bu sırada yazdığı kayıtta kalır. Dönen: { note, rows: boşaltılan mesajlar } ya da null (bu arada defter değişti ya da iş başladı). */
async function emptyChat({ keep = true, fail = 'Yeni sohbet başlatılamadı' } = {}) {
  if (swapping) await swapping.catch(() => {}); if (!nb) return null;
  const id = nb.id, R = chatRec; let note = '', old, rows;
  try { const c = await DB.get('chat:' + id); if (nb?.id !== id || busy) return null; if (c) takeChat(c); old = new Set(chat); stampName(chat, chatNm); rows = storable(chat.filter((m) => !m.live)); if (keep) note = await archiveCurrent();
    const gone = new Set([...old].map(msgKey)); await DB.edit([['kv', 'chat:' + id]], ([k]) => ({ puts: [{ s: 'kv', row: { key: 'chat:' + id, value: (k?.value || []).filter((m) => !m.cut && !gone.has(msgKey(m))) } }] })); sawRec(R, []); R.rows = null; }
  catch (e) { throw Object.assign(new Error(`${fail}; bu sohbet duruyor. ${dbErr(e)}`), { db: true }); }
  unsaved.delete(id); namePut(id, ''); if (nb?.id !== id) return { note, rows };
  releaseBlobUrls(); closeVitrin(); chat = chat.filter((m) => !old.has(m)); chatNm = nameOf(chat); chatGen++; cancelReply(); clearChatFilter(); foldOld = true; renderChat(); updateHistN(); setTab('chat');
  return { note, rows };
}
async function newChat() {
  if (!nb) return; if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; } if (!chat.some((m) => !m.live)) { setTab('chat'); $('#q').focus(); return; }
  const r = await emptyChat(); if (!r) return;
  if (r.note) notify(`Yeni sohbet başladı. Öncekine ${nb?.general ? 'sohbet listesinden' : 'Konular’dan'} dönebilirsin. ${r.note}`, { timeout: 12000 });
  else if (!nb?.general) toast('Yeni sohbet başladı. Öncekine Konular’dan dönebilirsin.'); /* Genel sohbette boş ekran ve liste bunu zaten gösterir */
}
let HD = null, histGone = [];
function histDlg() {
  if (HD) return HD;
  const list = el('ul', { className: 'list histList' });
  const nw = el('button', { type: 'button', className: 'btn primary histNew', innerHTML: IC.plus || '+' }, el('span', { textContent: 'Yeni sohbet' }));
  nw.onclick = () => { HD.d.close(); newChat(); };
  const d = el('dialog', { className: 'fs hist', id: 'histDlg' }); d.dataset.title = 'Konular';
  d.append(el('div', { className: 'dlg' }, el('h2', { textContent: 'Konular' }), el('p', { className: 'muted histSub' }), nw, list));
  document.body.append(d); fsInit(d); fsGrip(d);
  d.addEventListener('close', () => { histGone = []; });
  HD = { d, list, sub: d.querySelector('.histSub') }; return HD;
}
/* Konuyu aç: önce kimliğiyle, yoksa başlık + tarihle (konu açılıp yeniden arşivlenince kimliği değişir).
   Açık sohbetin listeye geçmesi, seçilenin listeden çıkıp açık sohbet olması tek kayıt işlemidir: ya hepsi olur ya hiçbiri. Önceden üç ayrı kayıttı; arada
   başka sohbete, ana sayfaya ya da başka deftere dokunulursa seçilen sohbet hiçbir yerde kalmayabiliyordu. */
let swapping = null; /* sohbet açılırken ikinci dokunuş sayılmaz; silme ve yeni sohbet bitmesini bekler */
function openTopic(it, o) {
  if (!nb || swapping) return Promise.resolve(false);
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return Promise.resolve(false); }
  const p = swapChat(it, o).finally(() => { if (swapping === p) swapping = null; }); return (swapping = p);
}
async function swapChat(it, { drop = false } = {}) {
  const id = nb.id, R = chatRec, histK = histKey(id), chatK = 'chat:' + id;
  const find = (a) => { const k = a.findIndex((x) => x.id === it.id); return k >= 0 ? k : a.findIndex((x) => x.title === it.title && x.at === it.at); };
  let pick = null, old = null, left = false;
  await histLock(() => DB.edit([['kv', histK], ['kv', chatK], ['notebooks', id]], ([H, C, N]) => {
    pick = null; left = !N || nb?.id !== id || busy; if (left) return null; /* sırada beklerken başka yere geçildi ya da soru soruldu: hiçbir şey değişmez */
    const h = [...(H?.value || [])], k = find(h); if (k < 0) return null; [pick] = h.splice(k, 1);
    old = new Set(chat); stampName(chat, chatNm); const mine = storable(chat.filter((m) => !m.live)), db = Array.isArray(C?.value) ? C.value : null;
    /* öbür sekmede yazılmış mesajlar da birlikte listeye geçer. drop: bu ekrandaki sohbet bilerek atılıyor (geri alma) */
    const cur = (drop ? (db || []).filter((m) => !R.has.has(msgKey(m))) : db ? mergeTabs(mine, db, R.has, R.heard) : mine).filter((m) => !m.cut);
    if (cur.length) h.unshift({ id: uid(), title: chatTitle(cur), at: cur[cur.length - 1].at || Date.now(), n: cur.length, msgs: cur });
    return { puts: [{ s: 'kv', row: { key: histK, value: h } }, { s: 'kv', row: { key: chatK, value: pick.msgs || [] } }] };
  }));
  if (!pick) { if (!left) toast('Bu konu artık Konular’da yok (açılmış ya da silinmiş olabilir).'); updateHistN(); return false; }
  const rows = pick.msgs || []; R.n = (R.n || 0) + 1; R.rows = null; R.heard = false; unsaved.delete(id); sawRec(R, rows.map(msgKey)); namePut(id, '');
  if (nb?.id !== id) return false; /* kayıt tamam: o defter yeniden açılınca seçilen sohbet açık gelir */
  chat = [...rows, ...chat.filter((m) => !old.has(m))]; chatNm = nameOf(chat); chatGen++; cancelReply(); clearChatFilter(); foldOld = true;
  renderChat(); updateHistN(); setTab('chat');
  return true;
}
/* ---------- Sohbetler: adını değiştir, sil, ara, indir ----------
   Ekranı genchat.js çizer; burada yalnız kayıt vardır. id '' açık sohbettir, ötekiler Konular kaydındadır. Yalnız açık defterin sohbetlerine dokunur. */
const topicGone = 'bu sohbet artık listede yok (açılmış ya da silinmiş olabilir)';
/* "açık sohbet" satırı çizildikten sonra başka sohbet açılmış olabilir: fid (satırdaki sohbetin ilk mesajı) tutmuyorsa hiçbir şey yapılmaz */
const curIs = async (fid) => { if (swapping) await swapping.catch(() => {}); if (fid != null && fid !== openChat().fid) throw new Error('listedeki bu satır eskimiş; sohbeti listeden yeniden seç'); };
/** Sohbete ad verir; boş sohbette ad ilk mesajla kaydedilir. Dönen: eski adına çeviren işlev (sohbeti kimliğinden değil ilk mesajından bulur: açılıp kapanan sohbetin kimliği değişir). */
async function renameChat(id, name, fid) {
  if (!id) await curIs(fid);
  const to = cleanName(name), nbId = nb?.id; if (!nbId) return null; if (!to) throw new Error('sohbete boş ad verilemez');
  const put = async (want, nm, title = '') => {
    if (nb?.id === nbId && want(chat, '')) { const was = chatNm, fid = chat.find((m) => !m.card && !m.live)?.id || ''; chatNm = nm; namePut(nbId, fid ? '' : nm); await persistChat(); genTell(); return { was, fid, title: '' }; }
    const r = await histLock(async () => {
      const a = await loadHist(nbId), x = a.find((h) => want(h.msgs || [], h.id)); if (!x) return null;
      const old = { was: nameOf(x.msgs), fid: x.msgs?.[0]?.id || '', title: x.title }; stampName(x.msgs, nm); x.title = title || chatTitle(x.msgs || []); await DB.set(histKey(nbId), a); return old;
    });
    if (r) updateHistN(); return r;
  };
  const r = await put((m, k) => k === (id || ''), to); if (!r) throw new Error(topicGone);
  /* boş sohbete ad verildiyse ilk mesajı sonradan yazılır: o sohbet adından bulunur */
  const same = (m) => (r.fid ? m.some((x) => x.id === r.fid) : (m === chat ? chatNm : nameOf(m)) === to);
  return undoOnce(async () => { if (!(await put(same, r.was, r.title))) throw new Error('adı değişen sohbet artık yok'); });
}
/** Sohbeti siler; açık sohbet silinirse yerine boş sohbet gelir. Başka hiçbir şeye (dosya, not, defter) dokunmaz. Dönen: geri getiren işlev ya da null (silinecek bir şey yok). */
async function removeChat(id = '', fid) {
  if (!id) await curIs(fid);
  const nbId = nb?.id; if (!nbId) return null; let it = null, k = 0;
  if (id) {
    it = await histLock(async () => { const a = await loadHist(nbId); k = a.findIndex((x) => x.id === id); if (k < 0) return null; const [x] = a.splice(k, 1); await DB.set(histKey(nbId), a); return x; });
    if (!it) throw new Error(topicGone); updateHistN();
  } else {
    if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return null; }
    if (!storable(chat).length) return null;
    const r = await emptyChat({ keep: false, fail: 'Sohbet silinemedi' }); if (!r?.rows.length) return null;
    it = { id: uid(), title: chatTitle(r.rows), at: r.rows[r.rows.length - 1].at || Date.now(), n: r.rows.length, msgs: r.rows };
  }
  const put = undoOnce(async () => {
    /* önce listeye konur (hiçbir şey kaybolmaz); silindiğinde açıktıysa ve yerinde hâlâ yeni bir konuşma yoksa yeniden açılır */
    await histLock(async () => { const a = await loadHist(nbId); if (a.some((x) => x.id === it.id)) return; a.splice(Math.min(k, a.length), 0, it); await DB.set(histKey(nbId), a); });
    if (nb?.id !== nbId) return;
    if (!id && !busy && chat.every((m) => m.card || m.cmd || m.via === 'Jarvis')) await openTopic(it, { drop: true }); else updateHistN();
  });
  put.title = it.title; return put;
}
/** Sohbeti siler, "Geri al" düğmeli bildirim gösterir. cmd: yazılı komutla geldi (işlem geçmişine onu çalıştıran yazar). */
async function dropChat(id = '', { cmd = false, fid } = {}) {
  const put = await removeChat(id, fid); if (!put) return null;
  if (!cmd) window.defterJarvis?.record?.({ said: 'sohbeti sil', label: 'Sohbeti sil', undo: put, act: 'chatDel' });
  notify(`“${qt(put.title, 40)}” sohbeti silindi.`, { action: { label: 'Geri al', run: () => put().catch((e) => toast('Geri konamadı: ' + (e?.message || e))) } });
  return put;
}
const openChat = () => { const rows = storable(chat); return { id: '', title: chatNm || (rows.length ? chatTitle(rows) : ''), at: rows[rows.length - 1]?.at || 0, n: rows.length, fid: rows[0]?.id || '', msgs: rows }; };
/** Açık sohbette ve eskilerde arar. Yazarken her harfte bütün kayıt yeniden okunmasın diye son okunan kısa süre durur (liste değişince atılır). */
async function searchChats(q) {
  const id = nb?.id, S = searchChats; if (!id) return []; const cur = openChat();
  if (S.of !== histLite) { S.of = histLite; S.h = null; } S.h ??= await loadHist(id); clearTimeout(S.t); S.t = setTimeout(() => { S.h = null; }, 15000);
  return nb?.id === id ? findChats([...(cur.n ? [cur] : []), ...(S.h || [])], q) : [];
}
const chatMd = (msgs, title) => `# ${title}\n\n` + msgs.map((m) => (m.role === 'user' ? `${m.reply ? `> @${m.reply.who}: ${m.reply.text}\n\n` : ''}**Sen:** ${m.text}${m.atts?.length ? `\n\n📎 ${m.atts.map((a) => a.name).join(', ')}` : ''}` : `**Class:**\n\n${m.text}`) + (m.rx ? `\n\n${m.rx}` : '')).join('\n\n---\n\n') + '\n';
async function saveChatMd(id = '') {
  const x = id ? (await loadHist(nb.id)).find((h) => h.id === id) : openChat(); if (!x?.msgs?.length) { toast('Bu sohbet boş; indirilecek bir şey yok.'); return ''; }
  const f = `${fileSlug(x.title).slice(0, 60) || 'sohbet'}.md`; download(f, chatMd(x.msgs, x.title)); return f;
}
/** Listeden seçilen sohbete geçer; mid: aranan sözün geçtiği mesaj gösterilir. Dönen: geçildi mi. */
async function goChat(it) { if (it.id && !(await openTopic(it))) return false; if (thr) closeThread(); setPane('chat'); setTab('chat'); if (it.mid) flashMsg(it.mid); return true; }
/** Genel sohbetin ekranına haber: sohbet, liste, model ya da görünüm değişti. Aynı karedeki değişiklikler tek haber olur. */
function genTell() { if (genTell.t || !nb?.general) return; genTell.t = requestAnimationFrame(() => { genTell.t = 0; document.dispatchEvent(new Event('class-gen')); }); }
async function openHist() {
  if (nb?.general) { window.defterGen?.show(); return; } /* Genel sohbette liste soldadır */
  if (!nb) return; const H = histDlg(); const h = await loadHist(nb.id);
  H.sub.textContent = `${nb.title || 'Bu defter'} · ${h.length ? h.length + ' eski sohbet' : 'henüz eski sohbet yok'}`;
  const cur = chat.filter((m) => !m.live);
  const rows = [];
  if (cur.length) rows.push(el('li', { className: 'histItem on' }, el('span', { className: 'hiIc', innerHTML: IC.chat || '' }), el('span', { className: 't' }, el('b', { textContent: chatTitle(cur) }), el('small', { textContent: `Açık sohbet · ${cur.length} mesaj` }))));
  h.forEach((it, k) => {
    const del = el('button', { type: 'button', className: 'x', title: 'Sil', ariaLabel: `${it.title} sohbetini sil`, innerHTML: IC.trash || '×' });
    del.onclick = async (e) => { e.stopPropagation(); const id = nb.id; const hit = await histLock(async () => { const a = await loadHist(id); const j = a.findIndex((x) => x.id === it.id); if (j < 0) return null; const [gone] = a.splice(j, 1); await DB.set(histKey(id), a); return { it: gone, k: j, nbId: id }; }); if (!hit) return openHist(); histGone.push(hit); updateHistN(); openHist(); };
    const li = el('li', { className: 'histItem', tabIndex: 0, role: 'button' }, el('span', { className: 'hiIc', innerHTML: IC.chat || '' }), el('span', { className: 't' }, el('b', { textContent: it.title }), el('small', { textContent: `${fmtDate(it.at)} · ${it.n} mesaj` })), del);
    const go = async () => { if (await openTopic(it)) H.d.close(); };
    li.onclick = go; li.onkeydown = (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } };
    rows.push(li);
  });
  /* bu pencere açıkken silinen sohbetler: satırında "Geri al" durur (pencere kapanınca kalıcı olur) */
  for (const g of histGone.filter((x) => x.nbId === nb.id)) {
    const undo = el('button', { type: 'button', className: 'btn sm histUndo', textContent: 'Geri al' });
    undo.onclick = async () => { const id = nb.id; await histLock(async () => { const a = await loadHist(id); a.splice(Math.min(g.k, a.length), 0, g.it); await DB.set(histKey(id), a); }); histGone = histGone.filter((x) => x !== g); updateHistN(); openHist(); };
    rows.push(el('li', { className: 'histItem gone' }, el('span', { className: 'hiIc', innerHTML: IC.trash || '' }), el('span', { className: 't' }, el('b', { textContent: g.it.title }), el('small', { textContent: 'Silindi' })), undo));
  }
  if (!rows.length) rows.push(el('li', { className: 'histEmpty muted', textContent: 'Burada önceki sohbetlerin listelenir. “Yeni sohbet” ile başladığında açık sohbet buraya taşınır.' }));
  H.list.replaceChildren(...rows);
  if (!H.d.open) H.d.showModal();
}
/* Sohbet kaydı (chatsafe.js). Açık sohbet artık son 60 mesajla kesilmez: CHAT_MAX mesaja dek hepsi saklanır; aşılınca en eski bölüm silinmez,
   Konular'a "Eski bölüm" olarak taşınır. Yazılmakta olan cevabın o ana dek gelen kısmı da saklanır: sayfa kapanırsa soru ve yarım cevap kalır. */
const chatRows = () => { stampName(chat, chatNm); const rows = storable(chat), cut = busy ? cutRow(rows) : null; return cut ? [...rows, cut] : rows; };
/* Açık sohbetin kaydı. has: bu sekmenin kayıtta en son gördüğü mesajlar; heard: öbür sekme sonradan yazdı; rows: cihaza yazılamayan son hâli. */
let chatRec = { id: '', has: new Set(), done: new Set(), heard: false, rows: null };
const sawRec = (R, keys, idle = !busy) => { R.has = new Set(keys); if (idle) R.done = R.has; }; /* done: has'in, süren iş yokken yazılmış ya da okunmuş hâli */
const unsaved = new Map(); /* defter → chatRec: yazılamayan sohbetler bellekte durur, yer açılınca kendiliğinden yazılır */
let flushT = 0;
function flushSoon(ms = 10000) { if (!unsaved.size) return; clearTimeout(flushT); flushT = setTimeout(flushUnsaved, ms); }
async function flushUnsaved() {
  for (const [id, R] of [...unsaved]) if (nb?.id === id) await persistChat(true); else await writeChat(R, R.rows).catch(() => {});
  flushSoon();
}
/* defter açılırken: kayıttaki sohbet; yazılamamış hâli duruyorsa onunla birleşir */
function openRec(id, db) { const u = unsaved.get(id), has = new Set(db.map(msgKey)); chatRec = u || { id, has, done: has, heard: false, rows: null }; return u ? mergeTabs(u.rows, db, u.has) : db; }
/* Tek işlemde okur, birleştirir, yazar: öbür sekmenin bu arada yazdığı mesaj ezilmez; silinmiş defter geri gelmez. Cevap sürerken yapılan ara kayıt
   öbür sekmelere duyurulmaz. */
async function writeChat(R, rows) {
  let more = false; const idle = !busy;
  await DB.edit([['kv', 'chat:' + R.id], ['notebooks', R.id]], ([c, n]) => {
    if (!n) { more = true; return null; }
    const out = Array.isArray(c?.value) ? mergeTabs(rows, c.value, R.has, R.heard) : rows; more = out.length !== rows.length || out.some((m, i) => m !== rows[i]);
    return { puts: [{ s: 'kv', row: { key: 'chat:' + R.id, value: out } }, { s: 'notebooks', row: { ...n, updatedAt: Date.now() } }] };
  }, { quiet: busy });
  sawRec(R, rows.map(msgKey), idle); R.rows = null; R.warned = 0; unsaved.delete(R.id);
  if (more && nb?.id === R.id) { heardOf.add('kv'); hearSoon(); } /* kayıtta ekranda olmayan bir şey var */
}
let leaving = false; addEventListener('pagehide', () => { leaving = true; }); addEventListener('pageshow', () => { leaving = false; });
async function persistChat(auto) {
  if (!nb) return; const R = chatRec, n = nb, k = R.n = (R.n || 0) + 1; let rows = chatRows(); n.updatedAt = Date.now();
  try {
    /* sayfadan çıkarken tarayıcı isteği kendisi keser, tur hatayla biter: bu hata kayıttaki yarım cevabın üstüne yazılmasın diye kısa süre beklenir
       (arada yeni bir kayıt istendiyse o daha günceldir) */
    if (chat[chat.length - 1]?.err) { await new Promise((r) => setTimeout(r, 120)); if (leaving || R.n !== k) return; if (nb === n) rows = chatRows(); }
    await writeChat(R, rows);
    /* eski bölümü Konular’a taşıma aksarsa açık sohbetin kaydı yine de yapılmıştır (taşıma bir sonraki kayıtta yeniden denenir). Defter bu arada
       değişirse taşınanları spillOld o kayıttan çıkarır */
    if (nb === n && !busy && !thr && chat.length > CHAT_MAX) {
      try { await spillOld(); } catch (e) { console.warn('Eski bölüm taşınamadı:', e); }
      if (nb === n) await writeChat(R, chatRows());
    }
  } catch (e) {
    console.warn('Sohbet kaydedilemedi:', e); R.rows = rows; unsaved.set(R.id, R); flushSoon();
    if (auto !== true && Date.now() - (R.warned || 0) > 60000) { R.warned = Date.now(); toast(`Sohbet henüz kaydedilemedi. ${dbErr(e)}`); }
  }
}
/* cevap akarken ara kayıt: en çok 3 saniyede bir (her sözcükte yazmak telefonu yorar). Sohbette görsel / ses / video varsa her kayıt onları da
   yeniden yazar: aralık medyanın boyuyla uzar (chatsafe.js saveGap). Sayfa gizlenirken ve tur bitince kayıt her durumda yapılır. */
let persistT = 0, persistAt = 0;
function persistSoon() {
  if (persistT) return;
  persistT = setTimeout(() => { persistT = 0; persistAt = Date.now(); persistChat(); }, Math.max(0, saveGap(heavyBytes(chat)) - (Date.now() - persistAt)));
}
/* Saklama sınırı aşıldıysa en eski bölüm Konular'a taşınır. Önce Konular'a yazılır, sonra açık sohbetten çıkarılır: yarıda kesilirse
   mesaj kaybolmaz (en kötü hâlde iki yerde birden durur; bölüm kimliği sabit olduğu için ikinci kez eklenmez). */
let spilling = false;
async function spillOld() {
  if (spilling || chat.length <= CHAT_MAX) return;
  spilling = true;
  try {
    const nbId = nb.id, k = lastSumIndex(chat), from = k >= 0 ? lastSumIndex(chat.slice(0, k)) : -1, sumMsg = k >= 0 ? chat[k] : null, prevSum = from >= 0 ? chat[from] : null;
    /* özetin anlattığı mesajlar taşmadan ÖNCEKİ tam aralıkta sayılır: komut balonu ardındaki cevaba bakılarak sayıldığından, kesim ikisinin
       arasına girince bir eksik çıkıyordu (“geri al” o mesajı yanlışlıkla kayıp sayıyordu) */
    const span = sumMsg ? summarizable(chat.slice(from + 1, k).filter((m) => !thRoot(m))) : [];
    const { moved } = splitOverflow(chat);
    const part = storable(moved);
    if (!moved.length) return;
    let note = '';
    if (part.length) {
      const id = 'part-' + (part[0].id || uid());
      note = await histLock(async () => {
        const h = (await loadHist(nbId)).filter((x) => x.id !== id);
        h.unshift({ id, part: true, title: 'Eski bölüm · ' + chatTitle(part), at: part[part.length - 1].at || Date.now(), n: part.length, msgs: part });
        return saveHist(nbId, h);
      });
    }
    if (nb?.id !== nbId) { /* defter bu arada değişti: taşınanlar o defterin kaydından çıkarılır */
      const ids = new Set(part.map((m) => m.id)); const st = (await DB.get('chat:' + nbId)) || [];
      await DB.set('chat:' + nbId, st.filter((m) => !ids.has(m.id))); return;
    }
    const gone = new Set(moved);
    /* özetin anlattığı mesajlardan Konular’a gidenler kimlikleriyle yazılır: "geri al" bunları, Konular’da hâlâ duruyorlarsa kayıp saymaz */
    if (sumMsg && chat.includes(sumMsg)) {
      const ids = span.filter((m) => gone.has(m)).map((m) => m.id);
      if (ids.length) sumMsg.awayIds = [...(sumMsg.awayIds || []), ...ids];
      if (prevSum && gone.has(prevSum)) sumMsg.prevAwayId = prevSum.id; /* önceki özet de Konular’a gitti (silinmedi) */
    }
    chat = chat.filter((m) => !gone.has(m));
    renderChat(); updateHistN();
    if (part.length) notify(`Sohbet uzadı: en eski ${part.length} mesaj Konular’a taşındı (silinmedi).${note ? ' ' + note : ''}`, { action: { label: 'Konular', run: () => postSlide('topics') }, timeout: 12000 });
  } finally { spilling = false; }
}

/* ---------------- Sohbeti sıkıştır (compact.js) ----------------
   Modele her istekte yalnız son birkaç mesaj gider; sohbet uzayınca öncesi unutulur. "sohbeti sıkıştır" yazınca son özetten (yoksa baştan)
   beri konuşulanlar kısa bir özete iner: özet sohbete tek mesaj olarak düşer (m.sum), model bundan sonra özeti + yeni mesajları görür,
   ekranda özetten önceki mesajlar tek satıra katlanır. Hiçbir mesaj silinmez; "sıkıştırmayı geri al" özeti kaldırır.
   Model varsa özeti model yazar; yoksa (ya da model boş / bozuk cevap verirse) mesajların ilk cümlelerinden çıkarılır ve bu açıkça söylenir. */
const sumHasModel = () => ['wllama', 'server', 'openai'].includes(engine.kind);
const sumFresh = () => { const k = lastSumIndex(chat); return summarizable(chat.slice(k + 1).filter((m) => !thRoot(m))); };
/* otomatik sıkıştırma ertelemesi: defter → o andaki özetlenebilir mesaj sayısı. Kullanıcı Durdur'a bastıysa ya da model özet yazamadıysa
   her cevaptan sonra yeniden denenmez; sayı bu değeri AUTO_MIN kadar aşınca yeniden sıra gelir. */
const autoHold = new Map();
async function compactChat({ said = '', auto = false } = {}) {
  if (!nb) { toast('Sıkıştırmak için önce bir not defteri aç.'); return null; }
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return null; }
  if (thr) closeThread();
  const k = lastSumIndex(chat); const prev = k >= 0 ? String(chat[k].sumText || '') : '';
  const fresh = sumFresh();
  if (fresh.length < 3) {
    if (auto) return null;
    userSaid(said || 'sohbeti sıkıştır');
    classSay(k >= 0 ? `Son sıkıştırmadan beri yalnız ${fresh.length} yeni mesaj var; yeniden sıkıştırmaya gerek yok. Özeti görmek için **sohbet özeti** yaz.` : `Sohbet henüz kısa (${fresh.length} mesaj): model hepsini zaten görüyor, sıkıştırmaya gerek yok.`, 'Sıkıştırma');
    return null;
  }
  const b = sumBudgets(engine.nctx);
  const here = nb.id;
  const m = await chatTask({ cmd: auto ? '' : (said || 'sohbeti sıkıştır'), via: 'Sıkıştırma', label: 'Sohbet sıkıştırma', run: async (set, signal) => {
    let text = '', by = 'digest';
    if (sumHasModel()) {
      const chunks = transcriptChunks(fresh, { input: b.input, clip: b.clip });
      const head = (i) => `Sohbet sıkıştırılıyor…${chunks.length > 1 ? ` (${i + 1}/${chunks.length})` : ''}`;
      let acc = prev;
      try {
        for (let i = 0; i < chunks.length; i++) {
          set(head(i));
          /* tarayıcıdaki modelde özet dakikalar sürebilir: okuma yüzdesi ve kalan süre görünür, yazmaya geçince söylenir */
          let writing = false;
          const raw = await complete(summaryPrompt(chunks[i], acc, b), { signal, maxTokens: b.maxOut, temperature: 0.2,
            onProgress: (pr) => { if (!writing) set(`${head(i)} · ${readingLabel(pr, 'eski mesajlar okunuyor')}`); },
            onText: () => { if (!writing) { writing = true; set(`${head(i)} · özet yazılıyor`); } } });
          const clean = cleanSummary(raw, b.maxSummary);
          if (!clean) { acc = ''; break; }
          acc = clean;
        }
        if (acc && acc !== prev) { text = acc; by = 'model'; }
      } catch (e) { if (signal.aborted) throw e; console.warn('Özet modeli cevap vermedi:', e); }
      /* otomatik kipte model özet yazamadıysa ve elde modelin yazdığı bir özet varsa ilk cümle dökümüne düşülmez: iyi özeti daha zayıfıyla
         değiştirmek kullanıcının istemediği bir kayıptır; sohbete bir şey yazılmaz, bir süre sonra yeniden denenir.
         Önceki özet yoksa (ya da o da dökümse) kaybedilecek bir şey yoktur: döküm yazılır, nedeni mesajda söylenir. */
      if (!text && auto && k >= 0 && chat[k].sumBy === 'model') return { drop: true };
    }
    if (!text) text = sumDigest(fresh, b.maxSummary, prev);
    foldOld = true; longHint.delete(here);
    const why = by === 'model' ? '' : sumHasModel() ? '\n\n_Model özet yazamadı; özet, mesajların ilk cümlelerinden çıkarıldı._' : '\n\n_Model yüklü olmadığı için özet, mesajların ilk cümlelerinden çıkarıldı. Model seçip yeniden sıkıştırırsan daha iyi olur._';
    return { sum: true, sumText: text, sumN: fresh.length, sumBy: by, ...(auto ? { sumAuto: true } : {}), ...(k >= 0 ? { sumPrev: true } : {}) /* önceki özet bunun içine katıldı */,
      text: `**Sohbet sıkıştırıldı**${auto ? ' (otomatik)' : ''} · ${compactStat(fresh, text, { filtered: true })}\n\n${text}${why}\n\nModel bundan sonra bu özeti ve yeni mesajları görür. Eski mesajlar silinmedi, yukarıda katlandı. Geri almak için **sıkıştırmayı geri al** yaz.` };
  } });
  if (m?.sum) autoHold.delete(here);
  else if (auto) autoHold.set(here, m ? fresh.length : fresh.length - AUTO_MIN / 2); /* durduruldu: AUTO_MIN yeni mesaj sonra; model yazamadı: yarısı kadar sonra */
  return m;
}
function compactStatus(said) {
  const k = lastSumIndex(chat); const w = { summary: ctxSummary(), pool: ctxPool() }; const all = chat.filter((m) => !m.card && !m.live).length; const fresh = sumFresh().length;
  /* önce istenen şey (özetin kendisi), sonra durum; ölçüm satırları en sonda */
  const L = k >= 0
    ? [`**Sohbet özeti** · ${chat[k].sumN || '?'} mesajdan (${chat[k].sumBy === 'model' ? 'özeti model yazdı' : 'ilk cümlelerden çıkarıldı'})`, '', String(chat[k].sumText || ''), '',
      `Model bir sonraki soruda ${w.summary ? 'bu özeti ve ' : ''}son ${w.pool.length} mesajı görecek${w.summary ? '' : ' (konu görünümünde özet gönderilmez)'}. Özetten sonra ${fresh} yeni mesaj var.`]
    : ['**Sohbet özeti**', '', 'Bu sohbetin henüz özeti yok.', `Model bir sonraki soruda son ${w.pool.length} mesajı görecek.`, ...(fresh >= 3 ? ['Özet çıkarmak için **sohbeti sıkıştır** yaz.'] : [])];
  L.push(`Otomatik sıkıştırma **${CFG.autoCompact ? 'açık' : 'kapalı'}** (değiştirmek için: otomatik sıkıştırmayı ${CFG.autoCompact ? 'kapat' : 'aç'}).`);
  if (all >= CHAT_MAX - 40) L.push(`Sohbet çok uzadı: ${CHAT_MAX} mesajı aşınca en eski bölüm Konular’a taşınır (silinmez).`);
  if (engine.kind === 'wllama' && lastFit && (lastFit.dropped || lastFit.clipped)) L.push(`Son istekte ${lastFit.dropped ? lastFit.dropped + ' eski mesaj modele sığmadığı için gönderilmedi' : 'uzun bir metin modele sığmadığı için kısaltıldı'}${lastFit.dropped && lastFit.clipped ? ', uzun bir metin de kısaltıldı' : ''} (bağlam uzunluğu ${lastFit.nctx}).`);
  if (engine.kind === 'wllama' && lastRun) { const sp = speedNote(lastRun); if (sp) L.push(sp); }
  userSaid(said); classSay(L.join('\n'), 'Sıkıştırma');
}
let undoAsked = ''; /* kaybı olan geri alma için uyarısı gösterilen özetin kimliği */
async function compactUndo(said, { force = false } = {}) {
  const sum = chat[lastSumIndex(chat)];
  userSaid(said);
  if (!sum) { classSay('Bu sohbet sıkıştırılmamış; geri alınacak özet yok.', 'Sıkıştırma'); return; }
  /* özetlenen mesajlar hâlâ bu cihazda mı? Eski sürümler son 60 mesajdan öncesini saklamıyordu: öyle bir sohbette özet, o mesajların tek
     kaydıdır ve sormadan silinmez. Konular’a taşınan eski bölüm kayıp değildir; ama yalnız hâlâ oradaysa: bölüm Konular’dan silindiyse ya da
     sınır yüzünden listeden düştüyse o mesajların tek kaydı yine bu özettir. Bu yüzden taşınanlar kimlikleriyle Konular’da aranır. */
  const kept = sum.awayIds?.length || sum.prevAwayId ? await histIds(nb.id) : null;
  const k = chat.indexOf(sum); if (k < 0 || !nb) return; /* beklerken sohbet değişti */
  const from = lastSumIndex(chat.slice(0, k));
  const have = summarizable(chat.slice(from + 1, k).filter((m) => !thRoot(m))).length;
  const away = kept ? (sum.awayIds || []).filter((id) => kept.has(id)).length : 0; /* taşan eski bölümle Konular’a gidip orada duran mesaj sayısı: onlar silinmedi */
  const lost = Math.max(0, (Number(sum.sumN) || 0) - have - away);
  /* bu özet bir önceki özeti de içine almışsa ve o özet (özetlediği mesajlarla birlikte) artık sohbette değilse: onların tek kaydı da budur */
  const prevAway = !!(kept && sum.prevAwayId && kept.has(sum.prevAwayId)); /* önceki özet taşan eski bölümle Konular’a gitti ve orada duruyor: kayıp değildir */
  const prevGone = !!sum.sumPrev && from < 0 && !prevAway;
  /* kalıcı kaldırma yalnız bu uyarı gösterildikten sonra kabul edilir: uyarıyı görmeden yazılan "kalıcı olarak kaldır" da önce sorar */
  if ((lost > 0 || prevGone) && (!force || undoAsked !== chat[k].id)) {
    undoAsked = chat[k].id;
    classSay(`Bu özet, bu cihazda artık durmayan ${prevGone ? 'daha eski mesajların' : `${lost} eski mesajın`} tek kaydı. Kaldırırsam o konuşulanlar tümüyle gider ve geri gelmez; bu yüzden kaldırmadım.\n\nYine de kaldırmak istersen **sıkıştırmayı kalıcı olarak kaldır** yaz.`, 'Sıkıştırma');
    return;
  }
  const before = chat[k - 1]; chat.splice(k, 1);
  if (before && before.role === 'user' && before.cmd && compactIntent(before.text)?.kind === 'run') chat.splice(k - 1, 1); /* komut balonu da gider */
  autoHold.delete(nb.id);
  classSay(lastSumIndex(chat) >= 0 ? 'Son sıkıştırma geri alındı; bir önceki özet yeniden geçerli.'
    : lost > 0 || prevGone ? 'Özet kaldırıldı. Özetlenen eski mesajlar bu cihazda yoktu; model artık yalnız son mesajları görüyor.'
    : away > 0 ? `Özet kaldırıldı. Özetlenen eski mesajların ${away} tanesi Konular’daki “Eski bölüm”de duruyor (silinmedi); model artık yalnız son mesajları görüyor.`
    : prevAway ? 'Özet kaldırıldı. Ondan önceki özet ve anlattığı mesajlar Konular’daki “Eski bölüm”de duruyor (silinmedi); model artık yalnız son mesajları görüyor.'
      : 'Sıkıştırma geri alındı: özet kaldırıldı, eski mesajlar yeniden açık. Model yine yalnız son mesajları görüyor.', 'Sıkıştırma');
}
const foldable = () => foldPoint().at > 0; /* özet katlaması ya da uzun sohbet penceresi: ikisi de aynı satırdan açılır */
function compactCmd(ci, said) {
  if (ci.kind === 'run') return compactChat({ said }).catch((e) => toast(e?.message || 'Sohbet sıkıştırılamadı.'));
  if (ci.kind === 'status') return compactStatus(said);
  if (ci.kind === 'undo') return compactUndo(said, { force: !!ci.force });
  if (ci.kind === 'show' || ci.kind === 'hide') {
    /* karar ekrandaki satıra değil veriye bakar: konu görünümünde ya da arama doluyken satır çizilmez ama katlanmış mesaj vardır */
    if (!foldable()) { toast('Bu sohbette katlanmış eski mesaj yok.'); return null; }
    if (thr) closeThread();
    foldOld = ci.kind === 'hide'; renderChat(); showFold(false);
    toast(foldOld ? 'Eski mesajlar katlandı.' : 'Eski mesajlar açıldı.'); return null;
  }
  CFG.autoCompact = !!ci.on; saveCfg(); userSaid(said);
  classSay(ci.on ? `Otomatik sıkıştırma **açık**: sohbet uzadıkça (yaklaşık her ${AUTO_MIN} mesajda) eski mesajları kendim özetlerim. Özet yazılırken yeni soru gönderilemez; tarayıcıdaki modelde bu birkaç dakika sürebilir. Kapatmak için **otomatik sıkıştırmayı kapat** yaz.` : 'Otomatik sıkıştırma **kapalı**. İstediğinde **sohbeti sıkıştır** yazabilirsin.', 'Sıkıştırma');
  return null;
}
/* ---------- modelsiz karşılanan iki istek ----------
   "son cevabı notlara kaydet": her motorda doğrudan çalışır (eskiden "son cevabı" yazılı bir not açılıyor ya da iş modele kalıyordu).
   "bunu not al" ve adresli kısa mesaj ("https://… ne anlatıyor"): yalnız yalın kipte (küçük yerel model araç kullanamaz: not kaydedemez, sayfa okuyamaz);
   öbür motorlarda "bunu"nun ne olduğuna ve sayfanın okunmasına model kendi araçlarıyla karar verir. */
/* Yazısı yalnız tek satırlık etiket olan kart mesajları (asıl içerik kartta: görsel, ses, video, içeriği silinmiş çalışma kartı, dosya, 3D model): nota yazıya dökülemez.
   Web araması sonucu dökülebilir (başlık + adres + özet satırları); sonuçsuz arama dökülecek bir şey taşımaz. */
const cardOnly = (m) => !!((m.kind === 'slides' && !/\n/.test(m.text || '')) || m.kind === 'files' || m.kind === 'model3d' || m.m3dInstall || m.img || m.audio || m.video || m.blob || (m.kind === 'web' && !m.web?.length));
const noteBody = (m) => (m.kind === 'web'
  ? [m.text, ...m.web.map((r, i) => [`${i + 1}. ${r.title || r.url}`, r.title ? r.url : '', String(r.snippet || '').replace(/\s+/g, ' ').trim().slice(0, 300)].filter(Boolean).join('\n   '))].join('\n\n')
  : m.text);
/** "Son cevap": { m, skipped, quoted } ya da null. skipped: en sondaki cevap yazıya dökülemeyen bir karttı, ondan önceki yazılı cevap alındı. quoted: "Yanıtla" ile gösterilen mesaj.
    Gösterilen mesajın kendisi kartsa ya da yazılı hiçbir cevap yokken yalnız kart varsa { m: null, quotedCard: true, shown }: başka bir mesaj
    onun yerine kaydedilmez, neden söylenir (shown: kart "Yanıtla" ile ya da konu görünümünde gösteriliyor). */
const lastContent = () => {
  const good = (m, next) => !!m && m.role !== 'user' && !m.err && !m.live && !m.card && !m.sum && !!String(m.text || '').trim() && !isChatter(m, next);
  let skipped = false;
  /* "Yanıtla" ile gösterilen cevap önce gelir; konu görünümünde konunun kök mesajı da sayılır (çeviri komutundaki mtTargetMsg ile aynı mantık) */
  const rq = replyTo && (!thr || replyTo.id !== thr) ? byId(replyTo.id) : null;
  if (rq && rq.role !== 'user' && !rq.err && !rq.live && !rq.card && cardOnly(rq)) return { m: null, quotedCard: true, shown: true };
  if (rq && rq.role !== 'user' && !rq.err && !rq.live && !rq.card && String(rq.text || '').trim()) return { m: rq, skipped: false, quoted: true };
  const main = chat.filter((m) => !thRoot(m));
  const list = thr ? [byId(thr), ...thReplies(thr)].filter(Boolean) : main;
  for (let i = list.length - 1; i >= 0; i--) { const m = list[i]; if (!good(m, list[i + 1])) continue; if (cardOnly(m)) { skipped = true; continue; } return { m, skipped, quoted: false }; }
  /* konu kullanıcının kendi sorusuna açılmış ve konuda henüz cevap yoksa: o sorunun ana akıştaki cevabı */
  const root = thr ? byId(thr) : null;
  if (root?.role === 'user') { const k = main.indexOf(root), a = main[k + 1]; if (k >= 0 && good(a, main[k + 2]) && !cardOnly(a)) return { m: a, skipped: false, quoted: false }; }
  return skipped ? { m: null, quotedCard: true, shown: !!thr } : null; /* yalnız kart var: "kaydedilecek cevap yok" yerine neden söylenir */
};
const noteLastIntent = (t) => { const li = t && nb ? leanIntent(t) : null; return li?.kind === 'noteLast' && (li.explicit || promptProfile(engine).lite) ? li : null; };
async function noteLastCmd(said) {
  const hit = lastContent(); userSaid(said);
  if (!hit) { const r = 'Kaydedilecek bir cevap yok. Kendi notun için “not al: …” yaz.'; classSay(r, 'Jarvis'); return r; }
  if (hit.quotedCard) { cancelReply(); const r = `${hit.shown ? 'Gösterdiğin mesaj' : 'Sohbetteki son cevap'} bir kart (görsel, ses, slayt ya da dosya); nota yazı olarak dökülemiyor. Bir şey kaydedilmedi.`; classSay(r, 'Jarvis'); return r; }
  const { m } = hit, p = chat[chat.indexOf(m) - 1];
  const n = await saveNote(m.title || String((p?.role === 'user' && p.text) || 'Not').slice(0, 60), noteBody(m));
  if (n) window.defterJarvis?.record?.({ said, label: 'Son cevabı nota kaydet', undo: () => delNote(n).then(renderNotes) });
  if (hit.quoted) cancelReply(); /* gösterilen mesaj kaydedildi: alıntı seçili kalıp bir sonraki soruya yapışmasın */
  const r = hit.skipped ? 'En sondaki mesaj bir kart (görsel, ses, slayt ya da dosya); nota yazı olarak dökülemiyor. Ondan önceki yazılı cevap notlara kaydedildi.' : 'Son cevap notlara kaydedildi.';
  classSay(r, 'Jarvis'); return r;
}
/* Uyarı aynı adres için sohbette bir kez verilir: ikinci gönderim (sayfa kaynak olarak eklendikten sonra ya da kullanıcı yine de sormak isterse) modele gider.
   Önceden öneriye uyup sorusunu yineleyen kullanıcı aynı uyarıya geri dönüyordu. */
const leanUrlIntent = (t) => { const li = t && nb && promptProfile(engine).lite ? leanIntent(t) : null; return li?.kind === 'url' && !chat.some((m) => m.leanUrl === li.url) ? li : null; };
async function leanUrlCmd(li, said) {
  userSaid(said);
  /* yerel sunucu yokken tarayıcı çoğu siteyi kendisi okuyamaz (CORS): yönerge çıkmaza götürmesin diye ikinci yol da söylenir */
  let srv = false; try { srv = !!(await window.defterHub?.server?.())?.ok; } catch {}
  chat.push({ id: uid(), role: 'assistant', via: 'Jarvis', at: Date.now(), leanUrl: li.url,
    text: `Bu model web sayfası okuyamıyor. Sayfayı kaynak olarak eklemek için şunu yaz:\n\n**${li.url} kaynak ekle**\n\n${srv ? '' : 'Tarayıcı bazı siteleri kendisi okuyamaz; ekleme olmazsa sayfanın metnini kopyalayıp **Kaynak ekle → Metin yapıştır** ile ekleyebilirsin.\n\n'}Sayfa eklenince sorunu yeniden sor. Sayfayı okumadan cevaplamamı istersen aynı mesajı bir kez daha gönder.` });
  renderChat(); persistChat();
}
/* sıkıştırma komutu her giriş yolunda aynı işlenir: yazı kutusu, zincirin kalanı ("koyu temaya geç ve sohbeti sıkıştır"), sesli sohbet.
   Sıkıştırma cevaplarının menüsünde "Yeniden üret" yoktur: özeti silip komutu modele soru diye gönderirdi; geri almayı yinelemek bir önceki özeti de kaldırırdı. */
async function tryCompact(t) { const ci = chatCompactIntent(t); if (!ci) return null; await compactCmd(ci, t); return ci; }
/* "sohbeti özetle" gibi "özetle" ile gelen istek: sohbet sıkıştırılamayacak kadar kısaysa ve defterde kaynak varsa araya girilmez; cümle eski
   yoluna (kaynak özeti) gider. Yeni yüklenen bir yazışma dökümüyle boş sohbette "bu sohbeti özetle" yazan, "Sohbet henüz kısa" cevabı almasın. */
function chatCompactIntent(t) {
  const ci = t && nb ? compactIntent(t) : null;
  return ci && ci.kind === 'run' && ci.soft && sumFresh().length < 3 && enabledSources().length ? null : ci;
}
/* cevap bittikten sonra: otomatik sıkıştırma (açıksa) ya da defter başına bir kez ipucu.
   stopped: cevap kullanıcı tarafından durduruldu. Durdurulan ya da hata veren cevabın hemen ardından yeni bir model isteği başlatılmaz. */
function afterAnswer({ stopped = false } = {}) {
  if (!nb || thr || busy) return;
  if (stopped || chat[chat.length - 1]?.err || chat[chat.length - 1]?.incomplete) return; /* yarım cevabın altına özet girerse "Devam et" kaybolur */
  const fresh = sumFresh().length;
  if (autoHold.has(nb.id) && fresh < autoHold.get(nb.id)) autoHold.delete(nb.id); /* sohbet temizlendi ya da özet kaldırıldı: erteleme geçersiz */
  if (autoDue(fresh - (autoHold.get(nb.id) || 0), { on: CFG.autoCompact })) { compactChat({ auto: true }).catch((e) => console.warn('Otomatik sıkıştırma:', e)); return; }
  const cut = engine.kind === 'wllama' && lastFit && lastFit.dropped > 0 && Date.now() - lastFit.at < 120000;
  if ((fresh >= 12 || (cut && fresh >= 4)) && !longHint.has(nb.id)) {
    longHint.add(nb.id);
    notify(cut ? 'Eski mesajların bir kısmı bu modele sığmadı.' : 'Sohbet uzadı: model yalnız son mesajları görüyor.', { kind: 'info', action: { label: 'Sohbeti sıkıştır', run: () => compactCmd({ kind: 'run' }, 'sohbeti sıkıştır') } });
  }
}
/* ---------------- Stüdyo işleri sohbette ----------------
   Araçlar, Stüdyo panelleri ve yazılan emirler aynı yoldan geçer: (varsa) emir balonu → canlı ilerleme → sonuç.
   Sonuç görsel / ses / video (adres ya da dosya), web sonuçları, dosya listesi ya da metin olabilir. */
const blobUrls = new WeakMap();
const liveBlobUrls = new Set();
function makeBlobUrl(blob) {
  if (!(blob instanceof Blob)) return ''; /* yedekten gelen kayıtta dosya yok ({}) */
  let u = blobUrls.get(blob);
  if (!u) { u = URL.createObjectURL(blob); blobUrls.set(blob, u); }
  liveBlobUrls.add(u);
  return u;
}
function releaseBlobUrls() { for (const u of liveBlobUrls) URL.revokeObjectURL(u); liveBlobUrls.clear(); }
function withBlob(m) {
  if (!m.blob || m.img || m.audio || m.video) return m;
  const u = makeBlobUrl(m.blob);
  const t = m.blob.type || ''; const k = /^image\//.test(t) ? 'img' : /^audio\//.test(t) ? 'audio' : /^video\//.test(t) ? 'video' : '';
  return k ? { ...m, [k]: u } : m;
}
async function chatTask({ cmd, via, label, run, signal: external } = {}) {
  if (!nb) throw new Error('Sonucun sohbete düşmesi için önce bir not defteri aç.');
  const ctl = external || beginTask(via || 'stüdyo');
  if (!ctl) throw new Error('Başka bir işlem sürüyor; önce Durdur’a bas.');
  const signal = external ? (external.signal || external) : ctl.signal;
  const owns = !external;
  if (cmd) chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: cmd });
  const m = { id: uid(), role: 'assistant', via, text: `${label}…`, live: 'task', at: Date.now() }; /* 'task': ilerleme satırı, yarım cevap gibi saklanmaz */
  chat.push(m); renderChat();
  const paint = livePaint(() => { const n = m.live && $(`#msgs .msg[data-mid="${m.id}"] .mBd`); if (n) n.innerHTML = md(m.text); });
  const set = (t) => { if (signal.aborted) return; bumpActivity(); m.text = t; paint(); };
  /* araç / ajan işinde saniye sayacı işin başından beri geçen süreyi sayar (model cevabında son sözcükten beri geçen süre) */
  const t0 = Date.now();
  const tick = setInterval(() => { const n = $(`#msgs .msg[data-mid="${m.id}"] .mLiveSec`); if (n) n.textContent = `${Math.round((Date.now() - t0) / 1000)} sn`; }, 1000);
  chatSrcDepth++;
  try {
    const r = await raceAbort(run(set, signal), signal);
    if (r && r.drop) { const i = chat.indexOf(m); if (i >= 0) chat.splice(i, 1); renderChat(); persistChat(); return null; } /* iş sohbete sonuç bırakmadan bitti (ör. otomatik sıkıştırma özet yazamadı) */
    delete m.live; Object.assign(m, r || {}); if (!m.text) m.text = label;
    return m;
  } catch (e) {
    delete m.live; m.err = true;
    const cancelled = signal.aborted;
    m.text = cancelled ? `${label} durduruldu.` : errorKind(e) === 'network' ? errorMarkdown(explainError(e, { kind: 'none' })) : String(e.message || e); /* tarayıcının "Failed to fetch" yazısı gösterilmez */
    if (!cancelled) throw e;
    return m;
  } finally {
    clearInterval(tick);
    chatSrcDepth = Math.max(0, chatSrcDepth - 1);
    if (owns) endTask(ctl);
    if (chat.includes(m)) { renderChat(); persistChat(); }
  }
}
/* yanıtın altında "Kaynaklara ekle" (ör. magnet / .torrent bilgisi): tıklanınca kaynak olur, düğme "Kaynaklarda ✓" kalır */
function offerNode(m) {
  const o = m.offer;
  const b = el('button', { type: 'button', className: 'btn sm', textContent: o.added ? 'Kaynaklarda ✓' : o.label || 'Kaynaklara ekle', disabled: !!o.added });
  b.onclick = async () => {
    b.disabled = true;
    try { const s = await addSource(o.title, o.text, o.kind || 'Metin', '', { origin: o.origin, cite: o.cite || undefined, silent: true }); if (!s) { b.disabled = false; return; } o.added = true; b.textContent = 'Kaynaklarda ✓'; notify(`“${o.title}” kaynaklara eklendi.`, { kind: 'ok' }); persistChat(); }
    catch (e) { b.disabled = false; toast(e?.message || String(e)); }
  };
  return el('div', { className: 'offerRow' }, b);
}
/* web sonuçları: her satırda hangi kanaldan geldiği (GitHub, Vikipedi, arXiv…) ve nasıl okunduğu (Class okuyucu, GitHub API,
   Jina Reader…); üçüncü taraf okuyucu kullanıldıysa açıkça yazılır. "Kaynak ekle": yalnız özeti gelen sonuçta (GitHub deposu,
   Vikipedi girişi, kısa metin) sayfanın tamamı sunucunun sıralı yollarıyla okunup eklenir; okunamazsa elde olan eklenir ve söylenir. */
function webNode(m) {
  const head = el('div'); head.innerHTML = md(m.text || '');
  const rows = (m.web || []).map((r) => {
    const add = el('button', { type: 'button', className: 'btn sm', textContent: r.added ? 'Eklendi ✓' : 'Kaynak ekle', disabled: !!r.added });
    const how = el('em', { textContent: r.content ? `${r.content.length.toLocaleString('tr-TR')} karakter okundu${r.viaLabel ? ` · ${r.viaLabel}${r.third ? ' (üçüncü taraf)' : ''}` : ''}` : 'yalnızca özet' });
    add.onclick = async () => {
      add.disabled = true; let text = r.content || r.snippet || '', title = r.title || r.url, partly = false;
      if ((r.partial || text.length < 1500) && r.channel && /^https?:/i.test(r.url || '')) {
        let srv = false; try { srv = !!(await window.defterHub?.server?.())?.ok; } catch {}
        if (srv) {
          add.textContent = 'Okunuyor…';
          try { const pg = await window.defterHub.gen.page(r.url); if (pg?.text && pg.text.length > text.length) { text = pg.text; r.viaLabel = pg.viaLabel || r.viaLabel; r.third = !!pg.third; } }
          catch { partly = true; }
        }
      }
      try { await addSource(title, `Kaynak: ${r.url}\n\n${text}`, 'Web', '', { silent: true }); }
      catch (e) { add.disabled = false; add.textContent = 'Kaynak ekle'; toast(e?.message || String(e)); return; }
      r.added = true; add.textContent = 'Eklendi ✓'; add.disabled = true;
      how.textContent = `${text.length.toLocaleString('tr-TR')} karakter eklendi${r.viaLabel ? ` · ${r.viaLabel}${r.third ? ' (üçüncü taraf)' : ''}` : ''}${partly ? ' · sayfanın tamamı okunamadı, özet eklendi' : ''}`;
      persistChat();
    };
    return el('li', { className: 'webRes' }, el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', textContent: r.title || r.url }),
      el('small', {}, r.label ? el('span', { className: 'webCh', textContent: r.label }) : null, document.createTextNode(r.url || '')),
      r.snippet ? el('span', { textContent: r.snippet.slice(0, 220) }) : null, el('div', { className: 'webAct' }, how, add));
  });
  const line = m.reach ? window.defterHub?.gen?.reachLine?.(m.reach) : '';
  return el('div', { className: 'webMsg' }, head, el('ul', { className: 'webList' }, ...rows), line ? el('p', { className: 'webWhere', textContent: line }) : null);
}
function filesNode(m) {
  const head = el('div'); head.innerHTML = md(m.text || '');
  return el('div', { className: 'filesMsg' }, head, el('ul', { className: 'fileList' }, ...(m.files || []).map((f) => {
    let u = f.url; if (f.blob) u = makeBlobUrl(f.blob);
    const t = f.blob?.type || f.type || '';
    const thumb = /^image\//.test(t) ? el('img', { className: 'fileTh', src: u, alt: '', loading: 'lazy' }) : el('span', { className: 'fileTh fileExt', textContent: (f.name.split('.').pop() || '').slice(0, 4).toUpperCase() });
    const open = el('button', { type: 'button', className: 'fileOpen', title: `${f.name}: önizle`, onclick: () => showInVitrin(m, 'file:' + f.name) }, thumb, el('span', { className: 'fileNm' }, el('b', { textContent: f.name }), el('small', { textContent: fmtSize(f.blob?.size || f.size || 0) })));
    return el('li', { className: 'fileRow' }, u ? open : el('span', { className: 'fileOpen' }, ...open.childNodes), u ? el('a', { className: 'btn sm', href: u, download: f.name, textContent: 'İndir' }) : null);
  })));
}
/* Dönüştür ve benzeri stüdyolar: çıkan dosyalar sohbete (tek görsel/ses/video ise oynatıcı kartıyla) */
async function chatFiles(title, items, via = 'Dönüştür') {
  if (!nb || !items?.length) return;
  const one = items.length === 1 && /^(image|audio|video)\//.test(items[0].blob?.type || '');
  chat.push(one ? { id: uid(), role: 'assistant', via, at: Date.now(), blob: items[0].blob, fname: items[0].name, text: `${title} · ${items[0].name}` }
    : { id: uid(), role: 'assistant', via, at: Date.now(), kind: 'files', text: `**${title}** · ${items.length} dosya`, files: items.map((x) => ({ name: x.name, blob: x.blob, url: x.blob ? undefined : x.url, size: x.size })) });
  renderChat(); await persistChat();
}

/* Akan cevabın çizimi: sözcükler ekrandan hızlı gelir, her birinde bütün cevabı baştan çizmek uzun cevapta ekranı donduruyordu. Kare başına en çok bir çizim yapılır;
   çizim pahalıysa arası, sürdüğünün dört katı kadar açılır (cevap yazılırken de kaydırılır, dokunulur). Son hâli iş bitince renderStay / renderChat çizer. */
function livePaint(draw) {
  let raf = 0, tm = 0, next = 0;
  const go = () => { raf = 0; const t = performance.now(); draw(); const d = performance.now(); next = d + Math.min(500, (d - t) * 4); };
  const frame = () => { tm = 0; raf = requestAnimationFrame(go); };
  return () => { if (raf || tm) return; const w = next - performance.now(); if (w > 16) tm = setTimeout(frame, w); else frame(); };
}
/* bekleme yazısı: öğe yeniden yapılmaz, yalnız yazısı değişir (yoksa soluklaşma her parçada baştan başlar) */
const waitIn = (n, t) => { if (!n) return; let w = n.querySelector('.agThink'); if (!w) { n.innerHTML = '<span class="agThink"></span>'; w = n.firstChild; } w.textContent = t; };
async function run({ userText, shownText, messages, cites, title, maxTokens, demo, reply: rq, atts, cmd }) {
  if (busy) return;
  const ctl = beginTask('sohbet'); if (!ctl) return;
  const signal = ctl.signal;
  const reply = { id: uid(), role: 'assistant', text: '', live: true, cites, title, at: Date.now() };
  let ticker = null, lastTokenAt = Date.now(), timedOut = null, hinted = false, thinkN = 0, finish = '', fail = null;
  bumpActivity = () => { lastTokenAt = Date.now(); };
  try {
    chat.push({ id: uid(), at: Date.now(), role: 'user', text: shownText ?? userText, ...(cmd ? { cmd: true } : {}), ...(rq ? { reply: rq } : {}), ...(atts?.length ? { atts } : {}) });
    chat.push(reply); renderChat(); persistChat(); /* soru hemen kaydedilir: sayfa kapanırsa kaybolmaz */
    const node = () => { const n = $(`#msgs .msg[data-mid="${reply.id}"]`); return n?.querySelector('.mBd') || n || el('div'); };
    const sub = (s) => $(`#msgs .msg[data-mid="${reply.id}"] ${s}`);
    const paint = livePaint(() => { if (!reply.live) return; const near = nearEnd(); node().innerHTML = md(reply.text); if (near) toEnd(); else endSync(); });
    const paintNote = () => { const n = sub('.mWait'); if (n) { n.innerHTML = reply.note ? md(reply.note) : ''; n.hidden = !reply.note; } };
    const setSec = (s) => { const n = sub('.mLiveSec'), v = `${s} sn`; if (n && n.textContent !== v) n.textContent = v; };
    ticker = setInterval(() => {
      const idle = Math.max(0, Math.round((Date.now() - lastTokenAt) / 1000));
      setSec(idle);
      if (signal.aborted) { if (!timedOut && reply.note !== 'Durduruluyor…') { reply.note = 'Durduruluyor…'; paintNote(); } return; }
      if (idle >= 25 && !hinted) { hinted = true; reply.note = hintText(engine.kind === 'wllama' ? 'wllama' : engine.kind === 'openai' ? 'openai' : 'server'); paintNote(); }
      if (idle >= 180 && !timedOut) { timedOut = { secs: 180, got: !!reply.text || thinkN > 0 }; stoppedAt = Date.now(); ctl.abort('Zaman aşımı'); reply.note = 'Model 180 saniye yanıt vermedi; iş iptal edildi.'; paintNote(); }
    }, 1000);
    /* düşünen model: düşünce gösterilmez, "akıl yürütüyor (N karakter)" ilerlemesi görünür ve canlılık sayılır */
    const onThink = (t) => { bumpActivity(); setSec(0); thinkN += t.length; if (reply.note && !timedOut && !signal.aborted) { delete reply.note; paintNote(); } if (!reply.text) waitIn(node(), thinkLabel({ chars: thinkN })); };
    const onProgress = (p) => { bumpActivity(); hinted = true; if (reply.note && !timedOut && !signal.aborted) { delete reply.note; paintNote(); } if (!reply.text && !thinkN) waitIn(node(), readingLabel(p)); };
    const stream = chatStream(messages, { maxTokens, signal, demo, onThink, onProgress, speed: true, turnAt: messages.at(-1)?.role === 'user' ? messages.length - 1 : -1 /* soru: kaynak parçalarından önce kırpılmaz */, onFinish: (f) => { finish = f || finish; }, onToken: (t) => { bumpActivity(); setSec(0); if (reply.note && !timedOut && !signal.aborted) { delete reply.note; paintNote(); } reply.text = dropThinkHead(reply.text + t); paint(); liveEmit(reply, 'update'); persistSoon(); }, onUsage: demo ? undefined : (u) => usage.add({ ...u, kind: cmd ? 'komut' : 'sohbet', label: title || engine.label || CFG.engine }) });
    await raceAbort(stream, signal);
  } catch (e) { fail = e; }
  finally {
    if (ticker) clearInterval(ticker);
    bumpActivity = () => {};
    closeAnswer(reply, { error: fail, aborted: signal.aborted, timedOut, kind: engine.kind, thinkN, finish, maxTokens });
    endTask(ctl);
    renderStay(); persistChat();
  }
  return reply;
}
/* Cevabın bitişi (run ve askAgent aynı kuralla, agent.js settle): gelen metin hiçbir hatayla silinmez, neden metne karışmadan m.why'da durur (kopyalanan, nota yazılan
   ve modele giden metin temiz kalır). Metin hiç gelmediyse neden mesajın kendisidir ve "Yeniden dene" çıkar. */
function closeAnswer(m, { error = null, aborted = false, timedOut = null, kind = '', thinkN = 0, finish = '', maxTokens = 0, toolsRan = false } = {}) {
  delete m.live; delete m.note; m.text = String(m.text || '');
  const end = settle({ text: m.text, error, aborted, timedOut: !!timedOut, finish });
  if (toolsRan && !timedOut && end.incomplete === 'empty') { m.text = 'Tamam.'; return; } /* işi araçlar yaptı, sonuç sohbette */
  Object.assign(m, end);
  if (timedOut) { const t = timeoutText({ kind, secs: timedOut.secs, got: timedOut.got, thinkChars: end.err ? thinkN : 0 }); if (end.err) m.text = t; else m.why = t; }
  else if (end.err) { if (error) errInto(m, error); else m.text = emptyAnswerText({ thinkChars: thinkN, finish, maxTokens }); if (!m.text.trim()) m.text = 'Yanıt alınamadı.'; }
  else if (end.incomplete === 'stopped') { if (!m.text.trim()) m.text = '(Durduruldu.)'; }
  else if (end.incomplete === 'length') m.why = 'Cevap uzunluk sınırında kesildi.';
  else if (end.incomplete) {
    const x = error ? explainError(error, engineCtx(error)) : { kind: 'network' };
    m.why = `**Yanıt yarıda kesildi:** ${kind === 'wllama' ? 'model durdu.' : x.kind === 'network' ? 'bağlantı koptu.' : ['aborted', 'plain', 'unknown'].includes(x.kind) ? 'sunucu cevabı yarıda bıraktı.' : x.title}`;
  }
}
/* gönderilen uzunluk sınırı; boş cevap açıklamasındaki sayı da budur. floor: araçlı istekte en az 900, düz sohbette kullanıcının ayarı */
const outMax = (floor = 900) => outLimit(CFG.maxTokens, onServer(engine.kind), floor);

const IMAGE_TOOL_HINT = '\n\nKullanıcı bir görsel/resim/çizim/illüstrasyon oluşturmanı isterse cevabının sonuna tek satırda [GORSEL_URET: <kısa İngilizce görsel istemi>] yaz; Class otomatik olarak görsel modelini çalıştırıp sohbette görseli üretir.';
function extractImageToolRequest(text) {
  const s = String(text || '');
  const tag = s.match(/\[GORSEL_URET\s*:\s*([^\]]+)\]/i);
  if (tag) return { prompt: tag[1].trim(), cleaned: s.replace(tag[0], '').trim() };
  const line = s.match(/^\s*ARAÇ\s+(\{[\s\S]*?\})\s*$/m);
  if (line) {
    try {
      const obj = JSON.parse(line[1]);
      if (obj?.name === 'generate_image' && obj?.arguments?.prompt) {
        return { prompt: String(obj.arguments.prompt).trim(), cleaned: s.replace(line[0], '').trim() };
      }
    } catch {}
  }
  return null;
}

/* Sesli sohbette cevap yüksek sesle okunur: kısa, sıcak, konuşma dili; biçimlendirme yok */
const VOICE_HINT = '\n\nSESLİ SOHBET: Cevabın yüksek sesle okunacak. Doğal, sıcak ve samimi bir konuşma diliyle kısa cevap ver (genelde 2–4 cümle). Başlık, madde işareti, tablo, kod, bağlantı ve emoji kullanma. Kullanıcı derdini anlatıyorsa önce dinlediğini ve anladığını göster, yargılama; sonra nazikçe yardımcı ol ya da kısa bir soru sor.';
/* canlı cevap metni: sesli sohbet cümle cümle seslendirebilsin diye */
const liveEmit = (m, phase) => { try { window.dispatchEvent(new CustomEvent('defter:live', { detail: { id: m.id, text: m.text || '', phase } })); } catch {} };
function buildChatMessages(question, { voice, fileCtx, raw = question } = {}) {
  /* İstek profili (compact.js promptProfile): tarayıcıdaki küçük modelde (telefon) istek yalın tutulur; model her sözcüğü cihazın işlemcisiyle okur. */
  const P = promptProfile(engine);
  const pool = ctxPool(P);
  /* raw: kullanıcının yazdığı söz (alıntı ön eki olmadan). Asistan soruyla bitirdiyse ("… anlatayım mı?") "olur / evet anlat" bir cevaptır:
     kaynaklar asistanın sorusuyla aranır. Yoksa selamlaşma / teşekkür gibi kısa sözlere kaynak parçası eklenmez: "Merhaba" için binlerce
     karakter okutmak cevabı geciktirir, model de "kaynaklarda yok" der. */
  const lastA = pool.length && pool[pool.length - 1].role !== 'user' ? String(pool[pool.length - 1].text || '').trim() : '';
  /* "devam et": cevap yarım kaldıysa (ya da soruyla bitmediyse) kaldığı yerden sürer; kaynaklar ilk soruyla yeniden aranır, atıf numaraları kaymaz.
     Araya giren uygulama komutları ("koyu temaya geç") sayılmaz. */
  const talk = isContinue(raw) ? pool.filter((m, i) => !isChatter(m, pool[i + 1])) : [], prevA = talk[talk.length - 1];
  const go = !!prevA && prevA.role !== 'user' && !!String(prevA.text || '').trim() && (!!halfOf(prevA) || !/\?\s*$/.test(prevA.text)), cont = go ? resumeParts(prevA.text, P.clip, engine.kind === 'wllama') : null;
  const ack = !go && /\?$/.test(lastA) && isAck(raw);
  const on = isSmallTalk(raw) && !ack && !go ? [] : enabledSources();
  const query = go ? [...talk].reverse().find((m) => m.role === 'user' && !isContinue(m.text))?.text || question : ack ? `${lastA.slice(-300)} ${question}` : question;
  if (cont) question += resumeNote(cont.tail, !!halfOf(prevA));
  const hint = P.imageHint ? IMAGE_TOOL_HINT : ''; /* küçük modelde görsel isteğini sohbet kutusundaki komut ayrıştırıcısı yakalar */
  /* geçmişte eklenen dosyaların adı da hatırlansın ("o dosyada…") */
  const hist = pool.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: cont && m === prevA ? cont.hist : ((m.role === 'user' && m.atts?.length ? `[Ekler: ${m.atts.map((a) => a.name).join(', ')}] ` : '') + (m.text || '')).slice(0, m.kind === 'slides' && !P.lite ? P.clip * 3 : P.clip) })); /* çalışma kartı bütün gider: “6. soruyu açıkla” son soruyu da bulsun */
  const files = fileCtx ? `\n\nKULLANICININ BU MESAJLA EKLEDİĞİ DOSYALAR (türü dosyanın kendi baytlarından tanındı, uzantıdan değil):\n${fileCtx}\nKullanıcı "bu dosya", "bunu", "ekteki" derse bu dosyaları kastediyor. İçeriği verilmeyen dosyanın içeriğini uydurma; yalnız türünü ve bilinenleri söyle.` : '';
  /* Sıra önemli: sistem notu bağlama sığmazsa sondan kırpılır (fitSystem, fitMessages). Bu yüzden çalışma kuralları, sohbet özeti,
     kullanıcının kendi talimatı ve hafıza başta durur; uzun kaynak parçaları en sonda (önceden talimat ve hafıza sonda kalıp kırpılabiliyordu). */
  const extra = rulesFor(engine) + summaryNote(ctxSummary())
    + (CFG.sys.trim() ? `\n\nKullanıcının ek talimatı: ${CFG.sys.trim().slice(0, 1200)}` : '') + (window.defterJarvis?.memoryText?.() || '') + (voice ? VOICE_HINT : '') + files;
  if (!on.length) return { messages: [{ role: 'system', content: 'Yardımsever bir asistansın. Türkçe, kısa ve net cevap ver.' + hint + extra }, ...hist, { role: 'user', content: question }], cites: [] };
  const histChars = hist.reduce((n, h) => n + h.content.length, 0);
  const room = Math.min(P.chunkMax, budgetChars(histChars + question.length + 500 + extra.length));
  let hits = search(query, on, 8); let used = 0; const picked = [];
  if (hits[0]?.text.length > room) hits[0] = { ...hits[0], text: hits[0].text.slice(0, room) }; /* en ilgili parça tek başına sığmıyorsa kırpılıp yine de verilir */
  for (const h of hits) { if (used + h.text.length > room) continue; picked.push(h); used += h.text.length; } /* sığmayan parça atlanır, sonraki kısa parçalar yine denenir */
  const cites = picked.map((h, i) => ({ n: i + 1, title: h.src.title, text: h.text }));
  const ctx = cites.map((c) => `[${c.n}] (${c.title})\n${c.text}`).join('\n\n');
  const sys = (P.lite && nb?.general ? 'Türkçe ve kısa cevap ver. Aşağıdaki kaynak parçaları soruyla ilgiliyse onlara dayan ve parça numarasını [1] gibi yaz; ilgili değilse kendi bilginle cevap ver.'
    : P.lite ? 'Aşağıdaki kaynak parçalarına dayanarak Türkçe ve kısa cevap ver. Kullandığın bilginin sonuna parça numarasını [1] gibi yaz. Kaynaklarda cevap yoksa bunu söyle, uydurma.'
    : nb?.general ? 'Yardımsever bir asistansın. Türkçe, kısa ve net cevap ver. Aşağıda kullanıcının eklediği kaynaklardan parçalar var: soru bunlarla ilgiliyse onlara dayan ve kullandığın her bilginin sonuna parça numarasını köşeli parantezle yaz, örneğin [1]. Soru bunlarla ilgili değilse kendi bilginle cevap ver, numara yazma. Kaynakta olmayan bir şeyi kaynakta varmış gibi anlatma.'
    : 'Sen kullanıcının kaynaklarıyla çalışan bir araştırma yardımcısısın. Yalnızca aşağıdaki kaynak parçalarına dayanarak Türkçe cevap ver. Kullandığın her bilginin sonuna parça numarasını köşeli parantezle yaz, örneğin [1] veya [2][3]. Kaynaklarda cevap yoksa bunu açıkça söyle, uydurma.') + hint + extra + '\n\nKAYNAK PARÇALARI:\n' + ctx;
  return { messages: [{ role: 'system', content: sys }, ...hist, { role: 'user', content: question }], cites };
}
async function fitSystem(messages) {
  const sys = messages.find((m) => m.role === 'system');
  if (!sys) return messages;
  const budget = Math.max(512, Math.round(engine.nctx * 0.45));
  const content = await perf.compact(sys.content, budget);
  return content === sys.content ? messages : messages.map((m) => (m === sys ? { ...m, content } : m));
}
function demoAnswer(cites) {
  if (!cites.length) return 'Demo kipi: model yüklü değil. Gerçek cevap için üstten bir model yükle.';
  return 'Demo kipi — gerçek model yüklü değil. Sorunla en çok eşleşen kaynak parçaları:\n\n' + cites.slice(0, 3).map((c) => `- ${c.text.replace(/\s+/g, ' ').slice(0, 220)}… [${c.n}]`).join('\n');
}

/* Model, Jarvis komutlarını app_control aracıyla çalıştırır (serbest cümle → "koyu temaya geç" gibi komut).
   Modelin yapamayacağı işler: süren cevabı kesen ("dur"), sohbeti/defteri değiştiren, kullanıcı dokunuşu ya da izin
   penceresi isteyen (ekran, kamera, tam ekran, sesli sohbet), modeli yeniden çağıran (plan), veri silen (hafıza, yapılacaklar) ve adres açan
   komutlar; bunlar kullanıcıya bırakılır. "geri al" yalnız modelin kendi yaptığı son iş için çalışır (jarvis-ui.js undo). */
const MODEL_NO = new Set(['stop', 'home', 'newNb', 'newChat', 'voiceOn', 'voiceOff', 'screenOn', 'camOn', 'fullscreen', 'todoPlan', 'openUrl', ...WIPES]);
async function jarvisForModel(command) {
  const J = window.defterJarvis; if (!J) return { text: 'Jarvis yüklenemedi; bu iş yapılamadı.', steps: [] };
  const plan = planFor(command);
  const how = 'Kısa ve kalıba uyan komut yaz: "koyu temaya geç", "ayarları aç", "10 dakika sonra X hatırlat", "not al: …", "… yapılacaklara ekle", "hatırla: …".';
  if (!plan) return { text: `Komut anlaşılmadı: “${command}”. ${how}`, steps: [] };
  if (plan.rest) return { text: `“${plan.rest}” kısmı komut değil; hiçbir şey yapılmadı. Komutları ayrı yaz, soruyu kendin cevapla. ${how}`, steps: [] };
  const no = plan.steps.filter((c) => MODEL_NO.has(c.act) || (APP_ACTS.has(c.act) && !APP_MODEL_OK.has(c.act))); /* defter/kaynak/not silen, adlandıran, indiren, pencere açan işler kullanıcıya bırakılır */
  if (no.length) return { text: `Bunu sen yapamazsın (kullanıcının kendisi yazmalı ya da dokunmalı): ${no.map((c) => `“${c.said || c.act}”`).join(', ')}. Hiçbir adım yapılmadı; kullanıcıya bu cümleyi yazmasını söyle.`, steps: [] };
  const rows = await J.runPlan(plan.steps, { said: `(asistan) ${command}`, by: 'model' }); paintUndo();
  return {
    text: rows.map((r) => `${r.st === 'ok' ? 'YAPILDI' : r.st === 'skip' ? 'ATLANDI' : 'YAPILAMADI'}: ${r.label}${r.note ? ` — ${r.note.replace(/[*_`]/g, '').replace(/\s+/g, ' ').slice(0, 400)}` : ''}`).join('\n'),
    steps: rows.map((r) => ({ ok: r.st === 'ok', label: r.label })),
  };
}
const singleAgent = createAgent({
  CFG, engine, chatStream, chatTask, studyMaterial, addSource, saveNote, toast: (t) => toast(t), nbId: () => nb?.id,
  sources: () => enabledSources(),
  searchMore: (q, n) => search(q, enabledSources(), n),
  jarvis: jarvisForModel,
});

async function askAgent(question, { reply: rq, atts, voice, fileCtx } = {}) {
  const { messages, cites } = buildChatMessages(withQuote(question, rq), { voice, fileCtx, raw: question });
  const fitted = await fitSystem(messages);
  const ctl = beginTask('asistan'); if (!ctl) return null;
  if (!nb?.general) ctxSay(cites.length ? `${cites.length} kaynak parçası kullanılıyor` : ''); /* Genel sohbette [n] düğmeleri yeter */
  chat.push({ id: uid(), at: Date.now(), role: 'user', text: question, ...(rq ? { reply: rq } : {}), ...(atts?.length ? { atts } : {}) });
  thTag(); renderChat(); /* gönderince görünüm soruya iner (yukarıda okurken ya da uzun bir cevabın konusundayken soru ekranın altında kalıyordu) */
  persistChat(); /* soru hemen kaydedilir: sayfa kapanırsa kaybolmaz. Konu açıksa etiketi kayıttan önce verilir: soru yeniden açılışta konusunun içinde durur */
  const node = (m) => $(`#msgs .msg[data-mid="${m.id}"] .mBd`);
  const sub = (m, s) => $(`#msgs .msg[data-mid="${m.id}"] ${s}`);
  /* Bekçi (thinkstream.js): saniye sayacı işin başından beri sayar; düşünen modelde "akıl yürütüyor (N karakter)" görünür;
     model hiç yanıt vermezse önce "gecikiyor" notu, sınırda istek durdurulur ve nedeni yazılır. Araç adımları sürerken bekçi bekler. */
  const kind = engine.kind === 'openai' || engine.kind === 'server' || engine.kind === 'wllama' ? engine.kind : 'openai';
  const lite = promptProfile(engine).lite;
  const lim = idleLimits(kind, window.CLASS_IDLE);
  const t0 = Date.now(); let cur = null, lastAct = t0, got = false, thinkN = 0, finish = '', timedOut = null, hinted = false, toolsRan = false, reading = false;
  const act = () => { lastAct = Date.now(); };
  const paintNote = (m) => {
    const n = sub(m, '.mWait'); if (!n) return;
    const near = nearEnd(240); /* kullanıcı yukarıda okuyorsa kaydırma */
    n.innerHTML = m.note ? md(m.note) : ''; n.hidden = !m.note;
    if (m.note && near) toEnd();
  };
  const paint = livePaint(() => { const m = cur, n = m?.live && node(m); if (!n) return; const near = nearEnd(); n.innerHTML = md(m.text); if (near) toEnd(); else endSync(); });
  const paintThink = (m) => { if (!m.text) waitIn(node(m), thinkLabel({ chars: thinkN })); };
  const onLive = {
    start: () => { const m = { id: uid(), role: 'assistant', text: '', live: true, at: Date.now() }; chat.push(m); renderStay(); paintThink(m); liveEmit(m, 'start'); cur = m; act(); got = false; hinted = false; reading = false; thinkN = 0; finish = ''; return m; },
    /* yerel model soruyu okurken: gerçek ilerleme ("Model soruyu okuyor… %N · yaklaşık M sn kaldı"); "gecikiyor" notu gerekmez */
    progress: (m, p) => { act(); reading = true; if (m.note) { delete m.note; paintNote(m); } if (!m.text && !thinkN) waitIn(node(m), readingLabel(p)); },
    update: (m) => { act(); got = true; if (m.note) { delete m.note; paintNote(m); } paint(); liveEmit(m, 'update'); persistSoon(); },
    close: (m) => { cur = null; toolsRan = true; delete m.live; delete m.note; liveEmit(m, 'close'); if (!m.text.trim()) { const i = chat.indexOf(m); if (i >= 0) chat.splice(i, 1); } renderStay(); },
    think: (m, t) => { act(); got = true; thinkN += String(t || '').length; if (m.note) { delete m.note; paintNote(m); } paintThink(m); },
    finish: (_m, f) => { finish = f || finish; },
    act: () => act(),
  };
  const tick = setInterval(() => {
    const m = cur; if (!m) return;
    const sec = sub(m, '.mLiveSec'); if (sec) sec.textContent = `${Math.round((Date.now() - t0) / 1000)} sn`;
    if (m.note && sub(m, '.mWait')?.hidden) paintNote(m); /* sohbet yeniden çizildiyse not geri gelsin */
    if (ctl.signal.aborted || timedOut) return;
    const idle = (Date.now() - lastAct) / 1000;
    const st = idleState({ idle, got, limits: lim });
    if (st === 'hint' && !hinted && !reading) { hinted = true; m.note = hintText(kind); paintNote(m); }
    if (st === 'timeout') { timedOut = { secs: got ? lim.stall : lim.first, got }; stoppedAt = Date.now(); ctl.abort('Zaman aşımı'); }
  }, 1000);
  let last = null, fail = null;
  try { last = await raceAbort(singleAgent.run(question, { messages: fitted, cites, signal: ctl.signal, onLive }), ctl.signal); }
  catch (e) {
    last = chat.filter((m) => m.live).pop() || { id: uid(), role: 'assistant', text: '', at: Date.now() };
    if (!chat.includes(last)) chat.push(last);
    fail = e;
  } finally { clearInterval(tick); }
  for (const m of chat) if (m.live && m !== last) { delete m.live; delete m.note; }
  if (last) closeAnswer(last, { error: fail, aborted: ctl.signal.aborted, timedOut, kind, thinkN, finish, toolsRan, maxTokens: lite ? CFG.maxTokens : outMax() }); /* yalın istekte sınır kullanıcının ayarıdır */
  endTask(ctl); renderStay(); persistChat();
  return last;
}

/* ---------------- GodMode: aynı soru bağlı bütün modellere (godmode.js), yanıtlar tek kartta yan yana ----------------
   "godmode: soru" onay kartıyla bir kez; "godmode aç" onaylanınca sonraki mesajların hepsi (sesli sohbet hariç). */
let gmOn = false;
const gmReady = () => gmOn && !!window.defterGodmode?.targets().length;
function paintGm() {
  const box = $('#composer'); if (box) box.classList.toggle('gmOn', gmOn);
  if (!q.dataset.ph) q.dataset.ph = q.placeholder || '';
  q.placeholder = gmOn ? 'GodMode açık: mesajın bağlı bütün modellere gider (kapatmak için “godmode kapat”)' : q.dataset.ph;
}
async function runGodmodeChatTurn(question, { typed, reply: rq, atts, fileCtx } = {}) {
  const G = window.defterGodmode;
  if (!G) { toast('GodMode yüklenemedi; sayfayı yenile.'); return; }
  await G.probeGateway().catch(() => {});
  const list = G.targets();
  const history = ctxPool().map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 1500) })).filter((m) => m.content);
  const user = { id: uid(), at: Date.now(), role: 'user', text: typed || question, ...(rq ? { reply: rq } : {}), ...(atts?.length ? { atts } : {}) };
  if (!list.length) {
    chat.push(user, { id: uid(), role: 'assistant', via: 'GodMode', at: Date.now(), err: true, text: '**GodMode için bağlı model yok.** Sahte yanıt üretilmez; en az bir gerçek model gerekir.\n\n' + G.statusText({ on: gmOn }) });
    renderChat(); persistChat(); return;
  }
  const ctl = beginTask('GodMode'); if (!ctl) { toast('Başka bir işlem sürüyor; önce Durdur’a bas.'); return; }
  const full = rq ? `(${rq.who} mesajına yanıt: "${(chat.find((x) => x.id === rq.id)?.text || rq.text || '').slice(0, 500)}")\n\n${question}` : question;
  const on = enabledSources(); let context = '';
  if (on.length) { let used = 0; for (const h of search(question, on, 6)) { const t = used ? h.text : h.text.slice(0, 6000); if (used + t.length > 6000) continue; context += `[${h.src.title}]\n${t}\n\n`; used += t.length; } }
  if (fileCtx) context += `Kullanıcının bu mesajla eklediği dosyalar:\n${String(fileCtx).slice(0, 4000)}`;
  const gm = { id: uid(), role: 'assistant', kind: 'godmode', via: 'GodMode', at: Date.now(), live: true, text: '', gm: { prompt: question, panes: [] } };
  chat.push(user, gm); renderChat(); persistChat();
  ctxSay(`${list.length} model aynı soruyu yanıtlıyor${context ? ' · kaynak parçalarıyla' : ''}…`);
  try {
    const panes = await G.runChatTurn(full.trim(), { history, context: context.trim(), signal: ctl.signal, list,
      onUpdate: (ps) => { gm.gm.panes = ps; bumpActivity(); const bd = $(`#msgs .msg[data-mid="${gm.id}"] .mBd`); if (bd) bd.replaceChildren(G.renderChatMessage(gm, { md, saveNote, toast })); } });
    gm.gm.panes = panes;
    const ok = panes.filter((r) => r.status === 'success');
    gm.text = ok.length ? ok.map((r) => `**${r.providerLabel}**${r.model ? ` (${r.model})` : ''}:\n\n${r.text}`).join('\n\n---\n\n') : 'GodMode: hiçbir model yanıt veremedi (ayrıntı kartta).';
    if (!ok.length) gm.err = true;
    ctxSay(`${ok.length}/${panes.length} model yanıtladı${list.length === 1 ? ' · karşılaştırma için ikinci bir yerel model gerekir' : ''}`);
  } catch (e) { errInto(gm, e, { godmode: true, who: 'GodMode' }); }
  finally { delete gm.live; endTask(ctl); renderChat(); persistChat(); }
  return gm;
}
/** routeCmd'den: "godmode…" yazıları. Soru ve "aç" onay kartıyla sorulur; durum, seçim ve kapatma hemen yapılır. */
function godmodeCmd(g, t) {
  const G = window.defterGodmode; if (!G) return false;
  const note = (text) => { chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: t }, { id: uid(), role: 'assistant', via: 'GodMode', at: Date.now(), text }); renderChat(); persistChat(); };
  if (g.kind === 'status') { clearQ(); G.probeGateway({ force: true }).catch(() => {}).then(() => note(G.statusText({ on: gmOn }))); return true; }
  if (g.kind === 'off') { clearQ(); const was = gmOn; gmOn = false; paintGm(); note(was ? 'GodMode kapatıldı: mesajların yine açık modele gider.' : 'GodMode zaten kapalı. Bir soruyu bütün modellere sormak için “godmode: soru” yaz.'); return true; }
  if (g.kind === 'set') {
    clearQ();
    G.probeGateway().catch(() => {}).then(() => {
      const now = G.setSelection(g.ids);
      const miss = g.ids.filter((id) => !now.some((x) => x.id === id || x.provider === id));
      note([g.ids.length ? `GodMode modelleri: **${g.ids.map(G.nameOf).join(', ')}**.` : 'GodMode modelleri: **bağlı olanların hepsi**.',
        now.length ? `Şu an katılacak: ${now.map((x) => x.label).join(', ')}.` : 'Şu an bu seçimden bağlı model yok.',
        miss.length ? `Bağlı değil: ${miss.map(G.nameOf).join(', ')} (modeli yükle ya da sunucuyu aç).` : '',
        g.unknown?.length ? `Tanınmayan: ${g.unknown.join(', ')}. Tanınanlar: yerel, ollama, lmstudio, colibri, hepsi.` : ''].filter(Boolean).join(' '));
    });
    return true;
  }
  if (g.kind === 'on') {
    if (gmOn) { clearQ(); note('GodMode zaten açık. Kapatmak için “godmode kapat” yaz.'); return true; }
    return want('GodMode', () => { clearQ(); G.probeGateway().catch(() => {}).then(() => { gmOn = true; paintGm(); note('**GodMode açıldı:** bundan sonraki mesajların bağlı bütün modellere gider (sesli sohbet hariç). Kapatmak için “godmode kapat” yaz.\n\n' + G.statusText({ on: true })); }); });
  }
  return want('GodMode', () => { clearQ(); gmAsk(g.q, t).catch((e) => toast(e?.message || 'GodMode başlatılamadı.')); });
}
async function gmAsk(question, typed) {
  const c = await takeComposer(typed || question); if (!c) return null;
  const { atts, rq, fileCtx } = c;
  return runGodmodeChatTurn(question, { typed, reply: rq, atts, fileCtx });
}
/** GodMode'un bir hedefi için tek seferlik tamamlama: açık model */
async function completeWith(tg, messages, { signal, maxTokens = Math.max(CFG.maxTokens || 0, 700), temperature = CFG.temperature } = {}) {
  let out = ''; const onToken = (x) => { out += x || ''; };
  if (tg?.kind === 'engine') {
    await chatStream(messages, { signal, maxTokens, temperature, onToken, onUsage: (u) => usage.add({ ...u, kind: 'godmode', label: engine.label || CFG.engine }) });
    return out;
  }
  throw new Error('Bu model türü burada çalıştırılamaz.');
}

async function ask(question, { reply: rq, atts, voice, fileCtx } = {}) {
  /* "godmode aç" yazıldıysa (onaylandıysa) sesli sohbet dışındaki mesajlar bağlı bütün modellere gider */
  if (gmOn && !voice && window.defterGodmode) return runGodmodeChatTurn(question, { reply: rq, atts, fileCtx });
  if (CFG.agent !== false && engine.kind !== 'demo' && engine.kind !== 'none') {
    return askAgent(question, { reply: rq, atts, voice, fileCtx });
  }
  const { messages, cites } = buildChatMessages(withQuote(question, rq), { voice, fileCtx, raw: question });
  const fitted = await fitSystem(messages);
  if (!nb?.general) ctxSay(cites.length ? `${cites.length} kaynak parçası kullanıldı · bağlam ${engine.nctx}` : '');
  const res = await run({ userText: question, messages: fitted, cites, maxTokens: outMax(0), demo: demoAnswer(cites), reply: rq, atts });
  const imgReq = res && !res.err ? extractImageToolRequest(res.text) : null;
  if (imgReq?.prompt) {
    res.text = imgReq.cleaned || `Görsel motoru çalıştırılıyor: ${imgReq.prompt}`;
    renderChat(); persistChat();
    studioCmd('image', imgReq.prompt, '');
  }
  return res;
}

const STUDIO = [
  { id: 'ozet', ic: '📄', label: 'Özet', sub: 'Kısa genel bakış', p: 'Kaynakların kısa ve anlaşılır bir özetini yaz. Önce 2-3 cümlelik genel bakış, sonra en önemli noktalar madde madde.' },
  { id: 'fikir', ic: '💡', label: 'Ana fikirler', sub: 'Madde madde', p: 'Kaynaklardaki ana fikirleri ve önemli bulguları numaralı bir liste olarak çıkar. Her madde tek cümle olsun.' },
  { id: 'sss', ic: '❓', label: 'SSS', sub: 'Sık sorulan sorular', p: 'Bu kaynaklardan 6 adet sık sorulan soru ve kısa cevaplarını üret. Biçim: "S:" ve "C:".' },
  { id: 'rehber', ic: '📚', label: 'Çalışma rehberi', sub: 'Kavramlar + sorular', p: 'Bir çalışma rehberi hazırla: (1) Anahtar kavramlar ve kısa tanımları, (2) Tekrar için 5 kısa cevaplı soru, (3) Düşündürücü 2 soru.' },
  /* Bilgi sistemi: 4 bölüm (yönetici sentezi, uygulanabilir mimari, çelişkiler ve boşluklar, hemen uygulanacak çıktı), her iddia [n] kaynak atıflı;
     istem ve denetim agents/ksys.js'de. Hedef isteğe bağlı: "Google TV için bilgi sistemi çıkar". */
  { id: 'sistem', ic: '🧭', label: 'Bilgi sistemi', sub: '4 bölüm, kaynak atıflı', p: '', maxTokens: 2000 },
];
/** base: { on: iş yalnız bu kaynaklarla yapılır, atts, rq } */
function studioMsgs(t, said = '', base = null) {
  if (t.id === 'sistem') return ksysStudio(said);
  const on = base?.on || enabledSources(); const cap = budgetChars(400); const per = Math.floor(cap / on.length);
  const body = on.map((s) => `### ${s.title}\n${s.text.slice(0, per)}`).join('\n\n');
  const sys = `Sen kullanıcının kaynaklarıyla çalışan bir araştırma yardımcısısın. Yalnızca verilen kaynaklara dayan, Türkçe yaz, uydurma.\n\nKAYNAKLAR:\n${body}`;
  return { messages: [{ role: 'system', content: sys }, { role: 'user', content: t.p }], cut: on.some((s) => s.text.length > per), title: `${t.label} — ${on.map((s) => s.title).join(', ').slice(0, 50)}`,
    demoText: `Demo kipi — "${t.label}" çıktısı gerçek model ile üretilir.\n\n` + on.map((s) => `- ${s.title}: ${s.text.replace(/\s+/g, ' ').slice(0, 140)}…`).join('\n') };
}
/* Bilgi sistemi isteği: numaralı kaynaklar + 4 bölümlü görev (agents/ksys.js); atıflar sohbette tıklanabilir [n] */
function ksysStudio(said) {
  const on = enabledSources(); const target = ksysTarget(said);
  const { messages, cites, cut } = ksysMessages(on, { target, cap: budgetChars(2400) });
  return { messages, cites, cut, title: `Bilgi sistemi${target ? ' · ' + target : ''} — ${on.map((s) => s.title).join(', ').slice(0, 50)}`,
    demoText: 'Demo kipi — "Bilgi sistemi" gerçek model ile üretilir.\n\n' + on.map((s, i) => `- [${i + 1}] ${s.title}`).join('\n') };
}
/* modelin bilgi sistemi çıktısı denetlenir: olmayan kaynak numaraları işaretlenir, eksik/atıfsız bölümler "doğrulanmamış" diye yazılır */
function ksysFinish(text, n) { const a = ksysAudit(text, n); return `${a.text.trim()}\n\n---\n${a.summary}`; }
async function studio(t, said, base = null) {
  if (busy || needModel()) return;
  if (!(base?.on || enabledSources()).length) { toast('Önce en az bir kaynak ekle ve seç.'); setTab('sources'); return; }
  const { messages, cut, title, demoText, cites = [] } = studioMsgs(t, said, base);
  setTab('chat');
  ctxSay(cut ? 'Kaynaklar uzun olduğu için her biri baştan kısaltıldı.' : '');
  const r = await run({ userText: t.label, shownText: said || t.label, cmd: true, messages, cites, title, maxTokens: t.maxTokens || outMax(), demo: demoText, reply: base?.rq, atts: base?.atts });
  if (!r || r.err || engine.kind === 'demo') return;
  /* durdurulan ya da yarım kalan cevap bitmiş not gibi saklanmaz; sohbette durur, "Devam et" ile sürer */
  if (r.incomplete) { if (halfOf(r)) { r.why = `${r.why ? r.why + ' ' : ''}Yarım olduğu için nota yazılmadı.`; renderStay(); persistChat(); } return; }
  if (t.id === 'sistem') { r.text = ksysFinish(r.text, cites.length); renderChat(); persistChat(); }
  await saveNote(title, r.text, t.ic);
}

/* ---------------- Atıf ---------------- */
document.addEventListener('click', (e) => { const c = e.target.closest('.cite-chip'); if (c) showCite(c); });
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('cite-chip')) { e.preventDefault(); showCite(e.target); } });
/* [n] düğmesi: cevapta kullanılan kaynak parçası, düğmenin hemen yanında küçük bir balonda açılır (Discord'daki gibi;
   telefonda alttan sayfa açılmaz, okuduğun yer kaybolmaz). "Kaynağın tamamı" kaynağı büyük pencerede açar. */
function showCite(c) {
  /* mesaj kimliğiyle bul: sıra numarası, gizli/konu içi mesajlar yüzünden ekrandaki sırayla örtüşmeyebilir */
  const node = c.closest('.msg'); const m = byId(node?.dataset.mid) || chat[[...$('#msgs').children].indexOf(node)]; const ci = m?.cites?.find((x) => x.n === +c.dataset.n);
  if (!ci) return;
  const src = sources.find((s) => s.title === ci.title && s.text === ci.text) || sources.find((s) => s.title === ci.title);
  const tx = el('div', { className: 'cbTx' + (src?.lang ? ' code' : '') });
  if (src?.lang) tx.innerHTML = codeHtml(ci.text, src.lang, src.title); else tx.textContent = ci.text;
  const box = el('div', { className: 'cbCite' },
    el('div', { className: 'cbHd' }, el('span', { className: 'sciNum cbNum', textContent: String(ci.n) }), el('span', { className: 'cbHt' }, el('b', { className: 'cbTitle', textContent: ci.title }), el('small', { className: 'cbSub', textContent: 'Cevapta kullanılan bölüm' }))),
    tx);
  if (src) box.append(el('div', { className: 'cbActs' }, el('button', { type: 'button', className: 'sciAct', textContent: 'Kaynağın tamamı', onclick: () => { closeBubble(); openSource(src); } })));
  openBubble(c, box, { label: `Kaynak ${ci.n}: ${ci.title}`, className: 'citeBub' });
}

/* ---------------- Kaynak ekleme ---------------- */
/* Kaynak ekleme: önce veritabanına yazılır, sonra listeye girer; yazılamazsa listede kaydedilmemiş ("hayalet") kaynak kalmaz.
   Okunabilir metin yoksa null döner ve bildirilir. Veritabanı hatası anlaşılır iletiyle fırlatılır; çağıran gösterir.
   extra: { cite, origin, abstract } (künye penceresi, araştırma kipi). */
/** extra.nbId: kaynağın yazılacağı defter (okuma sürerken başka deftere geçildiyse kaynak yine başladığı deftere düşer) · extra.signal: iş durdurulduysa eklenmez */
async function addSource(title, text, kind, lang, extra = {}) {
  title = String(title ?? '').replace(/\s+/g, ' ').trim().slice(0, 500) || 'Adsız kaynak';
  text = String(text ?? '').replace(/\u0000/g, '').trim();
  if (!text) { const m = `“${title}” içinde okunabilir metin bulunamadı.`; toast(m); notify(m, { kind: 'err' }); return null; }
  const at = extra?.nbId || nb?.id; if (!at || extra?.signal?.aborted || !notebooks.some((x) => x.id === at)) return null;
  const language = typeof lang === 'string' && lang ? LANGUAGES.find((l) => l.id === lang || l.ext.includes(lang)) || detectLanguage(title, text) : lang || detectLanguage(title, text);
  const s = { id: uid(), nbId: at, title, text, kind: kind || language?.label || 'Dosya', lang: language?.id || '', enabled: true, addedAt: Date.now() };
  if (kind && ['Makale', 'Kitap', 'Tez', 'Rapor', 'Web', 'Metin'].includes(kind)) s.lang = '';
  if (extra?.cite) s.cite = extra.cite; if (extra?.origin) s.origin = extra.origin; if (extra?.abstract) s.abstract = String(extra.abstract);
  await saveSrc(s);
  if (nb?.id === at) { sources.push(s); renderSources(); touchNb(); }
  else { /* iş sürerken başka yere geçildi: kaynak yine başladığı deftere yazıldı */
    const n = notebooks.find((x) => x.id === at); if (!n) { DB.del('sources', s.id).catch(() => {}); return null; } /* defter bu arada silindi */
    touchNb(at);
    if (!extra?.silent) notify(`${qt(title, 60)}, “${n.title}” defterine eklendi.`, { kind: 'ok', action: { label: 'Aç', run: () => openNb(at) } });
  }
  if (!extra?.silent && !extra?.quiet && !chatSrcDepth) queueSrcSync(s);
  return s;
}
/* Kaynaklar ↔ sohbet eş zamanlı: pencereden / panelden eklenen kaynaklar sohbete tek satırla yazılır
   (sohbet işinin içinde eklenenleri o iş zaten yazar). Art arda eklenenler tek mesajda toplanır. */
let chatSrcDepth = 0, srcSyncQ = [], srcSyncT = 0, srcSyncHold = 0;
function queueSrcSync(s) { srcSyncQ.push({ nbId: s.nbId, title: s.title, kind: s.kind }); clearTimeout(srcSyncT); if (!srcSyncHold) srcSyncT = setTimeout(flushSrcSync, 500); }
/* art arda eklemeler (çoklu dosya, keşfette seçilenler) bitince tek sohbet mesajı */
async function srcBatch(fn) { srcSyncHold++; try { return await fn(); } finally { srcSyncHold--; if (!srcSyncHold && srcSyncQ.length) flushSrcSync(); } }
function flushSrcSync() {
  const items = srcSyncQ.filter((x) => x.nbId === nb?.id); srcSyncQ = [];
  if (!nb || !items.length) return;
  chat.push({ id: uid(), role: 'assistant', via: 'Kaynaklar', at: Date.now(), text: syncNote(items) }); renderChat(); persistChat();
}
const srcEd = mountSrcEdit({ notify, current: () => nb, sources: () => sources, addSource: (...a) => addSource(...a), updateSource });
$('#addFile').onclick = () => $('#srcDlg').showModal();
/* Kaynak ekle: telefonda alttan açılan sayfa (tutamaç, aşağı çekince kapanır); PC'de ortada pencere. Her açılışta ekran genişliğine göre. */
{ const d = $('#srcDlg'), show = d.showModal.bind(d);
  d.showModal = () => { if (phone()) { sheetize(d, { close: () => d.close() }); d.classList.add('cSheet'); d.querySelector('.adHead')?.setAttribute('data-drag', '1'); } else d.classList.remove('cSheet'); d.style.transform = ''; d.style.transition = ''; d.style.animation = ''; show(); }; }
/* Dosyalar sırayla okunur; her biri listede "okunuyor" satırı olarak görünür, bitince başarı / hata bildirilir.
   PDF'in ilk sayfalarında DOI varsa künyeyi getirme önerilir (kullanıcı onaylarsa Crossref'ten). */
/** Dosyaları okuyup kaynak yapar. Dönüş: [{ name, text, src }] ya da okunamayanlar için { name, err }. Kaynaklar, okuma başladığında açık olan deftere yazılır.
    quiet: mesaja ekli dosya (Genel sohbet); dosya zaten mesajın içinde göründüğü için "Kaynak eklendi" satırı ve bildirimi yazılmaz. */
async function ingestFiles(files, { signal, quiet = false } = {}) {
  const out = [];
  if (!files.length) return out;
  if (!nb) { notify('Kaynak eklemek için önce bir not defteri aç.', { kind: 'err' }); return out; }
  const at = nb;
  return srcBatch(() => ingestBatch(files, out, at, signal, quiet));
}
async function ingestBatch(files, out, at, signal, quiet) {
  for (const [id] of srcJobs) if (srcJobs.get(id).state !== 'busy') srcJobs.delete(id);
  const jobs = files.map((f) => { const j = { id: uid(), nbId: at.id, name: f.name, state: 'busy', msg: 'Sırada…' }; srcJobs.set(j.id, j); return j; });
  renderSources();
  for (const [i, f] of files.entries()) {
    const j = jobs[i]; if (signal?.aborted) { srcJobs.delete(j.id); continue; }
    j.msg = 'Okunuyor…'; renderSources();
    try {
      toast(`${f.name} okunuyor…`);
      const text = await (signal ? raceAbort(readFile(f), signal) : readFile(f));
      const language = detectLanguage(f.name, text);
      const kind = /\.torrent$/i.test(f.name) ? 'Torrent' : /\.pdf$/i.test(f.name) ? 'PDF' : DOC_RX.test(f.name) ? f.name.split('.').pop().toUpperCase() : (MEDIA_RX.test(f.name) || /^(audio|video)\//.test(f.type)) ? 'Ses/Video' : language?.label || 'Dosya';
      j.msg = 'Kaydediliyor…'; renderSources();
      const s = await addSource(f.name, text, kind, language?.id, { nbId: at.id, signal, quiet });
      if (!s) throw new Error('içinde okunabilir metin bulunamadı');
      j.state = 'ok'; j.msg = `Eklendi · ${srcMeta(s)}`; out.push({ name: f.name, text, src: s });
      if (nb?.id !== at.id) { renderSources(); continue; } /* bu arada başka yere geçildi: addSource bildirdi */
      if (!quiet) toast(language ? `${f.name} eklendi · ${language.label}` : `${f.name} eklendi`);
      const doi = kind === 'PDF' ? extractDoi(text.slice(0, 6000)) : '';
      if (doi) notify(`${f.name} eklendi. İçinde DOI bulundu: ${doi}`, { kind: 'ok', action: { label: 'Künyeyi getir', run: () => srcEd.edit(s, { doi, fetch: true }) } });
      else if (files.length === 1 && !quiet) notify(`${f.name} eklendi.`, { kind: 'ok' });
    } catch (err) {
      if (signal?.aborted) { srcJobs.delete(j.id); continue; }
      const m = String(err?.message || err); j.state = 'err'; j.msg = `Eklenemedi: ${m}`;
      toast(`${f.name} okunamadı: ${m}`); notify(`${f.name} eklenemedi: ${m}`, { kind: 'err' });
      out.push({ name: f.name, err: m });
    }
    renderSources();
  }
  if (signal?.aborted) { renderSources(); return out; }
  if (files.length > 1) { const ok = jobs.filter((j) => j.state === 'ok').length; notify(`${ok}/${files.length} dosya eklendi.`, { kind: ok === files.length ? 'ok' : 'err' }); }
  return out;
}
/* Ekli dosyalar modele doğrudan anlatılır: türü (dosyanın baytlarından), boyutu ve okunabiliyorsa içeriğin başı.
   Böylece "bu dosya ne?", "bunu özetle" kaynak aramasına takılmadan cevaplanır. */
async function fileContext(files, read) {
  const budget = Math.max(1500, Math.round((engine.nctx || 4096) * 1.1)); let used = 0; const parts = [];
  for (const f of files) {
    let info; try { info = await identifyFile(f.file || f); } catch { info = null; }
    const r = read.find((x) => x.name === f.name);
    let line = info ? describeFile(info) : `${f.name} — tür tanınamadı`;
    if (r?.err) line += `\n  (okunamadı: ${r.err})`;
    const body = String(r?.text || '').trim();
    if (body) {
      const cut = body.slice(0, Math.max(0, Math.min(3500, budget - used))); used += cut.length;
      if (cut) line += `\n  İçeriğin başı${cut.length < body.length ? ` (${body.length} karakterin ilk ${cut.length} karakteri; tamamı kaynaklarda)` : ''}:\n  «${cut}»`;
    } else if (!r && !info?.text && info?.category !== 'image') line += '\n  (içeriği metin olarak okunamıyor; yalnız türü biliniyor)';
    parts.push('- ' + line);
  }
  return parts.join('\n');
}
$('#fileInput').onchange = async (e) => { const files = [...e.target.files]; e.target.value = ''; await ingestFiles(files); };
let noteMode = false, textKey = '';
/* Esc ya da geri tuşuyla kapanan pencerede yazılan kaybolmaz: aynı defterde aynı pencere açılınca durur. “Vazgeç” ve kayıt temizler. */
const textDraft = {};
const openText = (note) => { noteMode = note; textKey = `${note ? 'not' : 'metin'}|${nb?.id || ''}`; const [title, body] = textDraft[textKey] || ['', '']; $('#textHead').textContent = note ? 'Not oluştur' : 'Metin yapıştır'; $('#textSave').textContent = note ? 'Kaydet' : 'Ekle'; $('#textTitle').value = title; $('#textBody').value = body; $('#textErr').hidden = true; $('#textBody').removeAttribute('aria-invalid'); $('#textDlg').showModal(); };
/* yazıldıkça saklanır: kapanma olayı geç gelir, hemen yeniden açılan pencerede yanlış metni saklayabilirdi */
$('#textDlg').addEventListener('input', () => { textDraft[textKey] = [$('#textTitle').value, $('#textBody').value]; });
$('#textDlg button[value="cancel"]').addEventListener('click', () => { delete textDraft[textKey]; });
$('#textDlg .fsBar > button').onclick = () => $('#textDlg').close(); /* Esc gibi: yazılan durur */
$('#addText').onclick = () => openText(false);
$('#addNote').onclick = () => openText(true);
$('#addNote2').onclick = () => openText(true);
/* Metin / not kaydı: boşsa pencere açık kalır ve uyarır; kayıt başarısızsa metin kaybolmaz, hata yazılır */
$('#textSave').onclick = async () => {
  const btn = $('#textSave'), body = $('#textBody'), er = $('#textErr'), t = $('#textTitle').value.trim(), raw = body.value, b = raw.trim();
  er.hidden = true; body.removeAttribute('aria-invalid');
  if (!b) { er.textContent = noteMode ? 'Not boş olamaz.' : 'Eklenecek metni yapıştır ya da yaz.'; er.hidden = false; body.setAttribute('aria-invalid', 'true'); body.focus(); return; }
  if (btn.disabled) return;
  const label = btn.textContent; btn.disabled = true; btn.textContent = noteMode ? 'Kaydediliyor…' : 'Ekleniyor…';
  try {
    if (noteMode) await saveNote(t || b.slice(0, 40), b);
    else { const s = await addSource(t || 'Yapıştırılan metin', raw, 'Metin'); if (!s) throw new Error('okunabilir metin bulunamadı'); notify(`“${s.title}” kaynak olarak eklendi.`, { kind: 'ok' }); }
    delete textDraft[textKey]; $('#textDlg').close();
  } catch (e) { er.textContent = `Kaydedilemedi: ${e?.message || e}. Metin duruyor; tekrar deneyebilirsin.`; er.hidden = false; }
  finally { btn.disabled = false; btn.textContent = label; }
};
/* Başlıkta Enter pencereyi kapatmasın (form method="dialog"), metne geçsin */
$('#textTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#textBody').focus(); } });
$('#selAll').onchange = (e) => setEnabled(srcQuery.trim() ? sources.filter((s) => srcMatch(s, srcQuery)) : sources, e.target.checked);
$('#srcBib').onclick = () => srcEd.openBib();
$('#srcQ').addEventListener('input', (e) => setSrcQuery(e.target.value));
$('#srcQ').addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); setSrcQuery(''); } });

/* ---------------- Model penceresi ---------------- */
const presetBox = $('#presets');
PRESETS.forEach((p, i) => presetBox.append(el('label', { className: 'preset' }, el('input', { type: 'radio', name: 'preset', value: p.id, checked: i === (MOBILE ? 0 : 1) }), el('div', {}, el('b', { textContent: p.name }), el('small', { textContent: p.note })))));
$('#tuneBtn').onclick = () => (window.defterModels ? window.defterModels.open() : $('#modelDlg').showModal());
$('#dlgCancel').onclick = (e) => { e.preventDefault(); $('#modelDlg').close(); };
$('#demoBtn').onclick = () => { engine.kind = 'demo'; engine.label = 'Demo'; engine.hardStopped = false; setModelUi('ok', 'Demo kipi (model yok)'); $('#modelDlg').close(); };
/* ---------- Son model: her açılışta indirdiğin GGUF ile devam ----------
   Model tarayıcının önbelleğinde (wllama, OPFS) duruyorsa yeniden indirilmeden açılır. Önbellekte yoksa kendiliğinden
   indirmeye kalkmaz (telefonda veri harcamasın): Model çipinde ve Modeller ekranında söyler. Kendi diskinden seçtiğin
   .gguf dosyası tarayıcı izni gereği yeniden seçilmelidir. */
const hfUrl = (repo, file) => `https://huggingface.co/${repo}/resolve/main/${file}`;
/** Görür modelin görüntü kodlayıcısı: depo dosya listesinden mmproj seçilir (adı sabit yazılmaz). */
async function resolveMmproj(repo) {
  const r = await fetch(`https://huggingface.co/api/models/${repo}`); if (!r.ok) throw new Error(`Görüntü kodlayıcı aranamadı (HTTP ${r.status}).`);
  const f = pickMmproj((await r.json())?.siblings || []); if (!f) throw new Error('Bu depoda görüntü kodlayıcı (mmproj) yok; model ekranı göremez.');
  return f;
}
const modelSource = (src) => (src.mmprojUrl ? { url: src.url, mmprojUrl: src.mmprojUrl } : src.url);
let lastModelRec = null; DB.get('lastModel').then((v) => { lastModelRec = v || null; }).catch(() => {});
function lastSource(lm = lastModelRec) {
  if (!lm || lm.local) return null;
  const p = lm.preset && PRESETS.find((x) => x.id === lm.preset);
  if (!lm.url && !(lm.repo && lm.file) && p && lm.label && lm.label !== p.name) return null; /* eski kayıt: diskten açılmış dosya */
  const url = lm.url || (lm.repo && lm.file ? hfUrl(lm.repo, lm.file) : p ? hfUrl(p.repo, p.file) : '');
  const repo = lm.repo || p?.repo; const mmprojUrl = lm.mmproj && repo ? hfUrl(repo, lm.mmproj) : '';
  return url ? { url, mmprojUrl, label: lm.label || p?.name || url.split('/').pop(), nctx: lm.nctx || engine.nctx, useGpu: lm.useGpu !== false } : null;
}
let restoring = null;
function restoreLastModel({ quiet = false } = {}) {
  if (engine.kind === 'wllama' && engine.wllama) return Promise.resolve(true);
  if (restoring) return restoring;
  restoring = (async () => {
    const lm = await DB.get('lastModel').catch(() => null); if (lm) lastModelRec = lm;
    const src = lastSource(lm || lastModelRec); if (!src || !wasmWorks()) return false;
    const before = engine.kind; const w = await getWllama();
    let cached = false; try { cached = (await w.modelManager.getModels()).some((x) => x.url === src.url); } catch {}
    if (!cached) {
      if (engine.kind === 'none') setModelUi('', `Son model (${src.label}) önbellekte yok`);
      if (!quiet) toast(`Son model (${src.label}) bu tarayıcının önbelleğinde yok; Modeller’den yeniden indir.`);
      return false;
    }
    if (engine.kind === 'none') setModelUi('busy', `Son model açılıyor: ${src.label}`);
    await w.loadModelFromUrl(modelSource(src), { n_ctx: src.nctx, n_batch: readBatch(src.useGpu, !!src.mmprojUrl), ...(src.useGpu ? {} : { n_gpu_layers: 0 }) });
    lastRun = null;
    /* açılırken başka bir motor seçildiyse (sunucu, demo) o seçim kalır; bu model bellekten atılır */
    if (engine.kind !== before) { try { await w.exit(); } catch {} if (engine.wllama === w) engine.wllama = null; return false; }
    engine.kind = 'wllama'; engine.nctx = src.nctx; engine.gpu = !!(src.useGpu && navigator.gpu); engine.label = src.label; engine.hardStopped = false; CFG.engine = 'wllama'; saveCfg(); setModelUi('ok', src.label);
    return true;
  })().catch((e) => { if (engine.kind === 'none') setModelUi('', 'Son model açılamadı'); if (!quiet) toast('Son model açılamadı: ' + (e?.message || e)); console.warn('Son model açılamadı:', e); return false; })
    .finally(() => { restoring = null; });
  return restoring;
}
/* İndirme ilerlemesi hem eski pencereye hem sohbetteki model seçimi kartına gider */
const dlSubs = new Set();
function dlSay(text, pct, done = false) { $('#dlText').textContent = text; if (pct != null) $('#dlFill').style.width = pct + '%'; dlSubs.forEach((f) => { try { f(text, pct, done); } catch {} }); notifyStatus('load', done ? '' : text, { pct: done ? null : (pct ?? null) }); }
async function loadModel() {
  const btn = $('#loadBtn'); const nctx = +$('#nctx').value; const useGpu = $('#useGpu').checked;
  const file = $('#ggufFile').files[0]; const url = $('#hfUrl').value.trim(); const repo = $('#hfRepo').value.trim(); const hfile = $('#hfFile').value.trim();
  const preset = PRESETS.find((p) => p.id === document.querySelector('input[name=preset]:checked')?.value);
  { const cap = capabilityNote(); if (cap.blocked) { dlSay(cap.text, null, true); return; } }
  if (btn.disabled) { toast('Bir model zaten yükleniyor; bitmesini bekle.'); return; } /* sohbetteki karttan ikinci indirme başlatılmasın */
  btn.disabled = true; $('#dlBar').hidden = false; dlSay('Hazırlanıyor…', 0); setModelUi('busy', 'Model yükleniyor…');
  let downloadedAt = 0;
  const watch = setInterval(() => {
    if (!downloadedAt) return;
    const sec = Math.round((Date.now() - downloadedAt) / 1000);
    dlSay(sec < 120 ? `İndirildi; model belleğe alınıyor… ${sec} sn` : `Model belleğe alınması uzun sürüyor (${sec} sn). "Kapat" ile çıkıp Demo kipini seçebilir ya da daha küçük model deneyebilirsin.`);
  }, 5000);
  try {
    try { await navigator.storage?.persist?.(); } catch {}
    if (restoring) { dlSay('Son model açılıyor; bitince seçtiğin yüklenecek…'); await restoring; }
    if (engine.kind === 'wllama' && engine.wllama) { try { await engine.wllama.exit(); } catch {} engine.wllama = null; engine.kind = 'none'; }
    const w = await getWllama();
    const opts = { n_ctx: nctx, n_batch: readBatch(useGpu), ...(useGpu ? {} : { n_gpu_layers: 0 }), progressCallback: ({ loaded, total }) => {
      const pct = total ? Math.round((loaded / total) * 100) : 0;
      if (total && loaded >= total && !downloadedAt) downloadedAt = Date.now();
      dlSay(downloadedAt ? 'İndirildi; model belleğe alınıyor…' : `İndiriliyor… %${pct} (${(loaded / 1e9).toFixed(2)} / ${(total / 1e9).toFixed(2)} GB)`, pct);
    } };
    let label, mmproj = '';
    if (file) { await w.loadModel([file], opts); label = file.name; }
    else if (url) { await w.loadModelFromUrl(url, opts); label = url.split('/').pop(); }
    /* Hugging Face dosyası doğrudan adresinden: önbellekteki kayıtla aynı adres, böylece sonraki açılışta indirmeden açılır */
    else if (repo && hfile) { await w.loadModelFromUrl(hfUrl(repo, hfile), opts); label = `${repo}/${hfile}`; }
    else if (preset.vision) {
      dlSay('Görüntü kodlayıcı aranıyor…');
      mmproj = await resolveMmproj(preset.repo);
      await w.loadModelFromUrl({ url: hfUrl(preset.repo, preset.file), mmprojUrl: hfUrl(preset.repo, mmproj) }, { ...opts, n_batch: readBatch(useGpu, true) }); label = preset.name;
    }
    else { await w.loadModelFromUrl(hfUrl(preset.repo, preset.file), opts); label = preset.name; }
    engine.kind = 'wllama'; engine.nctx = nctx; engine.gpu = !!(useGpu && navigator.gpu); engine.label = label; engine.hardStopped = false; lastRun = null; CFG.engine = 'wllama'; saveCfg(); setModelUi('ok', label); dlSay('Hazır.', 100, true); $('#modelDlg').close();
    notify(`${label.replace(/\s*\(.*\)$/, '')} hazır ✓ Sohbete yazabilirsin.`, { kind: 'ok' });
    /* diskten seçilen dosya geri açılamaz: kayıtta kaynak tutulmaz (yoksa önbellekteki hazır model yanlışlıkla açılırdı) */
    lastModelRec = file ? { label, nctx, useGpu, local: true } : { label, nctx, useGpu, preset: preset?.id, repo, file: hfile, url, ...(mmproj ? { mmproj } : {}) };
    DB.set('lastModel', lastModelRec);
  } catch (e) { setModelUi(engine.kind === 'wllama' ? 'ok' : '', engine.kind === 'wllama' ? engine.label : 'Model yüklenmedi'); dlSay(/WebAssembly/i.test(String(e && e.message || e)) ? NO_WASM : `Yüklenemedi: ${e.message || e}`, null, true); notify(`Model açılamadı: ${e?.message || e}`, { kind: 'err' }); }
  finally { clearInterval(watch); btn.disabled = false; }
}
$('#loadBtn').onclick = () => loadModel();

/* ---------- İndirme yöneticisi ----------
   Model seçimindeki her "İndir" arka planda iner (aynı anda en çok 2, kalanı sırada): kartta çubuk, yüzde, boyut, kalan süre;
   bitince "Hazır ✓" ve "Kullan". İndirme modeli belleğe almaz; "Kullan" önbellekten açar (yeniden indirmez).
   Henüz hiç model açık değilse ilk biten model kendiliğinden açılır. Sohbet kutusunda "2 model iniyor · %37" yazar. */
const DLQ = createDlQueue({ limit: 2 });
const presetJob = (id) => 'preset:' + id;
/* inince açılacak modeller → istendiği andaki sohbet modeli. İnerken kullanıcı başka bir model açtıysa inen onun yerine geçmez, yalnız "hazır" denir */
const wantUse = new Map(), openNow = () => (chatReady() ? engine.label : '');
const wantOpen = (id) => wantUse.set(id, modelState === 'busy' || restoring ? null : openNow()); /* null: o anda başka bir model açılıyordu, son istek budur */
let dlMM = null, cachedUrls = null;
/* indirme, sohbet modelinin wllama örneğinden bağımsız bir model yöneticisiyle yapılır: model değiştirilse de inmeye devam eder */
async function dlManager() {
  if (dlMM) return dlMM;
  const mod = await import('./vendor/wllama/index.js');
  return (dlMM = steadyList(new mod.ModelManager(mod.LoggerWithoutDebug ? { logger: mod.LoggerWithoutDebug } : {})));
}
/** Tarayıcı önbelleğindeki GGUF modelleri: adres → görüntü kodlayıcısı (mmproj) da var mı */
async function cachedModelMap(force = false) {
  if (cachedUrls && !force) return cachedUrls;
  const m = new Map();
  try { if (wasmWorks()) for (const x of await (await dlManager()).getModels()) m.set(x.url, !!(m.get(x.url) || x.mmprojUrl)); } catch { /* önbellek okunamadı: hiçbiri indirilmemiş sayılır */ }
  return (cachedUrls = m);
}
function presetCached(p) {
  if (!p || !cachedUrls) return false;
  const u = hfUrl(p.repo, p.file);
  return cachedUrls.has(u) && (!p.vision || cachedUrls.get(u));
}
const presetLabel = (p) => p.name.replace(/\s*\(.*\)$/, '');
/* kartlarda kısa ad ve katalogdaki boyut: "Gemma 3 270M" · "≈240 MB" */
const presetShort = (p) => presetLabel(p).replace(/ IT\b/, ''), presetSize = (p) => (p.note.match(/≈[\d.,]+\s*[MG]B/g) || []).join(' + ');
/* önerilen: bu cihazda hazır olan; yoksa telefonda / düşük bellekte en küçüğü, bilgisayarda 1B */
const FIRST_PRESET = PRESETS[MOBILE ? 0 : 1], bestPreset = () => PRESETS.find((p) => !p.vision && presetCached(p)) || FIRST_PRESET;
const presetDl = () => DLQ.list().find((j) => j.meta?.preset && ['queued', 'downloading'].includes(j.state));
/** Yazılan model adı ("gemma 1b", "270m olanı indir") → hazır model · birden çoğuna uyuyorsa 'many' · yoksa null */
function presetByText(t) {
  const ws = isQuestion(t) ? [] : searchWords(t).filter((w) => !/^(?:evet|tamam|olur|peki|hadi|haydi|olan|olani|once|simdi|basla|baslat)$/.test(w));
  if (!ws.length || ws.length > 6 || !ws.some((w) => /^(?:gemma|qwen|e2b$|3n$|\d+[mb]$)/.test(w))) return null;
  const see = ws.some((w) => /^(?:gorur|goren|ekran|kamera|foto)/.test(w)), r = pickByText(PRESETS.filter((p) => !p.vision || see), ws.join(' '), (p) => p.name);
  return r.kind === 'one' ? r.item : r.kind === 'many' ? 'many' : null;
}
function downloadPreset(id, { use = false } = {}) {
  const p = PRESETS.find((x) => x.id === id); if (!p) throw new Error('Model bulunamadı.');
  { const cap = capabilityNote(); if (cap.blocked) throw new Error(cap.text); }
  if (use) wantOpen(id);
  return DLQ.add({ id: presetJob(id), label: presetLabel(p), size: (p.note.match(/≈[\d.,]+\s*[MG]B/) || [''])[0], meta: { preset: id }, task: async (signal, progress) => {
    try { await navigator.storage?.persist?.(); } catch {}
    const mm = await dlManager();
    const url = hfUrl(p.repo, p.file);
    const src = p.vision ? { url, mmprojUrl: hfUrl(p.repo, await resolveMmproj(p.repo)) } : { url };
    await mm.getModelOrDownload(src, { signal, progressCallback: ({ loaded, total }) => progress(loaded, total) });
    if (cachedUrls) cachedUrls.set(url, !!(cachedUrls.get(url) || src.mmprojUrl));
  } });
}
/** "Kullan": indirilmişse önbellekten açar; iniyorsa bitince açar; hiç inmemişse indirip açar */
async function usePreset(id) {
  const p = PRESETS.find((x) => x.id === id); if (!p) throw new Error('Model bulunamadı.');
  const j = DLQ.get(presetJob(id));
  if (j && (j.state === 'queued' || j.state === 'downloading')) { wantOpen(id); notify(`${presetLabel(p)} iniyor; bitince açılacak.`, { kind: 'info' }); return j; }
  if (j?.state !== 'done') { await cachedModelMap(); if (!presetCached(p)) return downloadPreset(id, { use: true }); }
  return loadPreset(id, { inline: true });
}
/* Görsel modeli (Janus-Pro 1B, tarayıcıda WebGPU): indirme = modeli açmak (transformers.js); yarıda durdurulamaz */
const WEBIMG_JOB = 'webimg';
async function webImgCached() { const wi = await webImgMod(); if (!wi?.webImageDownloaded?.()) return false; return (await cacheMb((u) => u.includes(`/${wi.WEBIMG_MODEL}/`))) > 0; }
function downloadWebImage({ use = false } = {}) {
  if (use) wantOpen(WEBIMG_JOB);
  return DLQ.add({ id: WEBIMG_JOB, label: 'Janus-Pro 1B (görsel)', size: '1 GB’tan büyük', cancelable: false, meta: { webimg: true }, task: async (signal, progress) => {
    const wi = await webImgMod(); if (!wi) throw new Error('Bu tarayıcıda WebGPU yok; görsel modeli bu cihazda çalışamaz.');
    if (!(await wi.webImageReady())) throw new Error('WebGPU açık ama ekran kartına ulaşılamadı (sürücü ya da tarayıcı ayarı).');
    await wi.preloadWebImage((a, b) => progress(a, b));
  } });
}
function useWebImage() {
  CFG.imgEngine = 'browser'; saveCfg(); engineChanged();
  notify('Görseller artık bu cihazda, tarayıcıda üretilecek. Sohbete “bir kedi resmi çiz” yazman yeter.', { kind: 'ok' });
}
/** İndirme hatasının kısa nedeni (tarayıcının İngilizce metni yazılmaz) */
const dlWhy = (x) => (/quota|storage|no space|disk/i.test(x) ? 'cihazda yeterli boş yer yok.' : /HTTP (?:5|429)/.test(x) ? 'Hugging Face şu an cevap vermiyor; biraz sonra yeniden dene.' : /HTTP 4/.test(x) ? 'dosya Hugging Face’te bulunamadı ya da erişime kapalı.' : /fetch|network|load failed/i.test(x) ? 'internet bağlantısını denetleyip yeniden dene.' : x);
function dlStatus() {
  const list = DLQ.list(); const t = summaryText(list);
  let a = 0, b = 0; for (const j of list) if (j.state === 'downloading') { a += j.loaded || 0; b += j.total || 0; }
  notifyStatus('dl', t, { pct: b ? (a / b) * 100 : 0, action: { label: 'Göster', run: () => window.defterModels?.open('dl') } });
}
DLQ.on((j) => {
  dlStatus();
  const id = j.meta?.preset;
  if (j.state === 'done' && j.meta?.webimg) {
    if (wantUse.delete(WEBIMG_JOB)) useWebImage();
    else notify(`${j.label} indirildi ✓ Hazır.`, { kind: 'ok', action: { label: 'Kullan', run: useWebImage } });
  } else if (j.state === 'done' && id) {
    const was = wantUse.get(id), auto = (wantUse.delete(id) && (was === null || was === openNow())) || (['none', 'demo'].includes(engine.kind) && !restoring && !$('#loadBtn').disabled);
    if (auto) { notify(`${j.label} indirildi ✓ Belleğe alınıyor…`, { kind: 'ok' }); Promise.resolve().then(() => loadPreset(id, { inline: true })).catch((e) => notify(`${j.label} açılamadı: ${e?.message || e}`, { kind: 'err' })); }
    else notify(`${j.label} indirildi ✓ Hazır.`, { kind: 'ok', action: { label: 'Kullan', run: () => usePreset(id) } });
  } else if (j.state === 'error') {
    wantUse.delete(id || WEBIMG_JOB);
    notify(`${j.label} indirilemedi: ${dlWhy(j.error)}`, { kind: 'err', action: { label: 'Yeniden dene', run: () => (id ? downloadPreset(id) : downloadWebImage()) } });
  } else if (j.state === 'cancelled') { wantUse.delete(id || WEBIMG_JOB); notify(`${j.label} indirmesi durduruldu.`, { kind: 'info' }); }
});

/* ---------------- Sohbet formu / sekmeler / dışa aktarım ---------------- */
const q = $('#q');
/* Kutu tek satırlık haptır (plusui.css .pu-box); yazı ikinci satıra geçince büyür (tall): yazı üste, düğmeler alta iner.
   Ölçü hep tek satırlık düzende alınır ki tam sınırda gidip gelmesin. En büyük boyu stil dosyasındaki max-height verir. */
function fitBox() {
  const c = $('#composer'); c.classList.remove('tall'); q.style.height = 'auto'; if (!q.value || !q.scrollHeight) return;
  const cs = getComputedStyle(q), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  c.classList.toggle('tall', q.scrollHeight - pad > parseFloat(cs.lineHeight) * 1.5); q.style.height = q.scrollHeight + 'px';
}
q.addEventListener('input', fitBox); addEventListener('resize', () => { if (q.value) fitBox(); paintBoxHint(); });
/* Taslak: yazı kutusundaki yarım mesaj defter başına bu cihazda saklanır; sayfa yenilenince ya da başka deftere gidip dönünce geri gelir. */
const draftKey = (id) => 'class-draft:' + id;
function saveDraft() { const id = nb?.id; if (!id) return; try { const v = q.value; if (v.trim() && !keyIn(v) && !(keyWait() && /^\S+$/.test(v.trim()))) /* yazılıp gönderilmeyen anahtar taslakta kalmaz */ localStorage.setItem(draftKey(id), v.slice(0, 20000)); else localStorage.removeItem(draftKey(id)); } catch { /* depolama kapalı */ } }
function loadDraft() { let v = ''; try { v = (nb && localStorage.getItem(draftKey(nb.id))) || ''; } catch { /* depolama kapalı */ } if (q.value === v) return; q.value = v; q.dispatchEvent(new Event('input')); }
q.addEventListener('input', saveDraft);
q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && (CFG.enterSend || e.ctrlKey || e.metaKey)) { e.preventDefault(); if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; } $('#composer').requestSubmit(); } });
/* gönderim bitince (hangi yoldan çıkarsa çıksın) taslak, kutuda o an ne varsa ona eşitlenir */
$('#composer').onsubmit = async (e) => { e.preventDefault(); try { await onSend(); } finally { saveDraft(); } };
async function onSend() {
  if (pane !== 'chat') setPane('chat'); /* Son Aktiviteler / Konular açıkken yazınca sohbete dönülür */
  if (busy && AB.answer(q.value.trim())) { clearQ(); return; } /* tarayıcı ajanı izin bekliyor: "evet" / "hayır" */
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; }
  let t = q.value.trim();
  if ((!t && !pending.length) || busy) return;
  if (clearChatFilter()) renderChat(); /* arama açıkken gönderilen mesaj ve cevabı görünsün */
  await pendingReady(); /* fotoğraf gizliliği: meta veri silinmeden ek gönderilmez */
  /* anahtar: yalnız anahtar isteyen karta gider. O kart beklemiyorken yapıştırılırsa hiçbir karta, sohbete, modele gitmez; anahtar gerekmediği söylenir */
  if (t && keyWait()) { if (stepAnswer(t)) { clearQ(); return; } if (stepWait.waiting && /^\S+$/.test(t)) { toast('Anahtar deneniyor; biraz bekle.'); return; } }
  if (t && keyIn(t) && settingsCmd(t)) return;
  /* bekleyen adım kartına (ajan onayı, ilk açılış, sunucu…) numara, seçenek adı ya da serbest cevapla */
  if (t && !pending.length && stepAnswer(t)) { clearQ(); return; }
  /* bekleyen ajan onayına yazıyla cevap: "tamam" / "hayır" */
  const waiting = askCard && chat.includes(askCard.m) ? askCard : null;
  if (t && waiting && YES_RX.test(t)) { clearQ(); waiting.go('ok'); return; }
  if (t && waiting && NO_RX.test(t)) { clearQ(); waiting.go('no'); return; }
  /* "ajan yapsın", "yerel modele geç" bekleyen işi başlatır; "yapay zekâ ile devam et": yalnız yerel model olduğu söylenir, onay bekler */
  const to = t ? placeAsk(t) : ''; if (to) { clearQ(); if (waiting && to === 'local') waiting.go('ok'); else if (nb) placeCmd(to, t); else toast(to === 'online' ? NO_CLOUD : 'Class zaten yalnız yerel modelle çalışır.'); return; }
  if (t && !pending.length && cookieCmd(t)) { clearQ(); return; }
  /* "dosya ekle": bekleyen bir kartın cevabı değilse (ör. Flash kartındaki "dosya seç") dosya seçme penceresi açılır. Beklemeli komut
     ayrıştırıcılarından önce durur: pencere kullanıcının dokunuşu sürerken açılmalı; tarayıcı yine de açmazsa karttaki düğme kalır. */
  if (t && nb && attachIntent(t, { pending: pending.length }) && !(scCache && shortcutFind(scCache, t))) { clearQ(); attachCmd(t); return; } /* aynı adlı kullanıcı kısayolu varsa o çalışır */
  if (t && !pending.length && window.defterModels?.inChat?.()) { /* açık model listesi: numara, ad, "sen seç"; tanımadığı söz listeyi açan karta kalır. İlk açılışta "şimdi değil" yalnız listeyi değil soruyu da kapatır */
    const r = onbAlive() && /^(şimdi değil|(daha )?sonra)\W*$/i.test(t) ? '' : await window.defterModels.answer(t); if (r) { clearQ(); userSaid(t); classSay(r, 'Model'); return; }
    if (!/^\d+$/.test(t) && stepAnswer(t, true)) { clearQ(); return; }
    const id = isQuestion(t) ? '' : providerName(t); /* listede yalnız ad yazıldı: "ollama" sunucu kartını açar, "gemini" kısa cevap alır */
    if (id && id !== 'hf') { clearQ(); if (presetOf(id)) serverCard({ said: t, id }); else { userSaid(t); classSay(NO_CLOUD, 'Model'); } return; }
  }
  if (t && !pending.length) { const sc = shortcutFind(await scList(), t); if (sc) { toast(`Kısayol: “${sc.name}” → ${sc.cmd}`); t = sc.cmd; } } /* kısayol: kısa ad → uzun komut */
  /* Tarayıcı ajanı (agent-browser): "tarayıcıda aç example.com", "e3’e tıkla", "e2’ye Ayşe yaz", "ekran görüntüsü al"… doğrudan;
     "tarayıcı görevi: …" (modelin sürdüğü iş) önce onay kartıyla. Ayrıştırıcı: browser.js (Node'da sınanır). */
  if (t && !pending.length && nb) {
    const bi = browserIntent(t, { active: AB.active() });
    if (bi?.kind === 'task') { askAgentCard(t, { name: 'Tarayıcı ajanı', fn: () => AB.run(bi, t) }); return; }
    if (bi) { clearQ(); AB.run(bi, t); return; }
  }
  { const ri = t && !pending.length && nb ? reachIntent(t) : null; if (ri) { clearQ(); reachCmd(ri, t); return; } } /* "kaynak kanalları", "yedek okuyucuları kapat" */
  if (nb) { const swf = pending.find((p) => p.swf); const fi = flashIntent(t, { hasSwf: !!swf }); if (fi && (fi.kind === 'play' ? swf : !pending.length || fi.kind === 'url')) { clearQ(); flashCmd(fi, t, fi.kind === 'play' ? swf : null); return; } } /* Flash (SWF): ekli .swf, "flash oynat", .swf adresi */
  { const ci = t && !pending.length ? chatCompactIntent(t) : null; if (ci) { clearQ(); await compactCmd(ci, t); return; } } /* "sohbeti sıkıştır", "sohbet özeti", "sıkıştırmayı geri al", "otomatik sıkıştırmayı aç" */
  { const si = t && !pending.length ? settingsIntent(t) : null; if (si) { clearQ(); await settingsChat(si.section, t); return; } } /* Ayarlar: sohbette adım adım kart (düğme ve pencere yok) */
  if (t && !pending.length && (await settingsNow(t)) !== null) return; /* "yedek al", "sürüm kaç?", "animasyonları kapat": kart açmadan */
  { const sl = t && !pending.length ? slideIntent(t) : null; if (sl) { clearQ(); await postSlide(sl, t); return; } }
  if (t && !pending.length && nb) { const mi = miniIntent(t, await miniAgents()); if (mi) { if (mi.kind !== 'run') clearQ(); miniCmd(mi, t); return; } } /* mini görev ajanları: "mini ajan oluştur", "ajanlarım", "@Özetçi …", "ekip işi: …" */
  if (t && nb) { const me = mediaIntent(t, { hasImage: pending.some((p) => p.img) }); if (me && (me.kind === 'meta' || !pending.length)) { clearQ(); persCmd('media', me, t); return; } } /* "konum gizliliği", ekli fotoğrafla "konum bilgisini göster / sil" */
  if (t && !pending.length && nb) { const pi = personalIntent(t); if (pi) { clearQ(); persCmd('personal', pi, t); return; } } /* kısayol, rozet, titreşim, yeni cihaza geçiş */
  if (t && !pending.length) { const di = devIntent(t); if (di) { clearQ(); devCmd(di, t); return; } } /* cihaz yöneticisi: "npu", "gpu", "bellek durumu", "belleği temizle", "bellek profili 6 gb" */
  { const tri = t ? mtTake(t) : null; /* "çevir: …", "… İngilizceye çevir" → Çeviri ajanı onayı; "çeviri ajanı", "çeviri motoru", "çeviri modelini indir" doğrudan */
    if (tri) {
      const run = () => translateCmd(tri, t, { files: tri.withFiles ? pending : [] }).catch((e) => toast(e?.message || 'Çeviri başlatılamadı.'));
      if (mtIsJob(tri)) askAgentCard(t, { name: 'Çeviri ajanı', fn: run }); else { clearQ(); run(); }
      return;
    } }
  if (t && godmodeIntent(t) && naturalCmd(t)) return; /* "godmode: …" diğer komut ayrıştırıcılarından önce */
  if (t && !pending.length && retryIntent(t)) { const m = lastErr(); if (m) { clearQ(); retryErr(m); return; } } /* "yeniden dene": son cevap hata verdiyse aynı soru yeniden gönderilir */
  if (t && !pending.length && noteLastIntent(t)) { clearQ(); await noteLastCmd(t); return; } /* "son cevabı notlara kaydet"; yalın kipte "bunu not al" da */
  if (t && !pending.length) { const j = await jarvisCmd(t); if (j?.rest) t = j.rest; else if (j !== null) return; } /* komutlar yapıldı; kalan istek aşağıda sohbete gider */
  { const ci = t && !pending.length ? chatCompactIntent(t) : null; if (ci) { clearQ(); await compactCmd(ci, t); return; } } /* zincirin kalanı: "koyu temaya geç ve sohbeti sıkıştır" */
  if (t && !pending.length && (await settingsNow(t)) !== null) return; /* zincirin kalanı: "koyu temaya geç ve animasyonları kapat" */
  if (t && !pending.length && noteLastIntent(t)) { clearQ(); await noteLastCmd(t); return; } /* zincirin kalanı: "koyu temaya geç ve son cevabı not al" */
  /* M3U: açık bir denetim kartına devam komutları hemen; yeni denetim (dosya, liste adresi, #EXTM3U) önce onay kartıyla */
  const M3 = window.defterM3U;
  const m3uCtx = (text) => ({ text, pending, clearQ, consumePending: () => { const xs = pending.slice(); pending = []; renderPending(); return xs; }, chat, renderChat, persistChat, enabledSources, saveNote, addSource, toast, uid });
  if (M3?.handleChatSubmit?.({ ...m3uCtx(t), followOnly: true })) return;
  if (M3?.wantsNewCheck?.({ text: t, pending })) { askAgentCard(t || `${pending.map((f) => f.name).join(', ')} — M3U kontrol`, { name: 'M3U kontrol ajanı', fn: () => M3.handleChatSubmit(m3uCtx(t)) }); return; }
  if (t && settingsCmd(t)) return;
  if (t && naturalCmd(t)) return;
  if (t && !pending.length && window.defterJarvis?.watching()) { clearQ(); await screenAsk(t); return; }
  { const li = t && !pending.length ? leanUrlIntent(t) : null; if (li) { clearQ(); await leanUrlCmd(li, t); return; } } /* yalın kip: adresli kısa mesaj modele gitmez (sayfayı okuyamaz) */
  if (t && !pending.length && nb) { const ck = clockAsk(t); if (ck || almostApp(t)) { almostCard(t, ck); return; } } /* saatli hatırlatma ya da tanınmayan uygulama emri: sessizce modele gitmez */
  await sendPlain(t);
};
/** "defteri paylaş", "kaynakları kilitle" gibi tanınmayan uygulama emri: model uygulamada iş yapamaz, yapmış gibi anlatabilir. Önce sorulur.
    clock ({ label }): saatli hatırlatma isteği; süreyle kurulan örneği kutuya yazmayı önerir. */
function almostCard(t, clock = null) {
  const rq = replyTo; cancelReply(); clearQ(); userSaid(t); const mine = chat[chat.length - 1];
  const title = clock ? 'Saatli hatırlatmayı henüz kuramıyorum' : 'Bunu yazıyla henüz yapamıyorum', ex = clock ? `30 dakika sonra ${clock.label ? `${clock.label} hatırlat` : 'haber ver'}` : '';
  const card = stepCard({ title, via: 'Class', cls: 'ccAsk' });
  card.ask({ cancel: false, title, short: 'Seçim',
    who: clock ? `Hiçbir şey kurulmadı. Süre söylersen kurarım: “${ex}”. Class o sırada açık kalmalı.` : 'Uygulamada yapılacak bir iş gibi görünüyor, ama tanıdığım komutlardan biri değil. Hiçbir şey değişmedi.',
    opts: [clock ? { label: 'Süreyle kur', rec: true, sub: 'Örnek kutuya gelir; süreyi değiştirip gönder.', say: ['sureyle kur', 'sureyle', 'kur', 'tamam', 'evet', 'olur'], run: () => { card.chose(''); card.end('Örneği kutuya yazdım. Süreyi değiştirip gönder.'); $('#q').value = ex; $('#q').dispatchEvent(new Event('input')); $('#q').focus(); } }
      : { label: 'Yapabildiklerimi göster', rec: true, say: ['yardim', 'komutlar', 'goster', 'yapabildiklerin'], run: () => { card.chose(''); card.end('Tanıdığım komutlar aşağıda.'); return jarvisCmd('neler yapabilirsin'); } },
      { label: 'Yine de modele sor', sub: 'Model yalnız cevap yazar; uygulamada iş yapamaz.', say: ['modele sor', 'sor', 'yapay zekaya sor'], run: () => { card.drop(); const k = chat.indexOf(mine); if (k >= 0) { chat.splice(k, 1); renderChat(); } return sendPlain(t, { files: [], rq }); } }] });
  return card;
}
/* ---------------- Çeviri ajanı: sohbette yazıyla, internetsiz ----------------
   "çevir: …", "… İngilizceye çevir", "İngilizceden Almancaya çevir: …", "son cevabı Almancaya çevir", bir mesaja Yanıtla + "çevir",
   "<ad> kaynağını Türkçeye çevir", belge ekleyip "Türkçeye çevir", "elma İngilizcede ne demek" → önce "Çeviri ajanını çağırayım mı?".
   "çeviri ajanı" (yardım), "çeviri motoru", "çeviri modelini indir / sil", "sayfayı İngilizceye çevir" doğrudan çalışır.
   Ayrıştırıcı: translate-chat.js (Node'da sınanır). Motor sırası (CFG.mt: auto | builtin | nllb | model):
   1) Tarayıcının cihazda çalışan çevirmeni (Chrome 138+ Translator API): dil paketi ilk seferde bir kez iner.
   2) Çeviri modeli NLLB-200 (200 dil): tarayıcıda, arka plan işçisinde (mt-worker.js) çalışır; bir kez indirilir (sorulur), sonra internetsiz.
   3) Seçili sohbet modeli (tarayıcıda GGUF, Class sunucusu, Ollama / LM Studio).
   Çeviri ajanı metni internete göndermez. Deneme motoru çeviri yapmaz (uydurma çeviri yok).
   Sonuç mesajında hangi motorun çevirdiği yazar. */
const MT_VIA = 'Çeviri ajanı';
const MT_PICK = ['en', 'tr', 'de', 'fr', 'es', 'ar', 'ru', 'it'];
const MT_MAX = { builtin: 60000, nllb: 20000, local: 16000 };
const MT_DOC = /\.(pdf|txt|md|markdown|docx?|odt|rtf|epub|html?|srt|vtt|csv|json|xml|pptx|tex)$/i;
const mtPref = () => (['auto', 'builtin', 'nllb', 'model'].includes(CFG.mt) ? CFG.mt : 'auto');
const mtModelName = () => plainModel(engine.label || CFG.api.model) || 'sohbet modeli';
const MT_WHO = {
  builtin: () => 'tarayıcının yerleşik çevirmeni · bu cihazda, internetsiz',
  nllb: () => `${MT_MODEL.name} çeviri modeli · bu cihazda, internetsiz`,
  local: () => `yerel model ${mtModelName()} · ${engine.kind === 'wllama' ? 'bu tarayıcıda' : 'bu bilgisayarda'}`,
};

/* ---------- NLLB-200: arka plan işçisi (mt-worker.js) ---------- */
let mtW = null, mtSeq = 0, nllbLoaded = false;
const mtWait = new Map();
const mtWorkerOk = () => typeof Worker !== 'undefined' && typeof caches !== 'undefined';
function mtStop(why) { try { mtW?.terminate(); } catch {} mtW = null; nllbLoaded = false; for (const w of mtWait.values()) w.rej(why); mtWait.clear(); }
function mtWorker() {
  if (mtW) return mtW;
  mtW = new Worker(new URL('./mt-worker.js', import.meta.url), { type: 'module' });
  mtW.onmessage = (e) => {
    const d = e.data || {}; const w = mtWait.get(d.id); if (!w) return;
    if (d.type === 'progress') { w.onProgress?.(d); return; }
    mtWait.delete(d.id); if (d.type === 'error') w.rej(new Error(d.message || 'Çeviri modeli hata verdi.')); else w.res(d);
  };
  mtW.onerror = (e) => { e?.preventDefault?.(); mtStop(new Error('Çeviri modeli başlatılamadı' + (e?.message ? ': ' + e.message : '. Sayfayı yenileyip yeniden dene.'))); };
  return mtW;
}
/** işçiye istek: iptal edilirse işçi kapatılır (süren indirme ya da çeviri durur). Cihaz yöneticisi için meşgul / son kullanım sayılır. */
function mtCall(msg, opts) { mtBusy++; memUse.mt = Date.now(); return mtCall0(msg, opts).finally(() => { mtBusy--; memUse.mt = Date.now(); }); }
function mtCall0(msg, { onProgress, signal } = {}) {
  return new Promise((res, rej) => {
    if (signal?.aborted) { rej(new DOMException('İptal edildi', 'AbortError')); return; }
    const id = ++mtSeq; mtWait.set(id, { res, rej, onProgress });
    signal?.addEventListener('abort', () => { if (mtWait.has(id)) mtStop(new DOMException('İptal edildi', 'AbortError')); }, { once: true });
    try { mtWorker().postMessage({ id, ...msg }); } catch (e) { mtWait.delete(id); rej(e); }
  });
}
/** model dosyaları bu cihazda mı (tarayıcı önbelleği)? */
async function nllbReady() {
  if (nllbLoaded) return true;
  if (!mtWorkerOk()) return false;
  try { const c = await caches.open('transformers-cache'); for (const f of MT_MODEL.files) if (!(await c.match(mtFileUrl(f)))) return false; return true; } catch { return false; }
}
/** modeli açar; önbellekte yoksa indirir (ilerleme: toplam boyut ve yüzde) */
async function nllbLoad(set, signal) {
  if (nllbLoaded) return;
  const had = await nllbReady();
  const files = new Map(); let last = 0;
  set(had ? `Çeviri modeli açılıyor (${MT_MODEL.name}, bu cihazdan)…` : `Çeviri modeli iniyor (${MT_MODEL.name}, bir kez)…`);
  await mtCall({ type: 'load' }, { signal, onProgress: (p) => {
    if (!p.file || had) return;
    const o = files.get(p.file) || { loaded: 0, total: 0 };
    const total = p.total || o.total; files.set(p.file, { total, loaded: p.status === 'done' ? total || o.loaded : p.loaded || o.loaded });
    const now = Date.now(); if (p.status === 'progress' && now - last < 300) return; last = now;
    let L = 0, T = 0; for (const v of files.values()) { L += v.loaded; T += v.total; }
    if (T > 0) set(`Çeviri modeli iniyor (${MT_MODEL.name}, bir kez)… ${fmtSize(L)} / ${fmtSize(T)} · %${Math.min(100, Math.floor((L / T) * 100))}`);
  } }).catch((e) => { throw mtLoadError(e, had); });
  nllbLoaded = true;
}
/** indirme / açma hatasını anlaşılır Türkçeye çevirir (iptal olduğu gibi kalır) */
function mtLoadError(e, had) {
  if (e?.name === 'AbortError') return e;
  const msg = String(e?.message || e || '');
  const mem = /memory|allocation|out of bounds|Aborted\(|RangeError|bellek/i.test(msg);
  const net = /fetch|network|Failed to load|NetworkError|import|internet|ERR_/i.test(msg);
  const why = mem ? 'cihazın belleği bu model için yetmedi. Başka sekmeleri kapatıp yeniden dene; olmazsa “çeviri motoru” yazıp yerel sohbet modelini ya da (bilgisayarda) Chrome’un kendi çevirmenini seç.'
    : net && !had ? 'ilk indirme için internet gerekir. Bağlantını kontrol edip yeniden dene; indikten sonra internetsiz çalışır.'
      : 'tarayıcı modeli çalıştıramadı. Sayfayı yenileyip yeniden dene; olmazsa “çeviri motoru” yazıp başka bir çevirmen seç.';
  const err = new Error(`Çeviri modeli ${had ? 'açılamadı' : 'indirilemedi'}: ${why}`); err.detail = msg; return err;
}
async function nllbRemove() {
  mtStop(new DOMException('Model silindi', 'AbortError'));
  let n = 0;
  try { const c = await caches.open('transformers-cache'); for (const r of await c.keys()) if (r.url.includes(`/${MT_MODEL.id}/`)) { await c.delete(r); n++; } } catch {}
  return n;
}

/** çeviriyi kim yapacak: { how: 'builtin' | 'nllb' | 'local' | 'download' | 'none', askFrom?, notes } */
async function mtPlan(from, to) {
  const pref = mtPref(); const known = !!from && from !== 'und'; const notes = [];
  if (pref === 'auto' || pref === 'builtin') {
    const avail = known ? await builtinAvail(from, to) : 'none';
    if (['available', 'downloadable', 'downloading'].includes(avail)) return { how: 'builtin', avail, notes };
    notes.push(!window.Translator ? 'tarayıcının yerleşik çevirmeni bu tarayıcıda yok' : !known ? 'metnin dili anlaşılamadı' : `tarayıcının çevirmeni ${langName(from)} → ${langName(to)} yönünü desteklemiyor`);
    if (pref === 'builtin') return { how: 'none', notes };
  }
  const local = (pref === 'auto' || pref === 'model') && chatReady();
  if (pref === 'auto' || pref === 'nllb') {
    const can = mtWorkerOk() && !!nllbCode(to) && (!known || !!nllbCode(from));
    if (can && (await nllbReady())) { if (known || !local) return { how: 'nllb', askFrom: !known, notes }; }
    else if (!can) notes.push(!mtWorkerOk() ? 'bu tarayıcı çeviri modelini çalıştıramıyor' : `${MT_MODEL.name} çeviri modeli ${langName(nllbCode(to) ? from : to)} bilmiyor`);
    if (pref === 'nllb') return { how: can ? 'download' : 'none', askFrom: !known, notes };
    if (!local) return { how: can ? 'download' : 'none', askFrom: !known, notes };
  }
  if (local) return { how: 'local', notes };
  notes.push(engine.kind === 'demo' ? 'deneme motoru çeviri yapmaz' : 'yerel sohbet modeli seçili değil');
  return { how: 'none', notes };
}
/** onay kartındaki "İşi yapacak" satırı */
async function mtWhoHint() {
  const pref = mtPref();
  if (pref !== 'nllb' && pref !== 'model' && window.Translator) return 'tarayıcının çevirmeni (bu cihazda) · metin internete gitmez';
  if (pref !== 'builtin' && pref !== 'model' && (await nllbReady())) return `${MT_MODEL.name} çeviri modeli (bu cihazda) · metin internete gitmez`;
  if (pref !== 'builtin' && pref !== 'nllb' && chatReady()) return `yerel model ${mtModelName()} · metin internete gitmez`;
  return pref === 'builtin' ? 'tarayıcının çevirmeni · bu tarayıcıda yok' : `${MT_MODEL.name} çeviri modeli · ilk seferde bir kez iner, sonra internetsiz`;
}
/** kaynak dili: kullanıcının söylediği > tarayıcının dil algılayıcısı > yazıdan tahmin */
async function mtSourceLang(text, given) {
  if (given) return { id: given, sure: true };
  const g = detectLang(text);
  if (g.sure) return g;
  const b = await builtinDetect(text); if (b) return { id: b, sure: true };
  return g;
}
/** çevrilecek mesaj: Yanıtla ile seçilen, konudaysa konunun son cevabı, değilse sohbetin son cevabı */
function mtTargetMsg(ref) {
  const rq = replyTo && (!thr || replyTo.id !== thr) ? byId(replyTo.id) : null;
  if (rq && ref !== 'mine') return rq;
  const pool = chat.filter((m) => !m.card && !m.live && !m.err && !m.cmd && String(m.mt?.out || m.text || '').trim() && (!thr || m.id === thr || m.th === thr));
  if (ref === 'mine') return pool.filter((m) => m.role === 'user').at(-1) || null;
  return pool.filter((m) => m.role !== 'user').at(-1) || pool.at(-1) || null;
}
function mtFindSource(name, last) {
  const list = sources.slice().sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  if (!name) return last || list.length === 1 ? { one: list[0] || null, list } : { one: null, list };
  const f = (s) => fold(s).replace(/\s+/g, ' ').trim(); const n = f(name);
  const one = list.find((s) => f(s.title) === n) || list.find((s) => f(s.title).includes(n)) || list.find((s) => n.includes(f(s.title).replace(/\.[a-z0-9]{2,5}$/, '')));
  return { one: one || null, list };
}
const mtHead = (from, to, extra = '') => `**Çeviri · ${pairLabel(from, to)}**${extra ? ' · ' + extra : ''}`;
const mtFoot = (how, cut) => `_Çeviren: ${MT_WHO[how]()}${cut ? ` · uzun olduğu için ilk ${cut.toLocaleString('tr-TR')} karakter çevrildi` : ''}_`;

/** asıl iş: metni seçilen motorla çevirir (parça parça, ilerleme gösterir) */
async function mtRun(text, from, to, how, { signal, set, label }) {
  const max = MT_MAX[how] || MT_MAX.local;
  const cut = text.length > max ? max : 0; const src = cut ? text.slice(0, max) : text;
  const part = (i, n) => { if (n > 1) set(`${label}… ${i}/${n} parça`); };
  if (how === 'builtin') {
    return { out: await builtinTranslate(src, from, to, { signal, onPart: part, onProgress: (p) => set(`Dil paketi iniyor (${langName(from)} → ${langName(to)}, bir kez)… %${Math.round(p * 100)}`) }), cut };
  }
  if (how === 'nllb') {
    await nllbLoad(set, signal);
    set(`${label}…`);
    const s = nllbCode(from), g = nllbCode(to);
    const out = await runChunks(lineChunks(src, 400), async (x) => (await mtCall({ type: 'translate', text: x, src: s, tgt: g }, { signal })).text, { signal, onPart: part });
    if (!out.trim()) throw new Error('Çeviri modeli boş çeviri döndürdü.');
    return { out, cut };
  }
  const chunks = mtChunks(src, 1200);
  const out = await runChunks(chunks, async (x) => cleanOut(await complete(mtMessages(x, from, to), { signal, temperature: 0.2, maxTokens: Math.min(4096, Math.ceil(x.length * 1.5) + 200) }), x), { signal, onPart: part });
  if (!out.trim()) throw new Error('Model boş çeviri döndürdü; başka bir model dene.');
  return { out, cut };
}

/** Sohbetten gelen çeviri isteği. files: sohbet kutusuna eklenmiş belgeler (kaynak olarak okunur, çevirisi yeni kaynak olur). */
async function translateCmd(it, said, { files = [] } = {}) {
  if (!nb) { toast('Önce bir not defteri aç.'); return ''; }
  if (busy) { toast('Önce süren işi bitir ya da Durdur’a bas.'); return ''; }
  if (it.kind === 'help') return mtHelp(said);
  if (it.kind === 'engine') return mtEngine(it, said);
  if (it.kind === 'page') return mtPage(it, said);
  if (it.kind === 'download') return mtDownload(said);
  if (it.kind === 'remove') return mtRemoveAsk(said);
  /* 1) neyi çevireceğiz */
  let job = null;
  if (files.length) {
    const c = await takeComposer(said); if (!c) return '';
    const { atts, rq, read } = c;
    chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: said, atts, ...(rq ? { reply: rq } : {}) }); renderChat();
    const docs = read.filter((r) => String(r.text || '').trim());
    if (!docs.length) { classSay('Eklediğin dosyalarda çevrilecek yazı bulunamadı (taranmış PDF ya da görsel olabilir).', MT_VIA); return ''; }
    job = { docs: docs.map((r) => ({ title: r.name, text: r.text, kind: 'Metin' })) };
  } else if (it.kind === 'source') {
    const { one, list } = mtFindSource(it.name, it.last || it.file);
    userSaid(said); cancelReply();
    if (!list.length) { classSay('Bu defterde henüz kaynak yok. Önce bir dosya ekle ya da “çevir: …” diye metni yaz.', MT_VIA); return ''; }
    if (!one) return mtAskSource(it, list, it.name);
    job = { docs: [{ title: one.title, text: one.text, kind: one.kind }] };
  } else if (it.kind === 'message') {
    const m = mtTargetMsg(it.ref);
    if (!m) { userSaid(said); cancelReply(); classSay('Çevrilecek bir mesaj bulamadım. Metni “çevir: …” diye yaz ya da bir mesaja **Yanıtla** deyip “çevir” yaz.', MT_VIA); return ''; }
    chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: said, reply: quoteOf(m) }); cancelReply();
    job = { text: String(m.mt?.out || m.text || '').trim(), from: m.mt?.to || null };
  } else {
    userSaid(said); cancelReply();
    job = { text: it.text, word: !!it.word };
  }
  renderChat(); persistChat();
  return translateCmdJob(job, it);
}
/** 2) hangi dilden hangi dile */
async function translateCmdJob(job, it) {
  const sample = job.text ?? job.docs[0].text;
  const fromG = await mtSourceLang(sample.slice(0, 3000), it.from || job.from);
  let from = fromG.id;
  if (job.word && from === 'und') from = it.to && it.to !== 'tr' ? 'tr' : 'en'; /* tek sözcük: soran Türkçe sorar */
  let to = it.to || defaultTarget(from, sample);
  if (to && to === from && fromG.sure && !it.from) to = '';
  const go = (lang) => mtStart(job, from, lang);
  return to ? go(to) : mtAskLang(job, from, go, fromG.sure);
}
/** dil sorusu: "Hangi dile çevireyim?" — numara, ad ya da "Japonca" gibi listede olmayan bir dil */
function mtAskLang(job, from, go, sure) {
  const card = stepCard({ title: 'Çeviri', via: MT_VIA });
  const langs = MT_PICK.filter((x) => x !== from).slice(0, 6);
  const rec = from === 'tr' ? 'en' : 'tr';
  const pickIt = (id) => { card.chose(langName(id)); card.drop(); go(id); return true; };
  const sample = snip(job.text || job.docs.map((d) => d.title).join(', '), 120);
  card.ask({
    title: sure && from !== 'und' ? `Metin ${langName(from)}. Hangi dile çevireyim?` : 'Hangi dile çevireyim?', short: 'Dil', quote: sample,
    opts: langs.map((id) => ({ label: langName(id), rec: id === rec, say: [dative(id), langById(id).en], run: () => pickIt(id) })),
    free: (t) => { const id = pickLang(t, langs); return id && id !== from ? pickIt(id) : false; },
    tip: 'Numarasını ya da dilin adını yaz; listede olmayan bir dil de olur (ör. “Japonca”).',
  });
  return card.speak();
}
/** kaynak dil sorusu (çeviri modeli kaynak dili bilmek ister): "Metin hangi dilde?" */
function mtAskFrom(job, to, go) {
  const card = stepCard({ title: 'Çeviri', via: MT_VIA });
  const langs = MT_PICK.filter((x) => x !== to).slice(0, 6);
  const pickIt = (id) => { if (!nllbCode(id)) return false; card.chose(langName(id)); card.drop(); go(id); return true; };
  card.ask({
    title: 'Metin hangi dilde?', short: 'Kaynak dil', quote: snip(job.text || job.docs.map((d) => d.title).join(', '), 120),
    opts: langs.map((id) => ({ label: langName(id), say: [langById(id).en], run: () => pickIt(id) })),
    free: (t) => { const id = pickLang(t, langs); return id && id !== to ? pickIt(id) : false; },
    tip: `Dili kendim anlayamadım; ${MT_MODEL.name} çeviri modeli kaynak dili bilmek ister. Numarasını ya da dilin adını yaz (ör. “Lehçe”).`,
  });
  return card.speak();
}
function mtAskSource(it, list, name) {
  const card = stepCard({ title: 'Çeviri', via: MT_VIA });
  const opts = list.slice(0, 8).map((s) => ({ label: s.title, sub: `${s.kind || 'Kaynak'} · ${(s.text || '').length.toLocaleString('tr-TR')} karakter`, run: () => { card.chose(s.title); card.drop(); return translateCmdJob({ docs: [{ title: s.title, text: s.text, kind: s.kind }] }, it); } }));
  card.ask({ title: name ? `“${name}” adlı bir kaynak bulamadım. Hangisini çevireyim?` : 'Hangi kaynağı çevireyim?', short: 'Kaynak', opts, tip: 'Numarasını ya da kaynağın adını yaz.' });
  return card.speak();
}
/** 3) motoru seç; gerekirse sor (kaynak dil, model indirme); sonra çevir */
async function mtStart(job, from, to) {
  if (from === to && from !== 'und') { classSay(`Metin zaten ${langName(to)} görünüyor. Başka bir dil için “${dative(to === 'tr' ? 'en' : 'tr')} çevir” gibi yaz; kaynak dili yanlış bulduysam “İngilizceden ${dative(to)} çevir: …” yaz.`, MT_VIA); return ''; }
  const plan = await mtPlan(from, to);
  if (plan.how === 'nllb') return plan.askFrom ? mtAskFrom(job, to, (f) => mtDo(job, f, to, 'nllb')) : mtDo(job, from, to, 'nllb');
  if (plan.how === 'builtin' || plan.how === 'local') return mtDo(job, from, to, plan.how);
  return mtAskNone(job, from, to, plan);
}
/** hazır motor yok: çeviri modelini bir kez indirmeyi öner (internetsiz çeviri) ya da yerel model seçtir */
function mtAskNone(job, from, to, plan) {
  const card = stepCard({ title: 'Çeviri', via: MT_VIA });
  const dl = plan.how === 'download';
  const run = () => (plan.askFrom ? mtAskFrom(job, to, (f) => mtDo(job, f, to, 'nllb')) : mtDo(job, from, to, 'nllb'));
  card.ask({
    title: dl ? `Çeviri ajanı internetsiz çalışır. Bu cihazda hazır çevirmen yok; ${MT_MODEL.name} çeviri modelini bir kez indireyim mi?` : 'Bu cihazda çeviri yapabilecek bir motor yok. Ne yapalım?', short: dl ? 'İndir' : 'Motor',
    who: [`${pairLabel(from, to)}`, ...plan.notes].join(' · '),
    opts: [
      ...(dl ? [{ label: 'Çeviri modelini indir ve çevir', rec: true, sub: `${MT_MODEL.name} · 200 dil · büyük bir dosya (yüzlerce MB), bir kez iner, sonra internetsiz · metnin hiçbir yere gitmez`, say: ['indir', 'evet', 'tamam'], run: () => { card.chose('Çeviri modelini indir ve çevir'); card.drop(); return run(); } }] : []),
      { label: 'Yerel sohbet modeli seç', rec: !dl, sub: 'Cihazında çalışan model (GGUF) ya da Ollama / LM Studio · metin dışarı çıkmaz', say: ['yerel', 'ajan', 'model sec'], run: () => { card.end('Yerel model listesi açıldı. Modeli seçince isteğini yeniden yaz; çeviri cihazında yapılır.'); window.defterModels?.open('chat', { task: 'Çeviri' }); } },
      ...(mtPref() !== 'auto' ? [{ label: 'Motoru otomatiğe al', sub: 'Hazır olan çevirmen kullanılır: tarayıcı, çeviri modeli, yerel model', say: ['otomatik'], run: () => { CFG.mt = 'auto'; saveCfg(); card.end('Çeviri motoru: **otomatik**. İsteğini yeniden yaz.'); } }] : []),
    ],
    tip: dl ? 'Wi-Fi önerilir. İndirme sürerken Durdur’a basabilirsin. Chrome 138 ve üstü (bilgisayar) kendi çevirmeniyle de cihazda çevirir.' : 'Chrome 138 ve üstü (bilgisayar) kendi çevirmeniyle model indirmeden cihazda çevirir.',
  });
  return card.speak();
}
/** çeviriyi sohbette canlı mesajla yapar; kaynaksa çevirisi yeni kaynak olur */
async function mtDo(job, from, to, how) {
  const label = `Çevriliyor (${pairLabel(from, to)})`;
  let speak = '';
  await chatTask({ via: MT_VIA, label, run: async (set, signal) => {
    if (job.text != null) {
      const { out, cut } = await mtRun(job.text, from, to, how, { signal, set, label });
      speak = out;
      const body = job.word && !/\n/.test(out) && out.length < 160 ? `**${job.text}** → **${out}**` : out;
      return { text: [mtHead(from, to), body, mtFoot(how, cut)].join('\n\n'), mt: { from, to, how, out } };
    }
    const lines = []; let first = '';
    for (const [i, d] of job.docs.entries()) {
      const tag = job.docs.length > 1 ? ` (${i + 1}/${job.docs.length})` : '';
      const { out, cut } = await mtRun(d.text, from, to, how, { signal, set: (x) => set(x + tag), label });
      const title = `${String(d.title).replace(/\.[a-z0-9]{2,5}$/i, '')} (${langName(to)} çeviri)`;
      const s = await addSource(title, out, 'Metin', '', { silent: true });
      lines.push(`- **${title}** — ${out.length.toLocaleString('tr-TR')} karakter${cut ? ` (ilk ${cut.toLocaleString('tr-TR')} karakter çevrildi)` : ''}${s ? '' : ' · kaydedilemedi'}`);
      if (!first) first = out;
    }
    speak = `${lines.length} kaynak ${dative(to)} çevrildi.`;
    const pv = first.length > 600 ? first.slice(0, 600).replace(/\s+\S*$/, '') + '…' : first;
    return { text: [mtHead(from, to, job.docs.length === 1 ? `“${job.docs[0].title}”` : `${job.docs.length} kaynak`), `Çevirisi yeni kaynak olarak eklendi:\n${lines.join('\n')}`, pv ? '**Önizleme**\n' + pv.replace(/\n{2,}/g, '\n') : '', mtFoot(how, 0)].filter(Boolean).join('\n\n'), mt: { from, to, how, out: first } };
  } }).catch((e) => toast(e?.message || 'Çeviri yapılamadı.'));
  return speak;
}
/** "çeviri modelini indir": internetsiz çeviri için modeli şimdi indirir */
async function mtDownload(said) {
  userSaid(said);
  if (!mtWorkerOk()) { classSay('Bu tarayıcı çeviri modelini çalıştıramıyor (arka plan işçisi ya da önbellek yok). Güncel Chrome, Edge ya da Firefox dene.', MT_VIA); return ''; }
  if (await nllbReady()) { classSay(`**${MT_MODEL.name} çeviri modeli zaten bu cihazda.** İnternet olmadan çevirir: \`çevir: …\` yaz.`, MT_VIA); return 'Çeviri modeli zaten hazır.'; }
  let ok = false;
  await chatTask({ via: MT_VIA, label: `Çeviri modeli iniyor (${MT_MODEL.name}, bir kez)`, run: async (set, signal) => {
    await nllbLoad(set, signal); ok = true;
    return { text: `**Çeviri modeli hazır · ${MT_MODEL.name}**\n\nArtık internet olmadan çevirir (200 dil). Örnek: \`çevir: Good morning\`, \`Merhaba İngilizceye çevir\`.\n\nYer açmak için: \`çeviri modelini sil\`.` };
  } }).catch((e) => toast(e?.message || 'Çeviri modeli indirilemedi.'));
  return ok ? 'Çeviri modeli hazır.' : '';
}
/** "çeviri modelini sil": onay sorup cihazdan siler */
async function mtRemoveAsk(said) {
  userSaid(said);
  if (!(await nllbReady())) { classSay('Bu cihazda indirilmiş çeviri modeli yok.', MT_VIA); return ''; }
  const card = stepCard({ title: 'Çeviri modeli', via: MT_VIA });
  card.ask({ title: `${MT_MODEL.name} çeviri modeli bu cihazdan silinsin mi?`, short: 'Sil', who: 'Yer açılır; internetsiz çeviri için yeniden indirmek gerekir.',
    opts: [{ label: 'Sil', sub: 'Tarayıcının önbelleğinden kaldırılır', say: ['evet', 'tamam', 'sil'], run: async () => { const n = await nllbRemove(); card.end(`Çeviri modeli silindi (${n} dosya).`); } }, { label: 'Vazgeç', say: ['hayir', 'vazgec', 'iptal'], run: () => card.end('Silinmedi.') }] });
  return card.speak();
}
/** yardım: komut örnekleri + bu cihazda hangi motorların hazır olduğu */
async function mtHelp(said) {
  userSaid(said);
  const avail = await builtinAvail('en', 'tr'), nl = await nllbReady();
  const has = ['available', 'downloadable', 'downloading'].includes(avail);
  const st = [
    `- **Tarayıcının çevirmeni:** ${has ? (avail === 'available' ? 'hazır' : 'var · dil paketi ilk çeviride bir kez iner') : window.Translator ? 'var ama İngilizce ↔ Türkçe paketi yok' : 'bu tarayıcıda yok (Chrome 138+ bilgisayar gerekir)'}`,
    `- **Çeviri modeli (${MT_MODEL.name}, 200 dil):** ${nl ? 'bu cihazda · internetsiz hazır' : mtWorkerOk() ? 'indirilmedi · `çeviri modelini indir` yaz (bir kez iner, sonra internetsiz)' : 'bu tarayıcıda çalışmaz'}`,
    `- **Yerel sohbet modeli:** ${chatReady() ? mtModelName() : engine.kind === 'demo' ? 'deneme motoru (çeviri yapmaz)' : 'seçili değil'}`,
    `- **Motor ayarı:** ${{ auto: 'otomatik (tarayıcı → çeviri modeli → yerel model)', builtin: 'yalnız tarayıcının çevirmeni', nllb: `yalnız ${MT_MODEL.name} çeviri modeli`, model: 'yalnız yerel sohbet modeli' }[mtPref()]}`,
  ];
  classSay([
    '**Çeviri ajanı — yazıyla, internetsiz**',
    '- `çevir: Good morning` → Türkçe değilse Türkçeye çevirir\n- `Merhaba, nasılsın? İngilizceye çevir` → istediğin dile\n- `İngilizceden Almancaya çevir: …` → iki dili de sen seçersin\n- `elma İngilizcede ne demek` → kısa sözcük ya da ifade\n- `son cevabı İngilizceye çevir` ya da bir mesaja **Yanıtla** deyip `çevir`\n- `Fizik notları kaynağını Türkçeye çevir` ya da belge ekleyip `Türkçeye çevir` → çevirisi yeni kaynak olur\n- `çeviri modelini indir` / `çeviri modelini sil` · `çeviri motoru` → hangi çevirmen kullanılsın\n- `sayfayı İngilizceye çevir` → menüler ve yazılar (bu Google Çeviri’yle, çevrimiçi; önce sorar)',
    '**Bu cihazda şu an**\n' + st.join('\n'),
    `Diller: ${LANGS.slice(0, 18).map((l) => l.tr).join(', ')} ve ${LANGS.length - 18} dil daha. Her istekte önce “Çeviri ajanını çağırayım mı?” diye sorarım. Metin internete gönderilmez: çevirmen bu cihazda çalışır.`,
  ].join('\n\n'), MT_VIA);
  return 'Çeviri ajanının komutları sohbette.';
}
function mtEngine(it, said) {
  userSaid(said);
  const NAME = { auto: 'Otomatik', builtin: 'Tarayıcının çevirmeni', nllb: `Çeviri modeli (${MT_MODEL.name})`, model: 'Yerel sohbet modeli' };
  const set = (w) => { CFG.mt = w; saveCfg(); };
  if (it.want) { set(it.want); classSay(`Çeviri motoru: **${NAME[it.want]}**.`, MT_VIA); return `Çeviri motoru: ${NAME[it.want]}.`; }
  const card = stepCard({ title: 'Çeviri motoru', via: MT_VIA });
  const o = (w, sub, say) => ({ label: NAME[w], sub, say, on: mtPref() === w, rec: w === 'auto', run: () => { set(w); card.end(`Çeviri motoru: **${NAME[w]}**.`); } });
  card.ask({ title: 'Çeviriyi kim yapsın?', short: 'Motor', opts: [
    o('auto', 'Hazır olan: önce tarayıcının çevirmeni, sonra çeviri modeli, sonra yerel model', ['otomatik', 'oto']),
    o('builtin', 'Chrome 138+ · model indirmeden cihazda', ['tarayici', 'chrome', 'yerlesik']),
    o('nllb', '200 dil · tarayıcıda çalışır · bir kez iner, sonra internetsiz', ['nllb', 'ceviri modeli']),
    o('model', 'Seçili yerel model (GGUF, Ollama, LM Studio)', ['yerel model', 'sohbet modeli']),
  ], tip: 'Numarasını ya da adını yaz. Hangisi seçilirse seçilsin metin internete gitmez.' });
  return card.speak();
}
/** sayfanın menü ve düğmelerini çevirir: Google Çeviri bileşeni (çevrimiçi; önce sorar) */
function mtPage(it, said) {
  userSaid(said);
  const T = window.defterTranslate; if (!T) { classSay('Sayfa çevirisi bu sürümde yüklenmedi.', MT_VIA); return ''; }
  const codes = T.languages.map(([c]) => c);
  const code = (id) => (id === 'zh' ? 'zh-CN' : id);
  const run = (id) => { T.select(code(id)); };
  const card = stepCard({ title: 'Sayfa çevirisi', via: MT_VIA });
  const ok = (id) => card.ask({
    title: id === 'tr' ? 'Sayfa asıl diline (Türkçe) dönsün mü?' : `Sayfanın menüleri ve düğmeleri ${dative(id)} çevrilsin mi?`, short: 'Sayfa',
    who: id === 'tr' ? 'Sayfa yeniden yüklenir.' : 'Bu çevrimiçi çalışır: menü ve düğme yazıları Google’a gider; sohbetin, kaynakların ve notların çevrilmez. Bir metni internetsiz çevirmek için “çevir: …” yaz.',
    opts: [{ label: 'Tamam', rec: true, say: ['evet', 'tamam'], run: () => { card.end(id === 'tr' ? 'Sayfa Türkçeye dönüyor…' : `Sayfa ${dative(id)} çevriliyor (Google Çeviri).`); run(id); } }],
  });
  if (it.to && codes.includes(code(it.to))) { ok(it.to); return card.speak(); }
  card.ask({
    title: it.to ? `Sayfa çevirisi ${langName(it.to)} desteklemiyor. Hangi dile çevireyim?` : 'Sayfayı hangi dile çevireyim?', short: 'Dil',
    opts: T.languages.map(([c, n]) => { const id = c.split('-')[0]; return { label: langName(id) || n, sub: n, run: () => { card.chose(langName(id)); ok(id); } }; }),
    free: (t) => { const id = pickLang(t, []); if (id && codes.includes(code(id))) { card.chose(langName(id)); ok(id); return true; } return false; },
  });
  return card.speak();
}
/** sohbet kutusundaki cümle çeviri mi? Ekli belge varsa yalnız belgeyi / mesajı çeviren cümleler (fotoğrafa dokunulmaz) */
function mtTake(t) {
  const it = translateIntent(t); if (!it) return null;
  if (!pending.length) return it;
  if (pending.every((p) => p.ok && MT_DOC.test(p.name)) && (it.kind === 'source' || it.kind === 'message') && (it.to || it.from)) return { ...it, withFiles: true };
  return null;
}
/** çeviri işi (metin, mesaj, kaynak, belge) mi; yoksa yardım / motor / indir gibi doğrudan komut mu */
const mtIsJob = (it) => ['text', 'message', 'source'].includes(it.kind);
/* ---------------- Cihaz yöneticisi: bu sekmede açık modeller, bellek profili, otomatik boşaltma ----------------
   Kayıt: sohbet modeli (wllama, GGUF), çeviri modeli (NLLB-200, işçide), görsel modeli (Janus-Pro, WebGPU).
   Boşaltmak modeli bellekten atar; indirilen dosya önbellekte kalır. Class'ın boşalttığı sohbet modeli bir sonraki
   mesajda önbellekten kendiliğinden yeniden açılır (chatParked). Kart ve otomatik temizlik: devmgr-ui.js; plan: devmgr.js. */
const memSize = {};
const memLog = [];
const COARSE = matchMedia('(pointer: coarse)').matches;
const memProfileNow = () => memProfile(CFG.mem?.profile || 'auto', navigator.deviceMemory, COARSE);
async function cacheMb(match) {
  try { const c = await caches.open('transformers-cache'); let n = 0; for (const r of await c.keys()) if (match(r.url)) { const res = await c.match(r); n += Number(res?.headers.get('content-length')) || 0; } return n / 1048576; } catch { return 0; }
}
const ggufBytes = (m) => Number(m?.size) || (m?.files || []).reduce((a, f) => a + (Number(f?.size) || 0), 0);
async function chatModelMb() {
  if (memSize.chatFor === engine.label) return memSize.chat || 0;
  memSize.chatFor = engine.label; memSize.chat = 0;
  try { const src = lastSource(); const m = src && (await engine.wllama?.modelManager?.getModels?.())?.find((x) => x.url === src.url); memSize.chat = ggufBytes(m) / 1048576; } catch {}
  return memSize.chat;
}
const webImgMod = () => ('gpu' in navigator ? import('./webimage.js').catch(() => null) : Promise.resolve(null));
async function memItems() {
  const wi = await webImgMod(); const w = wi?.webImageState?.() || {};
  const chatOn = engine.kind === 'wllama' && !!engine.wllama;
  if (nllbLoaded && memSize.mt == null) memSize.mt = await cacheMb((u) => u.includes(`/${MT_MODEL.id}/`));
  if (w.loaded && memSize.img == null) memSize.img = await cacheMb((u) => u.includes(`/${wi.WEBIMG_MODEL}/`));
  return [
    { id: 'chat', name: chatOn ? `Sohbet modeli · ${engine.label}` : 'Sohbet modeli (tarayıcıda)', unit: 'wllama · işlemci / ekran kartı', loaded: chatOn, busy: chatOn && activeTasks.size > 0, pinned: true, mb: chatOn ? await chatModelMb() : 0, lastUsed: memUse.chat },
    { id: 'mt', name: `Çeviri modeli · ${MT_MODEL.name}`, unit: 'işlemci (WASM)', loaded: nllbLoaded, busy: mtBusy > 0, mb: memSize.mt || 0, lastUsed: memUse.mt },
    { id: 'img', name: 'Görsel modeli · Janus-Pro 1B', unit: 'ekran kartı (WebGPU)', loaded: !!w.loaded, busy: !!w.busy, mb: memSize.img || 0, lastUsed: w.lastUsed || 0 },
  ];
}
async function memUnload(id, why = 'elle') {
  let ok = false, name = '';
  if (id === 'mt' && nllbLoaded && !mtBusy) { mtStop(new Error('Çeviri modeli bellekten boşaltıldı.')); ok = true; name = `Çeviri modeli (${MT_MODEL.name})`; }
  else if (id === 'img') { const wi = await webImgMod(); ok = !!(await wi?.unloadWebImage?.()); name = 'Görsel modeli (Janus-Pro)'; }
  else if (id === 'chat' && engine.kind === 'wllama' && engine.wllama && !activeTasks.size) {
    const w = engine.wllama; chatParked = engine.label || 'sohbet modeli';
    engine.wllama = null; engine.kind = 'none'; setModelUi('', `${chatParked} bellekten boşaltıldı — yazınca yeniden açılır`);
    try { await w.exit(); } catch {}
    ok = true; name = `Sohbet modeli (${chatParked})`;
  }
  if (ok) { memLog.push({ at: Date.now(), text: `${name} boşaltıldı${why === 'boşta' ? ' (boşta kaldı)' : why === 'sınır' ? ' (bütçe aşıldı)' : ''}` }); if (memLog.length > 30) memLog.splice(0, memLog.length - 30); }
  return ok;
}
/** silinecek modeli önce bellekten at */
async function memForget(x) {
  if (x.kind === 'tf' && x.id.includes(MT_MODEL.id)) await memUnload('mt');
  else if (x.kind === 'tf' && /janus/i.test(x.id)) await memUnload('img');
  else if (x.kind === 'gguf' && engine.kind === 'wllama' && lastSource()?.url === x.id) await memUnload('chat');
}
/** Class'ın boşalttığı sohbet modeli: bir sonraki istekte önbellekten yeniden açılır */
async function unparkChat() {
  if (!chatParked) return;
  if (engine.kind !== 'none') { chatParked = ''; return; }
  const was = chatParked; chatParked = '';
  toast(`${was} önbellekten yeniden açılıyor…`);
  if (!(await restoreLastModel({ quiet: false }))) toast(`${was} yeniden açılamadı; Modeller’den seç.`);
}
/** İndirilen GGUF modelleri (wllama önbelleği): listelemek için ayrı, hafif bir örnek (açık motoru etkilemez) */
async function ggufList() {
  if (!wasmWorks()) return [];
  const mod = await import('./vendor/wllama/index.js');
  const w = engine.wllama || new mod.Wllama({ default: new URL('./vendor/wllama/wllama.wasm', location.href).href }, mod.LoggerWithoutDebug ? { logger: mod.LoggerWithoutDebug } : {});
  const ms = (await w.modelManager?.getModels?.()) || [];
  return ms.map((m) => ({ name: decodeURIComponent(String(m.url || '').split('/').pop() || 'model.gguf'), url: m.url, bytes: ggufBytes(m), remove: () => m.remove() }));
}
const devCtx = () => ({ stepCard, userSaid, classSay, el, toast, notify, CFG, saveCfg, ggufList,
  mem: { items: memItems, unload: memUnload, forget: memForget, profile: memProfileNow, autoId: () => autoProfileId(navigator.deviceMemory, COARSE), log: memLog },
  server: async () => !!(await window.defterHub?.server?.())?.ok, activeTasks: () => activeTasks.size });
function devCmd(di, said) {
  if (!nb) { toast('Cihaz yöneticisi için önce bir not defteri aç.'); return; }
  import('./devmgr-ui.js').then((m) => m.deviceCard(devCtx(), di, said)).catch((e) => toast('Cihaz yöneticisi açılamadı: ' + (e?.message || e)));
}
/* otomatik temizlik: 30 sn'de bir; açık model yoksa modül hiç yüklenmez */
setInterval(async () => {
  if (CFG.mem?.auto === false) return;
  const wi = nllbLoaded || engine.kind === 'wllama' ? null : await webImgMod();
  if (!nllbLoaded && engine.kind !== 'wllama' && !wi?.webImageState?.().loaded) return;
  try { (await import('./devmgr-ui.js')).autoClean(devCtx()); } catch {}
}, 30000);

/* ---------- Mini görev ajanları (defter başına, kv "mini:<defter>", yedeğe girer) ----------
   Kartlar miniagents-ui.js'te; ayrıştırıcı ve istem kurucu miniagents.js'te (Node'da sınanır). Ajan modele yalnız izinli kaynakları gönderir. */
let miniList = { id: '', list: [] };
async function miniAgents() {
  if (!nb) return [];
  if (miniList.id !== nb.id) { const v = await DB.get('mini:' + nb.id).catch(() => null); miniList = { id: nb.id, list: Array.isArray(v) ? v : [] }; }
  return miniList.list;
}
async function saveMini(list) { if (!nb) return; miniList = { id: nb.id, list }; await DB.set('mini:' + nb.id, list); }
const miniCtx = () => ({ stepCard, userSaid, classSay, el, toast, askAgentCard, chatTask, complete, search, budgetChars, saveNote,
  agents: () => (miniList.id === nb?.id ? miniList.list : []), saveAgents: saveMini, sources: () => enabledSources(),
  hasModel: () => chatReady() || !!chatParked,
  needModel: () => (window.defterModels ? window.defterModels.open('chat', { task: 'Ekip işi' }) : needModel()),
  engineLabel: () => engine.label || CFG.api.model || engine.kind });
function miniCmd(mi, said) {
  if (!nb) { toast('Mini ajanlar için önce bir not defteri aç.'); return; }
  import('./miniagents-ui.js').then((m) => m.miniCard(miniCtx(), mi, said)).catch((e) => toast('Mini ajanlar açılamadı: ' + (e?.message || e)));
}

/* ---------- Kişiselleştirme: kısayollar, rozet, titreşim, yeni cihaza geçiş (kartlar personal-ui.js'te) ---------- */
let scCache = null;
async function scList() { if (!scCache) { const v = await DB.get('shortcuts').catch(() => null); scCache = Array.isArray(v) ? v : []; } return scCache; }
async function scSave(list) { scCache = list; await DB.set('shortcuts', list); }
/* rozet: uygulama arka plandayken biten işler sayılır; Class'a dönünce sıfırlanır. Simge rozeti destekleyen tarayıcıda simgeye, her zaman sekme başlığına */
const TITLE_BADGE = /^(?:\(\d+\+?\) |• |💬 \d+\+? · )/;
const bareTitle = () => document.title.replace(TITLE_BADGE, '');
const appBadge = (v) => { try { const r = v === 'clear' ? navigator.clearAppBadge?.() : v === 'dot' ? navigator.setAppBadge?.() : navigator.setAppBadge?.(v); r?.catch?.(() => {}); } catch {} };
function applyBadge(n = unread) { const v = badgeView(CFG.badge || 'number', n); document.title = v.title + bareTitle(); appBadge(v.app); }
async function testBadge(n = 3) {
  const style = CFG.badge || 'number'; const v = badgeView(style, n);
  let app = 'none';
  if (style === 'off') app = 'off';
  else if (style === 'emoji') app = 'emoji';
  else if ('setAppBadge' in navigator) { try { await (v.app === 'dot' ? navigator.setAppBadge() : navigator.setAppBadge(v.app)); app = 'ok'; } catch (e) { app = e?.message || 'hata'; } }
  document.title = v.title + bareTitle();
  setTimeout(() => applyBadge(), 5000);
  return { app, title: v.title };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && unread) { unread = 0; applyBadge(); } });
/* iş bitince: arka plandaysa rozet +1; 10 sn'den uzun sürdüyse seçilen titreşim (CFG.vibe, varsayılan kapalı) */
function taskSignal(ctl) {
  if (!ctl || ctl.signal?.aborted) return;
  if (document.hidden) { unread++; applyBadge(); }
  const p = VIBES[CFG.vibe]?.pattern;
  if (p?.length && Date.now() - (ctl.startedAt || Date.now()) > 10000) { try { navigator.vibrate?.(p); } catch {} }
}
async function migrateState() {
  const counts = {}; for (const s of ['notebooks', 'sources', 'notes', 'outputs']) counts[s] = (await DB.all(s)).length;
  let models = []; try { models = await (await import('./devmgr-ui.js')).downloadedModels(devCtx()); } catch {}
  return { counts, keyProviders: CFG.api.key ? [serverName(CFG.api)] : [], models };
}
async function downloadBackup() {
  const blob = new Blob([JSON.stringify(await exportAll())], { type: 'application/json' });
  const u = URL.createObjectURL(blob); const a = el('a', { href: u, download: `class-yedek-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  return { bytes: blob.size };
}
const persCtx = () => ({ stepCard, userSaid, classSay, el, toast, CFG, saveCfg, chatFiles, migrateState, downloadBackup,
  shortcuts: { list: scList, save: scSave },
  runCmd: (c) => { q.value = c; $('#composer').requestSubmit(); },
  badge: { apply: () => applyBadge(), test: testBadge, support: () => ({ app: 'setAppBadge' in navigator }) },
  vibe: (p) => { try { return !!navigator.vibrate?.(p); } catch { return false; } },
  pendingImages: () => pending.filter((p) => p.img),
  consumeImages: () => { for (const p of pending.filter((x) => x.img)) if (p.url) URL.revokeObjectURL(p.url); pending = pending.filter((x) => !x.img); renderPending(); } });
/* ---------- Flash (SWF) oynatıcı: flash.js (saf) + flash-ui.js (sohbet kartı, Ruffle) ---------- */
function flashUserFile(text, file, before = null) {
  const u = { id: uid(), at: Date.now(), role: 'user', text: text || '', atts: [{ name: file.name || 'flash.swf', size: file.size, sub: 'Flash (SWF)', type: file.type || 'application/x-shockwave-flash', bid: keepAtt(file) }] };
  const k = before ? chat.indexOf(before) : -1; if (k >= 0) chat.splice(k, 0, u); else chat.push(u);
  renderChat(); persistChat();
}
const flashCtx = () => ({ stepCard, userSaid, el, toast, userFile: flashUserFile });
function flashCmd(intent, said, p = null, extra = null) {
  if (!nb) { toast('Önce bir not defteri aç.'); return; }
  if (p) { pending = pending.filter((x) => x !== p); renderPending(); flashUserFile(said, p.file); extra = { file: p.file, name: p.name }; if (pending.length) toast('Diğer ekler kutuda bekliyor.'); }
  import('./flash-ui.js').then((m) => m.flashCard(flashCtx(), intent, p ? '' : said, extra)).catch((e) => toast('Flash oynatıcı açılamadı: ' + (e?.message || e)));
}
/* ---------- Ayarlar: sohbette adım adım (setchat.js saf + setchat-ui.js kart). Eski Ayarlar penceresi ve dişli düğmesi kalktı. ---------- */
/** Ayarlar → Bağlam: 'auto' ya da sayı. Otomatikte cihazdaki model için cihaza uygun boy, sunucuda varsayılan. */
function setCtxSize(v) {
  CFG.ctxSet = v !== 'auto'; CFG.ctx = v === 'auto' ? CFG_DEF.ctx : v; saveCfg();
  if (['server', 'openai'].includes(engine.kind)) engine.nctx = CFG.ctx;
}
const setCtx = () => ({ ctxAuto, setCtxSize, stepCard, userSaid, el, toast, CFG, saveCfg, getTheme, setTheme, setEngine, engine: () => engine, exportAll, importAll, diagnose, summary: settingsSummary,
  say: (text) => { chat.push({ id: uid(), role: 'assistant', via: 'Ayarlar', at: Date.now(), text }); renderChat(); persistChat(); },
  runCmd: (c) => { q.value = c; $('#composer').requestSubmit(); },
  openModels: () => (window.defterModels ? window.defterModels.open() : $('#modelDlg').showModal()),
  setup: () => startOnboarding({ again: true }) });
/** "Genel sohbet": bir deftere bağlı olmayan soruların, hızlı notların ve kartların defteri. Kaynaksızdır (kaynaklı defterde genel soruya "kaynaklarda yok"
    cevabı gelir), ilk gerektiğinde oluşur; Class kendiliğinden başka defter açmaz. Kullanıcı adını değiştirebilir ya da silebilir.
    Ana sayfada yazı kutusu yoktur: buraya oradaki küçük düğmeyle (plus.js) girilir, her şey sohbetin kendi kutusuna yazılır. */
async function generalNb() {
  let n = notebooks.find((x) => x.general);
  if (!n) { n = { id: uid(), title: 'Genel sohbet', icon: '💬', general: true, createdAt: Date.now(), updatedAt: Date.now() }; notebooks.push(n); try { await DB.put('notebooks', n); } catch (e) { notebooks = notebooks.filter((x) => x !== n); throw e; } }
  return n;
}
/** Kullanıcının defterleri, son kullanılan önce: "son defter" ve "Son Açılan" Genel sohbet'i saymaz. */
const ownNbs = () => notebooks.filter((x) => !x.general).sort((a, b) => b.updatedAt - a.updatedAt);
/** Kart sohbette görünür: defter açık değilse Genel sohbet açılır, Sohbet sekmesine geçilir. */
async function cardRoom() {
  if (!nb) await openNb((await generalNb()).id);
  if (!nb) { toast('Sohbet açılamadı; yeniden dene.'); return false; }
  if (thr) closeThread();
  if (pane !== 'chat') setPane('chat');
  if (phone()) setTab('chat');
  return true;
}
/** Kart açmadan, tek cümleyle ayar: söylenecek metin ya da null (cümle ayar değil). Defter açık değilse sonuç bildirim olarak görünür. */
async function settingsNow(t) {
  if (!quickItem(t) && (!maybeSetting(t) || planFor(t))) return null; /* "koyu temaya geç" gibi Jarvis'in bildiği komutlar onda kalır (geri al, zincir) */
  let m; try { m = await import('./setchat-ui.js'); } catch (e) { toast('Ayarlar açılamadı: ' + (e?.message || e)); return null; }
  const flat = (x) => String(x || '').replace(/[*_`]/g, '');
  const ctx = setCtx(); if (!nb) Object.assign(ctx, { userSaid: () => {}, say: (x) => toast(flat(x).split('\n')[0]) });
  const r = await m.settingsQuick(ctx, t, { hit: clearQ, room: cardRoom,
    done: (text, back) => { /* işlem geçmişine yazılır: sohbete "geri al" yazınca eski bir iş değil bu ayar geri döner */
      if (!back) { toast(text); return; }
      notify(text, { action: { label: 'Geri al', run: window.defterJarvis?.record?.({ said: t, label: flat(text), undo: back }) || back } });
    } });
  return r ? flat(r.card ? r.card.speak?.() : r.text) : null;
}
/** Ayarlar kartını açar. */
async function settingsChat(section = '', said = '') {
  if (!(await cardRoom())) return null;
  try { const m = await import('./setchat-ui.js'); return m.settingsCard(setCtx(), section, said); }
  catch (e) { toast('Ayarlar açılamadı: ' + (e?.message || e)); return null; }
}
function persCmd(which, intent, said) {
  if (!nb) { toast('Önce bir not defteri aç.'); return; }
  import('./personal-ui.js').then((m) => (which === 'media' ? m.mediaCard : m.personalCard)(persCtx(), intent, said)).catch((e) => toast('Açılamadı: ' + (e?.message || e)));
}

/* ---------- Hızlı not ve yapılacaklar (defter başına) ----------
   Liste kv deposunda "todo:<defter>" olarak durur; Notlar'da da "Yapılacaklar" notu olarak görünür (her değişiklikte güncellenir).
   Sohbetteki kart canlıdır: kutucuğa dokununca işaretlenir; eski kartlar o anki listeyi gösterir. */
let todos = [], todosFor = '';
/* her seferinde kayıttan okunur: yedek, öbür sekme ya da arkada biten bir plan listeyi değiştirmiş olabilir. Okunamazsa hata verir; boş liste sanılıp üstüne yazılmaz */
async function loadTodos(id = nb?.id) { if (!id) return []; const l = (await DB.get('todo:' + id)) || []; if (nb?.id === id) { todos = l; todosFor = id; } return l; }
/** Listeyi (ya da eldeki listeyi değiştiren işlevi) o defterin kaydına yazar; "Yapılacaklar" notu aynı işlemde yenilenir. Defter silinmişse yazmaz, false döner. */
async function saveTodos(next, id = nb?.id) {
  if (!id) return false; let list = null, note = null;
  await DB.edit([['kv', 'todo:' + id], ['notebooks', id], ['notes']], ([t, b, all]) => {
    list = note = null; if (!b) return null;
    list = typeof next === 'function' ? next(Array.isArray(t?.value) ? t.value : []) : next;
    const old = all.find((x) => x.nbId === id && x.todo), body = list.length ? todoMarkdown(list) : '_Liste boş._';
    note = old ? { ...old, text: body, addedAt: Date.now() } : list.length ? { id: uid(), nbId: id, title: 'Yapılacaklar', text: body, addedAt: Date.now(), todo: true } : null;
    return { puts: [{ s: 'kv', row: { key: 'todo:' + id, value: list } }, ...(note ? [{ s: 'notes', row: note }] : [])] };
  });
  if (!list) return false;
  if (nb?.id === id) { todos = list; todosFor = id; const n = note && notes.find((x) => x.id === note.id); if (n) Object.assign(n, note); else if (note) notes.push(note); renderNotes(); renderChat(); }
  return true;
}
function todoNode(m) {
  const live = nb && todosFor === nb.id; const list = live ? todos : m.todo || [];
  const head = el('div'); head.innerHTML = md(m.text || '');
  if (!list.length) return el('div', { className: 'todoMsg' }, head, el('p', { className: 'muted', textContent: 'Liste boş. “… yapılacaklara ekle” yaz ya da söyle.' }));
  return el('div', { className: 'todoMsg' }, head, el('ul', { className: 'todoList' }, ...list.map((x, i) => el('li', { className: x.done ? 'done' : '' },
    el('label', {}, el('input', { type: 'checkbox', checked: x.done, disabled: !live, onchange: async (e) => { const b = e.target, on = b.checked; try { await saveTodos((l) => l.map((y) => (y.id === x.id ? { ...y, done: on } : y))); } catch (er) { b.checked = !on; throw er; } } }),
      el('span', { className: 'todoN', textContent: `${i + 1}.` }), el('span', { textContent: x.text }))))),
    ...(live ? [] : [el('small', { className: 'muted', textContent: 'Bu kart eski; güncel liste için “yapılacaklar” yaz.' })]));
}
/** Geri alma yalnız işin yapıldığı defterde çalışır; later: iş sıradan düşmez, o defter açılınca yeniden denenir. */
function stay(kept) {
  if (!kept || nb?.id === kept) return;
  const n = notebooks.find((x) => x.id === kept);
  throw Object.assign(new Error(n ? `bu iş “${qt(n.title, 40)}” defterinde yapılmıştı; önce o defteri aç` : 'o defter silinmiş'), { later: !!n });
}
const todoCardMsg = (text, list = todos) => ({ text, extra: { kind: 'todo', todo: list.map((x) => ({ ...x })) } });
/** "… için plan yap": adımları model yazar; istendiği defterin listesine eklenir. Beklerken görünür ve Durdur çalışır. Başka sayfaya geçilirse iş
    arkada sürer: sonuç yine o defterin listesine ve sohbetine yazılır, bulunulan yerde yalnız haber verilir. */
async function planOp(c, here, later) {
  const no = (text) => ({ text, ok: false }), AWAY = 'Sayfa değiştirildi';
  if (needModel()) return no('Plan çıkarmak için bir model gerekiyor (“model seç” yaz). Maddeleri kendin de “… yapılacaklara ekle” diye ekleyebilirsin.');
  const ctl = beginTask('plan'); if (!ctl) return no('Yanıt sürüyor; önce Durdur’a bas.');
  const name = qt(nb.title, 40), req = new AbortController(), t0 = Date.now(); let r = null, err = null, steps = [];
  const ask = { id: uid(), at: t0, role: 'user', cmd: true, text: c.said || `${c.goal} için plan yap` }, row = { id: uid(), role: 'assistant', via: 'Jarvis', at: t0, text: 'Plan hazırlanıyor…', live: 'task' };
  if (!c.multi) { chat.push(ask, row); renderChat(); } /* çok adımlı işte ilerlemeyi plan kartı gösterir */
  const tick = setInterval(() => { const n = $(`#msgs .msg[data-mid="${row.id}"] .mLiveSec`); if (n) n.textContent = `${Math.round((Date.now() - t0) / 1000)} sn`; }, 1000);
  /* geçici iki satır kalkar; kalıcısını (soru + sonuç) çağıran yazar */
  const end = () => { clearInterval(tick); if (chat.includes(row)) chat = chat.filter((m) => m !== ask && m !== row); if (activeTasks.has(ctl)) endTask(ctl); };
  ctl.signal.addEventListener('abort', () => {
    const why = ctl.signal.reason; if (why !== AWAY || engine.kind === 'wllama' || c.multi) { req.abort(why); return; }
    end(); toast(`Plan arkada hazırlanıyor; “${name}” defterine eklenecek.`);
  });
  try {
    const out = await complete([{ role: 'system', content: 'Kullanıcının hedefini 3-7 kısa, somut, yapılabilir adıma böl. Her satıra bir adım yaz, numaralandır. Açıklama, giriş ya da kapanış cümlesi yazma. Türkçe.' }, { role: 'user', content: c.goal }], { maxTokens: 300, temperature: 0.3, signal: req.signal });
    if (!req.signal.aborted) steps = planSteps(out);
    if (steps.length && !(await saveTodos((l) => (r = todoAdd(l, steps.join('\n'))).list, here))) return { text: '', quiet: true }; /* defter bu arada silinmiş */
  } catch (e) { err = e; r = null; } finally { end(); }
  if (!r) {
    const x = err && !err.db ? explainError(err, engineCtx(err)) : { title: err?.message || '' };
    const why = req.signal.aborted ? 'Plan durduruldu; listeye bir şey eklenmedi.' : err ? `Plan hazırlanamadı: ${x.title.replace(/[.\s]+$/, '')}.${x.fix ? ` ${x.fix}` : ''}` : 'Model kullanılabilir bir plan yazmadı; hedefi biraz daha açık yazıp yeniden dene.';
    if (nb?.id === here && req.signal.reason !== AWAY) return no(why);
    toast(`“${name}”: ${why}`); return { text: '', ok: false }; /* başka defterin sohbetine yazılmaz */
  }
  const ids = new Set(r.added.map((x) => x.id)), back = (l) => l.filter((x) => !ids.has(x.id));
  const card = todoCardMsg(ids.size ? `**${c.goal}** için ${ids.size} adım yapılacaklara eklendi (model yazdı; gözden geçir):` : 'Planın adımları zaten listede:', r.list);
  if (nb?.id === here) return { ...card, undo: ids.size ? later(back) : null };
  await DB.edit([['kv', 'chat:' + here], ['notebooks', here]], ([k, n]) => (n ? { puts: [{ s: 'kv', row: { key: 'chat:' + here, value: [...(k?.value || []), ask, { id: uid(), role: 'assistant', via: 'Jarvis', at: Date.now(), text: card.text, ...card.extra }] } }] } : null)).catch(() => {}); /* liste yazıldı; sohbet satırı yazılamasa da iş olmuştur */
  return { text: ids.size ? `“${name}” yapılacaklarına ${ids.size} adım eklendi.` : `“${name}”: planın adımları zaten listede.`, quiet: true, undo: ids.size ? async () => { if (!(await saveTodos(back, here))) throw new Error('o defter silinmiş'); } : null };
}
async function todoOp(c) {
  if (!nb) return { text: 'Not ve yapılacaklar için önce bir not defteri aç.', ok: false };
  const here = nb.id;
  if (c.act === 'note') {
    const n = await saveNote(c.text.length > 48 ? c.text.slice(0, 46).trimEnd() + '…' : c.text, c.text);
    return { text: `Not alındı: “${c.text.length > 120 ? c.text.slice(0, 118) + '…' : c.text}”. Notlar’da duruyor.`, ok: !!n && notes.includes(n), undo: n ? () => delNote(n).then(renderNotes) : null };
  }
  const list = await loadTodos();
  /* geri alma yalnız aynı defterde ve ilgili maddeye dokunur (sonradan elle yapılan değişiklikler korunur) */
  const later = (fn) => async () => { stay(here); await saveTodos(fn, here); };
  if (c.act === 'todoAdd') {
    const r = todoAdd(list, c.text); await saveTodos(r.list); const ids = new Set(r.added.map((x) => x.id));
    return { ...todoCardMsg(r.added.length ? `Yapılacaklara eklendi: ${r.added.map((x) => `**${x.text}**`).join(', ')} · ${todoSummary(r.list)}.` : 'Bu madde zaten listede.'),
      ok: r.added.every((x) => todos.some((y) => y.id === x.id)), undo: r.added.length ? later((l) => l.filter((x) => !ids.has(x.id))) : null };
  }
  if (c.act === 'todoList') return todoCardMsg(`**Yapılacaklar** · ${todoSummary(list)}`);
  if (c.act === 'todoDone' || c.act === 'todoDel') {
    const hits = c.tid ? list.filter((x) => x.id === c.tid) : textMatch(list, c.ref), it = hits[0]; if (!it) return { ...todoCardMsg(`“${c.ref}” listede bulunamadı.`), ok: false };
    if (hits.length > 1) return { ...todoCardMsg(`Buna uyan ${hits.length} madde var: ${hits.map((x) => `${list.indexOf(x) + 1}. ${qt(x.text, 40)}`).join(' · ')}. Numarasıyla yaz: “${list.indexOf(it) + 1}. maddeyi ${c.act === 'todoDone' ? 'tamamla' : 'sil'}”.`), ok: false };
    const at = list.indexOf(it);
    await saveTodos(c.act === 'todoDone' ? list.map((x) => (x.id === it.id ? { ...x, done: true } : x)) : list.filter((x) => x.id !== it.id));
    return { ...todoCardMsg(`${c.act === 'todoDone' ? 'Tamamlandı' : 'Silindi'}: **${it.text}** · ${todoSummary(todos)}.`),
      undo: c.act === 'todoDone' ? (it.done ? null : later((l) => l.map((x) => (x.id === it.id ? { ...x, done: false } : x)))) : later((l) => { const n = l.slice(); n.splice(Math.min(at, n.length), 0, it); return n; }) };
  }
  if (c.act === 'todoClear') {
    const n = list.length; const gone = c.done ? list.filter((x) => x.done) : list.slice(); await saveTodos(c.done ? list.filter((x) => !x.done) : []);
    return { ...todoCardMsg(c.done ? `${n - todos.length} tamamlanan madde silindi · ${todoSummary(todos)}.` : n ? `Liste temizlendi (${n} madde). Geri getirmek için “geri al” yaz.` : 'Liste zaten boştu.'), undo: gone.length ? later((l) => [...gone.filter((x) => !l.some((y) => y.id === x.id)), ...l]) : null };
  }
  if (c.act === 'todoPlan') return planOp(c, here, later);
  return null;
}
/* ---------- Uygulama komutları: defter, kaynak, not, sohbet, görünüm (ayrıştırıcı: appcmd.js) ----------
   Jarvis yürütücüsü (jarvis-ui.js run) bu işleri buraya devreder. Dönüş todoOp ile aynıdır: { text, ok, quiet, undo, extra }.
   - Listeler sohbete dokunulabilir satırlarla düşer (kind 'picks'): dokununca kayıt açılır ya da komut yazılmış gibi gönderilir.
   - Silme işleri: kaynak ve not "geri al" ile geri gelir; defter silme sohbette onay kartı sorar (tarayıcının onay penceresi yerine).
   - Defter açık değilken (sesli sohbet sürerken ana sayfaya dönüldüyse) okunacak bir cevabı olan iş Genel sohbet'i açar, cevap orada görünür. */
const qt = (t, n = 60) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const srcOn = (s) => s.enabled !== false;
const nameList = (list, n = 6) => { const xs = list.slice(0, n).map((x) => `“${qt(x.title, 40)}”`); return xs.join(', ') + (list.length > n ? ` ve ${list.length - n} tane daha` : ''); };
function pickGo(p) {
  if (busy) { toast('Yanıt sürüyor; Durdur ile iptal edebilirsin.'); return; }
  if (p.nb) { const n = notebooks.find((x) => x.id === p.nb); if (!n) toast('Bu defter artık yok.'); else if (nb?.id === n.id) toast('Bu defter zaten açık.'); else openNb(n.id); return; }
  if (p.src) { const s = sources.find((x) => x.id === p.src); if (s) openSource(s); else toast('Bu kaynak artık bu defterde yok.'); return; }
  if (p.note) { const n = notes.find((x) => x.id === p.note); if (n) openNote(n); else toast('Bu not artık yok.'); return; }
  /* iş düğmesi: kaydın adı değil kimliği gider (aynı adlı iki kayıt karışmaz, adında soru sözcüğü geçen kayıt da çalışır) */
  if (p.do) { const said = p.said || p.title || p.label; jarvisRun({ steps: [{ ...p.do, said }], rest: '' }, said).catch((e) => toast(e?.message || 'Yapılamadı.')); return; }
  if (p.ask) { /* kutudaki yarım yazıya ve eklere dokunulmaz */
    sendPlain(p.ask, { files: [], rq: null }).catch((e) => toast(e?.message || 'Gönderilemedi.')); return;
  }
  if (p.say) sendCmd(p.say);
}
/** Kayıtlardan düğmeler. Aynı görünen düğmelere (aynı ad ya da aynı başlayan uzun ad) ayırt edecek bilgi eklenir: sıra numarası ya da tarih. */
function picksOf(list, pick, max = 24) {
  const ps = list.slice(0, max).map(pick), n = new Map(); for (const p of ps) n.set(p.label, (n.get(p.label) || 0) + 1);
  return ps.map(({ hint, ...p }) => (hint && n.get(p.label) > 1 ? { ...p, label: `${p.label} (${hint})`, title: `${p.title} (${hint})` } : p));
}
function picksNode(m) {
  const head = el('div'); head.innerHTML = md(m.text || '');
  const list = Array.isArray(m.picks) ? m.picks : [];
  return el('div', { className: 'slideMsg' }, head, el('div', { className: 'chRail mSlide', role: 'toolbar', ariaLabel: 'Liste: dokununca açılır' },
    ...list.map((p) => { const b = slideBtn(p.label, p.nb ? IC.chat : '', () => pickGo(p), { title: p.said || p.title || (p.say ? `“${p.say}” gönderilir` : p.label), ariaLabel: p.said || p.label }); if (p.hex) { b.classList.add('pkHex'); b.style.setProperty('--pk', p.hex); } return b; })));
}
/** Yıkıcı iş için sohbette onay kartı (tarayıcının confirm() penceresi yerine). Önerilen seçenek hep "Vazgeç"tir; done() işi yapar ve
    { text, undo } döner (undo varsa bildirimde "Geri al" çıkar). strict (geri alınamayan iş): yalın "evet" ve numara yetmez; "evet, sil" yazılmalı ya da
    düğmeye dokunulmalı. Araya başka mesaj girdiyse yalnız düğmenin tam adı geçer (stepCard guard). Aynı anda tek onay kartı açık kalır.
    Kart sohbettedir: ana sayfadaysa önce cardRoom(); defter açık değilse null döner, hiçbir şey silinmez. */
let sureOpen = null;
function sureCard({ title, who = '', yes = 'Evet, sil', say = [], strict = false, done, said = '' }) {
  if (!nb) return null;
  if (sureOpen?.alive() && !sureOpen.waiting) sureOpen.end('Vazgeçildi; hiçbir şey silinmedi.');
  if (said) userSaid(said);
  const S = stepCard({ title, via: 'Class' }); sureOpen = S;
  const typed = yes.toLocaleLowerCase('tr').replace(/[,.]/g, ''), need = `Silmek için “${typed}” yaz ya da düğmeye dokun.`;
  S.ask({ title, short: 'Onay', who, cancel: false, ...(strict ? { guard: need } : {}), tip: `Onaylamak için “${typed}” yaz ya da dokun. Başka bir şey yazarsan hiçbir şey silinmez.`,
    opts: [{ label: 'Vazgeç', rec: true, say: ['vazgec', 'hayir', 'iptal', 'silme', 'kalsin', 'bosver', 'dur'], run: () => { S.chose(''); S.end('Vazgeçildi; hiçbir şey silinmedi.'); } },
      { label: yes, danger: strict, say: ['evet sil', ...(strict ? [] : ['evet', 'tamam', 'olur']), ...say], run: async () => {
        S.busy('Yapılıyor…');
        let r; try { r = await done(); } catch (e) { S.note('Olmadı: ' + (e?.message || e)); return; }
        const text = r?.text || 'Tamam.'; S.chose(''); S.end(text);
        if (r?.undo) notify(text.replace(/[*_`]/g, '').split('\n')[0], { action: { label: 'Geri al', run: () => Promise.resolve().then(r.undo).catch((e) => toast('Geri alınamadı: ' + (e?.message || e))) } });
      } }],
    free: (t) => { if (strict && /^(?:evet|tamam|olur|he|ok|sil)$/.test(nq(t).trim())) { S.note(need); return true; } return false; } });
  return S;
}
/** Adı ya da kimliği verilen kayıt: { hit } ya da kullanıcıya gösterilecek cevap { miss }. Aynı adı taşıyan birden çok kayıt varsa yalnız açma işinde
    (first) en yenisi seçilir; silme, adlandırma ve seçimde hep sorulur: yanlış kayda dokunulmasın. */
function named(list, c, { one, have, empty, title = (x) => x.title, recent, pick, first = false }) {
  if (c.id) { const x = list.find((y) => y.id === c.id); return x ? { hit: x } : { miss: { text: `Bu ${one} artık yok.`, ok: false } }; }
  const r = pickByName(list, c.name, title), name = qt(c.name, 40), miss = (text, picks) => ({ miss: { text, ok: false, ...(picks.length ? { extra: { kind: 'picks', picks } } : {}) } });
  if (r.hit) return { hit: r.hit };
  if (r.many.length) {
    const f = (x) => flatName(title(x)), twins = r.many.every((x) => f(x) === f(r.many[0]));
    if (twins && first) return { hit: r.many.slice().sort(recent)[0] };
    return miss(twins ? `“${name}” adında ${r.many.length} ${one} var. Hangisi? Dokun.` : `“${name}” adına uyan ${r.many.length} ${one} var. Hangisi? Dokun ya da adını tam yaz.`, picksOf(r.many, pick));
  }
  /* hiçbir kayda uymayan cümle ders sorusu da olabilir ("yenilenebilir enerji kaynağını seç"): yutulmaz, dokununca modele gider */
  const ask = c.said && !c.multi ? [{ label: 'Bunu modele sor', ask: c.said, title: `“${qt(c.said, 60)}” modele soru olarak gider` }] : [];
  return miss(list.length ? `“${name}” adında bir ${one} bulamadım. ${have}` : empty, [...picksOf(list, pick), ...ask]);
}
const stampOf = (t) => `${fmtDate(t)} ${dtf('saat', t)}`;
/* iş düğmesi: { act, id, … } taşır; said sohbete yazılacak cümledir */
const doPick = (hint) => (act, extra, said) => (x) => ({ label: qt(x.title, 34), title: x.title, hint: hint(x), do: { act, id: x.id, name: x.title, ...extra }, said: said(`“${qt(x.title, 60)}”`) });
const nbHint = (n) => stampOf(n.updatedAt), srcHint = (s) => `${sources.indexOf(s) + 1}. sırada`, noteHint = (n) => `${noteOrder().indexOf(n) + 1}. not`;
const nbDo = doPick(nbHint), srcDo = doPick(srcHint), noteDo = doPick(noteHint);
const nbPick = (n) => ({ label: qt(n.title, 34), nb: n.id, title: n.title, hint: nbHint(n) });
const nbNamed = (go) => ({ one: 'not defteri', have: go ? 'Hangisi olduğuna dokun:' : 'Defterlerin burada; dokununca açılır:', empty: 'Henüz not defteri yok. Açmak için “yeni defter” yaz.', recent: (a, b) => b.updatedAt - a.updatedAt, pick: go || nbPick, first: !go });
const srcPick = (s) => ({ label: qt(s.title, 34), src: s.id, title: s.title, hint: srcHint(s) });
/* Genel sohbette kaynağa "dosya" denir (bölümün adı da Dosyalar'dır); başka defterde kullanıcı "dosya" yazdıysa cevap da öyle der. */
const SRC_SAY = { n: 'kaynak', s: 'kaynaklar', S: 'Kaynaklar', acc: 'kaynağı', of: 'kaynağını', nom: 'kaynağı', gen: 'kaynağının', Gen: 'Kaynağın', pl: 'kaynakları', loc: 'kaynakta', to: 'kaynağa', dat: 'kaynaklara', mine: 'kaynaklarım', drop: 'kaldır', dropped: 'kaldırıldı' };
const FILE_SAY = { n: 'dosya', s: 'dosyalar', S: 'Dosyalar', acc: 'dosyayı', of: 'dosyasını', nom: 'dosyası', gen: 'dosyasının', Gen: 'Dosyanın', pl: 'dosyaları', loc: 'dosyada', to: 'dosyaya', dat: 'dosyalara', mine: 'dosyalarım', drop: 'sil', dropped: 'silindi' };
const srcSay = (c) => ({ ...(nb?.general || c?.file ? FILE_SAY : SRC_SAY), here: nb?.general ? 'Burada' : 'Bu defterde' });
const srcNone = (W) => `${W.here} henüz ${W.n} yok. Eklemek için “${W.n} ekle” yaz ya da ataş düğmesine dokun.`;
const srcNamed = (go, W = srcSay()) => ({ one: W.n, have: `${nb?.general ? 'Dosyaların' : `Bu defterdeki ${W.s}`}; ${go ? 'hangisi olduğuna dokun:' : 'dokununca açılır:'}`, empty: srcNone(W), recent: (a, b) => b.addedAt - a.addedAt, pick: go || srcPick, first: !go });
/** Numarası söylenen kayıt: { hit, seen, gone }. Az önce sohbette numaralı liste gösterildiyse kullanıcı ona bakıyordur: araya silme girip sıra kaysa da
    görünen numara geçerlidir ("1. notu sil", ardından "2. notu sil"). Liste gösterilmediyse şimdiki sıra. */
function byNo(of, n, now) {
  const ids = chat.slice(-20).reverse().find((m) => m.nums?.[of])?.nums[of];
  if (!ids) return { hit: now[n - 1] || null, seen: false };
  if (n > ids.length) return { hit: ids.every((id, i) => now[i]?.id === id) ? now[n - 1] || null : null, seen: true };
  const hit = now.find((x) => x.id === ids[n - 1]) || null; return { hit, seen: true, gone: !hit };
}
const srcLast = () => sources.reduce((a, b) => (b.addedAt >= a.addedAt ? b : a)); /* en son eklenen */
/** Numarası ("2. kaynak": sohbetteki listenin, yoksa soldaki listenin sırası) ya da adı verilen kaynak: { hit } ya da { miss }. */
const srcRef = (c, opt) => {
  if (c.id || !c.n) return named(sources, c, opt);
  const r = byNo('src', c.n, sources), W = srcSay(c); if (r.hit) return r;
  return { miss: { text: r.gone ? `Listedeki ${c.n}. ${W.n} artık yok. Güncel numaralar için “${W.mine}” yaz.` : sources.length ? `${c.n}. ${W.n} yok; ${W.here.toLocaleLowerCase('tr')} ${sources.length} ${W.n} var.` : opt.empty, ok: false } };
};
/* Sohbetler: açık sohbet de adaylar arasındadır; kimliği '' olduğundan düğmesi "cur" taşır. Adıyla silinmek istenen sohbet açık olansa o silinir,
   adı ona benzeyen eski bir sohbet değil. */
const chatHint = (x) => (x.id ? stampOf(x.at) : 'açık olan');
const chatDo = (act, extra, said) => (x) => ({ label: qt(x.title, 34), title: x.title, hint: chatHint(x), do: { act, ...(x.id ? { id: x.id } : { cur: true }), name: x.title, at: x.at, ...(x.mid ? { mid: x.mid } : {}), ...extra }, said: said(`“${qt(x.title, 60)}”`) });
const chatPick = chatDo('chatOpen', {}, (x) => `${x} sohbetini aç`);
const chatNamed = (go) => ({ one: 'sohbet', have: go ? 'Hangisi olduğuna dokun:' : 'Sohbetlerin burada; dokununca açılır:', empty: 'Henüz eski sohbetin yok.', recent: (a, b) => b.at - a.at, pick: go || chatPick, first: !go });
/** Dönen: { hit } (açık sohbetse kimliği '') ya da { miss }. */
async function chatRef(c, go) {
  const cur = openChat(), h = await loadHist(nb.id); if (c.cur) return { hit: cur };
  if (c.id) { const x = h.find((y) => y.id === c.id) || h.find((y) => y.title === c.name && y.at === c.at); return x ? { hit: x } : { miss: { text: 'Bu sohbet artık listede yok (açılmış ya da silinmiş olabilir).', ok: false } }; }
  return named([...(cur.n ? [cur] : []), ...h], c, chatNamed(go));
}
/* "Yapılacaklar" notu listenin aynasıdır (her değişiklikte yenilenir): numaralamaya, "son not"a ve silmeye girmez */
const noteOrder = () => notes.filter((n) => !n.todo).sort((a, b) => a.addedAt - b.addedAt);
const notePick = (n) => ({ label: qt(n.title, 34), note: n.id, title: n.title, hint: noteHint(n) });
const noteNamed = (go) => ({ one: 'not', have: go ? 'Bu defterdeki notlar; hangisi olduğuna dokun:' : 'Bu defterdeki notlar; dokununca açılır:', empty: 'Bu defterde henüz not yok. Eklemek için “not al: …” yaz.', recent: (a, b) => b.addedAt - a.addedAt, pick: go || notePick, first: !go });
/** Numaralı not listesi (numaralar eskiden yeniye; en çok son 30 not görünür). nums: numaraların o anki sahipleri. */
function noteListMsg(head, tail, pick = notePick) {
  const L = noteOrder(), from = Math.max(0, L.length - 30);
  return { text: `${head}${from ? ' · son 30' : ''}:\n${L.slice(from).map((n, i) => `${from + i + 1}. ${qt(n.title, 70)}`).join('\n')}\n\n${tail}`,
    extra: { kind: 'picks', picks: picksOf(L.slice(from).reverse(), pick), nums: { note: L.map((n) => n.id) } } };
}
/** "… kaynağını göster" kalıbına uyan ama adı hiçbir kayda uymayan cümle komut değildir: "bu bilginin kaynağını göster" modele sorudur. */
function appPass(c) {
  if (!c || !nb || !c.name || c.id) return false;
  const list = c.act === 'srcOpen' ? sources : c.act === 'noteOpen' ? notes : null; if (!list) return false;
  if (c.file && list.length && hasExt(c.name)) return false; /* "ders.pdf dosyasını aç": belli bir dosya aranıyor, listede yoksa söylenir */
  const r = pickByName(list, c.name, (x) => x.title); return !r.hit && !r.many.length;
}
async function dropNb(n) {
  for (const x of (await DB.all('sources')).filter((x) => x.nbId === n.id)) await DB.del('sources', x.id);
  for (const x of (await DB.all('notes')).filter((x) => x.nbId === n.id)) await DB.del('notes', x.id);
  for (const x of (await DB.all('outputs')).filter((x) => x.nbId === n.id)) await DB.del('outputs', x.id);
  await DB.del('notebooks', n.id); await DB.set('chat:' + n.id, []); await DB.set(histKey(n.id), []); notebooks = notebooks.filter((x) => x.id !== n.id);
  try { localStorage.removeItem(draftKey(n.id)); } catch { /* depolama kapalı */ }
  if (nb && nb.id === n.id) goHome(); else if (!nb) renderHome();
}
const ZOOMS = [[0.9, 'Küçük'], [1, 'Normal'], [1.1, 'Büyük'], [1.2, 'Çok büyük']];
const zoomNow = () => { try { const v = JSON.parse(localStorage.getItem('class-zoom')); return ZOOMS.some(([z]) => z === v) ? v : 1; } catch { return 1; } };
const themeShown = () => document.documentElement.getAttribute('data-theme') || (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
async function appOp(c, { voice = false } = {}) {
  const tell = (text, o = {}) => ({ text, ...o });
  const hush = (text, o = {}) => ({ text, quiet: true, ...o }); /* yalnız bildirim; sesli sohbette söylenir */
  const picks = (list) => ({ extra: { kind: 'picks', picks: list.slice(0, 24) } });
  const W = srcSay(c), as = c.file ? { file: true } : {};
  const needNb = (what) => tell(`${what} için önce bir not defteri aç.`, { ok: false });
  switch (c.act) {
    /* ----- defter ----- */
    case 'nbList': {
      const list = notebooks.filter((n) => (c.pinned ? n.pinned : true)).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
      if (!nb) { /* ana sayfa: liste zaten ekranda */
        const want = c.pinned ? 'pinned' : 'all'; if (home.filter !== want) { home.filter = want; home.more = false; renderHome(); }
        return hush(list.length ? `${list.length} ${c.pinned ? 'sabitlenen ' : ''}not defterin var.` : c.pinned ? 'Sabitlenen defter yok.' : 'Henüz not defteri yok.');
      }
      if (!list.length) return tell(c.pinned ? 'Sabitlenen defter yok. Sabitlemek için “defteri sabitle” yaz.' : 'Henüz not defteri yok.');
      return tell(`**${c.pinned ? 'Sabitlenen defterler' : 'Not defterlerin'}** (${list.length}): ${nameList(list)}. Dokununca açılır; “… defterini aç” da yazabilirsin.`, picks(list.map(nbPick)));
    }
    case 'nbOpen': {
      if (busy) return tell('Yanıt sürüyor; önce Durdur’a bas.', { ok: false });
      let n;
      if (c.general) n = await generalNb();
      else if (c.recent) { n = ownNbs().find((x) => x.id !== nb?.id); if (!n) return tell(ownNbs().length ? 'Başka not defterin yok.' : 'Henüz not defterin yok. Açmak için “yeni defter” yaz.', { ok: false }); }
      else {
        const r = named(notebooks, c, nbNamed());
        if (r.miss) { /* o adda defter yoksa açmayı da önerir */
          const t = qt(c.name || '', 60), T = t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);
          if (t && !pickByName(notebooks, c.name, (x) => x.title).many.length) (r.miss.extra ??= { kind: 'picks', picks: [] }).picks.unshift({ label: `Yeni defter: ${qt(T, 24)}`, title: `“${T}” adında yeni defter aç`, do: { act: 'nbCreate', name: T }, said: `“${T}” adında defter oluştur` });
          return r.miss;
        }
        n = r.hit;
      }
      if (nb?.id === n.id) return hush(`“${n.title}” zaten açık.`);
      const from = nb?.id || '';
      await openNb(n.id);
      const ok = nb?.id === n.id;
      return hush(ok ? `“${n.title}” defteri açıldı.` : 'Defter açılamadı.', { ok, undo: ok ? () => (from && notebooks.some((x) => x.id === from) ? openNb(from) : goHome()) : null });
    }
    case 'nbCreate': {
      if (busy) return tell('Yanıt sürüyor; önce Durdur’a bas.', { ok: false });
      const name = c.name.replace(/\s+/g, ' ').trim().slice(0, 120);
      const same = notebooks.find((x) => flatName(x.title) === flatName(name));
      if (same) { if (nb?.id !== same.id) await openNb(same.id); return hush(`“${same.title}” adında bir defter zaten vardı; onu açtım.`, { ok: nb?.id === same.id }); }
      await createNb({ title: name, quiet: true });
      const made = nb, ok = !!made && made.title === name;
      return hush(ok ? `“${name}” defteri oluşturuldu.` : 'Defter oluşturulamadı.', { ok, undo: ok ? async () => {
        if (!notebooks.some((x) => x.id === made.id)) return; /* zaten silinmiş */
        stay(made.id);
        /* boş defter geri alınır; kaynak, not, çıktı, sohbet ya da Konular’a taşınmış eski sohbet varsa asla silinmez */
        if (sources.length || notes.length || outputs.length || chat.some((m) => !m.cmd && m.via !== 'Jarvis') || (await loadHist(made.id)).length) throw new Error('defterde artık içerik var; silmek için “defteri sil” yaz');
        await dropNb(nb);
      } : null });
    }
    case 'nbRename': {
      let n = nb;
      if (c.id || c.name) { const r = named(notebooks, c, nbNamed(nbDo('nbRename', { to: c.to }, (x) => (c.to ? `${x} defterinin adını “${qt(c.to, 40)}” yap` : `${x} defterinin adını değiştir`)))); if (r.miss) return r.miss; n = r.hit; }
      if (!n) return tell('Hangi defter? Defteri aç ya da adıyla yaz: “Fizik defterinin adını Fizik 2 yap”.', { ok: false });
      const put = async (t) => { if (!notebooks.includes(n)) throw new Error('defter silinmiş'); n.title = t; await DB.put('notebooks', n); if (nb?.id === n.id) { $('#nbTitle').value = t; ustRenk(); document.title = `${t} — CLASS`; } else if (!nb) renderHome(); };
      if (!c.to) {
        if (nb?.id !== n.id) return tell('Yeni adı da yaz: “defterin adını … yap”.', { ok: false });
        const i = $('#nbTitle'); i?.focus(); i?.select?.();
        return hush('Başlık kutusu seçili: yeni adı yaz ve Enter’a bas. Sohbetten de olur: “defterin adını … yap”.');
      }
      const prev = n.title, to = c.to.replace(/\s+/g, ' ').trim().slice(0, 120);
      if (to === prev) return hush('Defterin adı zaten bu.');
      await put(to);
      return tell(`Defterin adı **${to}** oldu (eskisi: “${qt(prev, 50)}”).`, { ok: n.title === to, undo: () => put(prev) });
    }
    case 'nbPin': {
      let n = nb;
      if (c.id || c.name) { const r = named(notebooks, c, nbNamed(nbDo('nbPin', { on: !!c.on }, (x) => (c.on ? `${x} defterini sabitle` : `${x} defterinin sabitlemesini kaldır`)))); if (r.miss) return r.miss; n = r.hit; }
      if (!n) return tell('Hangi defter? Defteri aç ya da adıyla yaz: “Fizik defterini sabitle”.', { ok: false });
      if (!!n.pinned === !!c.on) return hush(c.on ? `“${n.title}” zaten sabitli.` : `“${n.title}” zaten sabitli değil.`);
      const put = async (v) => { if (!notebooks.includes(n)) throw new Error('defter silinmiş'); n.pinned = v; await DB.put('notebooks', n); if (!nb) renderHome(); };
      await put(!!c.on);
      return tell(c.on ? `“${n.title}” ana sayfada en üste sabitlendi.` : `“${n.title}” artık sabitli değil.`, { undo: () => put(!c.on) });
    }
    case 'nbDelete': {
      let n = nb;
      if (c.id || c.name) { const r = named(notebooks, c, nbNamed(nbDo('nbDelete', {}, (x) => `${x} defterini sil`))); if (r.miss) return r.miss; n = r.hit; }
      if (!n) return tell('Hangi defter? Adıyla yaz: “… defterini sil”.', { ok: false });
      if (busy) return tell('İşlem sürüyor; önce Durdur’a bas.', { ok: false });
      if (!(await cardRoom())) return hush('Sohbet açılamadı; yeniden dene.', { ok: false }); /* onay kartı sohbettedir */
      const all = await Promise.all([DB.all('sources'), DB.all('notes'), loadHist(n.id)]);
      const ns = all[0].filter((x) => x.nbId === n.id).length, nn = all[1].filter((x) => x.nbId === n.id).length;
      const twin = notebooks.some((x) => x !== n && flatName(x.title) === flatName(n.title)) ? ` Aynı adlı başka defter de var; bu, son ${stampOf(n.updatedAt)} tarihinde kullanılan.` : '';
      const what = [ns ? `${ns} kaynağı` : '', nn ? `${nn} notu` : '', all[2].length ? `${all[2].length} eski sohbeti` : '', 'sohbeti'].filter(Boolean).join(', ');
      sureCard({ title: `“${qt(n.title, 50)}” not defteri silinsin mi?`, who: `Defter ${what} ile birlikte bu cihazdan silinir. Geri alınamaz.${twin} Saklamak istersen önce “yedek al” yaz.`,
        yes: 'Evet, defteri sil', strict: true, said: c.multi ? '' : c.said,
        done: async () => { if (busy) throw new Error('işlem sürüyor; önce Durdur’a bas'); if (!notebooks.includes(n)) return { text: 'Defter zaten silinmiş.' }; const t = n.title; await dropNb(n); toast(`“${t}” defteri silindi.`); return { text: `“${t}” defteri silindi.` }; } });
      return hush(voice ? `“${n.title}” defteri silinsin mi? Silmek için “evet defteri sil” de; vazgeçmek için “vazgeç”.` : '');
    }
    case 'nbSort': {
      home.sort = c.by; if (!nb) renderHome();
      return hush(`Defterler ${c.by === 'name' ? 'ada göre' : c.by === 'created' ? 'oluşturulma tarihine göre' : 'son kullanılana göre'} sıralanıyor${nb ? ' (ana sayfada görürsün)' : ''}.`);
    }
    /* ----- kaynak ----- */
    case 'srcAdd': {
      if (!nb) return needNb('Kaynak eklemek');
      if (c.text) openText(false); else { const d = $('#srcDlg'); if (!d.open) d.showModal(); }
      return hush(c.text ? 'Metin yapıştırma penceresi açıldı.' : 'Kaynak ekleme penceresi açıldı. Sohbetten de olur: “kaynak ekle: …metin…” ya da bir adres yapıştır.');
    }
    case 'srcAddText': {
      if (!nb) return needNb('Kaynak eklemek');
      const lines = c.text.split('\n').map((x) => x.trim()).filter(Boolean);
      const title = lines.length > 1 && lines[0].length <= 80 ? lines[0].replace(/^#+\s*/, '') : qt(lines[0].split(/\s+/).slice(0, 7).join(' '), 60);
      const kept = nb.id, s = await addSource(title || 'Yapıştırılan metin', c.text, 'Metin');
      if (!s) return tell('Metin kaynak olarak eklenemedi.', { ok: false });
      return tell(`**${s.title}** kaynak olarak eklendi (${c.text.length.toLocaleString('tr-TR')} karakter). Artık bu metne göre soru sorabilirsin.`, { ok: sources.includes(s),
        undo: async () => { stay(kept); await DB.del('sources', s.id); sources = sources.filter((x) => x.id !== s.id); renderSources(); touchNb(); } });
    }
    case 'srcBib': { if (!nb) return needNb('Kaynakça'); if (!sources.length) return tell('Bu defterde henüz kaynak yok; kaynakça boş olur.', { ok: false }); srcEd.openBib(); return hush('Kaynakça açıldı.'); }
    case 'srcList': {
      if (!nb) return needNb('Kaynakları görmek');
      if (!sources.length) return tell(srcNone(W));
      const on = sources.filter(srcOn).length;
      const rows = sources.slice(0, 40).map((s, i) => `${i + 1}. ${qt(s.title, 70)}${srcOn(s) ? '' : ' _(kapalı)_'}`);
      return tell(`**${W.S}** (${sources.length}; ${on === sources.length ? 'hepsi seçili' : `${on} tanesi seçili`}):\n${rows.join('\n')}${sources.length > 40 ? `\n\n… ve ${sources.length - 40} ${W.n} daha${nb.general ? '' : ' (tamamı soldaki listede)'}.` : ''}\n\nDokununca açılır. “${sources.length > 1 ? 2 : 1}. ${W.acc} ${W.drop}”, “yalnız 1. ${W.acc} kullan” yazabilirsin.`, { extra: { kind: 'picks', picks: picksOf(sources, srcPick), nums: { src: sources.map((s) => s.id) } } });
    }
    case 'srcAll': case 'srcOnly': case 'srcToggle': {
      if (!nb) return needNb('Kaynak seçmek');
      if (!sources.length && !c.name) return tell(`${W.here} henüz ${W.n} yok.`, { ok: false });
      const kept = nb.id, prev = new Map(sources.map((s) => [s.id, srcOn(s)])); /* kimlikle: defter kapatılıp açılınca kaynak nesneleri yenilenir */
      const undo = async () => { stay(kept); for (const s of sources) if (prev.has(s.id) && srcOn(s) !== prev.get(s.id)) { s.enabled = prev.get(s.id); await saveSrc(s); } renderSources(); };
      if (c.act === 'srcAll') {
        await setEnabled(sources, !!c.on);
        return tell(c.on ? `Tüm ${W.s} seçildi (${sources.length}).` : `${W.S} kapatıldı: sohbet şimdilik ${W.dat} bakmaz (silinmedi). Geri açmak için “tüm ${W.pl} seç” yaz.`, { ok: sources.every((s) => srcOn(s) === !!c.on), undo });
      }
      const r = srcRef(c, srcNamed(c.act === 'srcOnly' ? srcDo('srcOnly', as, (x) => `yalnız ${x} ${W.of} kullan`) : srcDo('srcToggle', { on: !!c.on, ...as }, (x) => `${x} ${W.of} ${c.on ? 'seç' : 'kapat'}`), W)); if (r.miss) return r.miss;
      const s = r.hit;
      if (c.act === 'srcOnly') {
        await onlySource(s);
        return tell(`Artık yalnız **${s.title}** kullanılıyor${sources.length > 1 ? ` (diğer ${sources.length - 1} ${W.n} kapalı)` : ''}. Hepsini açmak için “tüm ${W.pl} seç” yaz.`, { ok: srcOn(s) && sources.every((x) => x === s || !srcOn(x)), undo });
      }
      if (srcOn(s) === !!c.on) return hush(c.on ? `“${s.title}” zaten seçili.` : `“${s.title}” zaten kapalı.`);
      await setEnabled([s], !!c.on);
      return tell(c.on ? `**${s.title}** seçildi; sohbet bu ${W.to} da bakar.` : `**${s.title}** kapatıldı; sohbet bu ${W.to} bakmaz (silinmedi).`, { ok: srcOn(s) === !!c.on, undo });
    }
    case 'srcRename': {
      if (!nb) return needNb('Kaynak adlandırmak');
      const go = srcDo('srcRename', { to: c.to, ...as }, (x) => `${x} ${W.gen} adını “${qt(c.to, 40)}” yap`);
      if (!c.name && !c.id && sources.length !== 1) return sources.length ? tell(`Hangi ${W.Gen.toLocaleLowerCase('tr')} adını “${qt(c.to, 40)}” yapayım? Dokun.`, { ok: false, extra: { kind: 'picks', picks: picksOf(sources, go) } }) : tell(srcNone(W), { ok: false });
      const r = !c.name && !c.id ? { hit: sources[0] } : named(sources, c, srcNamed(go, W)); if (r.miss) return r.miss;
      const s = r.hit, prev = s.title, to = c.to.replace(/\s+/g, ' ').trim().slice(0, 500), kept = nb.id;
      if (to === prev) return hush(`${W.Gen} adı zaten bu.`);
      const put = async (t) => { stay(kept); const cur = sources.find((x) => x.id === s.id); if (!cur) throw new Error(`${W.n} kaldırılmış`); await updateSource({ ...cur, title: t }); };
      try { await put(to); } catch (e) { return tell(`Ad değiştirilemedi: ${e?.message || e}`, { ok: false }); }
      return tell(`${W.Gen} adı **${to}** oldu (eskisi: “${qt(prev, 50)}”).`, { undo: () => put(prev) });
    }
    case 'srcSearch': {
      if (!nb) return needNb('Kaynaklarda aramak');
      if (!sources.length) return tell(`${W.here} henüz ${W.n} yok.`, { ok: false });
      const hits = sources.map((s) => ({ s, n: countHits(`${s.title}\n${s.text || ''}`, c.q) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
      if (!hits.length) return tell(`**“${qt(c.q, 40)}”** ${nb.general || c.file ? `${sources.length} dosyanın hiçbirinde` : `bu defterin ${sources.length} kaynağında`} geçmiyor. Konuyu sormak için düz yaz: “${qt(c.q, 30)} nedir?”`);
      const rows = hits.slice(0, 8).map((x, i) => `${i + 1}. **${qt(x.s.title, 50)}** · ${x.n} kez${snippetOf(x.s.text || '', c.q) ? ` — _${snippetOf(x.s.text || '', c.q).replace(/[*_`]/g, '')}_` : ''}`);
      return tell(`**“${qt(c.q, 40)}”** ${hits.length} ${W.loc} geçiyor:\n${rows.join('\n')}${hits.length > 8 ? `\n… ve ${hits.length - 8} ${W.n} daha.` : ''}\n\nDokununca ${W.n} açılır. Konuyu sormak için düz yaz: “${qt(c.q, 30)} nedir?”`, { extra: { kind: 'picks', picks: picksOf(hits.map((x) => x.s), srcPick) } });
    }
    case 'srcDel': {
      if (!nb) return needNb('Kaynak kaldırmak');
      if (!sources.length && (nb.general || !c.name)) return tell(nb.general ? 'Burada silinecek dosya yok.' : `Bu defterde kaldırılacak ${W.n} yok.`, { ok: false });
      const go = srcDo('srcDel', as, (x) => `${x} ${W.of} ${W.drop}`);
      if (!c.name && !c.n && !c.id && !c.last) return tell(`Hangi ${W.acc} ${W.drop === 'sil' ? 'sileyim' : 'kaldırayım'}? Dokun ya da “… ${W.of} ${W.drop}” yaz.`, { ok: false, extra: { kind: 'picks', picks: picksOf(sources, go) } });
      const r = c.last ? { hit: srcLast() } : srcRef(c, srcNamed(go, W)); if (r.miss) return r.miss;
      const s = r.hit, at = sources.indexOf(s), kept = nb.id;
      try { await DB.del('sources', s.id); } catch (e) { return tell(`“${s.title}” ${W.drop === 'sil' ? 'silinemedi' : 'kaldırılamadı'}: ${dbErr(e)}`, { ok: false }); }
      sources = sources.filter((x) => x !== s); renderSources(); touchNb();
      return tell(`**${s.title}** ${W.nom} ${W.dropped}. Geri getirmek için “geri al” yaz.`, { ok: !sources.includes(s),
        undo: async () => { stay(kept); if (sources.some((x) => x.id === s.id)) return; await saveSrc(s); sources.splice(Math.min(at, sources.length), 0, s); renderSources(); touchNb(); } });
    }
    case 'srcOpen': {
      if (!nb) return needNb('Kaynak açmak');
      if (!c.name && !c.n && !c.id && !c.last && sources.length !== 1) return tell(sources.length ? `Hangi ${W.acc} açayım? Dokun.` : srcNone(W), { ok: false, ...(sources.length ? { extra: { kind: 'picks', picks: picksOf(sources, srcPick) } } : {}) });
      if (!sources.length && !c.name) return tell(srcNone(W), { ok: false });
      const r = c.last || (!c.name && !c.n && !c.id) ? { hit: srcLast() } : srcRef(c, srcNamed(null, W)); if (r.miss) return r.miss;
      openSource(r.hit); return hush(`“${r.hit.title}” açıldı.`);
    }
    /* ----- not ----- */
    case 'noteList': {
      if (!nb) return needNb('Notları görmek');
      const L = noteOrder(), todo = notes.some((n) => n.todo) ? ' Yapılacaklar listesi için “yapılacaklar” yaz.' : '';
      if (!L.length) return tell(`Bu defterde henüz not yok. Eklemek için “not al: …” yaz ya da bir cevabın altındaki “Nota kaydet”e dokun.${todo}`);
      const m = noteListMsg(`**Notlar** (${L.length})`, `Dokununca açılır. “2. notu sil”, “son notu aç”, “notları indir” yazabilirsin.${todo}`);
      return tell(m.text, { extra: m.extra });
    }
    case 'noteNew': { if (!nb) return needNb('Not almak'); openText(true); return hush('Not penceresi açıldı. Sohbetten de olur: “not al: …”.'); }
    case 'noteExport': {
      if (!nb) return needNb('Notları indirmek');
      if (!notes.length) return tell('İndirilecek not yok.', { ok: false });
      /* dosyada "Yapılacaklar" notu da vardır; sayı söylenirken ayrı anılır */
      const n = noteOrder().length, what = [n ? `${n} not` : '', notes.length > n ? 'yapılacaklar listesi' : ''].filter(Boolean).join(' ve ');
      $('#expNotes').click(); return hush(`Notlar indirildi: defter-notlar.md (${what}).`);
    }
    case 'noteDel': case 'noteOpen': {
      if (!nb) return needNb('Notlar');
      const L = noteOrder(), del = c.act === 'noteDel', go = del ? noteDo('noteDel', {}, (x) => `${x} notunu sil`) : null;
      let n = null;
      if (c.id || c.name) { const r = named(del ? L : notes, c, noteNamed(go)); if (r.miss) return r.miss; n = r.hit; }
      else if (!L.length) return tell('Bu defterde henüz not yok.', { ok: false });
      else if (c.last) n = L[L.length - 1];
      else if (c.n) {
        const r = byNo('note', c.n, L); n = r.hit;
        if (r.gone) return tell(`Listedeki ${c.n}. not artık yok. Güncel numaralar için “notlarım” yaz.`, { ok: false });
        if (!n) return tell(`${c.n}. not yok; bu defterde ${L.length} not var.`, { ok: false });
        /* not numaraları yalnız sohbetteki listede yazar (sağdaki panel numarasızdır ve ters sıralıdır): liste görülmeden numarayla silinmez */
        if (del && !r.seen && L.length > 1) { const m = noteListMsg('Hangi not? Numaralar şöyle', `Henüz bir şey silinmedi. Dokun ya da “${c.n}. notu sil” yaz.`, go); return tell(m.text, { ok: false, extra: m.extra }); }
      } else { const m = noteListMsg('Hangi notu sileyim', 'Dokun ya da “son notu sil”, “2. notu sil” yaz.', go); return tell(m.text, { ok: false, extra: m.extra }); }
      if (!del) { openNote(n); return hush(`“${qt(n.title, 50)}” açıldı.`); }
      const at = notes.indexOf(n), kept = nb.id;
      await delNote(n);
      return tell(`Not silindi: **${qt(n.title, 70)}**. Geri getirmek için “geri al” yaz.`, { ok: !notes.includes(n),
        undo: async () => { stay(kept); if (notes.some((x) => x.id === n.id)) return; await DB.put('notes', n); notes.splice(Math.min(at, notes.length), 0, n); renderNotes(); } });
    }
    case 'modelInfo': {
      const { state, label } = modelNow, name = plainModel(label), change = { label: 'Modeli değiştir', say: 'modeli değiştir', title: 'Modelleri göster' };
      if (state === 'busy') return tell(`Model hazırlanıyor: ${label}`);
      if (!name || name === 'Model yüklenmedi') return tell('Henüz bir model seçilmedi. Seçince sorularını o cevaplar.', { extra: { kind: 'picks', picks: [{ ...change, label: 'Model seç' }] } });
      if (engine.kind === 'none') return tell(`${name}.`, { extra: { kind: 'picks', picks: [change] } }); /* bellekten boşaltıldı, yazınca yeniden açılır */
      return tell(engine.kind === 'demo' ? 'Şu an **Demo** kipi açık: gerçek bir model değil, yalnız deneme cevabı yazar.' : `Şu an **${qt(name, 80)}** ile konuşuyorsun.`, { extra: { kind: 'picks', picks: [change] } });
    }
    /* ----- sohbetler -----
       Başarılı iş yalnız bildirimle söylenir (hush): sohbete yazılsaydı yeni açılan ya da silinen sohbetin yerine "bu sohbeti sil" adlı yeni bir sohbet doğardı. */
    case 'chatList': {
      if (!nb) return needNb('Sohbetleri görmek');
      const h = await loadHist(nb.id);
      if (!nb.general) { const t = topicsMsg(h); return tell(t.text, { extra: { kind: 'topics', topics: t.topics, via: 'Konular' } }); }
      window.defterGen?.show({ focus: false });
      return hush(!h.length ? 'Henüz eski sohbetin yok; “yeni sohbet” yazınca bu sohbet listeye geçer.' : `${h.length} eski sohbetin var${voice ? `: ${nameList(h, 4)}` : '; dokununca açılır'}.`);
    }
    case 'chatOpen': {
      if (!nb) return needNb('Sohbet açmak');
      if (busy) return tell('Yanıt sürüyor; önce Durdur’a bas.', { ok: false });
      const kept = nb.id, was = openChat(); let it;
      if (c.recent) { it = (await loadHist(nb.id))[0]; if (!it) return tell('Dönülecek başka sohbet yok.', { ok: false }); }
      else {
        const r = await chatRef(c); it = r.hit;
        if (r.miss) { if (c.make && !r.miss.extra?.picks.some((p) => p.do && flatName(p.title).includes(flatName(c.name)))) return appOp({ act: 'chatNew', name: c.name }, { voice }); return r.miss; }
      }
      if (!it.id) { if (c.mid) await goChat({ mid: c.mid }); return hush(c.mid ? '' : `“${qt(it.title || 'Bu sohbet', 50)}” zaten açık.`); }
      if (!(await goChat({ id: it.id, title: it.title, at: it.at, mid: c.mid }))) return hush('Sohbet açılamadı.', { ok: false });
      const back = was.n ? (await loadHist(kept))[0] : null; /* az önce açık olan sohbet listenin başına geçti */
      return hush(`“${qt(it.title, 50)}” sohbeti açıldı.`, { undo: async () => {
        stay(kept); if (busy) throw Object.assign(new Error('yanıt sürüyor; bitince yeniden yaz'), { later: true });
        if (!was.n) return newChat(); if (!back || !(await openTopic(back))) throw new Error('önceki sohbet artık listede yok');
      } });
    }
    case 'chatNew': {
      if (!nb) return needNb('Yeni sohbet');
      if (busy) return tell('Yanıt sürüyor; önce Durdur’a bas.', { ok: false });
      const kept = nb.id, was = openChat(), name = cleanName(c.name); let note = '';
      if (was.n) { const r = await emptyChat(); if (!r) return tell('Yeni sohbet açılamadı; yeniden dene.', { ok: false }); note = r.note; }
      const back = was.n ? (await loadHist(kept))[0] : null, prev = was.n ? '' : chatNm;
      await renameChat('', name); setTab('chat');
      return hush(`“${name}” sohbeti açıldı; yazmaya başla.${note ? ' ' + note : ''}`, { ok: chatNm === name && !openChat().n, undo: async () => {
        stay(kept); if (busy) throw Object.assign(new Error('yanıt sürüyor; bitince yeniden yaz'), { later: true });
        if (openChat().n) throw new Error('yeni sohbette artık mesaj var; önceki sohbete listeden dönebilirsin');
        chatNm = prev; namePut(kept, prev); if (back) await openTopic(back, { drop: true }); else { await persistChat(); genTell(); }
      } });
    }
    case 'chatRename': {
      if (!nb) return needNb('Sohbete ad vermek');
      if (!c.to) {
        if (c.name) return tell(`Yeni adı da yaz: “${qt(c.name, 40)} sohbetinin adını … yap”.`, { ok: false });
        if (voice || !nb.general || !window.defterGen?.rename) return tell('Yeni adı da yaz: “bu sohbetin adını … yap”.', { ok: false });
        setTimeout(() => window.defterGen.rename(), 0); /* gönderme bitsin; ad kutusu odağı kaybedince kapanır */
        return hush('Yeni adı yukarıya yaz, Enter’a bas.');
      }
      const go = chatDo('chatRename', { to: c.to }, (x) => `${x} sohbetinin adını “${qt(c.to, 40)}” yap`);
      const r = c.name || c.id || c.cur ? await chatRef(c, go) : { hit: openChat() }; if (r.miss) return r.miss;
      const to = cleanName(c.to), prev = r.hit.title; if (to === prev) return hush('Sohbetin adı zaten bu.');
      const undo = await renameChat(r.hit.id, to);
      return hush(`Sohbetin adı “${to}” oldu.`, { ok: !!undo, undo });
    }
    case 'chatDel': {
      if (!nb) return needNb('Sohbet silmek');
      if (busy) return tell('Yanıt sürüyor; önce Durdur’a bas.', { ok: false });
      const go = chatDo('chatDel', {}, (x) => `${x} sohbetini sil`);
      if (c.pick) {
        const cur = openChat(), all = [...(cur.n ? [cur] : []), ...(await loadHist(nb.id))]; if (!all.length) return tell('Silinecek sohbet yok.', { ok: false });
        return tell('Hangi sohbeti sileyim? Henüz bir şey silinmedi. Dokun ya da “… sohbetini sil” yaz.', { ok: false, extra: { kind: 'picks', picks: picksOf(all, go) } });
      }
      const r = await chatRef(c, go); if (r.miss) return r.miss;
      /* kimliği olmayan yalnız açık sohbettir; boş kimlikle başka yoldan gelinmez */
      if (!r.hit.id && !r.hit.n) return hush('Bu sohbet zaten boş.');
      const put = await dropChat(r.hit.id, { cmd: true }); if (!put) return tell('Sohbet silinemedi; yeniden dene.', { ok: false });
      return hush(voice ? `“${qt(put.title, 40)}” sohbeti silindi. Geri getirmek için “geri al” de.` : '', { undo: put }); /* yazıda bildirim dropChat'ten gelir */
    }
    case 'chatFind': {
      if (!nb) return needNb('Sohbetlerde aramak');
      if (!c.q) { if (nb.general) { window.defterGen?.search(''); return hush('Aranacak sözü yaz.'); } return tell('Ne arayayım? “sohbetlerde … ara” yaz.', { ok: false }); }
      const hits = await searchChats(c.q), none = `“${qt(c.q, 40)}” hiçbir sohbette geçmiyor.`;
      if (c.go && hits.length === 1) return appOp({ act: 'chatOpen', ...(hits[0].id ? { id: hits[0].id } : { cur: true }), name: hits[0].title, at: hits[0].at, mid: hits[0].mid }, { voice });
      if (nb.general) { window.defterGen?.search(c.q); return hush(hits.length ? `“${qt(c.q, 40)}” ${hits.length} sohbette geçiyor${voice ? `: ${nameList(hits, 4)}` : '; dokununca açılır'}.` : none); }
      if (!hits.length) return tell(none);
      return tell(`**“${qt(c.q, 40)}”** ${hits.length} sohbette geçiyor. Dokununca o yer açılır:\n${hits.slice(0, 8).map((x, i) => `${i + 1}. **${qt(x.title, 50)}**${x.snip ? ` — _${x.snip.replace(/[*_`]/g, '')}_` : ''}`).join('\n')}`, { extra: { kind: 'picks', picks: picksOf(hits, chatPick) } });
    }
    case 'chatExport': {
      if (!nb) return needNb('Sohbeti indirmek');
      if (c.name || c.id) {
        const r = await chatRef(c, chatDo('chatExport', {}, (x) => `${x} sohbetini indir`)); if (r.miss) return r.miss;
        const f = await saveChatMd(r.hit.id); return hush(f ? `Sohbet indirildi: ${f}` : 'Bu sohbet boş; indirilecek bir şey yok.', { ok: !!f });
      }
      const n = chat.filter((m) => !m.card && m.text).length; if (!n) return tell('Bu sohbette indirilecek mesaj yok.', { ok: false });
      if (nb.general && !c.fmt) { const f = await saveChatMd(); return hush(`Sohbet indirildi: ${f} (${n} mesaj).`, { ok: !!f }); }
      $('#expChat').click();
      return c.fmt ? tell(`Sohbet düz yazı (.md) olarak indirildi: defter-sohbet.md. ${c.fmt.toUpperCase()} biçimi henüz yok; dosyayı açıp “Yazdır → PDF olarak kaydet” ile PDF yapabilirsin.`) : hush(`Sohbet indirildi: defter-sohbet.md (${n} mesaj).`);
    }
    case 'chatSearch': {
      if (!nb) return needNb('Sohbette aramak');
      const inp = $('#chSearch'); if (!inp) return tell('Arama kutusu bulunamadı.', { ok: false });
      if (c.ask) { setTimeout(openChatSearch, 0); return hush('Aranacak sözü yaz.'); }
      inp.value = c.q || ''; inp.dispatchEvent(new Event('input'));
      if (!c.q) return hush('Sohbet araması kapatıldı.');
      const n = [...$('#msgs').children].filter((x) => x.classList.contains('msg') && !x.hidden).length;
      if (!n) { inp.value = ''; inp.dispatchEvent(new Event('input')); return hush(`“${qt(c.q, 40)}” bu sohbetin hiçbir mesajında geçmiyor.`, { ok: false }); }
      return hush(`“${qt(c.q, 40)}” geçen ${n} mesaj gösteriliyor. Kapatmak için “aramayı kapat” yaz.`);
    }
    case 'pane': { if (!nb) return needNb('Bunu görmek'); setTab('chat'); setPane(c.pane); return hush(c.pane === 'act' ? 'Son Aktiviteler açıldı.' : 'Tartışma Konuları açıldı.'); }
    case 'pins': {
      if (!nb) return needNb('Sabitlenenleri görmek');
      const L = chat.filter((m) => m.pin && m.text);
      if (!L.length) return tell('Sabitlenmiş mesaj yok. Sabitlemek için “son mesajı sabitle” yaz ya da mesajın ⋯ menüsünden “Sabitle”ye dokun.');
      return tell(`**Sabitlenen mesajlar** (${L.length}):\n${L.slice(-20).map((m, i) => `${i + 1}. ${m.role === 'user' ? 'Sen' : m.via || 'Class'}: ${qt(String(m.text).replace(/[*_`#>]/g, ''), 140)}`).join('\n')}`);
    }
    case 'pinLast': {
      if (!nb) return needNb('Mesaj sabitlemek');
      const m = [...chat].reverse().find((x) => x.text && !x.card && !x.live && !x.cmd && !planIds.has(x.id) && !(x.via === 'Jarvis' && chat[chat.indexOf(x) - 1]?.cmd));
      if (!m) return tell('Sabitlenecek bir mesaj yok.', { ok: false });
      if (!!m.pin === !!c.on) return hush(c.on ? 'Son mesaj zaten sabitli.' : 'Son mesaj zaten sabitli değil.');
      const kept = nb.id, put = (v) => { stay(kept); const x = chat.find((y) => y.id === m.id); if (!x) throw new Error('mesaj artık bu sohbette değil'); if (v) x.pin = true; else delete x.pin; keepScroll(renderChat); persistChat(); };
      put(!!c.on);
      return hush(c.on ? 'Son mesaj sabitlendi. Görmek için “sabitlenenler” yaz.' : 'Son mesajın sabitlemesi kaldırıldı.', { undo: () => put(!c.on) });
    }
    case 'regen': {
      if (!nb) return needNb('Yeniden üretmek');
      if (busy) return tell('Yanıt sürüyor; önce Durdur’a bas.', { ok: false });
      const seen = chat.filter((x) => !planIds.has(x.id)), m = seen[seen.length - 1], p = seen[seen.length - 2], i = chat.indexOf(m);
      if (!m || !p || chat[i - 1] !== p || !canRegen(m, i))
        return tell('Yeniden üretilecek bir cevap yok: son mesaj bir sorunun cevabı olmalı. Hata veren cevap için “yeniden dene” yaz.', { ok: false });
      let job = null; setTimeout(() => { job = regen(m); }, 0); /* mesaj menüsündeki "Yeniden üret" ile aynı yol; eskisi yeni cevap gelene kadar durur */
      return hush('', { undo: async () => {
        if (busy) throw Object.assign(new Error('yanıt sürüyor; bitince yeniden yaz'), { later: true });
        const r = await job; if (!r) throw new Error('yeni cevap eskisinin yerine geçmemişti; eskisi duruyor'); await r.undo();
      } });
    }
    case 'delLast': {
      if (!nb) return needNb('Mesaj silmek');
      /* ekranda görünen akışa bakılır: konu (yanıt) içindeki mesajlar ana sohbetten silinmez; planın kendi satırları mesaj sayılmaz */
      const list = (thr ? thReplies(thr) : chat.filter((x) => !thRoot(x))).filter((x) => !x.card && !planIds.has(x.id) && !(busy && x.live) && (!c.mine || x.role === 'user'));
      const m = list[list.length - 1]; if (!m) return tell('Silinecek mesaj yok.', { ok: false });
      const undo = deleteMsg(m, { cmd: true }); if (!undo) return tell('Mesaj silinemedi.', { ok: false });
      return hush(voice ? 'Mesaj silindi. Geri getirmek için “geri al” de.' : '', { undo }); /* yazıda "Mesaj silindi · Geri al" bildirimi deleteMsg'den gelir */
    }
    case 'editLast': {
      if (!nb) return needNb('Mesaj düzenlemek');
      const m = [...chat].reverse().find((x) => x.role === 'user' && x.text && !x.cmd && !planIds.has(x.id));
      if (!m) return tell('Düzenlenecek bir mesajın yok.', { ok: false });
      setTab('chat'); q.value = m.text; q.dispatchEvent(new Event('input')); q.focus();
      return hush('Son mesajın yazı kutusunda; düzenleyip gönder.');
    }
    /* ----- arama ----- */
    case 'dataSearch': {
      const [srcs, nts] = await Promise.all([c.scope === 'note' ? [] : DB.all('sources'), DB.all('notes')]);
      const title = (id) => notebooks.find((n) => n.id === id)?.title || 'silinmiş defter';
      const rows = [];
      if (c.scope !== 'note') for (const n of notebooks) if (countHits(n.title, c.q)) rows.push({ nb: n.id, w: 1000, line: `Defter: **${qt(n.title, 50)}**` });
      for (const s of srcs) { const k = countHits(`${s.title}\n${s.text || ''}`, c.q); if (k && notebooks.some((n) => n.id === s.nbId)) rows.push({ nb: s.nbId, w: k, line: `**${qt(title(s.nbId), 30)}** › kaynak “${qt(s.title, 40)}” · ${k} kez` }); }
      for (const n of nts) { const k = countHits(`${n.title}\n${n.text || ''}`, c.q); if (k && notebooks.some((x) => x.id === n.nbId)) rows.push({ nb: n.nbId, w: k, line: `**${qt(title(n.nbId), 30)}** › not “${qt(n.title, 40)}” · ${k} kez` }); }
      rows.sort((a, b) => b.w - a.w);
      const where = c.scope === 'note' ? 'notlarda' : 'defterlerde, kaynaklarda ve notlarda';
      if (!rows.length) return tell(`**“${qt(c.q, 40)}”** ${where} geçmiyor.`);
      const seen = new Set(), ps = []; for (const r of rows) { if (seen.has(r.nb)) continue; seen.add(r.nb); const n = notebooks.find((x) => x.id === r.nb); if (n) ps.push(nbPick(n)); }
      return tell(`**“${qt(c.q, 40)}”** ${rows.length} yerde geçiyor (${where}):\n${rows.slice(0, 12).map((r, i) => `${i + 1}. ${r.line}`).join('\n')}${rows.length > 12 ? `\n… ve ${rows.length - 12} sonuç daha.` : ''}\n\nDokununca o defter açılır.`, picks(ps));
    }
    /* ----- görünüm ----- */
    case 'zoom': {
      const cur = zoomNow(), i = ZOOMS.findIndex(([z]) => z === cur), k = c.set ? ZOOMS.findIndex(([z]) => z === c.set) : Math.max(0, Math.min(ZOOMS.length - 1, i + c.step));
      if (k === i) return hush(c.set ? 'Yazı boyutu zaten normal.' : c.step > 0 ? 'Yazılar zaten en büyük boyutta.' : 'Yazılar zaten en küçük boyutta.');
      if (!window.defterSettings?.zoom) return tell('Yazı boyutu ayarı yüklenemedi.', { ok: false });
      window.defterSettings.zoom(ZOOMS[k][0]);
      return hush(`Yazı boyutu: ${ZOOMS[k][1]}.`, { ok: zoomNow() === ZOOMS[k][0], undo: () => window.defterSettings.zoom(cur) });
    }
    case 'themeSys': { const prev = getTheme(); if (prev === 'system') return hush('Zaten cihazın teması kullanılıyor.'); setTheme('system'); return hush('Tema artık cihazın ayarını izliyor.', { ok: getTheme() === 'system', undo: () => setTheme(prev) }); }
    case 'themeFlip': { const prev = getTheme(), to = themeShown() === 'dark' ? 'light' : 'dark'; setTheme(to); return hush(to === 'dark' ? 'Koyu temaya geçtim.' : 'Açık temaya geçtim.', { ok: themeShown() === to, undo: () => setTheme(prev) }); }
    case 'accent': {
      const T = window.defterTheme; if (!T?.colors) return tell('Tema renkleri yüklenemedi.', { ok: false });
      const cols = T.colors.map(([hex, name]) => ({ id: hex, name }));
      const set = (hex) => { try { localStorage.setItem('class-theme-color', JSON.stringify(hex)); } catch { /* depolama kapalı */ } T.apply(); };
      if (!c.name) {
        if (!nb) { T.open(); return hush('Tema renkleri açıldı.'); }
        const cur = cols.find((x) => x.id === T.current());
        return tell(`**Tema rengi** · şu an: ${cur?.name || 'Varsayılan'}. Dokun ya da “tema rengini mavi yap” yaz.`, picks(cols.map((x) => ({ label: x.name, say: `tema rengini ${x.name.replace(/\s*\(.*\)$/, '').toLocaleLowerCase('tr')} yap`, hex: x.id || 'var(--acDef)' }))));
      }
      const hit = pickColor(cols, c.name);
      if (!hit) return tell(`“${qt(c.name, 30)}” adında bir tema rengi yok. Renkler: ${cols.map((x) => x.name.replace(/\s*\(.*\)$/, '')).join(', ')}.`, { ok: false });
      const prev = T.current(); if (prev === hit.id) return hush(`Tema rengi zaten ${hit.name}.`);
      set(hit.id);
      return hush(`Tema rengi: ${hit.name.replace(/\s*\(.*\)$/, '')}.`, { ok: T.current() === hit.id, undo: () => set(prev) });
    }
    /* ----- pencereler ----- */
    case 'open': {
      const W = { contact: [() => window.defterContact?.open, 'İletişim açıldı.'], search: [() => window.defterSearch?.open, 'Arama açıldı.'], hub: [() => window.defterHub?.open, 'Stüdyolar açıldı.'],
        models: [() => window.defterHub?.open && (() => window.defterHub.open('models')), 'Model Merkezi açıldı.'], tasks: [() => window.defterTasks?.open, 'Görevler açıldı.'] }[c.what];
      const fn = W?.[0](); if (!fn) return tell('Bu pencere yüklenemedi.', { ok: false });
      await fn(); return hush(W[1]);
    }
    case 'usage': {
      const u = await usage.get(); const f = (n) => Math.round(Number(n) || 0).toLocaleString('tr-TR');
      if (!u.calls) return tell('Bu cihazda henüz token harcanmadı (modele istek gitmedi).');
      return tell(`**Token kullanımı** (bu cihazda; yaklaşık): toplam ${f(u.total)} · gönderilen ${f(u.prompt)} · üretilen ${f(u.completion)} · ${f(u.calls)} istek.${u.lastAt ? ` Son istek: ${fmtDate(u.lastAt)}.` : ''}`);
    }
    case 'cant': {
      const T = { srcDelAll: nb?.general || c.file ? 'Dosyaların hepsini tek komutla silmiyorum; yanlışlıkla veri kaybolmasın. Tek tek: “… dosyasını sil”. Silmeden sohbet dışı bırakmak için: “dosyaları kullanma”.' : 'Kaynakların hepsini tek komutla silmiyorum; yanlışlıkla veri kaybolmasın. Tek tek kaldırabilirsin: “… kaynağını kaldır”. Silmeden sohbet dışı bırakmak için: “tüm kaynakların seçimini kaldır”.',
        noteDelAll: 'Notların hepsini tek komutla silmiyorum; yanlışlıkla veri kaybolmasın. Tek tek: “son notu sil”, “2. notu sil”. Önce saklamak için: “notları indir”.',
        genDel: 'Genel sohbetin kendisi silinmez. Açık olan sohbeti silmek için “bu sohbeti sil”, başka biri için “… sohbetini sil” yaz.',
        chatDelAll: nb?.general ? 'Sohbetleri topluca silmiyorum; yanlışlıkla veri kaybolmasın. Tek tek: “bu sohbeti sil”, “… sohbetini sil” ya da sohbet listesinde ⋮ → Sil. Cihazdaki her şeyi silmek istersen: “ayarlar” → Veri → “Tüm verileri sil”.' : 'Eski sohbetleri topluca silmiyorum. Açık sohbeti arşive taşımak için “yeni sohbet”, eski sohbetleri tek tek silmek için “konular” yazıp “Düzenle”ye dokun. Cihazdaki her şeyi silmek istersen: “ayarlar” → Veri → “Tüm verileri sil”.' }[c.what];
      return tell(T || 'Bunu yapamıyorum.', { ok: false });
    }
    default: return null;
  }
}
/* ---------- Jarvis: anlık komutlar ve ekran/kamera soruları ----------
   Komutlar modele gitmez (docs/jarvis.js çözer, docs/jarvis-ui.js yapar); cevap hemen yazılır ve sesli sohbette söylenir.
   Ekran ya da kamera izlenirken sorulan her soru o anki kareyle birlikte görebilen modele gider; model göremiyorsa bu açıkça söylenir. */
/** Silen bir komutun ardından komut olmayan söz gelmiş: "Son notu silmek istiyorum, ama emin değilim", "… sil, sonra geri gelir mi?".
    Emir mi soru mu belli değil: hiçbir şey silinmeden sorulur. */
function riskCard(plan, t) {
  const rq = replyTo; cancelReply(); userSaid(t); const mine = chat[chat.length - 1];
  const title = 'Önce silme işini yapayım mı?', what = plan.steps.map(describe).join(', ');
  const card = stepCard({ title, via: 'Class', cls: 'ccAsk' });
  const off = () => { card.drop(); const k = chat.indexOf(mine); if (k >= 0) { chat.splice(k, 1); renderChat(); } };
  card.ask({ cancel: false, title, short: 'Seçim', who: `Cümlenin başını “${what}” olarak anladım; kalanı (“${qt(plan.rest, 80)}”) sohbete gidecek. Henüz hiçbir şey silinmedi.`,
    opts: [{ label: 'Hayır, silme', sub: 'Cümlenin tamamı soru olarak sohbete gider.', rec: true, say: ['hayir', 'silme', 'vazgec', 'yapma', 'iptal', 'sohbete gonder', 'modele sor'], run: () => { off(); return sendPlain(t, { files: [], rq }); } },
      { label: 'Evet, yap ve devam et', sub: 'Silinen “geri al” yazınca geri gelir; defter silmeyi yine ayrıca sorarım.', say: ['evet', 'yap', 'sil', 'evet sil', 'evet yap', 'tamam', 'olur'], run: async () => {
        off(); const j = await jarvisRun(plan, t);
        if (!j?.rest || plan.steps.some((c) => c.act === 'nbDelete')) return; /* defter silme sorusu açık kaldıysa araya soru girmez */
        if (q.value.trim() || pending.length) return sendPlain(j.rest, { files: [], rq });
        if (rq && !replyTo) { replyTo = rq; paintReplyBar(); }
        sendCmd(j.rest);
      } }] });
  return card;
}
/** "1. kaynağı sil ve 2. kaynağı sil": numaralar ilk adımdan önce kayda bağlanır (ilk silme sırayı kaydırır). Defter değiştiren adımdan sonrası o
    defterin listesine aittir, bağlanmaz. */
async function bindNumbers(steps) {
  if (!nb) return;
  if (steps.some((c) => (c.act === 'todoDel' || c.act === 'todoDone') && typeof c.ref === 'number')) await loadTodos();
  for (const c of steps) {
    if (c.act === 'home' || c.act === 'newNb' || APP_MOVES.has(c.act)) return;
    if ((c.act === 'todoDel' || c.act === 'todoDone') && typeof c.ref === 'number') { c.tid = todos[c.ref - 1]?.id; continue; }
    if (!c.n || c.id) continue;
    const src = c.act.startsWith('src'); if (!src && !c.act.startsWith('note')) continue;
    const r = byNo(src ? 'src' : 'note', c.n, src ? sources : noteOrder());
    if (r.hit && (src || r.seen || c.act !== 'noteDel')) c.id = r.hit.id;
  }
}
let planIds = new Set(); /* süren planın kendi mesajları: "son mesajı sil" bunları mesaj saymaz */
/** Jarvis planı: tek komut eskisi gibi anında; birden çok komut sohbette canlı plan kartıyla adım adım.
    Dönüş: null (komut değil) · metin (yapıldı; sesli sohbette söylenir) · { rest } (komutlar yapıldı, kalan istek sohbete gidecek). */
async function jarvisCmd(t, { voice = false } = {}) {
  const J = window.defterJarvis; if (!J) return null;
  let plan = planFor(t); if (!plan) return null;
  /* "… kaynağını göster" kalıbına uyup hiçbir kayda uymayan son adım komut değil, sorudur: sohbete gider */
  { const tail = plan.steps[plan.steps.length - 1]; if (!plan.rest && appPass(tail)) { if (plan.steps.length === 1) return null; plan = { steps: plan.steps.slice(0, -1), rest: tail.said || '' }; if (!plan.rest) return null; } }
  if (plan.rest && plan.steps.some((c) => WIPES.has(c.act))) { if (!nb) return null; clearQ(); return riskCard(plan, t).speak(); }
  { const S = await elsewhere(plan, t); if (S) { clearQ(); return S.speak(); } }
  clearQ();
  return jarvisRun(plan, t, { voice });
}
/** Genel sohbet'in içinden yazılan defter işi ("notlarımı göster"): burada o işe uygun bir şey yoksa ama başka defterde varsa "Hangi defterde?" diye
    sorulur. Silme işi başka deftere yönlendirilmez. */
async function elsewhere(plan, t) {
  if (!nb?.general) return null;
  const p = homePlace(plan); if (p.place !== 'ask' || p.wipe || !['src', 'note', 'todo'].includes(p.need)) return null;
  const list = await nbWith(p.need); return list.length && !list.some((x) => x.n.id === nb.id) ? whereCard(t, list) : null;
}
/** Gidilecek defter açılamadı: cümlenin kalanı (soru) yanlış deftere gönderilmez, kutuda bekler. */
function holdRest(rest, voice) {
  if (voice || q.value.trim()) return `Kalanını (“${qt(rest, 80)}”) göndermedim.`;
  q.value = rest; q.dispatchEvent(new Event('input')); return 'Kalanını göndermedim; kutuda duruyor.';
}
/** Planı yapar ve sonucunu sohbete yazar (yazılan cümle ya da listeden dokunulan iş). Dönüş jarvisCmd ile aynıdır. */
async function jarvisRun(plan, t, { voice = false } = {}) {
  const J = window.defterJarvis; if (!J) return null;
  if (plan.steps.length > 1) { plan.steps.forEach((c) => { c.multi = true; }); await bindNumbers(plan.steps); }
  const said = plan.rest ? t.slice(0, Math.max(0, t.lastIndexOf(plan.rest))).replace(/[\s,;]+(?:ve|sonra|ardından|ayrıca|bir\s+de|ve\s+sonra)?\s*$/iu, '').trim() || t : t;
  const heard = [...new Set(plan.steps.map((c) => c.heard).filter(Boolean))];
  const heardNote = heard.length ? `“${heard.join('”, “')}” olarak anladım.` : '';
  /* tek komut */
  if (plan.steps.length === 1) {
    const [r] = await J.runPlan(plan.steps, { voice, said }); paintUndo();
    const stuck = !!plan.rest && r.st === 'err' && GATES.has(r.act), rest = stuck ? '' : plan.rest;
    const text = [r.note, stuck ? holdRest(plan.rest, voice) : ''].filter(Boolean).join('\n\n');
    const out = rest ? { rest } : (voice && !stuck && r.say) || text;
    if ((r.quiet && r.st === 'ok') || !text) { if (!voice) { const tt = [text.replace(/[*_`]/g, '').split('\n')[0], heardNote].filter(Boolean).join(' '); if (tt) toast(tt); } return rest ? out : text; }
    if (nb || (!voice && (await cardRoom()))) { /* defter açık değilse cevap Genel sohbet'te görünür; sesle söylendiyse yalnız okunur */
      chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: said }); chat.push({ id: uid(), role: 'assistant', via: 'Jarvis', at: Date.now(), text: heardNote ? `${text}\n\n_${heardNote}_` : text, ...(r.extra || {}) }); renderChat(); persistChat();
    }
    return out;
  }
  /* birden çok komut: plan kartı. Defter/sohbet değiştiren adım varsa kart iş bitince o anki sohbete yazılır. */
  const moves = plan.steps.some((c) => GATES.has(c.act) || APP_MOVES.has(c.act));
  const m = { id: uid(), role: 'assistant', via: 'Jarvis', at: Date.now(), kind: 'jplan', text: `**Plan** · ${plan.steps.length} adım`, plan: [] };
  const slim = (rows) => rows.map((r) => ({ label: r.label, st: r.st, note: r.st === 'ok' && r.quiet ? '' : String(r.note || '').slice(0, 1500) }));
  let live = !moves && !!nb;
  if (live) { const u = { id: uid(), at: Date.now(), role: 'user', cmd: true, text: said }; planIds = new Set([u.id, m.id]); chat.push(u, m); renderChat(); }
  const paint = () => { const bd = $(`#msgs .msg[data-mid="${m.id}"] .mBd`); if (bd) bd.replaceChildren(jplanNode(m)); };
  let rows; try { rows = await J.runPlan(plan.steps, { voice, said, onStep: (rs) => { m.plan = slim(rs); if (live) paint(); } }); } finally { planIds = new Set(); }
  paintUndo(); m.plan = slim(rows);
  { const nums = Object.assign({}, ...rows.map((r) => r.extra?.nums || {})); if (Object.keys(nums).length) m.nums = nums; } /* kartta yazan numaralar sonraki "2. notu sil" için geçerlidir */
  const ok = rows.filter((r) => r.st === 'ok').length, bad = rows.filter((r) => r.st === 'err').length, skip = rows.filter((r) => r.st === 'skip').length;
  const gate = rows.findIndex((r) => r.st === 'err' && GATES.has(r.act)) + 1, stuck = !!plan.rest && gate > 0, rest = stuck ? '' : plan.rest;
  const why = !rows.some((r) => r.why === 'yer') ? `“Dur” dendiği için ${skip} adım yapılmadı.`
    : `${gate}. adım olmadığı için sonraki ${skip} adım yapılmadı${rows.some((r) => r.st === 'skip' && WIPES.has(r.act)) && !rows.some((r) => r.st === 'ok' && WIPES.has(r.act)) ? '; hiçbir şey silinmedi' : ''}.`;
  const sum = [bad || skip ? `**${rows.length} işten ${ok} tanesi yapıldı.**` : `**${rows.length} işin hepsi yapıldı.**`,
    bad ? `${bad} iş yapılamadı; nedeni adımın altında.` : '', skip ? why : '', stuck ? holdRest(plan.rest, voice) : '', heardNote,
    J.history().slice(-1)[0]?.steps.some((x) => x.ok && x.undoable) ? 'Geri almak için “geri al” yaz.' : ''].filter(Boolean).join(' ');
  m.text = sum;
  /* defter açık değilken yazılacak bir cevap yoksa ("ana sayfaya dön ve koyu temaya geç") bildirim yeter; varsa kart Genel sohbet'te görünür */
  if (!nb && !rows.some((r) => r.st !== 'ok' || (r.note && !r.quiet))) { if (!voice) toast(sum.replace(/[*_`]/g, '')); }
  else if (nb || (!voice && (await cardRoom()))) { if (!live) chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: said }, m); renderChat(); persistChat(); }
  if (rest) return { rest };
  const spoken = rows.filter((r) => r.note && !r.quiet).map((r) => r.say || r.note.split('\n')[0]);
  return [sum.replace(/[*_`]/g, ''), ...spoken].join(' ');
}
const JP_IC = {
  wait: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  run: '<svg viewBox="0 0 20 20" aria-hidden="true" class="jpSpin"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="30 14" stroke-linecap="round"/></svg>',
  ok: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="currentColor"/><path d="M6.2 10.3l2.4 2.4 5.2-5.4" fill="none" stroke="var(--jp-on,#fff)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  err: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="currentColor"/><path d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6" fill="none" stroke="var(--jp-on,#fff)" stroke-width="1.8" stroke-linecap="round"/></svg>',
  skip: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.5 3"/><path d="M7 10h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
const JP_ST = { wait: 'Bekliyor', run: 'Yapılıyor', ok: 'Yapıldı', err: 'Yapılamadı', skip: 'Atlandı' };
/** Jarvis plan kartı: her adım için durum simgesi, adı ve (varsa) sonucu. */
function jplanNode(m) {
  const head = el('div', { className: 'jpHead' }); head.innerHTML = md(m.text || '');
  const list = el('ol', { className: 'jpList' }, ...(m.plan || []).map((r) => {
    const ic = el('span', { className: 'jpIc' }); ic.innerHTML = JP_IC[r.st] || JP_IC.wait;
    const tx = el('div', { className: 'jpTx' }, el('b', { textContent: r.label }), el('span', { className: 'jpSt', textContent: JP_ST[r.st] || '' }));
    if (r.note) { const n = el('div', { className: 'jpNote' }); n.innerHTML = md(r.note); tx.append(n); }
    return el('li', { className: `jp-${r.st}` }, ic, tx);
  }));
  return el('div', { className: 'jPlan' }, head, list);
}
const SEE_HELP = 'Şu anki model görüntü göremiyor, bu yüzden ekrana bakarak cevap veremem. Yerelde görmek için Modeller’den **Gemma 3 4B IT · Görür** modelini indir (tarayıcıda çalışır; PC önerilir) ya da bilgisayarındaki sunucuda görüntü gören bir model seç (Model → “Görüntü girişini test et”). Komutlar (dur, tema, zamanlayıcı…) modelsiz çalışmaya devam eder.';
async function screenAsk(t) {
  const J = window.defterJarvis;
  if (needModel()) return;
  if (!visionOk()) { chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: t }); chat.push({ id: uid(), role: 'assistant', via: 'Jarvis', at: Date.now(), text: SEE_HELP }); renderChat(); persistChat(); return; }
  const src = J.kind() === 'cam' ? 'kamera' : 'ekran';
  await chatTask({ cmd: t, via: 'Jarvis', label: `${src === 'kamera' ? 'Kameraya' : 'Ekrana'} bakıyorum`, run: async (set, signal) => {
    const blob = await J.frame(); if (!blob) throw new Error(`${src === 'kamera' ? 'Kamera' : 'Ekran'} karesi alınamadı; paylaşım kapanmış olabilir.`);
    const url = await new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(blob); });
    let acc = '';
    await chatStream([{ role: 'system', content: screenNote({ sees: true, source: src }) }, { role: 'user', content: [{ type: 'text', text: t }, { type: 'image_url', image_url: { url } }] }],
      { signal, maxTokens: CFG.maxTokens, onToken: (x) => { acc += x; set(acc); }, onUsage: (u) => usage.add({ ...u, kind: 'jarvis', label: engine.label || CFG.engine }) });
    return { text: acc.trim() || 'Model boş yanıt verdi.', blob, fname: `${src}-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.jpg` };
  } }).catch(() => {});
}
/* Ajan ya da ayar değilse: sohbet modeline sor (ekler kaynak olarak eklenir) */
const attOf = ({ name, size, sub, file }) => ({ name, size, sub: sub.split(' · ')[0], type: file.type || '', bid: keepAtt(file) });
/** Gönderilemeyen yazı ve ekler kutuya döner; kutuda yeni bir yazı varsa ona dokunulmaz. */
function giveBack(t, files = [], rq = null) {
  if (t && !q.value.trim()) { q.value = t; q.dispatchEvent(new Event('input')); }
  if (files.length) { pending = [...files, ...pending]; renderPending(); }
  if (rq && !replyTo) { replyTo = rq; paintReplyBar(); }
}
/** Kartın işini başlatır: iş yalnız kartın kendi eklerini ve yanıtını alır; kart beklerken kutuya yazılan yazı, eklenen dosya ve seçilen yanıt yerinde kalır.
    (İşler ekleri ve kutuyu başlarken, hemen alır.) */
function withOwn(files, rq, fn) {
  const later = pending, text = q.value, rep = replyTo;
  pending = files; replyTo = rq; renderPending();
  try { return fn(); } finally {
    pending = [...pending, ...later]; renderPending(); replyTo = rep; paintReplyBar();
    if (text.trim() && q.value !== text) { q.value = text; q.dispatchEvent(new Event('input')); }
  }
}
/** Ekleri okur (iş olarak: Durdur keser, bu sırada başka deftere geçilmez, ikinci mesaj gönderilmez). Dönüş: okunanlar ya da null (durduruldu: yazı ve okunmayan ekler
    kutuya döndü). Okuma sürerken sayfa kapanırsa yazı defterin taslağında durur. */
async function readAtts(t, files, rq) {
  const docs = files.filter((f) => f.ok), read = []; if (!docs.length) return read;
  const at = nb?.id, ctl = beginTask('okuma'); if (!ctl) { giveBack(t, files, rq); toast('Önce süren işi bitir ya da Durdur’a bas.'); return null; }
  if (t && !q.value.trim()) try { localStorage.setItem(draftKey(at), t.slice(0, 20000)); } catch { /* depolama kapalı */ }
  try { for (const f of docs) { if (ctl.signal.aborted) break; showGen(true, `${f.name} okunuyor…`); read.push(...await ingestFiles([f.file], { signal: ctl.signal, quiet: !!nb?.general })); } }
  finally { showGen(false); endTask(ctl); }
  if (!ctl.signal.aborted && nb?.id === at) { saveDraft(); return read; }
  giveBack(t, files.filter((f) => !read.some((r) => r.src && r.name === f.name)), rq); toast('Okuma durduruldu; yazın kutuda duruyor.'); return null;
}
/** Sohbet kutusundaki ekleri ve yanıtlanan mesajı alır (ekler kaynaklara da okunur). own: { files, rq } kartın kendi ekleri; verilirse kutuya dokunulmaz.
    Dönüş null: okuma durduruldu, gönderilmeyecek. */
async function takeComposer(t = '', own = null) {
  const files = own ? own.files : pending, rq = own ? own.rq : replyTo;
  if (!own) { pending = []; renderPending(); cancelReply(); clearQ(); }
  const read = await readAtts(t, files, rq); if (!read) return null;
  const atts = files.map(attOf); for (const f of files) if (f.url) URL.revokeObjectURL(f.url);
  return { atts, files, rq, fileCtx: files.length ? await fileContext(files, read) : '', read };
}
async function sendPlain(t, own = null) {
  await unparkChat();
  if (t && !gmReady() && needModel()) { if (own) giveBack(t, own.files, own.rq); return; }
  const c = await takeComposer(t, own); if (!c) return;
  const { atts, rq, fileCtx, read } = c;
  if (!t) {
    chat.push({ id: uid(), at: Date.now(), role: 'user', text: '', atts, ...(rq ? { reply: rq } : {}) }); renderChat(); persistChat();
    const n = read.filter((r) => r.src).length, bad = read.length - n;
    toast(n ? `${n} dosya kaynak olarak eklendi.${bad ? ` ${bad} dosya okunamadı.` : ''}` : read.length ? 'Dosya okunamadı; kaynak olarak eklenemedi.' : 'Bu dosyadan yazı okunamıyor; kaynak olarak eklenmedi.'); return;
  }
  const t0 = Date.now();
  await ask(t, { reply: rq, atts, fileCtx });
  afterAnswer({ stopped: stoppedAt >= t0 });
}
$('#attBtn').onclick = () => $('#chatFile').click();
$('#clipBtn').onclick = () => $('#chatFile').click(); /* sohbet kutusundaki görünür ataş */

/* ---------------- Bilimsel araştırma kipi (OpenAlex + Europe PMC) ----------------
   + balonundaki Bilimsel araştırma (açıkken alt çubuktaki durum çipi): Kapalı / Hızlı (2 arama) / Derin + (3 sorgu × 2 veri tabanı + açık erişim tam metin).
   Seçim yalnız bu cihazda hatırlanır. Açıkken yazılan her soru araştırmaya gider (yine onay kartıyla). */
const sciDeps = { md, showMenu, bubble: openBubble, toast: (t) => toast(t), notify, addSource: (t, x, k, l, e) => addSource(t, x, k, l, { ...e, silent: true }), persist: () => persistChat(), openPdf: (o) => { closeBubble(); return import('./pdfview.js').then((x) => x.openPdf(o)); } };
/* Bilim kipi + balonunda seçilir; açıkken sohbet kutusunun alt çubuğunda küçük bir durum çipi görünür (dokununca kip kartı açılır). */
function sciPlaceholder() {
  const on = sciMode !== 'off', name = sciMode === 'deep' ? 'Derin +' : 'Hızlı';
  const b = $('#sciBtn');
  if (b) {
    b.classList.toggle('on', on);
    const s = $('#sciSub'); if (s) s.textContent = on ? `Açık · ${name}` : 'Kapalı';
    b.title = on ? `Bilimsel araştırma: ${name}` : 'Bilimsel araştırma kipi (kapalı)';
  }
  const c = $('#sciChip');
  if (c) {
    c.hidden = !on; c.classList.toggle('deep', sciMode === 'deep'); c.setAttribute('aria-pressed', String(on));
    c.querySelector('span').textContent = name;
    c.title = `Bilimsel araştırma açık: ${name}. Değiştirmek ya da kapatmak için dokun.`; c.setAttribute('aria-label', c.title);
  }
  if (!on) return;
  const last = [...chat].reverse().find((m) => m.role !== 'user' && !m.card);
  $('#q').placeholder = last?.kind === 'research' ? 'Devam sorusu sor…' : sciMode === 'deep' ? 'Derin araştırma sorusu…' : 'Bilimsel soru sor…';
}
/** Kutu boşken görünen yazı: telefonda tek satıra sığar; defterde kullanılan kaynak sayısını da söyler. */
/* dar ekranda ve büyütülmüş yazıda soluk yazı harfin ortasından kesilmesin: sığan en uzunu yazılır */
let hintPen = null;
function hintFits(t) { const w = q.clientWidth; if (!w) return true; const s = getComputedStyle(q); hintPen ||= document.createElement('canvas').getContext('2d'); hintPen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return hintPen.measureText(t).width <= w - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); }
function paintBoxHint() {
  const on = enabledSources().length;
  q.placeholder = (on && !nb?.general ? [`${on} kaynağa sor`] : ['Sor ya da iş yaptır', 'Bir şey sor']).find(hintFits) || 'Sor';
  sciPlaceholder();
}
function setSciMode(v) { sciMode = v; try { localStorage.setItem('class-sci', v); } catch {} sciPlaceholder(); if (v === 'off') renderSources(); }
/* Bilim düğmesi: kip seçimi sohbette bir kart olarak açılır (eskiden ayrı menü). Seçim sohbete kısa bir not olarak düşer. */
const SCI_OPTS = [
  ['off', 'Kapalı', 'Normal sohbet'],
  ['fast', 'Hızlı araştırma', '2 arama · OpenAlex · makale özetleri'],
  ['deep', 'Derin +', '3 sorgu · OpenAlex + Europe PMC · açık erişim tam metin'],
];
const SCI_DONE = {
  off: 'Bilimsel araştırma **kapalı**: normal sohbete dönüldü.',
  fast: 'Bilimsel araştırma **Hızlı** açık: yazdığın her soru OpenAlex’te 2 aramayla aranır. Cevap, makalelere atıflı olarak ve kaynak kartlarıyla bu sohbette gelir.',
  deep: 'Bilimsel araştırma **Derin +** açık: her soru için 3 sorgu OpenAlex ve Europe PMC’de aranır, bulunursa açık erişim tam metin okunur. Cevap ve kaynak kartları bu sohbette gelir.',
};
let sciCardM = null;
function sciCard() {
  if (!nb) return false;
  if (thr) closeThread();
  if (pane !== 'chat') setPane('chat');
  if (sciCardM && chat.includes(sciCardM)) dropCard(sciCardM);
  const m = pushCard({ title: 'Bilimsel araştırma', via: 'Bilimsel araştırma', cls: 'ccSci' }, (node, m) => {
    const pick = (v) => { if (!chat.includes(m)) return; setSciMode(v); sciCardM = null; settleCard(m, SCI_DONE[v], { via: 'Bilimsel araştırma' }); };
    node.append(el('b', { className: 'ccTitle', textContent: 'Bilimsel araştırma kipi' }),
      el('small', { className: 'ccWho', textContent: 'Açıkken yazdığın her soru makale veri tabanlarında aranır; cevap makalelere atıflı gelir.' }),
      el('div', { className: 'sciPicks', role: 'radiogroup', ariaLabel: 'Araştırma kipi' }, ...SCI_OPTS.map(([v, label, sub]) => el('button', { type: 'button', role: 'radio', className: 'sciPick' + (sciMode === v ? ' on' : ''), ariaChecked: String(sciMode === v), onclick: () => pick(v) },
        el('span', { className: 'sciPickIc', innerHTML: v === 'off' ? IC.chat : SCI_IC.flask }),
        el('span', { className: 'sciPickTx' }, el('b', { textContent: label }), el('small', { textContent: sub })),
        el('span', { className: 'sciPickOn', innerHTML: sciMode === v ? IC.check : '' })))),
      el('div', { className: 'ccBtns' }, cardBtn('Kapat', () => { dropCard(m); if (sciCardM === m) sciCardM = null; renderChat(); }, 'ghost')));
  });
  sciCardM = m;
  requestAnimationFrame(() => $(`#msgs .msg[data-mid="${m.id}"]`)?.scrollIntoView({ block: 'nearest' }));
  return true;
}
for (const b of [$('#sciBtn'), $('#sciChip')]) {
  if (!b) continue;
  b.querySelector('i').innerHTML = SCI_IC.flask;
  b.onclick = async () => { if (await cardRoom()) sciCard(); };
}
$('#helpBtn i').innerHTML = IC.help; $('#helpBtn').onclick = async () => { if (await cardRoom()) railCmd('neler yapabilirsin'); };
sciPlaceholder();
const slimPaper = (p) => ({ ...p, abstract: String(p.abstract || '').slice(0, 1500) });
async function sciAsk(t, mode = 'fast') {
  const { research } = await import('./scholar.js');
  const hasModel = ['wllama', 'server', 'openai'].includes(engine.kind);
  const prev = [...chat].reverse().find((m) => m.kind === 'research' && !m.err && !m.live);
  const history = prev ? [{ role: 'user', content: String(prev.sci?.question || '').slice(0, 300) }, { role: 'assistant', content: plain(prev.text).slice(0, 700) }] : [];
  const budget = Math.round(Math.max(2500, Math.min(24000, (engine.nctx || 4096) * 2.2)));
  return chatTask({ cmd: t, via: 'Bilimsel araştırma', label: `${SCI_MODES[mode].label} araştırma`, run: async (set, signal) => {
    const m = chat[chat.length - 1];
    m.kind = 'research'; m.text = ''; m.sci = { mode, question: t, steps: [], papers: [], phase: 'plan' };
    const paint = () => { const n = $(`#msgs .msg[data-mid="${m.id}"] .mBd`); if (n) { n.replaceChildren(researchNode(m, sciDeps)); if (nearEnd()) toEnd(); } };
    let raf = 0; const later = () => { bumpActivity(); if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (m.live) paint(); }); };
    paint();
    const stream = hasModel ? async (msgs, o) => { let txt = ''; await chatStream(msgs, { signal: o.signal, maxTokens: Math.max(700, CFG.maxTokens || 0), onToken: (x) => { txt += x; m.text = txt; later(); }, onUsage: (u) => usage.add({ ...u, kind: 'araştırma', label: engine.label || CFG.engine }) }); return txt; } : null;
    const r = await research(t, {
      mode, signal, budget, history, context: prev?.sci?.question || '',
      fetchFn: (u, o) => fetch(u, o),
      complete: hasModel ? (msgs, o) => complete(msgs, { ...o, signal }) : null, stream,
      onStep: (st, steps) => { m.sci.steps = steps.map((x) => ({ ...x })); later(); },
      onPhase: (ph) => { m.sci.phase = ph; if (ph === 'write') m.text = ''; later(); },
      onPapers: (ps) => { m.sci.papers = ps; later(); },
    });
    return { kind: 'research', text: r.answer, sci: { mode, question: t, steps: r.steps, papers: r.papers.map(slimPaper), bad: r.bad, refsDropped: r.refsDropped, wrote: r.wrote, used: r.used, fullTextUsed: r.fullTextUsed, model: r.wrote ? (engine.label || CFG.engine || 'model') : '' } };
  } }).finally(() => sciPlaceholder());
}
$('#chatFile').onchange = (e) => { const f = [...e.target.files]; e.target.value = ''; addPending(f); };
{ const pc = $('#panelChat'); let dn = 0;
  pc.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types?.includes('Files')) { dn++; pc.classList.add('dropOn'); } });
  pc.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
  pc.addEventListener('dragleave', () => { if (--dn <= 0) { dn = 0; pc.classList.remove('dropOn'); } });
  pc.addEventListener('drop', (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); dn = 0; pc.classList.remove('dropOn'); addPending([...e.dataTransfer.files]); });
}
q.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); addPending(f); } });

/* ---------------- Doğal dil ajanları ve stüdyo emirleri ---------------- */
const plain = (t) => String(t || '').replace(/\[(\d+)\]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`#>|]/g, '').replace(/\s+/g, ' ').trim();
const lastAnswer = () => [...chat].reverse().find((m) => m.role !== 'user' && !m.err && !m.live && !m.via && m.kind !== 'slides' && !m.img && !m.audio && !m.video && m.text);
/* sohbetten Stüdyo'ya emir: iş ilgili stüdyoda yapılır, komut ve sonuç sohbette görünür */
function studioCmd(kind, arg, raw) {
  const G = window.defterHub?.gen; if (!G) { toast('Stüdyolar yüklenemedi.'); return; }
  const [via, label] = { image: ['Görsel', 'Görsel üretiliyor'], tts: ['Ses', 'Seslendiriliyor'], music: ['Müzik', 'Müzik üretiliyor'], video: ['Video', 'Video üretiliyor'], web: ['Web', 'Aranıyor'], stt: ['Yazıya dök', 'Yazıya dökülüyor'] }[kind];
  const go = (run, cmd = raw) => chatTask({ cmd, via, label, run }).catch(() => {});
  if (kind === 'image') return go(async (set) => {
    let p = arg;
    if (!p) {
      const on = enabledSources(); if (!on.length) throw new Error('Ne çizilsin? “... görsel üret” diye yaz ya da önce kaynak seç.');
      await G.need('Görsel stüdyosu'); set('Kaynaklardan görsel istemi yazılıyor…');
      try { if (engine.kind === 'none' || engine.kind === 'demo') throw 0; p = await G.imagePrompt(on.map((s) => s.text.slice(0, 1500)).join('\n\n')); } catch { p = `clean editorial illustration about ${on.map((s) => s.title).join(', ').slice(0, 120)}`; }
    }
    return G.image({ prompt: p }, set);
  });
  if (kind === 'tts') return go(async (set) => { let t = arg; if (!t) { const m = lastAnswer(); if (!m) throw new Error('Seslendirilecek metin yok: “seslendir: metin” ya da “son cevabı seslendir” yaz.'); t = plain(m.text); } return G.speech({ text: t.slice(0, 4000) }, set); });
  if (kind === 'music') return go((set) => G.music({ prompt: arg }, set));
  if (kind === 'video') return go((set) => G.video({ prompt: arg }, set));
  if (kind === 'web') return go(async (set) => G.webMsg(arg, await G.web(arg, set)));
  if (kind === 'stt') {
    const inp = el('input', { type: 'file', accept: 'audio/*,video/*' });
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; go(async (set) => { const t = await transcribe(f, { name: f.name, onPhase: set }); return { text: t ? `**Yazıya döküm · ${f.name}**\n\n${t}` : `${f.name}: konuşma bulunamadı.` }; }, `yazıya dök: ${f.name}`); };
    inp.click();
  }
}
/* "X hakkında kaynak bul": modele gitmez (küçük model kaynak uydurabilir). Web'de (yerel sunucu yoksa Vikipedi'de) arar;
   yalnız konu sözcükleri geçen sonuçlar "Kaynak ekle" düğmeleriyle sohbete düşer. Konu yazılmadıysa defterin adı konu olur. */
const PLAIN_NB = /^(?:adsız|ilk not defterim|yeni (?:not )?defter|not defteri)/i;
function findSources(topic, raw) {
  const G = window.defterHub?.gen; if (!G) { toast('Stüdyolar yüklenemedi.'); return; }
  const title = String(nb?.title || '').trim();
  const q = topic || (title && !PLAIN_NB.test(title) ? title : '');
  if (!q) {
    chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: raw },
      { id: uid(), role: 'assistant', via: 'Kaynak bul', at: Date.now(), text: 'Hangi konuda kaynak arayayım? Konuyu da yaz: “fotosentez hakkında kaynak bul” ya da “kaynak bul: kara delik”.' });
    renderChat(); persistChat(); return;
  }
  chatTask({ cmd: raw, via: 'Kaynak bul', label: `“${q}” için kaynak aranıyor`, run: async (set, signal) => {
    let srv = false; try { srv = !!(await window.defterHub?.server?.())?.ok; } catch {}
    const rows = await G.web(q, set, signal);
    const m = G.webMsg(q, rows); const meta = rows.meta; const shownQ = meta?.query || q;
    let where = srv ? '' : '\n\n_Class sunucusu bağlı değil: tüm web yerine Vikipedi’de arandı._';
    if (meta) {
      const hidden = meta.channels.filter((c) => c.found > c.shown).reduce((n, c) => n + c.found - c.shown, 0);
      if (rows.some((r) => r.third)) where += '\n\n_Bazı sayfaları Class’ın kendi okuyucusu açamadı; üçüncü taraf yedek okuyucuyla okundu (sonucun altında yazıyor). Kapatmak için: “yedek okuyucuları kapat”._';
      if (!rows.length && hidden) where += `\n\n_${hidden} sonuç geldi ama konu sözcükleri geçmediği için gösterilmedi${meta.explicit ? '; bu sitelerde çoğunlukla İngilizce yazılır, konuyu İngilizce de deneyebilirsin' : ''}._`;
    }
    m.text = rows.length
      ? `**“${shownQ}”** için konuyla ilgili ${rows.length} kaynak${topic ? '' : ' (konu: defterin adı)'}. Eklemek istediğinin altındaki “Kaynak ekle”ye dokun.${where}`
      : `“${shownQ}” için konuyla ilgili kaynak bulunamadı (konuyla ilgisiz sonuçlar gösterilmez). Konuyu daha açık yaz, ör. “fotosentezde ışık evreleri hakkında kaynak bul”.${where}`;
    return m;
  } }).catch(() => {});
}
/* "kaynak kanalları": kaynak araması hangi sitelerde, hangi sırayla dener (sunucu sorulur; uydurulmaz).
   "yedek okuyucuları kapat / aç": Jina Reader ve Exa bu cihazda kullanılmaz / kullanılır. */
function reachCmd(ri, raw) {
  const G = window.defterHub?.gen;
  chatTask({ cmd: raw, via: 'Kaynak kanalları', label: ri.kind === 'status' ? 'Kanallar soruluyor' : 'Ayar değişiyor', run: async () => {
    if (ri.kind !== 'status') {
      const on = G?.reachThird?.(ri.kind === 'on');
      return { text: on ? '**Yedek okuyucular açık.** Class bir sayfayı kendisi okuyamazsa (robot denetimi, betikle yüklenen sayfa) adresi Jina Reader’a, o da olmazsa Exa’ya gönderip okutur; sonucun altında hangisinin kullanıldığı yazar.'
        : '**Yedek okuyucular kapalı.** Sayfalar yalnız Class’ın kendi okuyucusuyla ve sitelerin kendi API’leriyle (GitHub, Vikipedi, arXiv…) okunur; adresler üçüncü taraf hizmetlere gönderilmez. Bazı sayfalar okunamayabilir. Açmak için: “yedek okuyucuları aç”.' };
    }
    let srv = false; try { srv = !!(await window.defterHub?.server?.())?.ok; } catch {}
    if (!srv) return { text: 'Kaynak kanalları **Class sunucusunda** çalışır. Sunucu bağlı değilken “kaynak bul” yalnız Vikipedi’de arar (tarayıcıdan). Class’ı bilgisayarda başlatıcıyla açınca GitHub, arXiv, Hacker News, Reddit, YouTube ve tüm web de aranır.' };
    let j = null; try { const r = await fetch('/api/reach/channels'); if (r.ok) j = await r.json(); } catch {}
    if (!j?.channels) return { text: 'Class sunucusu kaynak kanallarını tanımıyor (eski sürüm). Class’ı güncelleyip yeniden başlat; o zamana kadar yalnız tek yoldan (DuckDuckGo) aranır.' };
    const on = (G?.reachThird?.() ?? true) && j.thirdParty !== false;
    const rows = j.channels.map((c) => `- **${c.label}**${c.ready ? '' : ' _(eksik)_'} — arama: ${c.searchLabels.join(' → ')} · okuma: ${c.readLabels.join(' → ')}${c.note ? `\n  _${c.note}_` : ''}`);
    return { text: `**Kaynak kanalları** · her site için yollar sırayla denenir, biri olmazsa sıradakine geçilir.\n\n${rows.join('\n')}\n\n`
      + `Yedek okuyucular (Jina Reader, Exa — üçüncü taraf): **${on ? 'açık' : 'kapalı'}**${j.thirdParty === false ? ' (sunucuda kapatılmış)' : ''}. ${on ? '“yedek okuyucuları kapat”' : '“yedek okuyucuları aç”'} yazarak değiştirebilirsin.\n\n`
      + 'Belirli bir sitede aramak için: “github’da pdf okuyucu için kaynak bul”, “arxiv’de transformer hakkında kaynak bul”, “reddit’te mekanik klavye hakkında kaynak bul”, “youtube’da türev dersi kaynak bul”. Bir adresi kaynak yapmak için adresi “ekle” diye yaz.' };
  } }).catch(() => {});
}
/* ---------- 3D model (sand3d) ----------
   "masa 3D modeli yap": seçili dil modeli kısa bir sand3d programı yazar → yerel sunucu bilgisayardaki Python + Blender (bpy)
   ile çalıştırır (güvenlik denetimiyle: yalnız 3D komutları, dosya / ağ / sistem yok) → GLB sohbette 3D kart olarak gelir.
   Program hata verirse hata metni modele verilip en çok iki kez düzeltmesi istenir. Sunucu ya da sand3d yoksa dürüstçe söylenir. */
const M3D_NO_SERVER = '3D model için Class sunucusu gerekiyor: modeli bilgisayarındaki Blender motoru (sand3d) kurar, bu iş tarayıcıda ya da telefonda yapılamaz. Class’ı bilgisayarda başlatıcıyla aç, sonra yeniden iste.';
async function m3dJson(path, body, signal) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal } : { signal });
  if (r.status === 404) throw Object.assign(new Error('Class sunucusu 3D modeli tanımıyor (eski sürüm). Class’ı güncelleyip yeniden başlat.'), { old: true });
  if (!r.ok) throw new Error(`Class sunucusu hata verdi (HTTP ${r.status}).`);
  return r.json();
}
function make3D(subject, raw) {
  if (!nb) { toast('Önce bir not defteri aç.'); return; }
  if (!subject) {
    chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: raw },
      { id: uid(), role: 'assistant', via: '3D model', at: Date.now(), text: 'Neyin 3D modelini yapayım? Ör. “masa 3D modeli yap”, “3D model yap: kupa” ya da “/3d dişli çark”.' });
    renderChat(); persistChat(); return;
  }
  chatTask({ cmd: raw, via: '3D model', label: `“${subject}” için 3D model hazırlanıyor`, run: async (set, signal) => {
    let srv = null; try { srv = await window.defterHub?.server?.(true); } catch {}
    if (!srv?.ok) return { text: M3D_NO_SERVER };
    set('3D motoru (sand3d) denetleniyor…');
    let st; try { st = await m3dJson('/api/3d/status', null, signal); } catch (e) { return { text: String(e.message || e) }; }
    if (!st.available) return st.installing ? { text: 'sand3d şu an kuruluyor; bitince yeniden iste.' } : { text: st.reason || 'sand3d kullanılamıyor.', m3dInstall: !!st.canInstall };
    if (needModel()) return { text: 'Programı yazacak bir dil modeli seçili değil. Önce bir model seç (sohbette “model seç” yaz), sonra yeniden iste.' };
    let prev = null, last = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      set(attempt === 1 ? 'Model 3D programını yazıyor…' : `Program hata verdi; model düzeltiyor (${attempt}. deneme)…`);
      const reply = await complete(model3dMessages(subject, prev), { signal, maxTokens: 1600, temperature: 0.2 });
      const code = extractProgram(reply);
      if (!code) { last = { code: '', r: { error: 'Model bir program yazmadı.' } }; prev = { code: reply.slice(0, 1200), error: 'No python code block was found. Reply with ONE ```python code block that uses sand3d.' }; continue; }
      set(attempt === 1 ? 'Blender model kuruyor…' : `Blender model kuruyor (${attempt}. deneme)…`);
      const r = await m3dJson('/api/3d/build', { code, name: fileSlug(subject) }, signal);
      if (r.ok) {
        const bytes = Uint8Array.from(atob(r.glb), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: 'model/gltf-binary' });
        set('Önizleme resmi çiziliyor…');
        let thumb = null; try { thumb = (await (await import('./viewer3d.js')).snapshot3D(bytes.buffer.slice(0), 'glb'))?.blob || null; } catch {}
        const tries = attempt > 1 ? ` (${attempt}. denemede)` : '';
        return { kind: 'model3d', blob, thumb, text: `**${subject}** · 3D model hazır${tries}. Döndürmek için resme dokun.`,
          m3d: { subject, code, fname: `${r.name || fileSlug(subject)}.glb`, parts: r.parts, triangles: r.triangles, size: r.size, unit: r.unit, seconds: r.seconds, version: r.version } };
      }
      last = { code, r };
      if (['missing', 'busy', 'bad'].includes(r.kind)) break;
      prev = { code, error: r.detail || r.error };
    }
    const why = last?.r?.error || 'bilinmeyen hata';
    return { text: `“${subject}” için 3D model yapılamadı: ${why}\n\nDaha basit tarif etmeyi dene (ör. “dört ayaklı basit masa 3D modeli yap”) ya da daha güçlü bir model seç.`, kind: last?.code ? 'model3d' : undefined, m3d: last?.code ? { subject, code: last.code, failed: true } : undefined };
  } }).catch(() => {});
}
/* "3D motorunu kur": bilgisayarda Python 3.11/3.13 varsa ayrı bir ortama sand3d + bpy indirir (~400 MB). Sohbeti kilitlemez; mesaj ilerledikçe güncellenir. */
async function install3D(raw) {
  if (!nb) { toast('Önce bir not defteri aç.'); return; }
  const m = { id: uid(), role: 'assistant', via: '3D model', at: Date.now(), text: '3D motoru (sand3d) kurulumu başlatılıyor…' };
  if (raw) chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: raw });
  chat.push(m); renderChat();
  const paint = () => { const n = $(`#msgs .msg[data-mid="${m.id}"] .mBd`); if (n) n.innerHTML = md(m.text); };
  let srv = null; try { srv = await window.defterHub?.server?.(true); } catch {}
  if (!srv?.ok) { m.text = M3D_NO_SERVER; paint(); persistChat(); return; }
  try {
    const r = await m3dJson('/api/3d/install', {});
    if (r.available) { m.text = 'sand3d zaten kurulu. “masa 3D modeli yap” gibi yazabilirsin.'; paint(); persistChat(); return; }
    if (!r.ok) { m.text = r.error || 'Kurulum başlatılamadı.'; paint(); persistChat(); return; }
  } catch (e) { m.text = String(e.message || e); paint(); persistChat(); return; }
  const t0 = Date.now();
  const poll = async () => {
    let st = null; try { st = await m3dJson('/api/3d/status'); } catch {}
    const mins = Math.floor((Date.now() - t0) / 60000);
    if (st?.installing) { m.text = `sand3d ve Blender çekirdeği indiriliyor${mins ? ` (${mins} dk)` : ''}… Bu sırada sohbeti kullanabilirsin.\n\n${(st.installLog || []).slice(-3).map((l) => `_${l.replace(/[_*`]/g, ' ')}_`).join('\n')}`; paint(); setTimeout(poll, 4000); return; }
    m.text = st?.available ? `3D motoru kuruldu (sand3d ${st.version}, Blender ${st.bpy}). Şimdi “masa 3D modeli yap” gibi yazabilirsin.` : `Kurulum bitmedi: ${st?.lastInstallError || st?.reason || 'sunucuya ulaşılamadı'}`;
    paint(); persistChat();
  };
  setTimeout(poll, 2000);
}
const CUBE_SVG = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2z"/><path d="M4 7.2 12 11.6l8-4.4M12 11.6v9.6"/></svg>';
function model3dNode(m) {
  const d = m.m3d || {};
  const head = el('div'); head.innerHTML = md(m.text || '');
  const kids = [head];
  if (m.blob instanceof Blob) {
    const name = d.fname || 'model.glb';
    const open = () => showInVitrin(m, '3d');
    kids.push(el('button', { type: 'button', className: 'm3dPrev', title: '3D görüntüle: döndür, yakınlaştır', 'aria-label': `${d.subject || 'Model'}: 3D görüntüle`, onclick: open },
      m.thumb instanceof Blob ? el('img', { src: makeBlobUrl(m.thumb), alt: '', loading: 'lazy', decoding: 'async' }) : el('span', { className: 'm3dPh', innerHTML: CUBE_SVG }),
      el('span', { className: 'm3dBadge', textContent: '3D' })));
    const meta = [fmt3dSize(d.size, d.unit), d.parts ? `${d.parts} parça` : '', d.triangles ? `${Number(d.triangles).toLocaleString('tr-TR')} üçgen` : '', d.version ? `sand3d ${d.version}` : ''].filter(Boolean).join(' · ');
    if (meta) kids.push(el('small', { className: 'm3dMeta', textContent: meta }));
    kids.push(el('div', { className: 'm3dAct' },
      el('button', { type: 'button', className: 'btn sm primary', textContent: '3D görüntüle', onclick: open }),
      el('a', { className: 'btn sm', href: makeBlobUrl(m.blob), download: name, textContent: 'İndir (.glb)' })));
  }
  if (m.m3dInstall) kids.push(el('div', { className: 'm3dAct' }, el('button', { type: 'button', className: 'btn sm primary', textContent: '3D motorunu kur (~400 MB)', onclick: (e) => { e.currentTarget.disabled = true; m.m3dInstall = false; persistChat(); install3D(''); } })));
  if (d.code) {
    const code = el('div', { className: 'm3dCode', hidden: true }); code.innerHTML = md('```python\n' + d.code + '\n```');
    const tg = el('button', { type: 'button', className: 'btn sm m3dCodeBtn', textContent: d.failed ? 'Modelin yazdığı programı göster' : 'Programı göster', 'aria-expanded': 'false' });
    tg.onclick = () => { code.hidden = !code.hidden; tg.setAttribute('aria-expanded', String(!code.hidden)); tg.textContent = code.hidden ? (d.failed ? 'Modelin yazdığı programı göster' : 'Programı göster') : 'Programı gizle'; };
    kids.push(tg, code);
  }
  return el('div', { className: 'm3dMsg' }, ...kids);
}
/* yeniden üret: yazılan cümleyi yeniden ajana yönlendir ya da Araçlar adını çalıştır */
function redo(t) {
  if (naturalCmd(t)) return;
  const st = STUDIO.find((x) => x.label === t); if (st) return studio(st);
  const ty = Object.keys(TYPES).find((k) => TYPES[k].label === t); if (ty) return makeRich(ty);
  toast('Bu komut buradan yinelenmiyor; yeniden yazman yeter.'); /* komut modele soru diye gitmez */
}
/* ajanların kapsamadığı stüdyo işleri için açık emirler: "… çiz", "… videosu üret", "web'de … ara" */
/* Doğal stüdyo emirleri, araç adları, model/sistem ve stüdyo komutlarının tabloları: agents/route.js (Node'da derlemle sınanır). */
function toolCmd(t) {
  const id = toolMatch(t); if (!id) return false;
  const nm = TYPES[id]?.label || STUDIO.find((x) => x.id === id)?.label || 'Araç';
  return want(nm, () => { clearQ(); if (TYPES[id]) makeRich(id, t); else studio(STUDIO.find((x) => x.id === id), t); });
}
const HUB_AGENT = { 'Görsel soru': 'Görme ajanı', Dönüştür: 'Dönüştürme ajanı', Torrent: 'Torrent ajanı', Wayback: 'Wayback ajanı', Kaynak: 'Kaynak ajanı', Modeller: 'Model ajanı', Sistem: 'Sistem ajanı' };
/* take(): bekleyen ekler ancak iş onaylanınca alınır (onay kartı beklerken dosyalar kaybolmasın) */
function hubChat(t, via, fn, take) {
  return want(HUB_AGENT[via] || via, () => {
    clearQ(); const ctx = take?.();
    chatTask({ cmd: t, via, label: via, run: (set, signal) => fn(set, signal, ctx) }).catch(() => {});
  });
}
function toolChat(t) {
  const C = window.defterHub?.chat;
  /* kaynak: DOI, "magnet… kaynaklara ekle", künye satırı, .torrent + "kaynak ekle", "kaynakları torrent olarak paylaş" */
  const si = sourceIntent(t, pending.map((p) => p.file || p));
  if (si) {
    if (!nb) { toast('Kaynak eklemek için önce bir not defteri aç.'); return true; }
    /* "doi" / "künye": onay istemeden yardım; "künyeyi elle gir" ya da okunamayan "künye: …" satırı: form (kaydedince sohbete yazılır) */
    if (si.kind === 'citeHelp' || si.kind === 'citeForm') {
      clearQ();
      const form = si.kind === 'citeForm';
      chatTask({ cmd: t, via: 'Kaynak', label: 'Kaynak', run: async () => {
        if (!form) return { text: (await import('./srcadd-ui.js')).CITE_HELP };
        srcEd.create(si.title ? { title: si.title } : {});
        return { text: si.title ? `**Künye formu açıldı.** “${si.title.replace(/[*_`]/g, '')}” satırını künye olarak okuyamadım; yazar, yıl ve diğer alanları formda doldur. Kaydedince kaynak eklenir ve burada yazılır.` : '**Künye formu açıldı.** DOI yazıp “Bilgileri getir”e bas ya da alanları elle doldur. Kaydedince kaynak eklenir ve burada yazılır.' };
      } }).catch(() => {});
      return true;
    }
    const take = si.kind === 'torrentFile' ? () => { const files = pending.map((p) => p.file || p); pending = []; renderPending(); return files; } : null;
    return hubChat(t, 'Kaynak', async (set, signal, files) => (await import('./srcadd-ui.js')).chatSource(si, t, set, signal, files || []), take);
  }
  /* torrent: ekli dosyalardan .torrent + magnet, .torrent dosyasını ya da magnet bağlantısını oku (indirme yok) */
  const tor = torrentIntent(t, pending.map((p) => p.file || p));
  if (tor === 'studio') { if (!window.defterHub) return false; clearQ(); window.defterHub.open('convert:torrent'); return true; }
  if (tor) {
    const take = tor === 'magnet' ? null : () => { const files = pending.map((p) => p.file || p); pending = []; renderPending(); return files; };
    return hubChat(t, 'Torrent', async (set, signal, files) => (await import('./torrent-ui.js')).chatTorrent(tor, t, files || [], set, signal), take);
  }
  /* wayback: "example.com'u wayback'ten indir" → arşiv ZIP'i sohbete; "… arşivini kaynak ekle" → arşiv kopyası künyesiyle kaynak olur */
  const wb = pending.length ? null : waybackIntent(t);
  /* "wayback" / "wayback nasıl kullanılır": onay istemeden kısa yardım (ayrı form yok, her şey yazıyla) */
  if (wb?.mode === 'help') {
    if (!nb) { toast('Wayback için önce bir not defteri aç.'); return true; }
    clearQ(); chatTask({ cmd: t, via: 'Wayback', label: 'Wayback', run: async () => ({ text: (await import('./wayback-ui.js')).WAYBACK_HELP }) }).catch(() => {});
    return true;
  }
  if (wb) return hubChat(t, 'Wayback', async (set, signal) => (await import('./wayback-ui.js')).chatWayback(wb, t, set, signal, { messages: chat.slice(0, -2) }));
  /* ekli fotoğraf + düzenleme isteği görsel soruya gitmez; fotoğraf düzenleme ajanı yapar */
  if (pending.some((p) => p.img) && visionOk() && !CONV_RX.test(t) && !editRequest(t, { hasImage: true })) {
    const takeImgs = () => { const imgs = pending.filter((p) => p.img).map((p) => p.file); pending = pending.filter((p) => !p.img); renderPending(); return imgs; };
    return hubChat(t, 'Görsel soru', async (set, signal, imgs) => {
      set(`${imgs.length} görsel modele gönderiliyor…`);
      const parts = [{ type: 'text', text: t }];
      for (const f of imgs) parts.push({ type: 'image_url', image_url: { url: await new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(f); }) } });
      const out = await complete([{ role: 'user', content: parts }], { signal, maxTokens: CFG.maxTokens });
      return { text: out || 'Model boş yanıt verdi.' };
    }, takeImgs);
  }
  const cv = pending.length && t.match(CONV_RX);
  if (cv) {
    const takeFiles = () => { const files = pending.map((p) => p.file || p); pending = []; renderPending(); return files; };
    return hubChat(t, 'Dönüştür', async (set, signal, files) => {
      set(`${files.length} dosya ${cv[1].toUpperCase()} biçimine dönüştürülüyor…`);
      const { convertFile } = await import('./convert.js');
      const out = await convertFile(files, cv[1].replace(/^metne$/i, 'metin'));
      if (out.length === 1 && /^(image|audio|video)\//.test(out[0].blob?.type || '')) return { blob: out[0].blob, text: `Dönüştürüldü · ${out[0].name}` };
      return { kind: 'files', text: `**Dönüştürüldü** · ${out.length} dosya`, files: out.map((x) => ({ name: x.name, blob: x.blob, size: x.blob?.size })) };
    }, takeFiles);
  }
  if (!C) return false;
  const h = hubMatch(t);
  if (!h) return false;
  if (h.kind === 'hfKey') { clearQ(); hfCard(t); return true; }
  if (h.kind === 'use' || h.kind === 'download') { modelByName(t, h.arg, (set, sg) => C[h.kind](h.arg, set, sg)); return true; }
  const via = h.kind === 'models' || h.kind === 'hf' ? 'Modeller' : 'Sistem';
  const fn = { models: C.models, hf: (set, sg) => C.hf(h.arg, set, sg), updateCheck: C.updateCheck, updateApply: C.updateApply, cleanup: C.cleanup, sysInfo: C.sysInfo }[h.kind];
  return hubChat(t, via, fn);
}
/** "gemma 3 1b indir", "qwen kullan": Class sunucusu açıksa işi onayla Model ajanı yapar (own). Değilse bağlı sunucudaki model seçilir, tarayıcı modeli
    boyutuyla sorulur; ad bilinmiyorsa liste açılır. */
async function modelByName(t, name, own) {
  if (!nb) { toast('Model seçmek için önce bir not defteri aç.'); return; }
  if (await srvUp()) { askAgentCard(t, { name: HUB_AGENT.Modeller, fn: () => { clearQ(); chatTask({ cmd: t, via: 'Modeller', label: 'Modeller', run: own }).catch(() => {}); } }); return; }
  clearQ(); userSaid(t); renderChat();
  const api = { ...CFG.api }, ids = api.base ? (await askServer(api, 8000)).ids || [] : [], hit = pickByText(ids.map((x) => ({ id: x, name: x })), name, (x) => x.name);
  if (cloudModel(name)) { classSay(`“${name}” internette çalışan bir model. ${NO_CLOUD}`, 'Model'); return; } /* adı değiştirilmiş bulut modeli: liste sorulunca öğrenildi */
  if (hit.kind === 'one') { useServer({ ...api, model: hit.item.id }); classSay(`Sohbet modeli **${hit.item.id}** oldu (${serverName(api)}).`, 'Model'); return; }
  if (hit.kind === 'many') { classSay(`“${name}” ${serverName(api)} içinde birden çok modele uyuyor: ${hit.items.slice(0, 8).map((x) => x.id).join(', ')}. Tam adıyla yaz: “modeli ${hit.items[0].id} yap”.`, 'Model'); return; }
  const p = presetByText(t); if (!p || p === 'many' || capabilityNote().blocked) {
    if (!p) classSay(`“${name}” adında bir model bulamadım; aşağıdaki listeden seç.`, 'Model');
    openModels('chat', 'Sohbet'); const r = p === 'many' ? await window.defterModels?.answer?.(name) : ''; if (r) classSay(r, 'Model'); return;
  }
  await cachedModelMap(); const card = stepCard({ title: presetShort(p), via: 'Model' }), W = Object.fromEntries(ONB.model.options.map((o) => [o.v, o]));
  const go = () => modelWait(card, p, { ready: () => card.end(`Sohbet artık **${shortModel(engine.label)}** ile çalışıyor.`), fail: offer });
  function offer(why = '') {
    card.chose(''); card.ask({ title: presetShort(p), short: 'Model', who: `${presetSize(p)} · bir kez iner, sonra internetsiz çalışır. İndireyim mi?`,
      opts: [{ label: W.get.label, rec: true, say: W.get.words, run: go }, { label: W.pick.label, say: W.pick.words, run: () => { card.drop(); openModels('chat', 'Sohbet'); } }],
      cancel: { label: W.later.label, say: W.later.words, run: () => card.drop() }, tip: '“indir” ya da “şimdi değil” yazman yeter.' });
    if (why) card.note(why);
  }
  if (presetCached(p)) go(); else offer();
}
function studioText(t) {
  if (toolChat(t)) return true;
  const so = studioOpen(t);
  if (so && window.defterHub) { q.value = ''; fitBox(); window.defterHub.open(so); return true; }
  if (!pending.length && STT_BARE.test(t)) return want('Yazıya dökme ajanı', () => { clearQ(); studioCmd('stt', '', t); });
  const u = t.match(URL_ADD);
  if (u && URL_VERB.test(t) && !/youtu\.?be/i.test(u[1])) {
    if (!nb) { toast('Kaynak eklemek için önce bir not defteri aç.'); return true; }
    const G = window.defterHub?.gen; if (!G?.page) { toast('Web stüdyosu yüklenemedi.'); return true; }
    const url = trimUrl(u[1]); /* parantezle biten adres bozulmaz: …/Merkür_(gezegen) */
    /* sayfayı okuyup kaynak yapmak model istemez (tür 'page': onaydan sonra doğrudan yerel sunucu okur) */
    return want('Web ajanı', () => { clearQ();
    chatTask({ cmd: t, via: 'Web', label: 'Sayfa okunuyor', run: async (set, signal) => {
      const nbId = nb.id, { page: pg } = await (await import('./srcadd-ui.js')).addUrl(url, { set, signal, nbId }); /* pencereden eklenenle aynı kayıt: adresi içinde, türü Web */
      const how = pg.viaLabel ? `\n\n_Okundu: ${pg.label && pg.label !== 'Web' ? `${pg.label}, ` : ''}${pg.viaLabel}${pg.third ? ' (üçüncü taraf okuyucu)' : ''}${pg.note ? ` · ${pg.note}` : ''}_` : '';
      return { text: `**Kaynak eklendi · ${pg.title}**\n\n${url}${how}\n\n${pg.text.slice(0, 360).trim()}${pg.text.length > 360 ? '…' : ''}` };
    } }).catch(() => {}); }, 'page');
  }
  return false;
}
const MIN_AGENT_SCORE = 8;
const STUDY_TOOL = { 'study.quiz': 'quiz', 'study.summary': 'ozet' }; /* bu iki iş Araçlar'daki Quiz ve Özet ile aynı yoldan yapılır */
const OWN_FILES = new Set(['image.edit', 'file.convert', 'code.review', 'audio.transcribe']); /* dosyayı kendisi işleyen ajanlar: dosya ayrıca kaynak olarak eklenmez */
function runAgent(route, t) {
  return want(route.name, () => {
    const files = pending; pending = []; renderPending();
    const rq = replyTo; cancelReply(); clearQ();
    if (STUDY_TOOL[route.pluginId]) { studyThis(STUDY_TOOL[route.pluginId], t, files, rq).catch((e) => toast(e?.message || 'Başlatılamadı.')); return; }
    if (files.length && !OWN_FILES.has(route.pluginId)) ingestFiles(files.filter((f) => f.ok).map((f) => f.file));
    window.defterAgents.run(route, { text: t, files, reply: rq });
  });
}
/** "özetle" / "quiz hazırla" + ek dosya, web adresi, iki noktadan sonra yapıştırılan yazı ya da yanıtlanan uzun mesaj: iş yalnız onunla yapılır (dosya ve sayfa önce okunur,
    kaynaklara da eklenir). Hiçbiri yoksa defterin seçili kaynaklarıyla. Okunamazsa neden okunamadığı yazılır, modele boş istek gitmez. */
async function studyThis(id, t, files, rq) {
  const tool = (base) => (TYPES[id] ? makeRich(id, t, base) : studio(STUDIO.find((x) => x.id === id), t, base));
  const docs = files.filter((f) => f.ok); if (files.length && !docs.length) return sendPlain(t, { files, rq }); /* yalnız fotoğraf: yazı olarak okunamaz, soru olarak gider */
  const after = docs.length ? '' : /^[^:\n]{0,60}(?::(?!\/\/)|\n)\s*([\s\S]+)$/.exec(t)?.[1] || '', said = after.replace(/https?:\/\/\S+/gi, '').trim().length >= 40 ? after.trim() : '';
  const url = docs.length || said ? '' : trimUrl(/https?:\/\/\S+/i.exec(t)?.[0] || ''), quoted = !docs.length && !said && !url && rq ? plain(chat.find((x) => x.id === rq.id)?.text) : '';
  if (needModel()) { giveBack(t, files, rq); return null; }
  const on = [], bad = [];
  if (docs.length) {
    const read = await readAtts(t, files, rq); if (!read) return null;
    for (const r of read) if (r.src) on.push(r.src); else bad.push(`${r.name}: ${r.err}`);
  } else if (url) {
    const at = nb.id, ctl = beginTask('okuma'); if (!ctl) { giveBack(t, files, rq); return null; }
    showGen(true, 'Sayfa okunuyor…');
    try { const { addUrl } = await import('./srcadd-ui.js'); const r = await raceAbort(addUrl(url, { nbId: at, signal: ctl.signal }), ctl.signal); if (r?.source) on.push(r.source); }
    catch (e) { if (!ctl.signal.aborted) bad.push(String(e?.message || e)); }
    finally { showGen(false); endTask(ctl); }
    if (ctl.signal.aborted || nb?.id !== at) { giveBack(t, files, rq); toast('Okuma durduruldu; yazın kutuda duruyor.'); return null; }
  } else if (said) on.push({ title: 'Yapıştırdığın yazı', text: said });
  else if (quoted.length >= 200) on.push({ title: `${rq.who} mesajı`, text: quoted });
  const atts = files.map(attOf); for (const f of files) if (f.url) URL.revokeObjectURL(f.url);
  if (on.length) return tool({ on, atts, rq });
  if (!docs.length && !url) return tool({ rq });
  chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: t, ...(atts.length ? { atts } : {}), ...(rq ? { reply: rq } : {}) });
  classSay(`${docs.length ? 'Dosyayı' : 'Sayfayı'} okuyamadım, bu yüzden işe başlamadım.${bad.length ? `\n\n${bad.map((x) => `- ${x}`).join('\n')}` : ''}\n\n${docs.length ? 'Yazısını kopyalayıp “özetle: …” diye yapıştırabilirsin.' : 'Sayfadaki yazıyı kopyalayıp “özetle: …” diye yapıştırabilirsin.'}`, 'Kaynaklar');
  return null;
}
/* sohbetteki son fotoğraf: üretilen / düzenlenen görsel ya da kullanıcının eklediği görsel */
function lastChatImage() {
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m.img || /^image\//.test(m.blob?.type || '')) return { m };
    const a = (m.atts || []).filter((x) => /^image\//.test(x.type || '') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(x.name || '')).at(-1);
    if (a) return { m, a };
  }
  return null;
}
async function chatImageFile({ m, a }) {
  let b = null;
  if (a) b = await attBlob(a);
  else if (m.blob instanceof Blob) b = m.blob;
  else if (m.img) b = await (await fetch(m.img)).blob();
  if (!b) throw new Error('Sohbetteki son fotoğrafın dosyası bu cihazda yok; fotoğrafı yeniden ekleyip yaz.');
  const name = a?.name || `class-gorsel.${b.type === 'image/jpeg' ? 'jpg' : 'png'}`;
  return new File([b], name, { type: b.type || 'image/png' });
}
/* komut kutusu yok: yazılan cümle önce ajanlara, sonra açık stüdyo emirlerine bakılır.
   Her yol işini want(ajan adı, iş) ile bildirir; naturalCmd önce yalnız planlar, sonra onay kartıyla sorar. */
const STUDIO_AGENT = { image: 'Görsel ajanı', tts: 'Seslendirme ajanı', music: 'Müzik ajanı', video: 'Video ajanı', web: 'Web araştırma ajanı', stt: 'Yazıya dökme ajanı' };
function routeCmd(t) {
  { const g = godmodeIntent(t) || (t.length <= 400 ? godmodeIntent(trRestore(t)) : null); if (g) return godmodeCmd(g, t); }
  /* yapıştırılan uzun "bilgi sistemi" istemi (yönetici sentezi, çelişkiler ve boşluklar…): 400 karakteri aşsa da araca gider */
  if (!pending.length && ksysPasted(t)) return want('Bilgi sistemi', () => { clearQ(); studio(STUDIO.find((x) => x.id === 'sistem'), t); });
  if (t.length > 400) return false;
  t = trRestore(t); /* "gorsel ciz", "ozet cikar" gibi Türkçe karaktersiz komut sözcükleri onarılır (agents/trfix.js) */
  if (!pending.length && openLast(t)) return true; /* hazır çıktı: “quizi göster” */
  const gm = t.match(/^(?:görev|kodlama görevi|yeni görev)\s*[:：]\s*([\s\S]+)$/i);
  if (gm && window.defterTasks) { q.value = ''; fitBox(); window.defterTasks.open({ description: gm[1].trim() }); return true; }
  /* bilimsel araştırma: sohbet kutusunda Bilim/Derin kipi açıksa ya da cümle makale/literatür istiyorsa */
  const sci = pending.length ? null : sciMode !== 'off' ? sciMode : sciIntent(t);
  if (sci) return want('Bilimsel araştırma ajanı', () => { clearQ(); sciAsk(t, sci).catch((e) => { if (!nb || /Başka bir işlem/.test(e?.message)) toast(e?.message || 'Araştırma başlatılamadı.'); }); });
  const sf = pending.length ? null : srcFindIntent(t);
  if (sf) return want('Kaynak', () => { clearQ(); findSources(sf.topic, t); });
  if (!pending.length && model3dInstallIntent(t)) return want('3D model', () => { clearQ(); install3D(t); });
  const m3 = pending.length ? null : model3dIntent(t);
  if (m3) return want('3D model', () => { clearQ(); make3D(m3.subject, t); });
  if (!pending.length && toolCmd(t)) return true;
  if (studioText(t)) return true;
  /* düzenleme isteği ama fotoğraf eklenmemiş: sohbetteki son fotoğraf düzenlenir ("bunu siyah beyaz yap") */
  if (!pending.some((p) => p.img) && window.defterAgents && editRequest(t, { hasImage: !!lastChatImage() })) {
    const src = lastChatImage();
    if (src) return want('Fotoğraf düzenleme ajanı', () => {
      clearQ();
      chatImageFile(src).then((file) => window.defterAgents.run({ pluginId: 'image.edit', score: 99, name: 'Fotoğraf düzenleme ajanı' }, { text: t, files: [file] }))
        .catch((e) => toast(e?.message || 'Fotoğraf açılamadı.'));
    });
  }
  const route = window.defterAgents?.match?.(t, { files: pending });
  if (route && route.score >= MIN_AGENT_SCORE) return runAgent(route, t);
  const nat = natMatch(t);
  if (nat) return want(STUDIO_AGENT[nat.kind] || 'Stüdyo', () => { clearQ(); studioCmd(nat.kind, nat.arg, t); });
  return false;
}
let planOnly = null;
let qKeep = null; /* komut yeniden denenirken (redoCmd) kutuda duran yarım yazı: komut kutudan alınınca yerine geri konur */
const clearQ = () => { const kept = qKeep; qKeep = null; q.value = kept || ''; fitBox(); if (kept) q.dispatchEvent(new Event('input')); else saveDraft(); };
/** Bir yol işini bildirir: plan aşamasındaysa yalnız kaydeder, değilse hemen çalıştırır. */
function want(name, fn, kind) {
  if (planOnly) { planOnly.name = name; planOnly.fn = fn; if (kind) planOnly.kind = kind; return true; }
  fn(); return true;
}
/** Yazılan (ya da söylenen) cümle bir ajana gidiyorsa çalıştırmadan önce her zaman sorar (onay kartı). */
function naturalCmd(t) {
  const plan = {}; planOnly = plan;
  let hit = false; try { hit = routeCmd(t); } finally { planOnly = null; }
  if (!hit) return false;
  if (plan.fn) askAgentCard(t, plan);
  return true;
}

/* ---------------- Sohbet eylem kartları ----------------
   1) Ajan onayı: yazılan cümle bir ajana gidecekse önce "X ajanını çağırayım mı?" diye sorulur; "tamam" yazmak da yeter.
   2) Ayarlar sohbetten: "model seç", "sunucu seç", "ollama adresini … yap", "ayarlarımı göster"…
   Bekleyen kart sohbet geçmişine kaydedilmez; işleyicileri ve DOM'u yalnız bellekte durur. Sunucu anahtarı yalnız
   karttaki parola alanında yaşar: mesaj nesnesine, geçmişe, modele ya da loglara yazılmaz. */
const cardDom = new Map();
function pushCard(card, build) {
  const m = { id: uid(), role: 'assistant', via: card.via || 'Class', at: Date.now(), card, text: card.title || '' };
  const node = el('div', { className: 'ccCard' + (card.cls ? ' ' + card.cls : '') }); build(node, m);
  cardDom.set(m.id, node); chat.push(m); renderChat(); return m;
}
function dropCard(m) { cardDom.delete(m.id); const i = chat.indexOf(m); if (i >= 0) chat.splice(i, 1); }
/** Kartı düz bir sonuç mesajına çevirir (kaydedilir; anahtar içermez). */
function settleCard(m, text, extra = {}) { cardDom.delete(m.id); delete m.card; Object.assign(m, { text, ...extra }); renderChat(); persistChat(); }
const cardNode = (m) => cardDom.get(m.id) || el('div', { className: 'ccCard', textContent: 'Bu istek artık beklemiyor; yeniden yaz.' });
const cardBtn = (label, onclick, cls = '') => el('button', { type: 'button', className: 'btn sm ' + cls, textContent: label, onclick });

/* ---------- Adım adım soru kartı ----------
   Sohbetteki kart tek seferde tek soru sorar. Cevap verilince soru kartın üstünde "✓ Soru: cevap" satırına döner, altında
   sıradaki soru açılır. Seçenekler numaralıdır: dokunmak, numarasını ya da adını yazmak (söylemek) yeter. Kart bitince ✓
   satırları ve sonuçla düz bir mesaja döner (kaydedilir; anahtar içermez). Anlaşılmayan yazı sohbete gider, soru bekler.
   Soru: { title, short (✓ satırındaki ad), quote, files, who (metin ya da düğüm), body (düğümler), tip,
           opts: [{ label, sub, say: [eş anlamlılar], rec (önerilen), disabled, run }], free(t) → yazılan serbest cevap,
           next: yazıyla yalnız hemen ardından cevaplanır; araya başka bir mesaj girdiyse yazılan söz sohbete gider, kartın düğmeleri çalışmayı sürdürür } */
let stepWait = null;
function stepCard({ title = '', via = 'Class', cls = '' } = {}) {
  const done = []; let q = null, node = null, note = '', wait = '', chosen = '', askedAt = 0;
  const m = pushCard({ title, via, cls: 'ccStep' + (cls ? ' ' + cls : '') }, (n) => { node = n; });
  const alive = () => chat.includes(m) && cardDom.has(m.id);
  const record = () => { if (q && chosen) done.push({ q: q.short || q.title, a: chosen }); chosen = ''; };
  const doneMd = () => done.map((d) => `- **${d.q}:** ${d.a} ✓`).join('\n');
  function paint() {
    if (!node) return;
    const kids = [];
    if (done.length) kids.push(el('ol', { className: 'ccDone' }, ...done.map((d) => el('li', {}, el('span', { className: 'ccTick', innerHTML: IC.check, ariaHidden: 'true' }), el('span', {}, el('b', { textContent: d.q + ':' }), ' ' + d.a)))));
    if (q) {
      kids.push(el('b', { className: 'ccTitle', textContent: q.title }));
      if (q.quote) kids.push(el('q', { className: 'ccQuote', textContent: q.quote }));
      if (q.files) kids.push(el('small', { className: 'ccFiles', textContent: q.files }));
      if (q.who) kids.push(typeof q.who === 'string' ? el('small', { className: 'ccWho', textContent: q.who }) : q.who);
      if (q.body) kids.push(...[].concat(q.body).filter(Boolean));
      if (q.opts?.length) kids.push(el('div', { className: 'ccSeg ccOnbOpts col', role: 'group', ariaLabel: q.title }, ...q.opts.map((o, k) => el('button', { type: 'button', className: 'ccOpt' + (o.rec ? ' rec' : '') + (o.on ? ' on' : ''), ariaPressed: o.on ? 'true' : null, disabled: !!(o.disabled || wait), onclick: () => S.pick(k) },
        el('span', { className: 'ccNo', textContent: String(k + 1) }), el('b', {}, o.label, o.rec ? el('i', { className: 'ccRec', textContent: 'önerilen' }) : '', o.on ? el('i', { className: 'ccRec', textContent: 'şu an' }) : ''), o.sub ? el('small', { textContent: o.sub }) : ''))));
    }
    if (wait) kids.push(el('small', { className: 'ccWho ccBusy', role: 'status', textContent: wait }));
    else if (note) kids.push(el('small', { className: 'ccWarn ccNeed', role: 'status', textContent: note }));
    if (q?.tip) kids.push(el('small', { className: 'ccTip', textContent: q.tip }));
    if (q?.cancel !== false && q) kids.push(el('div', { className: 'ccBtns' }, cardBtn(q.cancel?.label || 'Vazgeç', () => (q.cancel?.run || S.drop)(), 'ghost')));
    node.replaceChildren(...kids);
  }
  const S = {
    m, alive,
    get q() { return q; },
    get waiting() { return !!wait; },
    /** sıradaki soru: önceki sorunun cevabı ✓ satırına geçer */
    ask(nq) { record(); q = nq; note = ''; wait = ''; askedAt = Date.now(); paint(); stepWait = S; onbShow(m); return S; },
    chose(label) { chosen = label; },
    /** geri dönülen yere kadarki ✓ satırlarını siler (n: o andaki S.steps) */
    get steps() { return done.length; },
    rewind(n) { chosen = ''; done.length = Math.min(n, done.length); },
    addClass(c) { cardDom.get(m.id)?.classList.add(c); if (node) node.classList.add(c); },
    note(x) { note = x || ''; wait = ''; paint(); },
    busy(x) { wait = x || ''; paint(); },
    /** kart biter: ✓ satırları + sonuç düz mesaj olarak kalır */
    end(text, extra = {}) {
      record(); if (stepWait === S) stepWait = null; if (!alive()) return;
      const [head, ...rest] = String(text || '').split('\n\n'); /* sonuç başlığı üstte, altında ✓ adımlar, sonra ayrıntı */
      settleCard(m, [head, doneMd(), ...rest].filter(Boolean).join('\n\n'), { via, ...extra });
    },
    drop() { if (stepWait === S) stepWait = null; if (alive()) { dropCard(m); renderChat(); persistChat(); } },
    pick(k) {
      const o = q?.opts?.[k]; if (!o || o.disabled || wait || !alive()) return false;
      chosen = o.done || o.label;
      return Promise.resolve().then(() => o.run?.(o)).catch((e) => S.note('Olmadı: ' + (e?.message || e)));
    },
    /** yazılan (söylenen) cevap: numara, seçenek adı ya da sorunun serbest cevabı. Sonra açılan bir kart varsa cevap onundur
        (model listesi sohbetteki eski yerinde yeniden açılabildiği için onda sıra değil açılış zamanı sayılır). */
    answer(t, under = false) { /* under: üstteki model listesi bu yazıyı tanımadı */
      if (!alive() || !q) return false;
      if (!under && window.defterModels?.inChat?.() && pickCard && (pickCard.shownAt || 0) >= askedAt) return false;
      const after = chat.slice(chat.indexOf(m) + 1); if (after.some((x) => x.card && x !== pickCard)) return false;
      /* guard: geri alınamayan işi soran kart. Kullanıcı arada başka bir şey yazdıysa "2", "evet sil" başka bir sorunun cevabı olabilir: yalnız düğmenin
         tam adı geçer. Uygulamanın kendi haberleri ("Kaynak eklendi", "Süre doldu") soru sormaz, sayılmaz. */
      const asked = after.some((x) => x.role === 'user'), late = !!q.guard && asked;
      if (q.next && asked) return false;
      const k = stepMatch(t, q.opts || [], { full: late, about: q.title });
      if (wait) { if (k >= 0) { toast(wait); return true; } return false; }
      if (k >= 0) return S.pick(k);
      if (stepTwin(t, q.opts || [])) { S.note('Bu adda birden çok seçenek var; numarasını yaz ya da dokun.'); return true; }
      if (late) return false;
      if (q.guard && stepDanger(t, q.opts || [], q.title)) { S.note(q.guard); return true; }
      if (q.cancel !== false && stepMatch(t, [{ label: q.cancel?.label || 'Vazgeç', say: ['vazgec', 'iptal', 'kapat', 'bosver', ...(q.cancel?.say || [])] }]) === 0) return Promise.resolve((q.cancel?.run || S.drop)());
      const r = q.free?.(t); return r ? Promise.resolve(r) : false;
    },
    /** sesli kipte okunacak soru ve seçenekler */
    speak() {
      if (!q) return (wait || note || '').replace(/[*_`]/g, '');
      const os = (q.opts || []).map((o, k) => (o.disabled ? '' : `${k + 1}: ${o.label}`)).filter(Boolean).join('; ');
      return [note, q.title, os ? os + '.' : ''].filter(Boolean).join(' ');
    },
  };
  return S;
}
/** Bekleyen adım kartına yazılmış cevap mı? Öyleyse uygular (dönen değer doğru / söz). */
const stepAnswer = (t, under) => (stepWait?.alive() ? stepWait.answer(t, under) : false);

let askCard = null;
/* ---------- İşi yapacak model ----------
   Her iş bu cihazda ya da kendi ağında yapılır: tarayıcıdaki GGUF (wllama), Class sunucusu (llama-server, Stable Diffusion, Whisper), Ollama / LM Studio.
   jobState yalnız doğrulanabilen durumu söyler: hazır ('yes') · hazırlanabilir ('prep': model iniyor, son model cihazdan açılır, kayıtlı sunucuya bağlanılır) · model yok (''). */
const KIND_CAT = { text: 'chat', web: 'chat', vision: 'chat', image: 'image', tts: 'audio', stt: 'audio', music: 'music', video: 'video' };
const TEXT_KINDS = new Set(['text', 'web', 'vision']);
/** Model listesi (sohbette; defter açık değilse pencerede) */
const openModels = (cat = 'chat', task = 'Sohbet') => (window.defterModels ? window.defterModels.open(cat, { task }) : $('#modelDlg').showModal());
const srvUp = async () => { try { return !!(await window.defterHub?.server?.())?.ok; } catch { return false; } };
const shortModel = (label) => plainModel(label).replace(/\s*\([^)]*\)$/, ''); /* "Gemma 3 1B IT (Google Edge · Önerilen)" → "Gemma 3 1B IT" */
async function jobState(kind) {
  if (TEXT_KINDS.has(kind)) {
    if (chatReady()) return { ok: 'yes', text: shortModel(engine.label) };
    const j = presetDl(); if (j) return { ok: 'prep', how: 'dl', id: j.meta.preset, text: `${j.label} (iniyor)` };
    const lm = lastSource(); if (restoring || (lm && (await cachedModelMap()).has(lm.url))) return { ok: 'prep', how: 'gguf', text: `${lm ? shortModel(lm.label) : 'son model'} (cihazından açılır)` };
    if (CFG.api.base) return { ok: 'prep', how: 'api', text: serverLabel(CFG.api) };
    return engine.kind === 'demo' ? { ok: 'yes', text: 'deneme motoru' } : { ok: '' };
  }
  if (!['image', 'tts', 'stt'].includes(kind)) return (await srvUp()) ? { ok: 'yes', text: 'Class sunucusu' } : { ok: '' };
  const to = await window.defterHub?.gen?.route?.(kind);
  if (to === 'server') return { ok: 'yes', text: `Class sunucusu · ${{ image: 'Stable Diffusion', tts: 'Türkçe seslendirme', stt: 'Whisper' }[kind]}` };
  if (to === 'api') return { ok: 'yes', text: `${serverName(CFG.api)} · ${CFG.media[kind]}` };
  if (to !== 'browser') return kind === 'image' && (await srvUp()) ? { ok: '', how: 'noimg' } : { ok: '' }; /* sunucu açık ama içinde görsel modeli yok */
  return DLQ.get(WEBIMG_JOB)?.state === 'done' || (await webImgCached()) ? { ok: 'yes', text: 'bu tarayıcıda · Janus-Pro 1B (WebGPU; indirildi)' } : { ok: '', how: 'webimg' };
}
/* Modeli indirip açar (cihazdaysa yalnız açar); kart ilerlemeyi canlı yazar. ready: sohbet açıldı · fail(neden): indirilemedi, durduruldu ya da açılamadı */
function modelWait(card, p, { ready, fail, opts = [] }) {
  const id = presetJob(p.id), was = chatReady() ? engine.label : '', who = el('small', { className: 'ccWho' });
  let over = false, opening = modelState === 'busy';
  const active = () => ['queued', 'downloading'].includes(DLQ.get(id)?.state);
  const paint = () => { who.textContent = active() ? jobText(DLQ.get(id)) : opening ? 'Model açılıyor; ilk seferde biraz sürebilir.' : 'Hazırlanıyor…'; };
  const stop = () => { over = true; off(); engineWatch.delete(look); };
  /* loadModel nedeni motor etiketinden hemen sonra yazar; bu arada yükleme yeniden başladıysa beklenir */
  const failed = (why = '') => setTimeout(() => { if (over || (!why && (active() || modelState === 'busy'))) return; stop(); if (card.alive()) fail(why || $('#dlText').textContent || 'Model açılamadı.'); }, 0);
  const look = () => {
    if (over) return; if (!card.alive()) return stop();
    if (chatReady() && modelState === 'ok' && (engine.label !== was || engine.label === p.name)) { stop(); return ready(); } /* bu model ya da kullanıcının o sırada açtığı başka biri */
    if (modelState === 'busy') opening = true; else if (opening && !active()) return failed();
    paint();
  };
  const off = DLQ.on((j) => { if (j.id === id) j.state === 'error' ? failed(`İndirilemedi: ${dlWhy(j.error)}`) : j.state === 'cancelled' ? failed('İndirme durduruldu.') : look(); });
  card.chose('');
  card.ask({ title: `${presetShort(p)} hazırlanıyor`, short: 'Model', who, opts, tip: 'Bu sırada başka iş yapabilirsin; bitince kendiliğinden sürer.', cancel: { label: 'Durdur', say: ['hayir', 'simdi degil', 'sonra', 'daha sonra', 'istemiyorum'], run: () => { if (!DLQ.cancel(id)) toast('Model açılıyor; biraz bekle.'); } } });
  engineWatch.add(look); paint();
  usePreset(p.id).then((j) => { if (!j?.id) failed(); }, (e) => failed(String(e?.message || e)));
}
/* Seçim tanımayan işler (dönüştürme, sistem): yalnız onay sorulur */
async function plainHint(kind) {
  if (kind === 'translate') return mtWhoHint();
  if (kind === 'convert') return 'tarayıcı (dosyalar cihazdan çıkmaz)';
  if (kind === 'm3u') return 'tarayıcı (Class sunucusu açıksa bağlantılar oradan denenir)';
  if (kind === 'multi') {
    const G = window.defterGodmode; await G?.probeGateway().catch(() => {}); const n = G?.targets() || [];
    return n.length ? `${n.length} model — ${n.map((x) => x.label).join(', ')}${n.length === 1 ? ' (karşılaştırma için ikinci bir yerel model gerekir)' : ''}` : 'bağlı model yok (önce “model seç” yaz)';
  }
  return (await srvUp()) ? 'Class sunucusu' : 'Class sunucusu gerekiyor (şu an bağlı değil)';
}
/* Ajan onayı: "X ajanını çağırayım mı?" (Tamam / Hayır). Model hazırsa iş başlar; son model cihazdan açılabiliyorsa açılır. Hiç model yoksa aynı kart uygun
   bir model önerir; model açılınca iş kendiliğinden sürer. Onay verilmeden hiçbir şey inmez: ikinci adımda "tamam" yetmez, "indir" ya da modelin adı gerekir. */
function askAgentCard(t, plan) {
  const files = pending; pending = []; renderPending();
  const rq = replyTo; cancelReply(); clearQ();
  if (askCard) { engineWatch.delete(askCard.refresh); askCard.card.drop(); pending = askCard.files; renderPending(); askCard = null; } /* cevaplanmayan önceki kartın ekleri kutuya döner */
  const label = agentLabel(plan.name), kind = plan.kind || agentKind(label); /* mini ajanlar türünü kendisi verir (ad "Görsel…" olsa bile yazı işi) */
  const cat = KIND_CAT[kind], text = TEXT_KINDS.has(kind), title = `${accusative(label)} çağırayım mı?`;
  let finished = false, checking = false, approved = false, st = null, stage = 'ask', offer = null;
  const card = stepCard({ title, via: label, cls: 'ccAsk' }), m = card.m;
  const finish = () => { finished = true; engineWatch.delete(refresh); card.drop(); if (askCard?.m === m) askCard = null; };
  const start = () => { finish(); withOwn(files, rq, plan.fn); return 'ran'; };
  const no = { label: 'Hayır, sohbet et', sub: 'Mesajın ajana değil, sohbete gider.', say: ['hayir', 'vazgec', 'iptal'], run: () => go('no') };
  const whoEl = el('small', { className: 'ccWho', textContent: 'İşi yapacak: bakılıyor…' });
  const paintWho = () => { whoEl.textContent = st.ok ? `İşi yapacak: ${st.text}` : text || st.how === 'webimg' ? 'Bu iş için model yok; “tamam” dersen birlikte seçeriz.' : st.how === 'noimg' ? 'Bilgisayarındaki Class sunucusunda görsel modeli yok.' : 'İşi yapacak: Class sunucusu gerekiyor (şu an bağlı değil)'; };
  /* model hazır: süren başka bir iş varsa o bitince başlar */
  const auto = () => { if (finished || !card.alive()) return; if (busy || checking) { setTimeout(auto, 500); return; } stage = 'wait'; go('ok'); };
  const get = (p) => { stage = 'get'; modelWait(card, p, { ready: auto, fail: askNeed, opts: [no] }); };
  function list() {
    stage = 'wait'; card.chose('');
    card.ask({ cancel: false, title: 'Aşağıdaki listeden bir model seç', short: 'Model', opts: [{ label: 'Devam et', sub: 'Modeli seçtiysen iş başlar.', say: ['devam'], run: () => go('ok') }, no], tip: 'Model açılınca iş kendiliğinden başlar.' });
    openModels(cat, `${jobName(label)} işi`); /* liste soru kartından sonra açılır: yazılan numara listeye gider */
  }
  /* tarayıcıdaki görsel modeli (Janus): durdurulamaz, bitince iş başlar */
  function getImage() {
    stage = 'get'; const who = el('small', { className: 'ccWho' }); card.chose('');
    card.ask({ cancel: false, title: 'Janus-Pro 1B hazırlanıyor', short: 'Model', who, opts: [no], tip: 'Bu sırada başka iş yapabilirsin; bitince kendiliğinden sürer.' });
    let off = () => {}; const see = (j) => { if (j.id !== WEBIMG_JOB) return; if (finished || !card.alive()) return off(); who.textContent = jobText(j); if (j.state === 'error') { off(); askNeed(`İndirilemedi: ${dlWhy(j.error)}`); } else if (j.state === 'done') { off(); auto(); } };
    off = DLQ.on(see); see(downloadWebImage({ use: true }));
  }
  async function askNeed(why = '') {
    if (text) await cachedModelMap(); if (finished || !card.alive()) return;
    if (text && chatReady()) return auto(); /* son model hazırlanırken kullanıcı başka bir model açtı: iş onunla sürer */
    stage = 'need'; card.chose('');
    const p = !text || capabilityNote().blocked ? null : kind === 'vision' ? (MOBILE ? null : PRESETS.find((x) => x.vision)) : bestPreset(), here = presetCached(p);
    offer = p ? { run: () => get(p), here } : kind === 'image' && st?.how === 'webimg' ? { run: getImage } : null;
    const noImg = !offer && st?.how === 'noimg';
    const other = noImg ? { label: 'Görsel modeli indir', sub: 'Model Merkezi açılır', rec: true, say: ['model sec', 'model indir', 'indir'], run: () => { card.chose(''); decideLater(); window.defterHub?.open('models'); } } : { label: offer ? 'Başka model seç' : 'Model seç', rec: !offer && text, say: ['model sec', 'model indir', 'baska', 'baska model', 'modeller'], run: list };
    card.ask({ cancel: false, title: offer || text ? 'Bu iş için model yok' : noImg ? 'Görsel modeli yok' : 'Class sunucusu bağlı değil', short: 'Model',
      who: text ? (offer ? 'Bu cihaza uygun olanı önerdim; model açılınca iş kendiliğinden başlar.' : 'Bir model seç; açılınca iş kendiliğinden başlar.') : offer ? 'Görseller bu tarayıcıda üretilir; model inince iş kendiliğinden başlar.' : noImg ? 'Class sunucusu açık, ama içinde görsel modeli yok. Model Merkezi’nden bir görsel modeli indir, sonra “yeniden dene” yaz.' : 'Bu iş bilgisayarındaki Class sunucusuyla yapılır: Class’ı başlatıcıyla (windows.bat / linux.sh / mac.sh) aç, sonra yeniden dene.',
      opts: [p ? { label: `${presetShort(p)} ${here ? 'aç' : 'indir'}`, rec: true, sub: here ? 'Bu cihazda hazır' : `${presetSize(p)} · bir kez iner, sonra internetsiz çalışır`, say: ['indir', 'indir ve basla'], run: offer.run }
        : offer ? { label: 'Janus-Pro 1B indir', rec: true, sub: '1 GB’tan büyük · bir kez iner, sonra internetsiz çalışır', say: ['indir'], run: offer.run }
          : text ? null : { label: 'Yeniden dene', rec: !noImg, say: ['dene', 'tekrar dene', 'actim'], run: () => { card.chose(''); return decide(); } }, other, no].filter(Boolean),
      tip: offer ? `“${here ? 'aç' : 'indir'}” ya da “hayır” yazman yeter.` : '',
      free: (x) => {
        if (YES_RX.test(x)) { go('ok'); return true; } if (!text) return false;
        const pm = presetByText(x), s = pm ? '' : providerFrom(x);
        if (pm === 'many') { list(); window.defterModels?.answer?.(x); return true; }
        if (pm) { get(pm); return true; } if (!s) return false;
        stage = 'wait'; card.chose(''); serverSteps(card, { id: s, back: () => askNeed() }); return true;
      } });
    if (why) card.note(why);
  }
  function decideLater() {
    card.ask({ cancel: false, title: 'Model inince devam et', short: 'Model', opts: [{ label: 'Yeniden dene', rec: true, say: ['dene', 'tekrar dene', 'devam', 'indi'], run: () => { card.chose(''); return decide(); } }, no] });
  }
  async function decide() {
    checking = true; card.busy('Bakılıyor…');
    try {
      st = await jobState(kind); if (finished || !card.alive()) return;
      if (st.how === 'dl') { get(PRESETS.find((x) => x.id === st.id)); return 'model'; }
      if (st.ok === 'prep') { card.busy(`Hazırlanıyor: ${st.text}…`); if (st.how === 'api') useServer(); else if (!(await restoreLastModel())) st = { ok: '' }; }
      if (!st.ok) { await askNeed(); return 'model'; }
    } catch (e) { card.note('Hazırlanamadı: ' + (e?.message || e)); return 'model'; } finally { checking = false; }
    if (!finished && card.alive()) return start();
  }
  /* 'ok' (tamam) · 'no' (hayır): düğme, yazı ya da ses aynı yoldan */
  const go = async (how) => {
    if (finished || checking) return;
    if (!card.alive()) { engineWatch.delete(refresh); if (askCard?.m === m) askCard = null; return; } /* sohbet temizlendiyse eski onay çalışmaz */
    if (how === 'no') { finish(); sendPlain(t, { files, rq }); return 'plain'; }
    if (busy) { toast('Önce süren işi bitir ya da Durdur’a bas.'); return; }
    if (!cat) return start();
    if (stage === 'get') { toast('Model hazırlanıyor; bitince iş kendiliğinden başlar.'); return 'model'; }
    if (stage === 'need') { if (offer?.here) offer.run(); else if (!offer && !text) return decide(); else card.note(offer ? 'Model inmesi için “indir” yaz ya da düğmeye dokun.' : 'Önce bir model gerekiyor: numarasını yaz ya da düğmeye dokun.'); return 'model'; }
    approved = true; return decide();
  };
  /* motor değişince: satır tazelenir; onay verilmişse ve model hazırsa iş başlar */
  function refresh() {
    if (finished || checking || !cat) return;
    jobState(kind).then((x) => { if (finished || checking) return; st = x; if (stage === 'ask') paintWho(); if (approved && stage !== 'get' && x.ok === 'yes') auto(); }).catch(() => {});
  }
  card.ask({ cancel: false, title, short: 'Onay', quote: t, who: whoEl,
    files: files.length ? `${files.length} ek: ${files.map((f) => f.name).join(', ').slice(0, 120)}` : '',
    opts: [{ label: 'Tamam', say: ['evet', 'olur', 'cagir', 'baslat', 'ajan', 'ajan yapsin', 'yerel'], run: () => go('ok') }, no], tip: '“tamam” ya da “hayır” yazman da yeter.' });
  if (cat) refresh(); else plainHint(kind).then((h) => { whoEl.textContent = 'İşi yapacak: ' + h; }).catch(() => { whoEl.textContent = ''; });
  engineWatch.add(refresh);
  askCard = { m, go, refresh, card, files, speakText: () => card.speak() };
}
/* ---------- ayarlar sohbetten ----------
   Class yalnız yerel modelle çalışır: bulut servisi, bulut anahtarı ya da "çevrimiçine geç" yazılırsa kısa bir cevap verilir, hiçbir şey kaydedilmez. */
const NO_KEY = 'Class artık yalnız yerel modelle çalışıyor; anahtar gerekmiyor.', KEY_GONE = ' Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi.';
const NO_CLOUD = 'Class artık yalnız yerel modelle çalışıyor; çevrimiçi yapay zekâya bağlanmaz. Cihazında çalışacak bir model için “model seç” yaz.';
const FAR_ADDR = 'Bu adres internette. Class yalnız bu cihazdaki ya da kendi ağındaki modele bağlanır.';
/** "yapay zekâ ile devam et" (online) · "yerel modele geç" (local): tek yer bu cihaz olduğundan yalnız cevap verilir */
function placeCmd(to, t) {
  const s = to === 'online' ? NO_CLOUD : chatReady() ? `Zaten yerel: sohbet **${engine.label}** ile çalışıyor; yazdıkların internetteki bir modele gitmez.` : 'Zaten yerel: Class yalnız bu cihazdaki ya da kendi ağındaki modelle çalışır. Model açmak için “model seç” yaz.';
  userSaid(t); classSay(s, 'Ayarlar'); return s.replace(/\*/g, '');
}
const presetOf = (id) => PROVIDER_PRESETS.find((p) => p.id === id);
const hostOf = (u) => { try { return new URL(u).host; } catch { return ''; } };
const sameBase = (a, b) => !!a && String(a).replace(/\/+$/, '') === String(b || '').replace(/\/+$/, '');
/** Bilgisayardaki sunucu sohbet motoru olur. Adres değiştiyse görsel / ses modeli seçimi sıfırlanır: o adlar eski sunucunundu. */
function useServer(api = CFG.api) {
  if (!sameBase(api.base, CFG.api.base)) CFG.media = { ...CFG_DEF.media };
  CFG.api = { ...CFG_DEF.api, ...api }; CFG.engine = 'openai'; saveCfg(); setEngine('openai', serverLabel(CFG.api), CFG.ctx);
}
/** Sunucunun sohbet modelleri (gömme modelleri sohbet edemez, sayılmaz) → { ids } · { status, why }: sunucu hata verdi · { err }: ulaşılamadı. Anahtar yalnız sorulan adrese gider. */
async function askServer(api, wait = 20000) {
  try {
    const [r] = await Promise.all([modelFetch(api.base.replace(/\/+$/, '') + '/models', { headers: api.key ? { Authorization: 'Bearer ' + api.key } : {}, signal: AbortSignal.timeout(wait) }), learnRemote(api, { again: true })]);
    if (!r.ok) { const x = await r.text().catch(() => ''); return { status: r.status, why: hide(cloudErrorMessage(/^\s*[[{]/.test(x) ? x : '', r.status), api.key) }; } /* HTML hata sayfası da, sunucunun geri yazdığı anahtar da cümleye girmez */
    const j = await r.json().catch(() => null); if (!j || typeof j !== 'object' || !('data' in j || 'models' in j)) return { status: 404 };
    return { ids: [...new Set(localModels(j.data || j.models || []).map((x) => String(x.id || x.name || '')).filter((x) => x && !/embed/i.test(x)))] };
  } catch (err) { return { err }; }
}
/** Bağlanamayınca: ne oldu, ne yapmalı. inCard: sunucu kartı açık, adres doğrudan yazılabilir */
function srvWhy(api, r, inCard = false) {
  const id = serverId(api), n = serverName(api);
  if (r.err?.code === 'NOT_LOCAL') return FAR_ADDR;
  if (r.status === 401 || r.status === 403) return `${n} anahtar istiyor: “sunucu anahtarı kaydet” yaz.`;
  if (r.status === 404) return `${n} açık ama bu adreste model listesi yok.${/\/v1$/.test(api.base) ? '' : ' Adres genelde /v1 ile biter.'}`;
  if (r.status) return `${n} açık ama model listesini vermedi (${r.why}).`;
  if (r.ids) return `${n} açık ama içinde model yok. ${id === 'ollama' ? 'Terminalde “ollama pull gemma3:1b” yaz' : id === 'lmstudio' ? 'LM Studio’da bir model indir' : 'O programda bir model indir'}, sonra yeniden dene.`;
  return [`${n} cevap vermedi.`, id === 'ollama' ? `Ollama’nın açık olduğuna bak.${['localhost', '127.0.0.1'].includes(location.hostname) ? '' : ` Açıksa bu siteye izin vermeli: OLLAMA_ORIGINS=${location.origin} ortam değişkeniyle yeniden başlat.`}` : id === 'lmstudio' ? 'LM Studio’da yerel sunucuyu başlat ve sunucu ayarlarından CORS’u aç.' : 'Adresi ve programın açık olduğunu denetle; program tarayıcıdan erişime (CORS) izin vermeli.',
    localAddress(location.origin) ? '' : 'Tarayıcı “yerel ağ” izni sorarsa izin ver.',
    COARSE && sameBase(api.base, presetOf(id)?.base) ? `Telefondaysan bilgisayarının adresini yaz${inCard ? ` (ör. 192.168.1.5:${id === 'ollama' ? 11434 : 1234})` : `: “${id === 'ollama' ? 'ollama adresini 192.168.1.5:11434' : 'lm studio adresini 192.168.1.5:1234'} yap”`}.` : ''].filter(Boolean).join(' ');
}
/** Yazılan sunucu adresi: "192.168.1.5:8080" → "http://192.168.1.5:8080/v1"; adrese benzemiyorsa ''. Yerel mi, localAddress karar verir. */
function addrOf(t) {
  const s = String(t || '').trim(); if (!s || /\s/.test(s)) return '';
  const full = /^https?:\/\//i.test(s) ? s : /^(?:localhost|[\w-]+(?:\.[\w-]+)+|\[[\da-f:]+\]|[\w-]+(?=:\d))(?::\d{1,5})?(?:\/\S*)?$/i.test(s) ? 'http://' + s : '';
  try { const u = new URL(full); u.search = u.hash = ''; u.pathname = u.pathname.replace(/\/(?:models|chat\/completions)\/?$/, ''); if (u.pathname === '/') u.pathname = '/v1'; return u.href.replace(/\/+$/, ''); } catch { return ''; }
}
/* Anahtar adımı. Anahtar yalnız karttaki parola alanında ya da bu kapanışta yaşar: mesaja, geçmişe, taslağa, modele, loglara yazılmaz.
   Kart beklerken sohbet kutusuna yazılan da anahtar sayılır: kısa sunucu anahtarları ("evdeki-sunucu") tek parça yazıdır; soru, komut ve "tamam" değildir. */
const keyWait = () => !!stepWait?.alive() && !!stepWait.q?.key;
function askKey(card, { title, short = 'Anahtar', who = '', warn = '', value = '', cancel, take }) {
  card.addClass('ccKey'); if (value) warn = warn || 'Mesajındaki anahtar sohbete yazılmadı, modele gönderilmedi. Kaydetmek istersen onayla.'; const yes = value ? ['evet', 'tamam', 'olur', 'onayla'] : [];
  const inp = el('input', { type: 'password', className: 'stIn', placeholder: 'Anahtarı buraya yapıştır', autocomplete: 'off', spellcheck: false, ariaLabel: title });
  inp.value = value; value = '';
  const get = (raw) => {
    const k = String(raw || '').replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, ''); if (!k) { card.note('Yalnız anahtarı yapıştır: baştan sona, başka söz olmadan.'); inp.focus(); return true; }
    inp.value = ''; card.chose('•••• (sohbete yazılmadı)'); take(k); return true;
  };
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); get(inp.value); } };
  card.ask({ title, short, key: true, who, body: [warn ? el('small', { className: 'ccWarn', textContent: warn }) : '', inp], opts: [{ label: 'Kaydet', say: yes, run: () => get(inp.value) }],
    cancel: cancel || { label: 'Vazgeç', run: () => { inp.value = ''; card.drop(); } },
    free: (t) => {
      const k = keyIn(t, { card: true }), w = t.trim(); if (k) return get(k.value || (/^[^\s=]+$/.test(w) && !/^https?:/i.test(w) ? w : '')); /* tek parça yazı anahtarın kendisidir */
      return /^[\x21-\x7e]{4,200}$/.test(w) && !YES_RX.test(w) && !NO_RX.test(w) && !parseSettingCommand(w) && !slideIntent(w) && !settingsIntent(w) ? get(w) : false;
    },
    tip: 'Kutuya ya da doğrudan sohbet kutusuna yapıştırabilirsin: mesaj olarak görünmez, modele gönderilmez.' });
  setTimeout(() => { if (!inp.value && card.alive()) inp.focus(); }, 0);
}
/* Bağlanma adımları: hangi sunucu → (adres) → (anahtar) → (hangi model). Ayar yalnız sunucu cevap verince kaydedilir; kayıtlı anahtar başka adrese gitmez.
   Kurulum ve ajan onayı kartları da bunu kullanır. */
function serverSteps(card, { id = '', base = '', back = null, done = () => {} } = {}) {
  let turn = 0; const from = card.steps;
  const cancel = back ? { label: 'Geri', run: () => { turn++; card.rewind(from); back(); } } : undefined;
  const save = (api, model) => { useServer({ ...api, model }); done(`Sohbet artık **${serverLabel(CFG.api)}** ile çalışıyor.\n\nModeli değiştirmek için “modelleri listele” yaz.`); };
  async function link(api, typed = false) {
    const my = ++turn; if (!localAddress(api.base)) { card.chose(''); return addr(FAR_ADDR); }
    if (!api.key && sameBase(api.base, CFG.api.base)) api = { ...api, key: CFG.api.key };
    card.busy(`${serverName(api)} aranıyor…`);
    const r = await askServer(api); if (my !== turn || !card.alive()) return;
    if (typed && r.status) card.chose(''); /* reddedilen anahtar ✓ satırı olmaz */
    if (r.status === 401 || r.status === 403) return askKey(card, { title: `${serverName(api)} anahtar istiyor`, cancel, warn: api.key ? 'Sunucu bu anahtarı kabul etmedi.' : '', who: `Yalnız ${hostOf(api.base)} adresine gönderilir, bu tarayıcıda saklanır.`, take: (key) => link({ ...api, key }, true) });
    const ids = r.ids || []; if (!ids.length) return stuck(api, srvWhy(api, r, true), r.status);
    if (ids.length === 1 || ids.includes(api.model)) return save(api, ids.includes(api.model) ? api.model : ids[0]);
    const rec = presetOf(serverId(api))?.model;
    card.ask({ title: 'Hangi modelle çalışsın?', short: 'Model', cancel, opts: ids.slice(0, 8).map((x) => ({ label: x, rec: x === rec, run: () => save(api, x) })),
      free: (t) => {
        const p = pickByText(ids.map((x) => ({ id: x, name: x })), t, (x) => x.name); if (p.kind === 'none') return false;
        if (p.kind === 'many') { card.note('Bu ada birden çok model uyuyor; numarasını ya da tam adını yaz.'); return true; }
        card.chose(p.item.id); save(api, p.item.id); return true;
      }, tip: ids.length > 8 ? `${ids.length} modelin ilk 8’i görünüyor; ötekiler için adını yaz.` : 'Numarasını ya da adını yazman yeter.' });
  }
  const stuck = (api, why, status) => card.ask({ title: `${{ ollama: 'Ollama’ya', lmstudio: 'LM Studio’ya' }[serverId(api)] || 'Sunucuya'} bağlanılamadı`, short: 'Bağlantı', who: why, cancel, opts: [
    { label: 'Yeniden dene', rec: true, say: ['dene', 'tekrar', 'tekrar dene', 'actim'], run: () => { card.chose(''); return link(api); } },
    { label: 'Başka adres', say: ['adres'], run: () => { card.rewind(from); addr(); } },
    ...(status ? [{ label: 'Modelin adını yaz', sub: 'Sunucu listeyi vermiyorsa', run: () => { card.chose(''); byName(api); } }] : [])],
    free: (t) => { const u = addrOf(t); if (!u) return false; card.rewind(from); link({ ...CFG_DEF.api, base: u, provider: serverId({ base: u }) }); return true; } });
  const byName = (api) => card.ask({ title: 'Modelin adı ne?', short: 'Model', cancel, who: 'Sunucudaki adını aynen yaz (ör. gemma3:1b).', free: (t) => { const m = t.trim(); if (!/^\S{2,80}$/.test(m)) return false; if (cloudModel(m)) { card.note('Bu model internette çalışıyor; bilgisayarındaki bir modelin adını yaz.'); return true; } card.chose(m); save(api, m); return true; } });
  function addr(why = '') {
    const old = CFG.api.base && serverId(CFG.api) === 'other' ? CFG.api.base : '';
    card.ask({ title: 'Sunucunun adresi ne?', short: 'Adres', cancel, who: 'Adresi sohbet kutusuna yazıp gönder (ör. 192.168.1.5:8080 ya da http://localhost:8080/v1).', opts: old ? [{ label: old, sub: 'Kayıtlı adres', run: () => link({ ...CFG.api }) }] : [],
      free: (t) => { const u = addrOf(t); if (!u) return false; card.chose(u); link({ ...CFG_DEF.api, base: u, provider: serverId({ base: u }) }); return true; } });
    if (why) card.note(why);
  }
  const choose = (x) => { if (x === 'other') return addr(); return link(CFG.api.base && serverId(CFG.api) === x ? { ...CFG.api } : { ...CFG_DEF.api, base: presetOf(x).base, provider: x }); }; /* kayıtlı Ollama başka bir bilgisayarda olabilir: adresi ve modeli korunur */
  if (base) return link({ ...CFG_DEF.api, base, provider: ['ollama', 'lmstudio'].includes(id) ? id : serverId({ base }), model: sameBase(base, CFG.api.base) ? CFG.api.model : '' });
  if (id) return choose(id);
  card.ask({ title: 'Bilgisayarındaki sunucu', short: 'Sunucu', cancel, who: CFG.api.base ? `Kayıtlı: ${serverLabel(CFG.api)} (${hostOf(CFG.api.base)})` : 'Model bilgisayarında çalışır; yazdıkların internete gitmez.',
    opts: PROVIDER_PRESETS.map((p) => ({ label: p.name, on: !!CFG.api.base && engine.kind === 'openai' && serverId(CFG.api) === p.id, sub: { ollama: 'Bilgisayarında Ollama açıksa', lmstudio: 'LM Studio’nun yerel sunucusu açıksa', other: 'Kendi ağındaki başka bir bilgisayar ya da program' }[p.id], run: () => choose(p.id) })),
    free: (t) => { const u = addrOf(t), x = u ? '' : providerFrom(t); if (!u && !x) return false; card.chose(u || presetOf(x).name); if (u) link({ ...CFG_DEF.api, base: u, provider: serverId({ base: u }) }); else choose(x); return true; },
    tip: '“ollama”, “lm studio” ya da adresi yazman yeter.' });
}
/** "Bilgisayarındaki sunucu" kartı: Ollama, LM Studio ya da başka bir adres */
let srvCard = null;
function serverCard({ said = '', id = '', base = '' } = {}) {
  srvCard?.drop(); if (said) userSaid(said);
  const card = srvCard = stepCard({ title: 'Bilgisayarındaki sunucu', via: 'Ayarlar', cls: 'ccProv' });
  serverSteps(card, { id, base, done: (x) => card.end(x) });
  return card;
}
/** Sunucunun isteğe bağlı anahtarı ("sunucu anahtarı kaydet"): yalnız CFG.api.key'e yazılır. Önce denenir; reddedilen kaydedilmez.
    value: mesajda yazılmış anahtar; karttaki parola alanına konur, onaylanmadan bir yere gitmez. id: anahtarın sahibi (LM Studio anahtarı bağlı Ollama'ya denenmez) */
function srvKeyCard(said, value = '', id = '') {
  userSaid(said); const base = CFG.api.base, other = value && presetOf(id)?.base && id !== serverId(CFG.api) ? presetOf(id).name : '';
  if (!base || other) { classSay(`Önce ${other ? `${other}’ya bağlan` : 'bilgisayarındaki sunucuyu bağla'}: “${other ? `${other.toLocaleLowerCase('tr')} kullan` : 'sunucu seç'}” yaz. Sunucu anahtar isterse aynı kartta sorarım.${value ? KEY_GONE : ''}`, 'Ayarlar'); return; }
  const card = stepCard({ title: 'Sunucu anahtarı', via: 'Ayarlar', cls: 'ccKey' });
  const ask = (warn = '') => askKey(card, { title: `${serverName(CFG.api)} anahtarını yapıştır`, warn, value: warn ? '' : value, who: `Yalnız ${hostOf(base)} adresine gönderilir, bu tarayıcıda saklanır.`, take: async (key) => {
    card.busy('Anahtar deneniyor…');
    const r = await askServer({ base, key }, 9000); if (!card.alive()) return;
    if (r.status === 401 || r.status === 403) { card.chose(''); return ask('Sunucu bu anahtarı kabul etmedi; kaydedilmedi.'); }
    if (!sameBase(base, CFG.api.base)) return card.end('Bu arada sunucu değişti; anahtar kaydedilmedi.');
    CFG.api.key = key; saveCfg(); card.end(`**Sunucu anahtarı kaydedildi** · anahtarın kendisi sohbete yazılmadı.${r.err ? '\n\nSunucuya şu an ulaşılamadı; anahtar denenmedi.' : ''}`);
  } });
  ask();
}
/** Hugging Face anahtarı (model indirmek için) yalnız Class sunucusunda saklanır; tarayıcıya yazılmaz */
async function hfCard(said, value = '') {
  userSaid(said); renderChat(); const mine = !!keyIn(said);
  if (!(await srvUp())) { classSay(`Hugging Face anahtarı yalnız Class sunucusu açıkken kaydedilir; model indirmek için kullanılır.${mine ? KEY_GONE : ''}`, 'Ayarlar'); return; }
  const card = stepCard({ title: 'Hugging Face anahtarı', via: 'Ayarlar', cls: 'ccKey' });
  askKey(card, { title: 'Hugging Face anahtarını yapıştır', value, who: 'Class sunucusunda saklanır, yalnız model indirmek için kullanılır.', take: async (token) => {
    card.busy('Kaydediliyor…');
    const r = await fetch('/api/hf-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => null);
    card.end(r?.ok ? '**Hugging Face anahtarı kaydedildi** · anahtarın kendisi sohbete yazılmadı.' : '**Hugging Face anahtarı kaydedilemedi** · Class sunucusu kabul etmedi ya da cevap vermedi.');
  } });
}
/* 2.1.32 ve öncesi çevrimiçi anahtarları bilgisayardaki Class sunucusuna da yazıyordu. Sunucu ilk görüldüğünde onlar da silinir (Hugging Face anahtarı ayrı yerdedir, kalır). → silinen sayısı; silinemediyse -1; sunucu yoksa null */
const SRV_KEYS = 'class-server-keys-gone';
async function dropServerKeys() {
  if (!(await srvUp())) return null;
  try {
    const U = '/api/providers/config', left = async () => { const r = await fetch(U, { cache: 'no-store' }); return r.ok ? Object.keys((await r.json()).keys || {}).length : r.status === 404 ? 0 : -1; };
    const n = await left(); if (n < 0) return null;
    if (n) { await fetch(U, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"keys":{}}' }); if (await left()) return -1; } /* sunucu dosyaya yazamasa da "tamam" der: yeniden sorulur */
    lsPut(SRV_KEYS, '1'); return n;
  } catch { return null; }
}
/** "anahtarımı sil": kayıtlı olabilecek iki anahtar var — bilgisayardaki sunucunun isteğe bağlı anahtarı (bu tarayıcıda) ve Hugging Face anahtarı (Class sunucusunda) */
async function forgetKey(id) {
  if (id === 'hf') {
    if (!(await srvUp())) return 'Hugging Face anahtarı Class sunucusunda saklanır; sunucu şu an bağlı değil. Bu tarayıcıda kayıtlı anahtar yok.';
    const r = await fetch('/api/hf-token', { method: 'DELETE' }).catch(() => null); return r?.ok ? 'Hugging Face anahtarı Class sunucusundan silindi.' : 'Hugging Face anahtarı silinemedi: Class sunucusu cevap vermedi.';
  }
  let had = '';
  if (CFG.api.key && (!id || id === 'server' || id === 'other' || id === serverId(CFG.api))) { had = `${serverName(CFG.api)} (${hostOf(CFG.api.base)}) için kayıtlı anahtar silindi. `; CFG.api.key = ''; saveCfg(); }
  const old = await dropServerKeys(); if (old < 0) return `${had}Class sunucusundaki eski çevrimiçi anahtarlar silinemedi; sunucuyu yeniden başlatıp bir daha dene.`; if (old) had += `Class sunucusunda kalan ${old} eski çevrimiçi anahtar silindi. `;
  const hf = !id && (await srvUp()) && (await fetch('/api/hf-token', { cache: 'no-store' }).then((r) => r.json()).catch(() => null))?.hasToken;
  return `${had}Kayıtlı anahtar yok${hf ? '; yalnız Hugging Face anahtarın Class sunucusunda duruyor. Silmek için “hugging face anahtarımı sil” yaz' : ''}.`;
}
const COOKIE_TEXT = 'Tercihlerini hatırlamak ve Class’ı kullanma deneyimini iyileştirmek için tarayıcında yerel depolama (IndexedDB, OPFS) ve çerezler kullanılır. Not defterlerin, kaynakların ve indirdiğin modeller yalnız bu cihazda saklanır, hiçbir sunucuya gönderilmez.';
/** "çerez politikası" yazılınca */
function cookieCmd(t) {
  if (!/^(cerez|cerezler|cerez politikasi|gizlilik|gizlilik politikasi)$/.test(t.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]).replace(/[^a-z ]/g, '').trim())) return false;
  userSaid(t); classSay('**Çerez politikası:** ' + COOKIE_TEXT, 'Class'); return true;
}
/* "modelleri listele": bilgisayardaki sunucunun modelleri; birine dokununca sohbet onunla çalışır */
function modelsCard(said) {
  userSaid(said); const api = { ...CFG.api }, name = serverName(api);
  pushCard({ title: 'Modeller', via: 'Ayarlar', cls: 'ccModels' }, (node, m) => {
    const list = el('div', { className: 'ccSeg ccList', role: 'group', ariaLabel: 'Modeller' });
    const find = el('input', { className: 'stIn', type: 'search', placeholder: 'Modelde ara…', ariaLabel: 'Modelde ara', hidden: true });
    const msg = el('small', { className: 'stMsg', role: 'status', textContent: `${name} modelleri getiriliyor…` });
    let ids = [];
    const pick = (id) => { useServer({ ...api, key: sameBase(api.base, CFG.api.base) ? CFG.api.key : api.key, model: id }); settleCard(m, `Sohbet modeli **${id}** oldu (${name}).`, { via: 'Ayarlar' }); };
    const paint = () => {
      const f = find.value.trim().toLocaleLowerCase('tr'); const hit = ids.filter((x) => !f || x.toLocaleLowerCase('tr').includes(f));
      list.replaceChildren(...hit.slice(0, 60).map((id) => el('button', { type: 'button', className: 'ccOpt' + (id === CFG.api.model ? ' on' : ''), textContent: id, ariaPressed: String(id === CFG.api.model), onclick: () => pick(id) })));
      msg.textContent = hit.length > 60 ? `${hit.length} modelden ilk 60’ı gösteriliyor; ara kutusuyla daralt.` : `${hit.length} model${f ? ' eşleşti' : ' bulundu'}.`;
    };
    find.oninput = paint;
    node.append(el('b', { className: 'ccTitle', textContent: `${name} · sohbet modelini seç` }), find, list, msg,
      el('div', { className: 'ccBtns' }, cardBtn('Kapat', () => { dropCard(m); renderChat(); persistChat(); }, 'ghost')));
    askServer(api).then((r) => { if (!r.ids?.length) return settleCard(m, `**Modeller getirilemedi.** ${srvWhy(api, r)}`, { via: 'Ayarlar', err: true }); ids = r.ids; find.hidden = ids.length < 8; paint(); });
  });
}
/* Model seçimi sohbette: models-ui.js'nin listesi (arama, kategoriler, model kartları) bir sohbet kartına yerleşir.
   Eskiden tam ekran "#Model seçimi" penceresiydi. Kart geçmişe kaydedilmez; aynı anda tek kart durur. */
let pickCard = null;
function modelPickCard(body, onDrop) {
  if (!nb) return null;
  if (thr) closeThread();
  if (pane !== 'chat') setPane('chat');
  if (phone() && $('#cols')?.dataset.tab !== 'chat') setTab('chat');
  if (pickCard && chat.includes(pickCard)) dropCard(pickCard);
  let m = null;
  const drop = () => { if (m && chat.includes(m)) { dropCard(m); renderChat(); } if (pickCard === m) pickCard = null; onDrop?.(); };
  const show = () => { if (m) m.shownAt = Date.now(); requestAnimationFrame(() => { const n = m && $(`#msgs .msg[data-mid="${m.id}"]`); if (n) n.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); return true; };
  m = pushCard({ title: 'Model seçimi', via: 'Model', cls: 'ccPick' }, (node) => node.append(body, el('div', { className: 'ccBtns' }, cardBtn('Kapat', drop, 'ghost'))));
  pickCard = m; show();
  return { alive: () => !!m && chat.includes(m) && cardDom.has(m.id), drop, show };
}
/* ---------- İlk açılış: karşılama mesajı + tek kart ----------
   Tek soru cihaza uygun modeldir; tema ve yazı boyutu sorulmaz ("koyu temaya geç" yazmak yeter). Düğmeye dokunmak ya da yazmak (söylemek) yeter:
   "indir", "sonra", "ollama", "gemma 1b"… Onay verilmeden hiçbir model inmez. Bir model açılınca (hangi yoldan olursa olsun) kurulum biter.
   Defter yoksa Genel sohbet açılır; yarıda kalırsa yenileyince aynı kart gelir. */
const ONB_NB = 'class-setup-nb', ONB_STEP = 'class-setup-step', SETUP_KEY = 'class-setup-done';
const lsRaw = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsPut = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
const setupDone = () => { const v = lsRaw(SETUP_KEY); try { return !!v && !!JSON.parse(v); } catch { return !!v; } };
let setupCard = null;
const onbAlive = () => !!setupCard?.alive();
const classSay = (text, via = 'Kurulum') => { chat.push({ id: uid(), role: 'assistant', via, at: Date.now(), text }); renderChat(); persistChat(); };
/* yazılan komut sohbette görünür; içindeki anahtar gizlenir */
const userSaid = (t) => { chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: redactSecrets(t) }); };
function onbShow(m) { requestAnimationFrame(() => { const n = m && $(`#msgs .msg[data-mid="${m.id}"]`); if (n) n.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }); }
const ONB_HELLO = '**Merhaba, ben Class.** Kaynaklarını (PDF, Word, ses, web sayfası…) ekle, onlarla sohbet et; özet, quiz, bilgi kartı ve zihin haritası çıkar.\n\n' +
  '**Gizlilik:** Defterlerin, kaynakların ve indirdiğin modeller yalnız bu cihazda saklanır (tarayıcının yerel depolaması ve çerezler); hiçbir sunucuya gönderilmez. Ayrıntı için “çerez politikası” yaz.';
const ONB_DONE = '**Hazırsın.** Dosya eklemek için sohbet kutusundaki **ataş** düğmesine dokun (ya da “dosya ekle” yaz); istersen doğrudan bir soru yaz. Ayarları da yazarak değiştirebilirsin: “koyu temaya geç”, “model seç”, “ayarlarımı göster”, “neler yapabilirsin”.';
async function startOnboarding({ again = false } = {}) {
  lsPut(CK, '1');
  if (onbAlive()) { onbShow(setupCard.m); return; }
  if (!nb) await openNb((notebooks.find((x) => x.id === lsRaw(ONB_NB)) || (await generalNb())).id); /* yarım kalan kurulum başladığı defterde sürer */
  if (!nb) return;
  const kept = lsRaw(ONB_STEP); if (!setupDone()) { lsPut(ONB_NB, nb.id); lsPut(ONB_STEP, 'model'); }
  if (thr) closeThread();
  if (pane !== 'chat') setPane('chat');
  if (phone()) setTab('chat');
  if (again || !kept) classSay(ONB_HELLO, 'Class');
  onbModel(again, !!kept);
}
/* Class sunucusu bağlıysa: çalışan yerel modeli, yoksa yüklü modellerin en küçüğü */
async function ownModel() {
  for (let i = 0; i < 20 && !window.defterHub; i++) await new Promise((r) => setTimeout(r, 100)); /* hub.js bu dosyadan sonra yüklenir */
  if (!(await srvUp())) return null;
  const get = (u) => modelFetch(u, { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})), tail = (x) => String(x || '').split(/[\\/]/).pop();
  const [st, all] = await Promise.all([get('/api/llm/status'), get('/api/llm/models')]), run = st.ready && !st.settings?.isCloud ? tail(st.settings?.model) : '';
  const list = localModels(all.models).map((m) => (typeof m === 'string' ? { file: m } : { file: m.filename || m.name || '', size: m.size, bytes: m.sizeBytes, eye: m.isProjector })).filter((m) => m.file && !m.eye).sort((a, b) => (a.bytes || 0) - (b.bytes || 0));
  const m = (run && list.find((x) => tail(x.file) === run)) || list[0]; return m ? { ...m, name: tail(m.file).replace(/\.gguf$/i, ''), on: !!run && tail(m.file) === run } : null;
}
/** ownModel'in bulduğu modeli sohbet motoru yapar; çalışmıyorsa Class sunucusu başlatır */
async function startOwn(own, say) { if (own.on) { CFG.engine = 'server'; saveCfg(); setEngine('server', ownLabel(own.name), CFG.ctx); } else await window.defterHub.chat.use(own.file, say); }
async function onbModel(again, kept) {
  const S = ONB.model, L = Object.fromEntries(S.options.map((o) => [o.v, o.label]));
  const card = setupCard = stepCard({ title: S.title, via: 'Kurulum', cls: 'ccOnb' });
  const was = again && chatReady() ? engine.label : ''; /* yeniden kurulumda şimdiki model kalabilir */
  let own = null, away = false, over = false;
  const end = (extra = '') => {
    if (over) return; over = true; engineWatch.delete(look); off();
    lsPut(SETUP_KEY, JSON.stringify('25')); lsPut(ONB_STEP, null); lsPut(ONB_NB, null); if (setupCard === card) setupCard = null;
    if (card.alive() && window.defterModels?.inChat?.()) window.defterModels.close(); /* seçim bitti: liste de kapanır */
    card.end([ONB_DONE, extra].filter(Boolean).join('\n\n'));
  };
  const opened = () => { if (card.q) card.q.short = 'Model'; card.chose(engine.label.replace(/\s*\([^)]*\)$/, '')); end(); }; /* etiketin tamamı: "Ollama · gemma3:1b" */
  const look = () => { if (chatReady() && modelState === 'ok' && engine.label !== was) opened(); };
  const take = (p) => { away = true; modelWait(card, p, { ready: opened, fail: ask }); };
  const list = () => { card.chose(''); openModels('chat', 'Sohbet'); };
  const server = (id = '') => { away = true; card.chose(''); serverSteps(card, { id, back: () => ask() }); };
  const later = () => { card.chose(was ? 'Şimdiki kalsın' : L.later); end(was ? '' : 'Model seçmedin; komutlar (tema, not, hatırlatıcı…) modelsiz çalışır. Sohbet için istediğin an “model seç” yaz.'); };
  const start = async () => {
    away = true; card.chose(''); card.busy(`${own.name} başlatılıyor…`);
    try {
      await startOwn(own, (x) => card.busy(x));
      if (chatReady()) opened();
    } catch (e) { if (over || !card.alive()) return; own = null; ask(`Başlatılamadı: ${e?.message || e}`); }
  };
  function ask(why = '') {
    away = false; const p = bestPreset(), here = presetCached(p), can = !capabilityNote().blocked;
    const get = own ? { label: 'Başlat', rec: true, run: start } : can ? { label: here ? 'Aç ve başla' : L.get, rec: true, run: () => take(p) } : null;
    const go = { get: get?.run, pick: list, server: () => server(), later };
    card.chose('');
    card.ask({ title: S.title, short: 'Model', cancel: false,
      who: own ? `${own.name}${own.size ? ` · ${own.size}` : ''}. Class sunucusunda hazır. Başlatayım mı?` : can ? `${presetShort(p)} · ${presetSize(p)}. ${here ? 'Bu cihazda hazır. Açayım mı?' : 'İndireyim mi?'}` : 'Bu tarayıcıda model çalışmıyor (WebAssembly kapalı). Bilgisayarındaki Ollama ya da LM Studio’yu kullanabilirsin.',
      body: was ? el('small', { className: 'ccTip', textContent: `Şu an açık: ${was}` }) : '',
      opts: [get, { label: L.pick, run: list }, { label: L.server, run: go.server }, { label: was ? 'Şimdiki kalsın' : L.later, run: later }].filter(Boolean),
      tip: get ? `“${own || here ? 'evet' : 'indir'}” ya da “şimdi değil” yazman yeter.` : '',
      free: (t) => {
        const m = can ? presetByText(t) : null, s = m ? '' : providerFrom(t); /* "başka" burada başka model demektir, başka adres değil */
        if (m === 'many') { list(); window.defterModels?.answer?.(t); return true; }
        if (m) { take(m); return true; }
        if (s && s !== 'other') { server(s); return true; }
        const o = matchOption('model', t), f = o && o.how !== 'number' ? go[o.v] : isSkip(t) || isFinish(t) ? later : null; if (!f) return false;
        f(); return true;
      } });
    if (why) card.note(why);
  }
  engineWatch.add(look);
  /* model aşağıdaki listeden indiriliyorsa kart onun ilerlemesini gösterir */
  const off = DLQ.on((j) => { if (!away && !over && card.alive() && j.meta?.preset && ['queued', 'downloading'].includes(j.state)) take(PRESETS.find((x) => x.id === j.meta.preset)); });
  let early = ''; /* bu arada yazılan cevap ("indir") soru gelince uygulanır */
  card.ask({ title: S.title, cancel: false, who: 'Bu cihaza uygun model seçiliyor…', free: (t) => { if (!matchOption('model', t) && !isSkip(t) && !isFinish(t) && !providerFrom(t) && !presetByText(t)) return false; early = t; return true; } });
  [own] = await Promise.all([ownModel(), kept || again || lastModelRec ? cachedModelMap() : null]);
  if (over || away || !card.alive()) return;
  const j = presetDl(); if (j) take(PRESETS.find((x) => x.id === j.meta.preset)); else if (!was && chatReady() && modelState === 'ok') opened(); else { ask(); if (early) card.answer(early); }
}
/* Kurulumu bitmiş ama çerez notunu hiç görmemiş kullanıcı (eski sürümden): sohbette bir kez kısa not */
function cookieNoteOnce() {
  if (lsRaw('defter_cookie_ok_v1') === '1' || onbAlive() || !setupDone() || !nb) return;
  lsPut('defter_cookie_ok_v1', '1');
  classSay('**Gizlilik:** Defterlerin, kaynakların ve indirdiğin modeller yalnız bu cihazda saklanır (tarayıcının yerel depolaması ve çerezler); hiçbir sunucuya gönderilmez. Ayrıntı için “çerez politikası” yaz.', 'Class');
}
/* Eski sürümde çevrimiçi yapay zekâ kullanan ya da anahtar kaydeden kullanıcıya: ne değişti, ne silindi (bir kez) */
function localNoteOnce() {
  const n = lsRaw(LOCAL_NOTE); if (n == null || onbAlive() || !nb) return;
  lsPut(LOCAL_NOTE, null); const has = CFG.engine === 'openai' ? CFG.api.base && (CFG.api.model || serverId(CFG.api) !== 'ollama') : engine.kind !== 'none' || restoring || lastSource();
  classSay(`**Class artık yalnız yerel modelle çalışıyor.** Çevrimiçi yapay zekâ kaldırıldı; yazdıkların internetteki bir modele gönderilmez.${+n ? ` Kayıtlı ${n} API anahtarı bu tarayıcıdan silindi.` : ''}${has ? '' : '\n\nSohbet için bir model gerekiyor: “model seç” yaz.'}`, 'Class');
}
/* shell.js: tarayıcı "kurulabilir" deyince soru sohbette, kendi kartıyla sorulur. İlk açılış ya da başka bir soru cevap bekliyorsa ("1" yazınca karışmasın)
   biraz sonra yeniden denenir; defter açık değilse false (eski alt sayfa). */
let installT = 0;
function askInstall() {
  if ((!setupDone() && !params.has('nosetup')) || onbAlive() || askCard?.card.alive() || stepWait?.alive() || window.defterModels?.inChat?.()) {
    clearTimeout(installT); installT = setTimeout(() => { if (window.defterShell?.canInstall?.() && Date.now() - (+lsRaw('defter-install-no') || 0) > 7 * 864e5) askInstall(); }, 20000); return true;
  }
  if (!nb) return false;
  const S = ONB.install, card = stepCard({ title: S.title, via: 'Class', cls: 'ccOnb' });
  const go = {
    yes: async () => {
      card.chose(''); card.end(`**${S.title}:** Kur ✓`);
      const r = await window.defterShell?.promptInstall?.(), say = { ios: 'Safari’de **Paylaş** düğmesine, sonra **Ana Ekrana Ekle**’ye dokun.', manual: 'Tarayıcı menüsünden **Uygulamayı yükle** ya da **Ana ekrana ekle**’yi seç.', no: 'Kurulum iptal edildi; istersen “uygulama olarak kur” yaz.' }[r];
      if (say) classSay(say, 'Class');
    },
    no: () => { lsPut('defter-install-no', String(Date.now())); card.chose(''); card.end(`**${S.title}:** Şimdi değil ✓ (7 gün sonra yeniden sorulur; istersen “uygulama olarak kur” yaz)`); },
  };
  card.ask({ title: S.title, cancel: false, who: 'Class’ı ana ekrana uygulama olarak kurayım mı? Kendi penceresinde, tam ekran açılır; internetsiz de çalışır.', opts: S.options.map((o) => ({ label: o.label, run: go[o.v] })),
    free: (t) => { const o = matchOption('install', t); if (!o || o.how === 'number') return false; go[o.v](); return true; }, tip: '“kur” ya da “şimdi değil” yazman yeter.' });
  return true;
}
const MEDIA_LABEL = { image: 'Görsel modeli', tts: 'Ses modeli', stt: 'Yazıya dök modeli', voice: 'Birinci ses', voice2: 'İkinci ses' };
async function settingsSummary() {
  const srv = await srvUp(), A = CFG.api, M = CFG.media;
  let persisted = null; try { persisted = await navigator.storage?.persisted?.(); } catch {}
  return ['**Ayarlar**',
    `- Sohbet motoru: ${engine.kind === 'none' ? 'model seçilmedi' : engine.label}`,
    `- Bilgisayarındaki sunucu: ${A.base ? `${serverLabel(A)} (${hostOf(A.base)})${A.key ? ' · anahtar kayıtlı, gösterilmez' : ''}` : 'bağlı değil'}`,
    ...(A.base ? [`- Bu sunucudaki görsel modeli: ${M.image || 'kapalı'} · ses: ${M.tts || 'kapalı'}${M.tts ? ` (sesler ${M.voice || '—'} / ${M.voice2 || '—'})` : ''} · yazıya dök: ${M.stt || 'kapalı'}`] : []),
    `- Class sunucusu: ${srv ? 'bağlı' : 'bağlı değil'}`,
    `- Sıcaklık ${CFG.temperature} · yanıt uzunluğu ${CFG.maxTokens} token`,
    '- Ajan onayı: her ajan çalışmadan önce sorulur (“tamam” yazman ya da demen yeter)',
    `- Kalıcı depolama: ${persisted === true ? 'verildi' : persisted === false ? 'verilmedi (tarayıcı yer açarken silebilir)' : 'bilinmiyor'}`,
    '', `Yazarak değiştir: “model seç”, “sunucu seç”, “modelleri listele”, “modeli gemma3:4b yap”, “ollama adresini 192.168.1.5:11434 yap”, ${A.base ? '“sunucu anahtarı kaydet”, “anahtarımı sil”, “görsel modelini … yap”, “ses modelini … yap”, “yazıya dök modelini … yap”, ' : ''}“sıcaklığı 0.5 yap”, “yanıt uzunluğunu 1200 yap”, “kalıcı depolamayı aç”.`].join('\n');
}
/* "modeli değiştir", "görsel modeli seç": seçim kartı; "modeli sen seç": karttaki önerilen */
async function pickModelCmd(c, t) {
  if (nb) userSaid(t); openModels(c.cat, { chat: 'Sohbet', image: 'Görsel', audio: 'Ses' }[c.cat] || '');
  const r = c.auto && nb ? await window.defterModels?.answer?.('sen seç') : ''; if (r) classSay(r, 'Model');
}
/** Ayar komutu mu? Öyleyse uygular, sonucu sohbete yazar (anahtar asla yazılmaz). */
function settingsCmd(t) {
  const c = parseSettingCommand(t); if (!c || (c.op === 'models' && engine.kind === 'server')) return false; /* Class sunucusunun modellerini naturalCmd listeler */
  clearQ();
  const say = (fn) => {
    if (!nb) { toast('Ayarları sohbetten değiştirmek için önce bir not defteri aç.'); return true; }
    userSaid(t); const m = { id: uid(), role: 'assistant', via: 'Ayarlar', at: Date.now(), text: '…' }; chat.push(m); renderChat();
    Promise.resolve().then(() => fn((x) => { m.text = x; renderChat(); })).then((x) => { m.text = x; }, (e) => { errInto(m, e); }).finally(() => { renderChat(); persistChat(); });
    return true;
  };
  const local = ['server', 'ollama', 'lmstudio', 'other'].includes(c.provider), web = (x) => `“${x}” internette çalışan bir model. ${NO_CLOUD}`;
  switch (c.op) {
    case 'secret': case 'key':
      if (!nb) return say();
      if (c.provider === 'hf') { hfCard(t, c.value); return true; }
      if (local) { srvKeyCard(t, c.value, c.provider); return true; }
      return say(() => NO_KEY + (c.op === 'secret' ? KEY_GONE : '') + (CFG.api.base ? '\n\nBilgisayarındaki sunucu anahtar istiyorsa “sunucu anahtarı kaydet” yaz.' : ''));
    case 'forget': return say(() => forgetKey(c.provider));
    case 'show': return say(settingsSummary);
    case 'provider': if (!local) return say(() => NO_CLOUD); if (!nb) return say(); serverCard({ said: t, id: c.provider }); return true;
    case 'base': if (!localAddress(c.url)) return say(() => FAR_ADDR); if (!nb) return say(); serverCard({ said: t, id: c.provider, base: addrOf(c.url) }); return true;
    case 'own': return say(async (set) => { /* Class sunucusuna geç: çalışan, yoksa yüklü en küçük yerel modeliyle */
      if (engine.kind === 'server') return `Zaten Class sunucusundasın: **${engine.label}**.`;
      if (!(await srvUp())) return `Class sunucusu bağlı değil. ${localAddress(location.origin) ? 'Başlatıcının açık olduğuna bak, sonra yeniden dene' : 'Class’ı bilgisayarında başlatıcıyla (windows.bat / linux.sh / mac.sh) açınca bağlanır'}. Ollama ya da LM Studio için “sunucu seç” yaz.`;
      const own = await ownModel(); if (!own) { setTimeout(() => openModels('chat', 'Sohbet'), 0); return 'Class sunucusunda yüklü sohbet modeli yok; aşağıdaki listeden bir model seç.'; }
      await startOwn(own, set); return `Sohbet artık **${engine.label}** ile çalışıyor.`;
    });
    case 'demo': return say(() => { setEngine('demo', 'Demo kipi (model yok)'); return 'Demo kipi açıldı: cevaplar örnektir, model çalışmaz. Gerçek cevap için “model seç” yaz.'; });
    case 'pick': if (!nb) return say(); if (/sunucu|sağlayıcı|\bapi/i.test(t)) serverCard({ said: t }); else pickModelCmd({ cat: 'chat' }, t); return true;
    case 'models': if (!nb) return say(); if (CFG.api.base) modelsCard(t); else pickModelCmd({ cat: 'chat' }, t); return true;
    case 'pickModel': if (!(c.auto && c.cat === 'chat' && engine.kind === 'openai')) { pickModelCmd(c, t); return true; } return say(async () => { /* "modeli sen seç": bağlı sunucunun önerilen, yoksa ilk modeli */
      const r = await askServer(CFG.api), ids = r.ids || []; if (!ids.length) return srvWhy(CFG.api, r);
      const rec = presetOf(serverId(CFG.api))?.model, best = ids.includes(rec) ? rec : ids.includes(CFG.api.model) ? CFG.api.model : ids[0];
      if (CFG.api.model === best) return `Zaten önerdiğim modeldesin: **${best}**.`;
      useServer({ ...CFG.api, model: best }); return `Sohbet modeli **${best}** oldu (${serverName(CFG.api)}).`;
    });
    case 'model': return say(async () => {
      if (cloudModel(c.model)) return web(c.model); const p = providerName(c.model), far = !!p && !presetOf(p);
      if (!CFG.api.base) { if (far) return NO_CLOUD; setTimeout(() => openModels('chat', 'Sohbet'), 0); return 'Bağlı bir sunucu yok; aşağıdaki listeden bir model seç.'; }
      const api = { ...CFG.api }, r = await askServer(api), ad = c.model.toLowerCase(), hits = (r.ids || []).filter((x) => x.toLowerCase().includes(ad)), id = hits.find((x) => x.toLowerCase() === ad) || (hits.length === 1 ? hits[0] : '');
      if (cloudModel(c.model)) return web(c.model); if (far && !hits.length) return NO_CLOUD; /* LocalAI kendi modeline "gpt-4o" adını verebilir: sunucu listeliyorsa o yerel bir modeldir */
      if (r.ids && !id) return `“${c.model}” ${serverName(api)} içinde ${hits.length ? 'birden çok modele uyuyor' : 'yok'}.${r.ids.length ? ` ${hits.length ? 'Uyanlar' : 'Olanlar'}: ${(hits.length ? hits : r.ids).slice(0, 8).join(', ')}${(hits.length ? hits : r.ids).length > 8 ? '…' : ''}` : ''}`;
      useServer({ ...api, key: sameBase(api.base, CFG.api.base) ? CFG.api.key : api.key, model: id || c.model });
      return `Sohbet modeli **${CFG.api.model}** oldu (${serverName(CFG.api)}).${r.ids ? '' : ' Sunucudan model listesi alınamadı; ad yanlışsa ilk mesajda hata görürsün.'}`;
    });
    case 'media': case 'imageModel': return say(() => {
      const kind = c.op === 'imageModel' ? 'image' : c.kind, L = MEDIA_LABEL[kind]; if (cloudModel(c.model)) return web(c.model);
      CFG.media = { ...CFG.media, [kind]: c.model }; saveCfg(); if (!c.model) return `${L} kapatıldı.`;
      return `${L} **${c.model}** oldu. ${CFG.api.base ? 'Class sunucusu kapalıyken bu iş bilgisayarındaki sunucuda, bu modelle yapılır.' : 'Bilgisayarındaki bir sunucuya bağlanınca kullanılır: “sunucu seç” yaz.'}`;
    });
    case 'temperature': return say(() => { CFG.temperature = c.value; saveCfg(); return `Sıcaklık **${c.value}** oldu (0 = kararlı, 2 = çok yaratıcı).`; });
    case 'maxTokens': return say(() => { CFG.maxTokens = c.value; saveCfg(); return `Yanıt uzunluğu en fazla **${c.value}** token oldu.`; });
    case 'persist': return say(async () => {
      if (!navigator.storage?.persist) return 'Bu tarayıcı kalıcı depolama izni sormayı desteklemiyor.';
      if (await navigator.storage.persisted()) return 'Kalıcı depolama zaten açık: defterlerin tarayıcı yer açarken silinmez.';
      const ok = await navigator.storage.persist();
      return ok ? 'Kalıcı depolama verildi: defterlerin, kaynakların ve sohbetlerin tarayıcı yer açarken silinmez.' : 'Tarayıcı kalıcı depolamayı vermedi. Chrome bunu siteyle etkileşime ve yer imine göre kendisi karar verir; Firefox sorar. Verilerin yine kaydedilir ama yer daralırsa silinebilir.';
    });
  }
  return false;
}
q.addEventListener('keydown', (e) => { if (e.key === 'Escape' && replyTo && !(thr && replyTo.id === thr)) { e.stopPropagation(); cancelReply(); } });
let lastStopAt = 0;
const stopActive = () => { const now = Date.now(); if (now - lastStopAt < 150) return; lastStopAt = now; if (!abortTasks('Kullanıcı durdurdu') && !activeTasks.size) toast('Durdurulacak bir işlem yok.'); };
$('#stop').addEventListener('click', stopActive);
$('#stop').addEventListener('pointerdown', stopActive);
$('#clearChat').onclick = () => newChat(); /* eski "Temizle" onaysız ve geri alınamaz biçimde siliyordu; artık yazılan "sohbeti temizle" gibi sohbeti Konular'a taşır */
function download(name, text) { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/markdown' })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
$('#expChat').onclick = () => download('defter-sohbet.md', chatMd(chat, 'Class sohbeti'));
$('#expNotes').onclick = () => download('defter-notlar.md', '# Class notları\n\n' + notes.slice().sort((a, b) => a.addedAt - b.addedAt).map((n) => `## ${n.title}\n\n${n.text}`).join('\n\n---\n\n') + '\n');
/* Defter açık mı, sohbet sekmesi mi? Stil dosyası gövdedeki bu iki sınıfa bakar. `body:has(#cols…)` ile sorulduğunda tarayıcı akan cevabın her sözcüğünde
   bütün sayfanın stilini yeniden hesaplıyordu (bilgisayarda sözcük başına 10 ms). */
{ const c = $('#cols'), mark = () => { document.body.classList.toggle('inNb', !c.hidden); document.body.classList.toggle('inChat', c.dataset.tab === 'chat'); }; new MutationObserver(mark).observe(c, { attributes: true, attributeFilter: ['hidden', 'data-tab'] }); mark(); }
function setTab(t) {
  /* Genel sohbette kaynak sütunu yoktur: dosyalar her ekranda alttan sayfada açılır (pencere düzeni açıksa kendi penceresinde durur) */
  if (t === 'sources' && nb?.general && !window.defterDock?.on()) { window.defterSlide?.openHub('sources', true); requestAnimationFrame(refreshNotes); return; }
  if (window.defterSlide?.take(t)) { requestAnimationFrame(refreshNotes); return; }
  $('#cols').dataset.tab = t; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t)); requestAnimationFrame(refreshNotes);
}
document.querySelectorAll('#tabs button').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
/* Stüdyo paneli kaldırıldı: araçlar ve stüdyolar sohbete yazarak/söyleyerek çalışır (toolCmd, studioCmd); notlar ve çıktılar Kaynaklar'ın altında */

/* ---------------- Not defterleri (ana ekran) ---------------- */
const ICONS = ['📘', '🔬', '📚', '🧪', '🌍', '💡', '📊', '🎓'];
const home = { filter: 'all', sort: 'recent', query: '', more: false, shown: 0, draw: 0 };
async function touchNb(id = nb?.id) {
  const n = notebooks.find((x) => x.id === id), at = Date.now(); if (!n) return; n.updatedAt = at;
  /* yalnız zaman damgası: başka sekmede değişen adı ezmez, silinmiş defteri geri getirmez */
  try { await DB.edit([['notebooks', id]], ([r]) => (r ? { puts: [{ s: 'notebooks', row: { ...r, updatedAt: at } }] } : null), { quiet: true }); } catch { /* yok say */ }
}
function fmtDate(t) { return dtf('gun', t); }
/** Bu yılın tarihinde yıl yazılmaz: "21 Ara"; eskisinde yazılır. */
function fmtShortDate(t) { return dtf(new Date(t).getFullYear() === new Date().getFullYear() ? 'kisa' : 'gun', t); }
const SORTS = { recent: 'Son kullanılan', name: 'Ada göre (A–Z)', created: 'Oluşturulma tarihi' };
const FILTERS = { all: 'Tümü', pinned: 'Sabitlenenler' };

function visibleNotebooks() {
  let list = notebooks.filter((n) => (home.filter === 'pinned' ? n.pinned : true) && (!home.query || n.title.toLocaleLowerCase('tr').includes(home.query.toLocaleLowerCase('tr'))));
  const by = { recent: (a, b) => b.updatedAt - a.updatedAt, name: (a, b) => a.title.localeCompare(b.title, 'tr'), created: (a, b) => b.createdAt - a.createdAt }[home.sort];
  return list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || by(a, b));
}
/* ---- Defter kartları ----
   Kapak: deftere özgü renk ve simge. Altında ad, kaynak sayısı ve son açılış. Sağda ⋮ (seçenekler); sabit defterde kapakta iğne durur,
   bilgisayarda üzerine gelince sabitleme düğmesi çıkar. En üstte tek geniş kart: sabitlenen ya da kaldığın defter. */
function pxAgo(t) {
  const d = (Date.now() - (t || 0)) / 60000;
  if (d < 1) return 'Az önce'; if (d < 60) return `${Math.floor(d)} dk önce`; if (d < 1440) return `${Math.floor(d / 60)} sa önce`; if (d < 2880) return 'Dün';
  return fmtShortDate(t);
}
function nbMenu(anchor, n) {
  showMenu(anchor, [
    { icon: 'expand', label: 'Aç', run: () => openNb(n.id) },
    { icon: 'edit', label: 'Başlığı düzenle', run: () => renameNb(n) },
    { icon: 'pin', label: n.pinned ? 'Sabitlemeyi kaldır' : 'En üste sabitle', run: async () => { n.pinned = !n.pinned; await DB.put('notebooks', n); renderHome(); } },
    '-', { icon: 'trash', label: 'Sil', danger: true, run: () => deleteNb(n) }]);
}
/* Defterin rengi: numarasından gelir, ad değişse de aynı kalır; ilk sekiz defterin hepsi ayrı renktir. Genel sohbet vurgu rengindedir. */
function nbRenk(n) {
  if (n.general) return 'g'; const say = Array(8).fill(0);
  for (const x of notebooks.filter((x) => !x.general).sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))) {
    let h = 7; for (const c of x.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const az = Math.min(...say); let k = h % 8; while (say[k] > az) k = (k + 1) % 8;
    say[k]++; if (x === n) return k;
  } return 0;
}
/* üst çubuk açık defterin rengindedir; uzun ad daha küçük yazılır */
function ustRenk() { const t = $('#top'), n = nb?.title.trim().length || 0; if (nb) { t.dataset.pk = nbRenk(nb); t.dataset.boy = n > 24 ? 3 : n > 17 ? 2 : 1; } else { delete t.dataset.pk; delete t.dataset.boy; } }
function pxCover(n) {
  const cov = el('div', { className: 'pxCov', 'aria-hidden': 'true' }, el('span', { className: 'pxEmo', textContent: n.icon || '📘' }));
  const h = (/[\p{L}\p{N}]/u.exec(n.title)?.[0] || '•').toLocaleUpperCase('tr'); cov.dataset.harf = h; if (/[Iİ1J•]/.test(h)) cov.dataset.dar = ''; return cov;
}
const PIN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 6 4 4v2H6v-2l4-4z"/><path d="M12 15v6"/></svg>';
const DOTS_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="12" cy="19" r="1.75"/></svg>';
function pxCard(n, info, { pinned = false } = {}) {
  const more = el('button', { type: 'button', className: 'pxMore', ariaLabel: `${n.title}: seçenekler`, title: 'Seçenekler', ariaHaspopup: 'menu', innerHTML: DOTS_SVG });
  more.onclick = (e) => { e.stopPropagation(); nbMenu(more, n); };
  const pin = el('button', { type: 'button', className: 'pxBm' + (n.pinned ? ' added' : ''), title: n.pinned ? 'Sabitlemeyi kaldır' : 'En üste sabitle', ariaLabel: n.pinned ? `${n.title}: sabitlemeyi kaldır` : `${n.title}: sabitle`, innerHTML: PIN_SVG });
  pin.onclick = async (e) => { e.stopPropagation(); n.pinned = !n.pinned; await DB.put('notebooks', n); renderHome(); };
  const at = n.updatedAt || n.createdAt, T = info.titles;
  const desc = T.length ? T.slice(0, 3).join(' · ') + (T.length > 3 ? ` +${T.length - 3}` : '') : n.general ? 'Bir deftere bağlı olmayan sorular ve cevapları' : 'Dosya, metin ya da web adresi ekleyerek başla';
  const meta = [n.general ? '' : info.src ? `${info.src} kaynak` : 'Kaynak yok', info.msg && (n.general || pinned) ? `${info.msg} mesaj` : ''].filter(Boolean);
  const card = el('article', { className: 'pxCard' + (pinned ? ' pxPin' : ''), role: 'button', tabIndex: 0, ariaLabel: `${n.title} not defterini aç` },
    pxCover(n), pin,
    el('div', { className: 'pxTxt' },
      pinned && el('span', { className: 'pxLbl', textContent: n.pinned ? 'Sabitlenen' : 'Kaldığın yerden devam et' }),
      el('h3', { className: 'pxTtl', textContent: n.title || 'Adsız not defteri' }),
      el('p', { className: 'pxDesc', textContent: desc }),
      el('div', { className: 'pxMeta' }, ...meta.map((x) => el('span', { textContent: x })), el('time', { textContent: pxAgo(at), title: fmtDate(at) })),
      more));
  card.dataset.pk = nbRenk(n); card.onclick = () => openNb(n.id);
  card.onkeydown = (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openNb(n.id); } };
  card.oncontextmenu = (e) => { e.preventDefault(); nbMenu(more, n); };
  return card;
}
async function renderHome() {
  const grid = $('#nbGrid'), me = ++home.draw;
  $('#homeTitle').textContent = home.query ? `“${home.query}” için sonuçlar` : home.filter === 'pinned' ? 'Sabitlenenler' : 'Not defterlerin';
  $('#filterLabel').textContent = FILTERS[home.filter];
  const hr = $('.homeMain .hRow');
  const num = await LITE.home(notebooks.map((n) => n.id)); if (me !== home.draw) return; /* bu arada yeniden istendi: onu sonraki çizer (kartlar iki kez dizilmesin) */
  const info = (n) => num.get(n.id) || { src: 0, titles: [], msg: 0 };
  home.off?.(); home.off = null; grid.replaceChildren();
  /* En üstteki geniş kare: ilk sabit defter, yoksa en son açılan */
  let sec = $('#pxPinSec');
  if (!sec) { sec = el('section', { className: 'pxSec', id: 'pxPinSec', 'aria-label': 'Sabitlenen ya da son açılan defter' }); ($('#chips') || hr)?.before(sec); }
  const own = notebooks.some((n) => !n.general); /* Genel sohbet ancak sabitlenirse öne çıkar */
  const feat = !home.query && home.filter === 'all' ? notebooks.filter((n) => n.pinned || !n.general).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0))[0] : null;
  sec.hidden = !feat; sec.closest('.homeLayout')?.classList.toggle('pinsiz', !feat); /* büyük kare yoksa ızgara ona göre dizilir (pano.css) */
  if (feat) sec.replaceChildren(pxCard(feat, info(feat), { pinned: true }));
  if (!own) { const add = el('button', { className: 'nbNew', type: 'button', ariaLabel: 'İlk not defterini aç' }, el('span', { className: 'nbPlus', innerHTML: IC.plus }), el('b', { textContent: 'İlk defterini aç' }), el('small', { textContent: 'PDF, Word, fotoğraf ya da web sayfası ekle; Class okur, sorularını cevaplar.' })); add.onclick = createNb; grid.append(add); }
  const list = visibleNotebooks().filter((n) => n !== feat); const BATCH = 8; if (!home.shown) home.shown = BATCH;
  const mkCard = (n) => pxCard(n, info(n));
  let at = 0;
  const loadMore = () => { const next = list.slice(at, Math.min(list.length, at + (at ? BATCH : home.shown))); next.forEach((n) => grid.insertBefore(mkCard(n), sent || null)); at += next.length; home.shown = Math.max(home.shown, at); if (at >= list.length && sent) { sent.remove(); sent = null; } };
  let sent = null;
  if (list.length > home.shown) { sent = el('div', { className: 'nbSent', 'aria-hidden': 'true' }, el('span', { className: 'pxSk' }), el('span', { className: 'pxSk' })); grid.append(sent); }
  loadMore();
  if (sent) {
    const hm = $('#home'); let raf = 0;
    const check = () => { raf = 0; if (!sent) return; const r = sent.firstChild.getBoundingClientRect(), b = hm.getBoundingClientRect(); if (r.top < b.bottom + 240) { loadMore(); if (sent) raf = requestAnimationFrame(check); } };
    const on = () => { if (!raf) raf = requestAnimationFrame(check); };
    hm.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on);
    home.off = () => { hm.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
    on();
  }
  const none = list.length || feat || !own ? ''
    : home.query ? 'Eşleşen not defteri bulunamadı.' : home.filter === 'pinned' ? 'Sabitlenmiş not defteri yok.' : '';
  $('#nbEmpty').textContent = none; $('#nbEmpty').hidden = !none;
  renderHomeSide(num); $('.homeLayout')?.classList.remove('bekle'); /* ilk çizim bitti: kartlar ve sayılar birlikte görünür (pano.css) */
}
function renderHomeSide(num = new Map()) {
  const pop = $('#homePopList');
  if (pop) {
    const top = notebooks.filter((n) => n.pinned || !n.general).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 5);
    if (top.length) {
      pop.replaceChildren(...top.map((n, idx) => {
        const sc = num.get(n.id)?.src || 0;
        const cat = n.pinned ? 'sabit' : 'defter';
        const li = el('li', { className: 'npItem' + (idx === 0 ? ' isFirst' : ''), tabIndex: 0, role: 'button' },
          el('div', { className: 'npMeta' }, el('span', { textContent: fmtShortDate(n.updatedAt || n.createdAt) }), el('em', { textContent: '—' }), el('span', { className: 'npCat', textContent: cat })),
          el('div', { className: 'npRow' },
            el('span', { className: 'npNum', textContent: `#${idx + 1}` }),
            el('div', { className: 'npBody' },
              el('b', { textContent: n.title || 'Adsız not defteri' }),
              ...(idx === 0 ? [el('p', { className: 'npEx', textContent: sc ? `${sc} kaynak yüklü · sohbet, özet ve notlar için aç` : 'Kaynak ekle, sohbet et, not ve çıktı üret' })] : []))));
        li.dataset.pk = nbRenk(n); li.onclick = () => openNb(n.id);
        li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNb(n.id); } };
        return li;
      }));
    } else {
      const items = [
        { cat: 'başlangıç', title: 'Yeni not defteri aç', ex: 'PDF, metin ya da web kaynağı ekle, sorularını sor.', run: createNb },
        { cat: 'model', title: 'Yapay zekâ modeli seç', ex: '', run: () => $('#modelDlg').showModal() },
        { cat: 'stüdyo', title: 'Görsel, ses ve video stüdyoları', ex: '', run: () => window.defterHub?.open('image') },
      ];
      pop.replaceChildren(...items.map((it, idx) => {
        const li = el('li', { className: 'npItem' + (idx === 0 ? ' isFirst' : ''), tabIndex: 0, role: 'button', onclick: it.run },
          el('div', { className: 'npMeta' }, el('span', { textContent: 'Class' }), el('em', { textContent: '—' }), el('span', { className: 'npCat', textContent: it.cat })),
          el('div', { className: 'npRow' },
            el('span', { className: 'npNum', textContent: `#${idx + 1}` }),
            el('div', { className: 'npBody' },
              el('b', { textContent: it.title }),
              ...(it.ex ? [el('p', { className: 'npEx', textContent: it.ex })] : []))));
        li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); it.run(); } };
        return li;
      }));
    }
  }
  const tagsBox = $('#homeTags');
  if (tagsBox) {
    const totalSrc = [...num.values()].reduce((a, x) => a + x.src, 0);
    const sy = $('#evSay'); if (sy) { const v = [ownNbs().length, totalSrc]; sy.dataset.uz = Math.max(2, Math.min(4, Math.max(...v.map((x) => String(x).length)))); [...sy.querySelectorAll('b')].forEach((b, i) => { b.textContent = v[i] > 9999 ? Math.floor(v[i] / 1000) + 'B' : v[i]; }); }
    const pills = [
      { label: 'defter', count: notebooks.length, run: () => { home.filter = 'all'; renderHome(); } },
      { label: 'kaynak', count: totalSrc, run: () => (ownNbs()[0] ? openNb(ownNbs()[0].id) : createNb()) },
      { label: 'modeller', run: () => $('#modelDlg').showModal() },
      { label: 'görsel', run: () => window.defterHub?.open('image') },
      { label: 'ses', run: () => window.defterHub?.open('tts') },
      { label: 'dönüştür', run: () => window.defterHub?.open('convert') },
    ];
    tagsBox.replaceChildren(...pills.map((p) => el('button', { type: 'button', className: 'lbPill', onclick: p.run },
      el('span', { textContent: p.label }),
      ...(p.count != null ? [el('small', { textContent: `(${p.count})` })] : []))));
  }
}
async function createNb(opt) {
  const o = opt && typeof opt === 'object' ? opt : {};
  const n = { id: uid(), title: o.title || 'Adsız not defteri', icon: ICONS[notebooks.length % ICONS.length], createdAt: Date.now(), updatedAt: Date.now() };
  await DB.put('notebooks', n); notebooks.push(n); await openNb(n.id); if (!o.quiet) $('#srcDlg').showModal();
}
async function renameNb(n) {
  const t = prompt('Not defteri başlığı', n.title); if (t === null) return;
  n.title = t.trim() || 'Adsız not defteri'; await DB.put('notebooks', n); if (nb && nb.id === n.id) { $('#nbTitle').value = n.title; document.title = `${n.title} — Class`; ustRenk(); } if (!nb) renderHome();
}
async function deleteNb(n) {
  if (busy) { toast('İşlem sürüyor; önce Durdur’a bas.'); return; }
  if (!confirm(`"${n.title}" not defteri, kaynakları ve notlarıyla birlikte silinsin mi?`)) return;
  await dropNb(n); /* sohbetten "defteri sil" de aynı işi yapar; orada onay sohbetteki kartla sorulur (appOp) */
}
function setView(v) {
  const inNb = v === 'nb', gen = inNb && !!nb?.general; document.body.classList.toggle('in-nb', inNb);
  /* Genel sohbet: sade ekran (genchat.js); liste, üst çubuk ve menü bu sınıfa bakar */
  if (document.body.classList.toggle('gen', gen) && histLite.nb !== nb.id) histLite = { nb: nb.id, rows: [] };
  window.defterShell?.sync?.(); document.dispatchEvent(new Event('class-gen'));
  $('#home').hidden = inNb; $('#cols').hidden = !inNb; $('#tabs').hidden = !inNb;
  $('#backBtn').hidden = !inNb; $('#nbTitle').hidden = !inNb; $('#newNbBtn').hidden = !inNb; $('#shareBtn').hidden = !inNb; $('#moreBtn').hidden = !inNb;
  $('#filterBtn').hidden = inNb; $('#searchBtn').hidden = inNb; if (inNb) $('#searchBar').hidden = true;
  /* ana sayfada sohbetten bir şey durmaz. Tek ayrıksı: sesli sohbet açıkken ana sayfaya dönülürse mikrofonun açık olduğunu söyleyen satır ("Kapat" düğmesiyle) da gelir */
  const vc = document.querySelector('.vcBar'); if (vc) { if (inNb) $('#composer').before(vc); else $('.homeMain').prepend(vc); }
  requestAnimationFrame(() => { refreshNotes(); window.defterJarvis?.place?.(); });
}
/** Defter açılınca: kutuda öncekinin yazısı, ekleri ve yanıtı kalmaz; açılan defterin taslağı gelir. */
function resetBox() {
  qKeep = null; cancelReply(); pending.forEach((f) => f.url && URL.revokeObjectURL(f.url)); pending = []; renderPending(); loadDraft();
}
let nbOpenToken = 0;
async function openNb(id) {
  const n = notebooks.find((x) => x.id === id); if (!n) return goHome();
  if (busy) { if (nb?.id !== id) toast('Bir iş sürüyor; bitince ya da Durdur’a basınca yeniden aç.'); return; } /* sessizce hiçbir şey olmamasın */
  const token = ++nbOpenToken; closeMenu();
  const rows = await Promise.all([LITE.rows('sources', id).then((a) => a.sort((a, b) => a.addedAt - b.addedAt)), LITE.rows('notes', id), LITE.rows('outputs', id), DB.get('chat:' + id).then((c) => c || [])]);
  if (token !== nbOpenToken || busy) return;
  releaseBlobUrls(); closeVitrin(); nb = n; [sources, notes, outputs, chat] = rows; chat = openRec(id, chat); chatNm = nameOf(chat) || (chat.length ? '' : nameGet(id)); chatGen++;
  setView('nb'); $('#nbTitle').value = n.title; document.title = `${n.title} — CLASS`; ustRenk();
  if (location.hash !== '#nb-' + id) history.pushState(null, '', '#nb-' + id);
  resetBox(); clearChatFilter(); foldOld = true;
  setTab('chat'); renderSources(); renderNotes(); renderOutputs(); renderChat(); updateHistN();
  loadTodos().then(() => { if (nb === n && chat.some((m) => m.kind === 'todo')) renderChat(); }).catch(() => {});
  scList().catch(() => {}); /* kısayol listesi önden yüklenir: gönderimde "dosya ekle" denetimi beklemeden (dokunuş sürerken) yapılabilsin */
  cookieNoteOnce(); localNoteOnce();
  if (!lsRaw(SRV_KEYS)) dropServerKeys().then((k) => { if (k > 0 && nb) classSay(`Class sunucusunda kayıtlı ${k} eski çevrimiçi API anahtarı da silindi. Hugging Face anahtarın duruyor.`, 'Class'); });
}
/* Üretim sürerken başka sayfaya geçiş: iş durdurulur, turun kaydedilmesi için bitmesi beklenir (en çok 5 sn), sonra gidilir.
   Önceden ← düğmesi tıklama olayını "force" sanıp korumayı atlıyordu: soru ve cevap kaydedilmeden ana sayfaya düşülüyordu. */
function whenIdle(fn) {
  if (!busy) return fn();
  abortTasks('Sayfa değiştirildi');
  let tries = 0;
  const wait = async () => { if (busy && ++tries < 100) { setTimeout(wait, 50); return; } if (busy) await persistChat(); fn(); };
  setTimeout(wait, 50);
}
function goHome(force = false) {
  if (document.activeElement === $('#nbTitle')) $('#nbTitle').blur(); /* yazılmakta olan defter adı kaydedilsin */
  if (busy && force !== true) { whenIdle(() => goHome(true)); return; }
  clearChatFilter();
  nbOpenToken++; releaseBlobUrls(); closeVitrin();
  nb = null; sources = []; notes = []; outputs = []; chat = []; chatNm = ''; chatGen++; closeMenu();
  setView('home'); document.title = 'CLASS';
  if (location.hash) history.pushState(null, '', location.pathname + location.search);
  renderHome();
}
$('#backBtn').onclick = () => goHome();
$('#homeLink').onclick = (e) => { e.preventDefault(); goHome(); };
$('#newPill').onclick = createNb; $('#newNbBtn').onclick = createNb;
$('#nbTitle').onchange = async (e) => { if (!nb) return; nb.title = e.target.value.trim() || 'Adsız not defteri'; e.target.value = nb.title; document.title = `${nb.title} — Class`; ustRenk(); nb.updatedAt = Date.now(); await DB.put('notebooks', nb); };
$('#nbTitle').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
function applyRoute() { const m = location.hash.match(/^#nb-(.+)$/); return m ? openNb(m[1]) : goHome(); }
/* Telefonun geri tuşu: açık bir katman varsa (sohbet listesi, menü, alttan sayfa, pencere) yalnız o kapanır; defterde kalınır, süren cevap kesilmez */
window.addEventListener('popstate', () => { if (window.defterNav?.closeLayer()) { history.pushState(null, '', nb ? '#nb-' + nb.id : location.pathname + location.search); return; } whenIdle(applyRoute); });
/* sayfa kapanırken / arka plana giderken: o ana dek gelen cevap kaydedilir (telefonda sekme arka planda sessizce kapatılabilir) */
window.addEventListener('pagehide', () => { if (busy) { persistChat(); abortTasks('Sayfa kapatıldı'); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && busy) persistChat(); });

/* ---------- Genel sohbet'ten yazılan iş başka bir defterdeyse ("notlarımı göster") ----------
   Hangi iş nereye ait: homecmd.js (saf, Node'da sınanır). Çağıran: elsewhere(). Silme işi başka deftere yönlendirilmez. */
/** Açık defterin kutusuna yazılıp gönderilmiş gibi aynı yoldan geçer; kutudaki yarım yazı durur. */
async function sendAs(t) {
  qKeep = q.value.trim() && q.value.trim() !== t ? q.value : null; q.value = t; q.dispatchEvent(new Event('input'));
  try { await onSend(); } finally { saveDraft(); }
}
/** Defteri açar, cümleyi oradan gönderilmiş gibi işler. */
async function sendTo(n, t) {
  if (nb?.id !== n.id) await openNb(n.id);
  if (nb?.id !== n.id) throw new Error('Defter açılamadı; yeniden dene.');
  if (!matchMedia('(pointer: coarse)').matches) q.focus({ preventScroll: true });
  await sendAs(t);
}
/** İçinde bunlardan olan defterler, son kullanılan önce. kind: 'src' | 'note' | 'todo'. Aynı adlı defterlerin satırına son kullanma zamanı eklenir. */
async function nbWith(kind) {
  const all = notebooks.slice().sort((a, b) => b.updatedAt - a.updatedAt), cnt = new Map();
  if (kind === 'todo') await Promise.all(all.map(async (n) => { const l = await DB.get('todo:' + n.id).catch(() => null); cnt.set(n.id, Array.isArray(l) ? l.length : 0); }));
  else for (const r of await DB.all(kind === 'src' ? 'sources' : 'notes')) if (!r.todo) cnt.set(r.nbId, (cnt.get(r.nbId) || 0) + 1);
  const unit = { src: 'kaynak', note: 'not', todo: 'madde' }[kind], on = all.filter((n) => cnt.get(n.id));
  const twin = (n) => on.some((x) => x !== n && x.title === n.title);
  return on.map((n) => ({ n, sub: `${cnt.get(n.id)} ${unit}${twin(n) ? ' · ' + pxAgo(n.updatedAt) : ''}` }));
}
const WHERE_MAX = 12; /* kartta gösterilen defter; kalanı adıyla yazılır */
/** "Hangi defterde?" sohbette sorulur. Dokunulan, hemen ardından numarası ya da adı yazılan defter açılır, iş orada yapılır. */
async function whereCard(t, list) {
  if (!(await cardRoom())) return null;
  userSaid(t);
  const title = 'Hangi defterde?', S = stepCard({ title, via: 'Class' });
  const go = (n) => async () => {
    if (busy) { S.note('Bir iş sürüyor; bitince yeniden dokun.'); return; }
    S.chose(''); S.end(`“${n.title}” defterine geçildi.`, { kind: 'picks', picks: [{ label: n.title, nb: n.id }] });
    await persistChat(); /* defter değişmeden kaydedilsin */
    try { await sendTo(n, t); } catch (e) { toast(e?.message || 'Yapılamadı; yeniden dene.'); }
  };
  S.ask({ title, short: 'Defter', next: true, opts: list.slice(0, WHERE_MAX).map(({ n, sub }) => ({ label: n.title, sub, run: go(n) })),
    who: `“${qt(t, 80)}” için defteri seç.${list.length > WHERE_MAX ? ` Listede yoksa adını yaz (${list.length} defter var).` : ''}`,
    cancel: { label: 'Vazgeç', run: () => { S.chose(''); S.end('Vazgeçildi.'); } },
    free: (a) => {
      const r = pickByName(list, a.replace(/\s+(?:not\s+)?defter\p{L}*$/iu, ''), (x) => x.n.title); if (r.hit) return go(r.hit.n)().then(() => true);
      if (r.many.length || YES_RX.test(a.trim()) || /^(?:he|göster|aç)$/i.test(a.trim())) { S.note('Hangi defter olduğunu adıyla ya da numarasıyla yaz.'); return true; } /* yalın "evet" hangi defter olduğunu söylemez */
      return false; } });
  return S;
}

// üst çubuk menüleri
$('#filterBtn').onclick = () => showMenu($('#filterBtn'), Object.entries(FILTERS).map(([k, v]) => ({ label: v, check: home.filter === k, run: () => { home.filter = k; home.more = false; home.shown = 0; renderHome(); } })), { align: 'left' });
$('#sortBtn').onclick = () => showMenu($('#sortBtn'), Object.entries(SORTS).map(([k, v]) => ({ label: v, check: home.sort === k, run: () => { home.sort = k; renderHome(); } })));
$('#searchBtn').onclick = () => { if (window.defterSearch) window.defterSearch.open(); else { $('#searchBar').hidden = false; $('#nbSearch').focus(); } };
$('#searchClose').onclick = () => { $('#searchBar').hidden = true; $('#nbSearch').value = ''; home.query = ''; renderHome(); };
$('#nbSearch').oninput = (e) => { home.query = e.target.value.trim(); home.more = false; home.shown = 0; renderHome(); };
$('#nbSearch').onkeydown = (e) => { if (e.key === 'Escape') $('#searchClose').click(); };
/* Ayarlar düğmesi (dişli) kaldırıldı: ayarlar sohbette adım adım açılır ("ayarlar" yaz ya da komut şeridinden) → settingsChat */
$('#moreBtn').onclick = openMore;
$('#shareBtn').onclick = () => $('#expChat').click();

// kaynak ekle penceresi
const drop = $('#drop');
drop.onclick = () => $('#fileInput').click();
drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#fileInput').click(); } };
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => ingestFiles([...e.dataTransfer.files]));
$('#dlgDoi').onclick = () => { $('#srcDlg').close(); srcEd.create(); };
$('#srcDlg').addEventListener('close', () => { for (const [id, j] of srcJobs) if (j.state !== 'busy') srcJobs.delete(id); renderJobs(); });
$('#dlgText').onclick = () => { $('#srcDlg').close(); $('#addText').click(); };
$('#dlgWeb').onclick = () => { $('#srcDlg').close(); window.defterHub?.open?.('web'); };

/* ---------------- Zengin Stüdyo çıktıları ---------------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function showGen(on, text = '') { $('#genBar').hidden = !on; $('#genText').textContent = text; }
$('#genStop').addEventListener('click', stopActive);
$('#genStop').addEventListener('pointerdown', stopActive);

/* Çalışma çıktısı isteği de sohbetteki bekçiyle korunur (thinkstream.js): cevap gelmezse ya da yarıda susarsa istek durur, nedeni yazılır (hata: late) */
async function richAsk(messages, { signal, onToken, onWait, ...opts }) {
  const kind = ['openai', 'server', 'wllama'].includes(engine.kind) ? engine.kind : 'openai', lim = idleLimits(kind, window.CLASS_IDLE);
  const ctl = new AbortController(), off = () => ctl.abort(), t0 = Date.now(); let seen = t0, got = false, wrote = false, think = 0, read = '', late = '';
  const act = () => { seen = Date.now(); };
  /* telefon kilitliyken ya da uygulama arkadayken geçen süre bekleme sayılmaz: dönünce baştan sayılır */
  let gone = document.hidden; const away = () => { if (document.hidden) gone = true; }; document.addEventListener('visibilitychange', away);
  if (signal?.aborted) off(); signal?.addEventListener('abort', off, { once: true });
  const tick = setInterval(() => {
    if (gone) { act(); gone = document.hidden; }
    const idle = Math.floor((Date.now() - seen) / 1000), st = idleState({ idle, got, limits: lim });
    if (st === 'timeout') { late = timeoutText({ kind, secs: idle, got, thinkChars: wrote ? 0 : think }); off(); }
    else if (!wrote) onWait(read || `${Math.round((Date.now() - t0) / 1000)} sn${st === 'hint' ? ' · model henüz yanıt vermedi' : ''}`);
  }, 1000);
  try {
    await raceAbort(chatStream(messages, { ...opts, signal: ctl.signal, onAct: act, onProgress: (p) => { act(); read = readingLabel(p, 'kaynaklar okunuyor'); },
      onThink: (t) => { act(); got = true; read = ''; think += String(t).length; }, onToken: (t) => { act(); got = wrote = true; onToken(t); } }), ctl.signal);
    if (ctl.signal.aborted) throw new DOMException('İptal edildi', 'AbortError');
  } catch (e) { throw late && !signal?.aborted ? Object.assign(new Error(late), { late: true }) : e; }
  finally { clearInterval(tick); document.removeEventListener('visibilitychange', away); signal?.removeEventListener('abort', off); }
}
/* Başka biçimle yeniden denemek yalnız biçim yüzünden düşen istekte işe yarar; anahtar, meşgul ve bağlantı hatası aynı sonucu verir */
const richRetry = (e) => !e.late && !['far', 'key', 'busy', 'network', 'aborted'].includes(errorKind(e));
/* İleti sohbete olduğu gibi yazılır (makeRich ve araç yolu chatTask): ne oldu, ne yapmalı. Ham hata "Teknik ayrıntı"da durur. */
function richErr(type, e) {
  const m = { text: e?.late ? e.message : '' };
  if (!m.text && errInto(m, e || new Error('Model cevap vermedi')).kind === 'plain') m.text += '\n\nYeniden dene; sürerse başka bir model seç (“model seç” yaz).';
  return Object.assign(new Error(m.text.replace(/^\*\*/, `**${TYPES[type].label} hazırlanamadı: `)), { told: true, errDetail: m.errDetail });
}
/* Araçlar (Sesli özet, Quiz…) çıktısını üretir; çıktı kaydedilir, sohbete konmaz (çağıran koyar) */
async function richCore(type, signal, prog = () => {}, base = null) {
  const on = base?.on || enabledSources(); const T = TYPES[type]; if (!on.length) throw new Error('Önce en az bir kaynak ekle ve seç.');
  let data;
  if (engine.kind === 'demo') { await sleep(600); data = demo(type, on); }
  else {
    const cap = budgetChars(T.max * 2 + 600); const per = Math.floor(cap / on.length);
    const body = on.map((s) => `### ${s.title}\n${s.text.slice(0, per)}`).join('\n\n');
    const messages = [{ role: 'system', content: `Sen kullanıcının kaynaklarıyla çalışan bir araştırma yardımcısısın. Yalnızca verilen kaynaklara dayan, Türkçe yaz, uydurma. Yalnızca geçerli JSON döndür.\n\nKAYNAKLAR:\n${body}` }, { role: 'user', content: T.prompt }];
    let last = null;
    let best = null, max = T.max;
    for (const rf of [{ type: 'json_schema', json_schema: { name: type, schema: T.schema, strict: true } }, { type: 'json_object' }, undefined]) {
      let text = '', fin = '', bad = null;
      try { await richAsk(messages, { maxTokens: max, temperature: 0.4, signal, responseFormat: rf, onFinish: (f) => { fin = f; }, onWait: (t) => prog(`${T.label} hazırlanıyor… ${t}`), onToken: (t) => { text += t; prog(`${T.label} hazırlanıyor… ${text.length} karakter`); } }); }
      catch (e) { if (signal?.aborted) throw e; bad = e; }
      /* yarıda kesilen cevaptan tamamlanan öğeler alınır; uzunluk sınırı yüzünden pek azı geldiyse daha geniş sınırla bir daha istenir */
      const cut = /length|max_tokens/i.test(fin);
      try { data = parseJson(text, type); } catch (e) { data = null; last = bad || e; }
      if (data && (bad || !cut || enough(type, data))) break;
      if (data) { best = data; data = null; }
      if (bad && !richRetry(bad)) break;
      if (cut) max = T.max * 2;
    }
    data ||= best; if (!data) throw richErr(type, last);
  }
  const out = { id: uid(), nbId: nb.id, type, title: '', data: normalize(type, data), createdAt: Date.now() }; out.title = out.data.title;
  outputs.push(out); await DB.put('outputs', out); touchNb(); renderOutputs(); return out;
}
const richMsg = (out) => ({ kind: 'slides', outId: out.id, text: `${TYPES[out.type].emoji} ${out.title} (${TYPES[out.type].label})` });
async function makeRich(type, said, base = null) {
  if (busy || needModel()) return;
  const on = base?.on || enabledSources(); const T = TYPES[type];
  if (!on.length) { toast('Önce en az bir kaynak ekle ve seç.'); setTab('sources'); return; }
  const ctl = beginTask('stüdyo'); if (!ctl) return;
  showGen(true, `${T.label} hazırlanıyor…`);
  chat.push({ id: uid(), at: Date.now(), role: 'user', cmd: true, text: said || T.label, ...(base?.atts?.length ? { atts: base.atts } : {}), ...(base?.rq ? { reply: base.rq } : {}) }); renderChat(); setTab('chat');
  try {
    const out = await richCore(type, ctl.signal, (t) => { $('#genText').textContent = t; }, base);
    chat.push({ id: uid(), role: 'assistant', at: Date.now(), ...richMsg(out) }); renderChat(); persistChat(); setTab('chat'); toast(`${T.label} hazır.`);
    studioFollow(out);
  } catch (e) {
    const cancelled = ctl.signal.aborted;
    const msg = cancelled ? 'Üretim durduruldu.' : e.told ? e.message : `**${T.label} hazırlanamadı.** ${dbErr(e)}`;
    notify(cancelled ? msg : `${T.label} hazırlanamadı.`, { kind: cancelled ? 'info' : 'err' });
    chat.push({ id: uid(), role: 'assistant', err: !cancelled, text: msg, ...(!cancelled && e.errDetail ? { errDetail: e.errDetail } : {}), at: Date.now() }); renderChat(); persistChat();
  }
  finally { endTask(ctl); showGen(false); }
}
/* asistan için: Araçlar'ın tümü (metin olanlar dahil) tek yerden; dönen nesne sohbet mesajına yazılır */
async function studyMaterial(id, signal, set) {
  if (TYPES[id]) { const out = await richCore(id, signal, set); setTimeout(() => studioFollow(out), 0); return { ...richMsg(out), title: out.title }; }
  const t = STUDIO.find((x) => x.id === id); if (!t) throw new Error('Bilinmeyen araç: ' + id);
  const { messages, title, demoText, cites = [] } = studioMsgs(t); let text = '', fin = '';
  await chatStream(messages, { maxTokens: t.maxTokens || outMax(), signal, demo: demoText, onFinish: (f) => { fin = f || fin; }, onToken: (x) => { text += x; set(`${t.label} yazılıyor… ${text.length} karakter`); } });
  if (!text.trim()) throw new Error('Boş çıktı geldi.');
  const half = settle({ text, finish: fin }).incomplete; if (half) return { text: `**${t.label}**\n\n${text}`, title, incomplete: half, why: 'Yarım olduğu için nota yazılmadı.', ...(cites.length ? { cites } : {}) };
  if (t.id === 'sistem' && engine.kind !== 'demo') text = ksysFinish(text, cites.length);
  if (engine.kind !== 'demo') await saveNote(title, text, t.ic);
  return { text: `**${t.label}**\n\n${text}`, title, ...(cites.length ? { cites } : {}) };
}
/* Araçlar → Stüdyo: Sesli özet Ses stüdyosunda iki sesli dosyaya, Görsel özet Görsel stüdyosunda resme dönüşür; sonuç sohbete düşer.
   Class sunucusu da bilgisayarındaki sunucunun ses / görsel modeli de yoksa atlanır (Sesli özet yine tarayıcının sesiyle dinlenebilir). */
async function studioFollow(out) {
  const H = window.defterHub, kind = { podcast: 'tts', infographic: 'image' }[out.type]; if (!H?.gen || !kind) return;
  if (!(await H.server()).ok && !H.gen.apiCaps()[kind]) return;
  if (out.type === 'podcast' && out.data.turns?.length) {
    chatTask({ via: 'Ses', label: 'Ses stüdyosu seslendiriyor', run: async (set, signal) => { const blob = await H.gen.podcast(out.data.turns, {}, set, signal); out.audioBlob = blob; await DB.put('outputs', out); return { blob, text: `${out.title} · Sesli özet` }; } }).catch(() => {});
  } else if (out.type === 'infographic') {
    chatTask({ via: 'Görsel', label: 'Görsel stüdyosu çiziyor', run: async (set, signal) => {
      set('Görsel istemi yazılıyor…'); let p;
      try { if (engine.kind === 'demo') throw 0; p = await H.gen.imagePrompt(`${out.title}\n${JSON.stringify(out.data).slice(0, 3000)}`); } catch { p = `clean editorial infographic illustration about ${out.title}`; }
      return H.gen.image({ prompt: p }, set, signal);
    } }).catch(() => {});
  }
}

function renderSideTags() {}
/** Notun kısa önizlemesi: markdown işaretleri atılmış ilk dolu satırlar, en çok 90 karakter. */
function notePreview(t) {
  const x = String(t || '').replace(/```[\s\S]*?```/g, ' ').split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)]|#{1,6}|>|\[[ xX]\])\s*/, '').replace(/[*_`#>]/g, '').trim()).filter(Boolean).join(' · ');
  return x.length > 90 ? x.slice(0, 89).trimEnd() + '…' : x;
}
function renderOutputs() {
  const ul = $('#outList'); ul.replaceChildren();
  const all = [...outputs.filter((o) => TYPES[o.type]).map((o) => ({ o, at: o.createdAt })), ...notes.map((n) => ({ n, at: n.addedAt }))].sort((a, b) => b.at - a.at);
  all.forEach(({ o, n }) => {
    const T = o && TYPES[o.type]; const title = o ? o.title : n.title;
    const open = () => (o ? openOutput(o) : openNote(n));
    const menu = el('button', { type: 'button', className: 'x', title: 'Diğer', ariaLabel: `${title}: seçenekler`, innerHTML: IC.more || '⋯' });
    menu.onclick = (e) => { e.stopPropagation(); showMenu(menu, [
      { icon: 'expand', label: 'Aç', run: open },
      { icon: 'reply', label: 'Sohbette göster', run: () => (o ? outToChat(o) : noteToChat(n)) },
      ...(n ? [{ icon: 'share', label: 'Kopyala', run: () => navigator.clipboard?.writeText(n.text) }] : []),
      '-', { icon: 'trash', label: 'Sil', danger: true, run: () => (o ? trashItem('outputs', o) : trashItem('notes', n)) },
    ]); };
    /* not: tarih + ilk satırdan kısa önizleme (Apple Notlar'daki gibi); çıktı: tür + tarih */
    const sub = o ? `${T.label} · ${fmtDate(o.createdAt)}` : [fmtShortDate(n.addedAt), notePreview(n.text)].filter(Boolean).join(' · ');
    const li = el('li', { className: 'outItem' + (o ? '' : ' isNote'), tabIndex: 0, role: 'button' },
      el('span', { className: 'tIc', innerHTML: o ? SIC[o.type] || '' : noteIc(n) }),
      el('div', { className: 't' }, el('b', { textContent: title, title }), el('small', { textContent: sub })),
      menu);
    li.onclick = open; li.onkeydown = (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); } };
    ul.append(li);
  });
  $('#outHint').hidden = all.length > 0;
  { const no = outputs.filter((o) => TYPES[o.type]).length; $('#noteCount').textContent = `${notes.length} not` + (no ? ` · ${no} çıktı` : ''); }
}

let vwCleanup = null;
function openOutput(o, play = false) {
  const dlg = $('#vwDlg'); const actions = $('#vwActions'); actions.replaceChildren(); $('#vwBody').replaceChildren(); $('#vwTitle').textContent = o.title;
  vwCleanup?.(); const r = renderOutput(o, actions); actions.prepend(el('button', { className: 'btn sm', type: 'button', textContent: 'Sohbette göster', onclick: () => { dlg.close(); outToChat(o); } })); $('#vwBody').append(r.node); vwCleanup = r.cleanup || null;
  if (!dlg.open) dlg.showModal();
  if (play) r.play?.();
}
/** “quizi göster / aç”, “sesli özeti dinle”: bu defterde o türde çıktı varsa sonuncusu açılır (modele gitmez, yenisi üretilmez); yoksa hazırlamayı sorar */
function openLast(t) {
  const type = outputOpen(t); if (!type) return false;
  const o = outputs.filter((x) => x.type === type).sort((a, b) => a.createdAt - b.createdAt).pop();
  if (!o) return want(TYPES[type].label, () => { clearQ(); makeRich(type, t); });
  clearQ(); openOutput(o, type === 'podcast'); return true;
}
$('#vwClose').onclick = () => $('#vwDlg').close();
$('#vwDlg').addEventListener('close', () => { vwCleanup?.(); vwCleanup = null; });

/* ---------------- Cihaz tanılama ---------------- */
function diagnose() {
  const ua = navigator.userAgent; const yes = (v) => (v ? 'var' : 'YOK');
  let wasmOk = 'YOK';
  try { if (typeof WebAssembly === 'object') wasmOk = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])) ? 'var (çalışıyor)' : 'var ama doğrulama başarısız'; } catch (e) { wasmOk = 'hata: ' + e.message; }
  const hint = [];
  if (/; wv\)/.test(ua) || /FBAN|FBAV|Instagram|WhatsApp|Line\/|Telegram|Snapchat|Twitter/i.test(ua)) hint.push('Uygulama içi tarayıcı (WebView) görünüyor; sayfayı Chrome\'da aç.');
  if (/VivoBrowser|vivo/i.test(ua) && /Browser/i.test(ua)) hint.push('Vivo Tarayıcı görünüyor; Chrome ya da Firefox dene.');
  if (typeof WebAssembly !== 'object') hint.push('WebAssembly yok: tarayıcıda JIT/V8 optimizasyonu kapalı olabilir ya da bu tarayıcı desteklemiyor.');
  return [
    `Tarayıcı kimliği: ${ua}`, `WebAssembly: ${wasmOk}`, `SharedArrayBuffer: ${yes(typeof SharedArrayBuffer !== 'undefined')}`, `crossOriginIsolated: ${window.crossOriginIsolated}`,
    `WebGPU: ${yes(navigator.gpu)}`, `Güvenli bağlam (https): ${window.isSecureContext}`, `Çekirdek sayısı: ${navigator.hardwareConcurrency || '?'}`, `Bellek (yaklaşık, GB): ${navigator.deviceMemory || '?'}`,
    `Depolama sürekli izni: ${navigator.storage?.persist ? 'desteklenir' : 'yok'}`, hint.length ? `\nİpucu: ${hint.join(' ')}` : '',
  ].filter((x) => x !== '').join('\n');
}
$('#diagBox').addEventListener('toggle', () => { if ($('#diagBox').open) $('#diag').textContent = diagnose(); });
$('#diagCopy').onclick = async () => { const t = diagnose(); try { await navigator.clipboard.writeText(t); $('#diagCopy').textContent = 'Kopyalandı'; } catch { $('#diag').textContent = t; const r = document.createRange(); r.selectNodeContents($('#diag')); getSelection().removeAllRanges(); getSelection().addRange(r); $('#diagCopy').textContent = 'Seçildi, elle kopyala'; } setTimeout(() => ($('#diagCopy').textContent = 'Kopyala'), 1800); };
$('#loadBtn').addEventListener('click', () => { if (typeof WebAssembly === 'undefined') { $('#diagBox').open = true; } });

/* ---------------- Tam ekran pencereler + çerez bildirimi ---------------- */
function fsInit(d) {
  if (d.dataset.title && !d.hasAttribute('aria-label') && !d.hasAttribute('aria-labelledby')) d.setAttribute('aria-label', d.dataset.title);
  if (d.querySelector(':scope > .fsBar')) return;
  const bar = document.createElement('div'); bar.className = 'fsBar';
  bar.innerHTML = '<b></b><button type="button" title="Kapat (Esc)" aria-label="Kapat (Esc)"><svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
  bar.firstChild.textContent = d.dataset.title || '';
  bar.lastChild.onclick = () => d.close();
  d.append(bar);
  outsideClose(d, () => d.close(), (t) => t === d || t.classList.contains('dlg'));
}
document.querySelectorAll('dialog.fs').forEach(fsInit);
/* Hem PC hem mobilde alt pencereler (Arama, İletişim, Ayarlar, Çerez…): üstte sürüklemeli tutamaç + altta kapat çubuğu */
function fsGrip(d) {
  if (d.querySelector(':scope > .fsGrip')) return;
  const g = el('button', { type: 'button', className: 'fsGrip', title: 'Aşağı çekerek kapat', ariaLabel: 'Aşağı çekerek kapat' }, el('span'));
  g.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const y0 = e.clientY, t0 = performance.now(); let dy = 0;
    try { g.setPointerCapture(e.pointerId); } catch {}
    d.classList.add('fsDrag');
    const mv = (v) => { dy = Math.max(0, v.clientY - y0); d.style.transform = `translate3d(0,${dy}px,0)`; };
    const up = (v) => {
      g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      d.classList.remove('fsDrag'); d.style.transform = '';
      const fast = dy / Math.max(1, performance.now() - t0) > 0.5 && dy > 30;
      if (v.type === 'pointerup' && (dy > Math.min(160, d.offsetHeight * 0.25) || fast)) d.close();
    };
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
  d.prepend(g);
}
document.querySelectorAll('dialog.fs, dialog.spot').forEach(fsGrip);
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches?.('dialog.fs, dialog.spot')) { fsGrip(n); if (n.matches('dialog.fs')) n.querySelector(':scope > .fsBar') || fsInit(n); } }).observe(document.body, { childList: true });
const CK = 'defter_cookie_ok_v1';
/* Çerez notu artık pencere değil: ilk açılışta karşılama mesajında, kurulumu önceden bitmiş olana bir defter açılınca
   sohbette bir kez (cookieNoteOnce). #cookieDlg yalnız menüden / aramadan “Çerez politikası” açılınca kullanılır. */
$('#ckOk').onclick = () => $('#cookieDlg').close();

/* ---------------- Başlangıç ---------------- */
(async () => {
  try {
    mountUsageHome('#usageHome', usage, { onOpenModel: () => $('#modelDlg').showModal(), toast });
    perf.probe();
    mountRamPanel('#ramPanel', { getEngine: () => engine, watch: (f) => engineWatch.add(f), perf, onOpenModel: () => $('#modelDlg').showModal() });
    $('#headSearchPill')?.addEventListener('click', () => (window.defterSearch?.open ? window.defterSearch.open() : $('#searchBtn')?.click()));
    notebooks = await DB.all('notebooks');

    if (params.has('demo')) { engine.kind = 'demo'; engine.hardStopped = false; setModelUi('ok', 'Demo kipi (model yok)'); }
    if (MOBILE) { $('#nctx').value = '2048'; $('#useGpu').checked = false; }
    const m = location.hash.match(/^#nb-(.+)$/);
    if (m && notebooks.some((x) => x.id === m[1])) await openNb(m[1]); else { setView('home'); await renderHome(); }
    /* ilk açılış soruları sohbette (eski kurulum sihirbazı ve çerez penceresi yerine) */
    if (!setupDone() && !params.has('nosetup')) await startOnboarding();
    if (!crossOriginIsolated && !params.has('nocoi')) toast('Not: çok çekirdekli mod için sayfa bir kez yenilenebilir (service worker).');
    const cap = capabilityNote();
    const mobileNote = MOBILE ? ' Mobilde Gemma 3 270M IT (240 MB) veya Qwen2.5 0.5B, 2048 bağlam ve CPU modu önerilir.' : '';
    if (cap.blocked) { $('#dlText').textContent = cap.text; $('#loadBtn').disabled = true; $('#loadBtn').title = 'Bu tarayıcıda WebAssembly kapalı'; }
    else {
      const base = [cap.text, mobileNote].filter(Boolean).join(' ');
      $('#dlText').textContent = base;
      navigator.storage?.estimate?.().then((e) => { if (e?.quota) $('#dlText').textContent = [base, `Tarayıcı depolama kotası: ≈${(e.quota / 1e9).toFixed(1)} GB`].filter(Boolean).join(' '); });
    }
  } catch (e) {
    console.error('Class başlatılamadı:', e);
    const g = $('#nbGrid');
    if (g) g.innerHTML = '<div class="welcome"><h3>Depolama açılamadı</h3><p>Tarayıcının kısıtlı/özel modunda IndexedDB kapalı olabilir. Normal bir pencerede açıp tekrar dene; verilerin silinmedi.</p></div>';
    setView('home');
  }
})();

/* kabuk (shell.js) için köprü */
/* yedek JSON'dur: sohbet eklerinin dosyaları ('att:') yedeğe girmez (JSON'da dosya taşınamaz) */
async function exportAll() {
  if (nb) await persistChat(); /* ekrandaki son hâl de yedeğe girsin */
  const o = { app: 'Class', version: 1, at: new Date().toISOString(), settings: safeSettings(CFG) };
  for (const s of STORES) o[s] = (await DB.all(s)).filter((r) => s !== 'kv' || !String(r.key).startsWith('att:'));
  for (const [id, R] of unsaved) { const r = o.kv.find((x) => x.key === 'chat:' + id); if (r) r.value = mergeTabs(R.rows, r.value || [], R.has); else o.kv.push({ key: 'chat:' + id, value: R.rows }); }
  return o;
}
/* Kayıt bu ekranın dışında değişti: yedek yüklendi, geri alındı ya da öbür sekme yazdı. Nesneler yerinde tazelenir (süren iş elindeki kaydı yitirmez);
   kutudaki yazı, kartlar ve kaydırma durur. */
const refit = (o, r) => { for (const k of Object.keys(o)) if (!(k in r)) delete o[k]; return Object.assign(o, r); };
function adopt(cur, rows) {
  const by = new Map(cur.map((x) => [x.id, x])); let ch = rows.length !== cur.length;
  const out = rows.map((r, i) => { const o = by.get(r.id); if (!o || cur[i] !== o) ch = true; if (!o) return r; if (!same(o, r)) { ch = true; refit(o, r); } return o; });
  return ch ? out : cur;
}
function takeChat(db, drop = chatRec.heard) {
  const D = new Map(db.map((m) => [msgKey(m), m])), was = chat, had = new Set(was), next = mergeTabs(was, db, chatRec.has, drop); let ch = next.length !== was.length;
  chat = next.map((m, i) => {
    if (m !== was[i]) ch = true; if (!had.has(m)) { thSeen.add(m); return m; }
    const r = D.get(msgKey(m)); if (r && !m.live && !m.card && !chatRec.rows && !same(m, r)) { ch = true; refit(m, r); }
    return m;
  });
  sawRec(chatRec, D.keys()); chatRec.heard = false; chatNm = nameOf(chat) || (chat.length ? '' : chatNm); return ch;
}
/** only: öbür sekmenin değiştirdiği depolar (boş: hepsi) */
async function reloadOpen(only = null) {
  if (!only) usage.reload(); await window.defterJarvis?.memory?.().catch(() => {});
  for (let k = 0; ; k++) {
    const w = DB.writes(), n = nb, id = n?.id, big = id && (!only || ['sources', 'notes', 'outputs'].some((s) => only.has(s)));
    const [N, S, T, O, C] = await Promise.all([DB.all('notebooks'), ...['sources', 'notes', 'outputs'].map((s) => (big ? DB.all(s) : null)), id ? DB.get('chat:' + id) : null]);
    if (only && busy) { only.forEach((s) => heardOf.add(s)); hearSoon(); return; }
    if (nb !== n || (k < 8 && DB.writes() !== w)) { await new Promise((r) => setTimeout(r, 60)); continue; } /* okurken burada da yazıldı ya da başka deftere geçildi: baştan */
    notebooks = adopt(notebooks, N); todosFor = ''; miniList = { id: '', list: [] }; scCache = null;
    if (!nb) { renderHome(); return; }
    if (!notebooks.includes(nb)) { goHome(true); if (only) toast('Bu defter başka sekmede silinmiş.'); return; }
    if (big) {
      const mine = (l) => l.filter((x) => x.nbId === id), [s, t, o] = [sources, notes, outputs];
      sources = adopt(s, mine(S).sort((x, y) => x.addedAt - y.addedAt)); notes = adopt(t, mine(T)); outputs = adopt(o, mine(O));
      if (sources !== s) renderSources(); if (notes !== t) renderNotes(); if (outputs !== o) renderOutputs();
    }
    if (C && takeChat(C, !only || chatRec.heard)) renderStay();
    const ti = $('#nbTitle'); if (document.activeElement !== ti) ti.value = nb.title; document.title = `${nb.title} — CLASS`; ustRenk();
    updateHistN(); await loadTodos(); if (nb === n && chat.some((m) => m.kind === 'todo')) keepScroll(renderChat);
    return;
  }
}
/* Öbür sekmeden haber: iş bitince ve sekme görünürken tazelenir */
const heardOf = new Set(); let hearT = 0;
function hearSoon(ms = 200) {
  clearTimeout(hearT); hearT = setTimeout(async () => {
    if (!heardOf.size || document.hidden) return; if (busy) return hearSoon(500);
    const s = new Set(heardOf); heardOf.clear(); try { await reloadOpen(s); } catch (e) { console.warn('Tazelenemedi:', e); }
  }, ms);
}
DB.hear((ch) => {
  for (const [s, k] of ch) {
    if (s === 'kv' && /^(?:usage$|lastModel$|att:)/.test(k)) continue; heardOf.add(s); if (s !== 'kv' || k !== 'chat:' + chatRec.id) continue;
    chatRec.heard = true; chatRec.has = new Set([...chatRec.has].filter((x) => chatRec.done.has(x))); /* orada sohbet temizlense de burada süren soru ve cevabı kalır */
  }
  hearSoon();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) hearSoon(0); });
/* yedekteki ayarlar; anahtarlar yedekte yok, bu cihazdakiler korunur. Dönen: bu ayarları eski hâline çeviren işlev (hiçbiri değişmediyse null) */
function useSettings(from) {
  const snap = () => JSON.parse(JSON.stringify(safeSettings(CFG))), was = snap(), old = CFG.api || {};
  const put = (s) => {
    const cur = CFG.api || {}; Object.assign(CFG, s); CFG.api = { ...CFG_DEF.api, ...(s.api || cur) };
    CFG.api.key = [cur, old].find((a) => a.base === CFG.api.base)?.key || ''; /* sunucu anahtarı yalnız kendi adresine gider */
    CFG.media = { ...CFG_DEF.media, ...(CFG.media || {}) }; saveCfg();
  };
  /* yedek çevrimiçi bir modelle alınmışsa motor, adres ve ses/görsel modeli alınmaz: bu cihazdaki yerel model kalır */
  const raw = safeSettings(from), L = localizeCfg(raw, CFG_DEF), s = L.cfg, off = L.online || (raw.api?.base && raw.api.base !== s.api.base) || (!raw.api?.base && !!old.base); /* yedek sunucusuz bir cihazda alınmış: buradaki sunucu bağlantısı kalır */
  for (const k of ['engine', 'api', 'media']) if (off || !(k in raw)) delete s[k];
  put(s); const now = snap(); if (same(was, now)) return null;
  return () => { /* yüklemeden sonra elle değiştirilen ayar durur */
    const cur = snap(), back = {}; for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (!same(was[k], now[k]) && same(cur[k], now[k])) { if (k in was) back[k] = was[k]; else delete CFG[k]; }
    put(back);
  };
}
/** Yedeği yükler: hiçbir şey silinmez, birleşir (storage.js). Önce dosyanın tamamı denetlenir, sonra tek işlemde yazılır: ya hepsi gelir ya hiçbiri. "geri al"
    yüklemeden önceki hâle döndürür; yüklemeden sonra eklenenler durur. x: yedek dosyasının metni ya da nesnesi. Dönen: sonucu söyleyen cümle. */
async function importAll(x) {
  const bak = readBackup(x);
  if (!busy) await persistChat(); /* ekrandaki son hâl de birleşmeye girsin */
  const ctl = beginTask('yedek'); if (!ctl) throw new Error('İşlem sürüyor; önce Durdur’a basıp yedeği geri yükle.');
  const from = nb?.id, all = STORES.map((s) => [s]), now = (rows) => Object.fromEntries(STORES.map((s, i) => [s, rows[i]])); let r, back = null;
  try {
    await DB.edit(all, (rows) => { r = mergeBackup(now(rows), bak, { todoText: todoMarkdown }); return { puts: r.log.map((e) => ({ s: e.s, row: e.after })) }; });
    if (bak.settings) back = useSettings(bak.settings);
  } finally { endTask(ctl); }
  await reloadOpen().catch((e) => { console.warn('Tazelenemedi:', e); goHome(true); }); r.stat.cfg = !!back; const text = backupSay(r.stat); if (!r.log.length && !back) return text;
  window.defterJarvis?.record?.({ said: 'yedeği yükle', label: 'Yedeği yükle', undo: async () => {
    if (busy) throw Object.assign(new Error('yanıt sürüyor'), { later: true });
    let u; const was = nb; await persistChat(); await DB.edit(all, (rows) => (u = undoMerge(now(rows), r.log))); back?.(); await reloadOpen();
    if (was && !nb && notebooks.some((x) => x.id === from)) await openNb(from); /* açık defter yedekle gelmişti: yüklemenin yapıldığı yere dönülür */
    if (u.kept.length) toast(`İçinde sonradan çalıştığın için duruyor: ${u.kept.join(', ')}.`);
  } });
  return `${text} Vazgeçersen “geri al” yaz.`;
}
async function complete(messages, opts = {}) { await unparkChat(); if (needModel()) throw new Error('Önce bir model ya da motor seçin.'); let t = ''; await chatStream(messages, { ...opts, maxTokens: opts.maxTokens || (onServer(engine.kind) ? outMax() : undefined), onToken: (x) => { t += x; opts.onText?.(t); }, onUsage: opts.onUsage || ((u) => usage.add({ ...u, kind: 'ajan', label: engine.label || CFG.engine })) }); return t; }
/* Sesli sohbet köprüsü: söylenen cümle sohbet kutusuna yazılmış gibi işlenir (araçlar/ajanlar dahil); son cevap döner */
async function submitText(t, { voice } = {}) {
  if (pane !== 'chat') setPane('chat');
  t = String(t || '').trim(); if (!t) return '';
  if (busy) throw Object.assign(new Error('Başka bir işlem sürüyor.'), { code: 'BUSY' });
  if (!nb) { /* sesli sohbet sürerken ana sayfaya dönülmüş. Silme sözünde hangi defter olduğu belli değildir: hiçbir şey silinmez */
    const sc = shortcutFind(await scList(), t), plan = planFor(sc ? sc.cmd : t), p = homePlace(plan);
    if (p.wipe) return 'Hiçbir şey silinmedi. Önce o defteri aç, sonra söyle.';
    if ((p.place !== 'here' || plan.rest) && !(await cardRoom())) return 'Sohbet açılamadı; yeniden dene.'; /* soru ve defter işi Genel sohbet'te sürer; "koyu temaya geç" yerinde yapılır */
  }
  if (clearChatFilter()) renderChat();
  await pendingReady();
  const seen0 = new Set(chat); const fresh = () => chat.filter((x) => !seen0.has(x)); /* bu turda eklenenler kimlikle bulunur: tur sonunda eski bölüm Konular’a taşınırsa sohbet kısalır, uzunluk farkı şaşar (cevap söylenmeden kalırdı) */
  const settle = async () => { await new Promise((r) => setTimeout(r, 300)); for (let i = 0; i < 6000 && busy; i++) await new Promise((r) => setTimeout(r, 200)); };
  const spokenCmd = async () => { await new Promise((r) => setTimeout(r, 600)); const m = fresh().reverse().find((x) => x.role !== 'user'); return m?.card ? (keyWait() ? 'Anahtarı ekrandaki karta yapıştır; sesle söyleme.' : stepWait?.m === m ? stepWait.speak() : 'Kart sohbette açıldı.') : (m?.text || '').replace(/[*_`]/g, ''); };
  const waiting = askCard && chat.includes(askCard.m) ? askCard : null;
  /* bekleyen adım kartı: önce numara / seçenek adı, sonra onay sözleri ("tamam", "hayır"). Anahtar yalnız anahtar isteyen karta gider; öteki kartlara, sohbete, modele gitmez. */
  const step = stepWait?.alive() ? stepWait : null;
  const stepHit = step && (keyWait() || !keyIn(t)) ? stepAnswer(t) : false;
  if (!stepHit && keyIn(t) && settingsCmd(t)) return spokenCmd();
  const to = stepHit ? '' : placeAsk(t);
  const answer = stepHit || !waiting ? '' : YES_RX.test(t) || to === 'local' ? 'ok' : NO_RX.test(t) ? 'no' : '';
  if (to && !answer) return placeCmd(to, t);
  if (stepHit || answer) {
    const card = stepHit ? step : waiting.card; const from = chat.indexOf(card.m), at = nb;
    await (stepHit || waiting.go(answer));
    await new Promise((r) => setTimeout(r, 300));
    if (card.alive()) return card.speak(); /* sıradaki soru (ya da neden beklediği) okunur */
    await settle();
    const m = chat.slice(nb === at ? from : 0).reverse().find((x) => x.role !== 'user' && !x.live); return m?.err ? '' : String(m?.text || '').replace(/[*_`]/g, ''); /* kart başka deftere geçirmiş olabilir */
  }
  /* "dosya ekle" söylenince de komuttur: sesle pencere açılamaz (tarayıcı kuralı); sohbete "Dosya seç" düğmeli kart düşer ve bu söylenir */
  if (nb && attachIntent(t, { pending: pending.length })) return attachCmd(t) ? 'Dosya seçme penceresini açtım.' : 'Dosya eklemek için sohbetteki Dosya seç düğmesine dokun.';
  /* sıkıştırma komutları söylenince de çalışır (önceden modele soru olarak gidiyordu) */
  const spokenCompact = async (said) => {
    /* cevap uzunluk farkıyla değil kimlikle bulunur: "sıkıştırmayı geri al" iki mesaj ekleyip iki mesaj sildiğinden sohbet uzamaz, cevap söylenmeden kalırdı */
    const had = new Set(chat.map((x) => x.id));
    const ci = await tryCompact(said); if (!ci) return null;
    await settle();
    if (ci.kind === 'show' || ci.kind === 'hide') return foldable() ? (ci.kind === 'hide' ? 'Eski mesajlar katlandı.' : 'Eski mesajlar açıldı.') : 'Bu sohbette katlanmış eski mesaj yok.';
    const m = [...chat].reverse().find((x) => x.role !== 'user' && !x.live && !had.has(x.id));
    return m?.err ? '' : m?.sum ? 'Sohbet sıkıştırıldı; özet sohbette.' : String(m?.text || '').replace(/[*_`]/g, '');
  };
  { const r = await spokenCompact(t); if (r !== null) return r; }
  { const si = settingsIntent(t); if (si) { const c = await settingsChat(si.section, t); return c?.speak?.() || 'Ayarlar sohbette açıldı.'; } }
  { const r = await settingsNow(t); if (r !== null) return r; } /* "yedek al", "sürüm kaç?", "animasyonları kapat" */
  { const sl = slideIntent(t); if (sl) return postSlide(sl, t); }
  { const tri = mtTake(t); if (tri && !tri.withFiles) { const r = await translateCmd(tri, t); return String(r || '').replace(/[*_`]/g, ''); } } /* sesle çeviri: cevap okunur */
  if (noteLastIntent(t)) return noteLastCmd(t); /* "bunu not al" (yalın kipte), "son cevabı notlara kaydet" */
  { const j = await jarvisCmd(t, { voice: true }); if (j?.rest) { t = j.rest; const r = (await spokenCompact(t)) ?? (await settingsNow(t)); if (r !== null) return r; if (noteLastIntent(t)) return noteLastCmd(t); /* zincirin kalanı: "… ve son cevabı not al" */ } else if (j !== null) return String(j).replace(/[*_`]/g, ''); }
  if (settingsCmd(t)) return spokenCmd();
  if (naturalCmd(t)) {
    if (askCard && chat.includes(askCard.m)) { await new Promise((r) => setTimeout(r, 400)); return askCard.speakText(); } /* işi yapacak model bakılıp yazılsın */
    await new Promise((r) => setTimeout(r, 300));
    for (let i = 0; i < 6000 && busy; i++) await new Promise((r) => setTimeout(r, 200));
  } else if (window.defterJarvis?.watching()) {
    if (needModel()) throw new Error('Önce bir model seç.');
    if (!visionOk()) { await screenAsk(t); return SEE_HELP.replace(/[*_`]/g, ''); }
    await screenAsk(t);
  } else {
    { const ck = nb ? clockAsk(t) : null; if (ck || (nb && almostApp(t))) return almostCard(t, ck).speak(); } /* saatli hatırlatma, tanınmayan uygulama emri: modele gitmez, sorulur */
    if (needModel()) throw new Error('Önce bir model seç.');
    await ask(t, { voice });
    /* burada otomatik sıkıştırma başlatılmaz: sesli turların arasına girerdi (sıradaki söz "önceki iş sürüyor" cevabını alır, araya girmek özeti yarıda keserdi).
       Sıra, yazıyla gönderilen ilk sorudan sonra gelir; sesle "sohbeti sıkıştır" demek her zaman çalışır. */
    const m = fresh().reverse().find((x) => x.role !== 'user' && !x.live);
    return sayOf(m);
  }
  const m = fresh().reverse().find((x) => x.role !== 'user' && !x.live);
  return sayOf(m);
}
/* çalışma kartı sesle baştan sona okunmaz (cevaplar da içinde): yalnız başlığı söylenir */
const sayOf = (m) => (m?.err ? '' : m?.kind === 'slides' ? String(m.text || '').split('\n')[0] : m?.text || '');
/* Model seçimi ekranından tarayıcı modeli yükleme: mevcut model penceresinin ilerleme göstergesiyle */
function loadPreset(id, { inline = false } = {}) {
  const r = document.querySelector(`input[name=preset][value="${id}"]`); if (!r) throw new Error('Model bulunamadı.');
  r.checked = true;
  if (inline) return loadModel(); /* sohbetteki model kartından: ilerleme kartın içinde görünür, pencere açılmaz */
  $('#modelDlg').showModal(); $('#loadBtn').click();
}
/* Görevler (çevrimdışı çalışma alanı): defterin kaynakları dosya gibi okunur; onaylanan değişiklik kaynağa yazılır */
const nbSourceFiles = () => (nb ? sources.map((s) => ({ title: s.title, text: s.text })) : []);
async function upsertSource(title, text) {
  if (!nb) throw new Error('Önce bir not defteri açın.');
  const s = sources.find((x) => x.title === title);
  if (!s) return addSource(title, text);
  s.text = String(text); s.updatedAt = Date.now(); await DB.put('sources', s); renderSources(); touchNb();
}
async function addSourceExt(title, text, kind, lang, extra) { if (!nb) throw new Error('Önce bir not defteri açın.'); return addSource(title, text, kind, lang, extra); }
async function addOutputExt(o) { if (!nb) throw new Error('Önce bir not defteri açın.'); outputs.push(o); await DB.put('outputs', o); return o; }
async function addChatMedia(m) { if (!nb) throw new Error('Önce bir not defteri açın.'); chat.push({ id: uid(), role: 'assistant', at: Date.now(), ...m }); renderChat(); await persistChat(); }
function setEngine(kind, label, nctx) { engine.kind = kind; engine.label = label; engine.hardStopped = false; if (nctx) engine.nctx = nctx; setModelUi(kind === 'none' ? '' : 'ok', label || 'Model yüklenmedi'); }
window.defterApp = { chatBox: () => chatScr(), pickProvider: () => { if (!nb) return false; serverCard(); return true; }, modelPickCard, onboard: { start: (o) => startOnboarding(o), alive: () => onbAlive() }, askInstall, onModelLoad: (f) => { dlSubs.add(f); return () => dlSubs.delete(f); }, downloads: { add: (id, o) => downloadPreset(id, o), use: (id) => usePreset(id), cancel: (jid) => DLQ.cancel(jid), get: (jid) => DLQ.get(jid), list: () => DLQ.list(), on: (f) => DLQ.on(f), whenDone: (jid) => DLQ.whenDone(jid), cached: (force) => cachedModelMap(force), presetCached: (id) => presetCached(PRESETS.find((x) => x.id === id)), job: presetJob, webImage: { add: (o) => downloadWebImage(o), use: () => useWebImage(), cached: () => webImgCached(), job: WEBIMG_JOB } }, noteText,
  linked: { ask: () => askServer(CFG.api, 8000), why: (r) => srvWhy(CFG.api, r), use: (id) => useServer({ ...CFG.api, model: id }) }, /* model listesi: bağlı sunucunun modelleri */
  /* room: kart ya da cevap sohbette görünecek (defter açık değilse Genel sohbet açılır). general: ana sayfadaki "Genel sohbet" düğmesi */
  /* gen: Genel sohbetin ekranı (genchat.js) — sohbet listesi, adı, araması, silmesi */
  gen: { on: () => !!nb?.general, busy: () => busy, cur: () => { const { msgs, ...x } = openChat(); void msgs; return x; }, list: () => (histLite.nb === nb?.id ? histLite.rows : []), files: () => sources.length, model: () => modelNow,
    open: goChat,
    rename: renameChat, remove: dropChat, search: searchChats, save: saveChatMd, find: openChatSearch, more: openMore, fill: fillBox, cmd: railCmd },
  room: cardRoom, general: async () => { const n = await generalNb(); await openNb(n.id); if (nb?.id === n.id && !matchMedia('(pointer: coarse)').matches) q.focus({ preventScroll: true }); },
  chatTask, chatFiles, newChat, compact: { run: (o) => compactChat(o), intent: compactIntent, summary: () => ctxSummary(), folded: () => foldOld && lastSumIndex(chat) > 0, lastFit: () => lastFit, lastRun: () => lastRun }, thread: { open: openThread, close: closeThread, current: () => thr, context: () => ctxPool().map((m) => ({ role: m.role, text: m.text, th: m.th || null })) }, visionOk, todoOp, appOp, openNote: (id) => { const n = notes.find((x) => x.id === id); if (n) openNote(n); return !!n; }, say: (text, via = 'Jarvis', extra) => { if (!nb) { toast(String(text).replace(/[*_`]/g, '')); return; } chat.push({ id: uid(), role: 'assistant', via, at: Date.now(), text, ...(extra && typeof extra === 'object' ? extra : {}) }); renderChat(); persistChat(); }, lastAnswer: () => lastAnswer(), saveNote, studioCmd, md, db: DB, wasmWorks, beginTask, endTask, abortTasks, hardStopWllama, putOutput: async (o) => { await DB.put('outputs', o); }, addOutput: addOutputExt, openOutput, complete, completeWith, addSource: addSourceExt, srcBatch, readFile: (f) => readFile(f), srcEdit: srcEd, nbSourceFiles, upsertSource, submitText, attach: (files) => addPending(files), presets: PRESETS, firstPreset: FIRST_PRESET, loadPreset, restoreLastModel, lastModel: () => lastSource(), addChatMedia, transcribe, enabledSources: () => enabledSources(), toast, CFG, saveCfg, engine, setEngine, exportAll, importAll, diagnose, setTab, settingsChat, searchData: async () => ({ notebooks, sources: await DB.all('sources'), notes: await DB.all('notes') }), notebooks: () => notebooks, current: () => nb, openNb, createNb, goHome, showMenu, closeMenu, setTheme, getTheme, IC, openModel: () => $('#modelDlg').showModal(), addUsage: (r) => usage.add(r), usage: { get: () => usage.get(), reset: () => usage.reset(), estimate: estimateTokens }, perf: { state: () => perf.state(), probe: () => perf.probe(true), count: (t) => perf.count(t), compact: (t, max) => perf.compact(t, max), search: (q, items, limit) => perf.search(q, items, limit) } };
document.dispatchEvent(new Event('defter-ready'));
setTimeout(gcAtts, 8000);
