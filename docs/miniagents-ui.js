/* Mini görev ajanları — sohbet kartları (adım adım). app.js yazılanı miniagents.js'teki miniIntent ile ayırır ve bu modülü yükler:
     "mini ajan oluştur: kaynaklarımı özetlesin" · "ajanlarım" · "Özetçi ajanını sil" · "Özetçi izinleri"
     "@Özetçi …" / "Özetçi: …" (çalıştır, önce onay kartı) · "ekip işi: …" (alt görevler, sonra birleştirme)
   Ajan modele YALNIZ izin verilen kaynakların parçalarını gönderir; öteki kaynaklar istemde hiç yer almaz (e2e testi isteği denetler).
   Class e-posta göndermez: e-posta taslağı Notlar'a yazılır. */
import { OUTS, cleanName, suggestName, pickSources, allowedSources, permText, agentMessages, parseMail, parsePlan, splitFallback, planMessages, mergeMessages, runLimited, reservedName } from './miniagents.js';
import { fold } from './translate-chat.js';

let X = null; /* app.js bağlamı: stepCard, userSaid, classSay, el, toast, agents, saveAgents, sources, search, budgetChars, complete, chatTask, saveNote, askAgentCard, hasModel, needModel, parallel, engineLabel */
const VIA = 'Mini ajanlar';
const TEAM_VIA = 'Ekip işi';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const cut = (s, n) => { const x = String(s || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
const chars = (n) => (n < 1000 ? `${n} karakter` : `${Math.round(n / 1000).toLocaleString('tr')} bin karakter`);
const secs = (ms) => `${(ms / 1000).toLocaleString('tr', { maximumFractionDigits: 1 })} sn`;
const EXAMPLES = [
  { label: 'Kaynaklarımı özetlesin', task: 'Kaynaklarımı 5 maddede özetlesin' },
  { label: 'Sınav sorusu hazırlasın', task: 'Kaynaklardan 5 çoktan seçmeli sınav sorusu hazırlasın' },
  { label: 'E-posta taslağı yazsın', task: 'İstediğim konuda kısa ve kibar bir e-posta taslağı yazsın', out: 'mail' },
];
const srcShort = (a) => (a.src === 'all' ? 'tüm kaynaklar' : Array.isArray(a.src) && a.src.length ? `${allowedSources(a, X.sources()).length} kaynak` : 'kaynaksız');

/** app.js'ten: intent = miniIntent(...) sonucu, said = yazılan cümle */
export function miniCard(ctx, intent, said) {
  X = ctx;
  if (intent.kind === 'run') return runAsk(intent.agent, intent.task, said);
  if (intent.kind === 'create') return createCard(intent.task, said);
  if (intent.kind === 'list') return listCard(said);
  if (intent.kind === 'team') return teamCard(intent.task, said);
  if (intent.kind === 'perm') return permCard(intent.agent, said);
  if (intent.kind === 'delete') {
    if (intent.agent) return deleteCard(intent.agent, said);
    return listCard(said, intent.name ? `“${intent.name}” adında bir mini ajan yok. Silmek istediğini listeden seç.` : 'Hangisini sileceğini listeden seç.');
  }
  return null;
}

/* ---------- ortak adımlar ---------- */
async function update(a, patch) {
  Object.assign(a, patch);
  await X.saveAgents(X.agents().map((x) => (x.id === a.id ? { ...x, ...patch } : x)));
}
/** Kaynak izni: Hepsi / Seçerek / Hiçbiri. done('all' | 'none' | [kimlikler]) */
function askSources(card, { title, done }) {
  const srcs = X.sources();
  if (!srcs.length) {
    card.ask({ title, short: 'İzinli kaynaklar', opts: [{ label: 'Kaynaksız devam', rec: true, sub: 'Bu defterde kaynak yok; ajan yalnız sohbette yazdığını görür.', say: ['tamam', 'devam', 'evet'], run: () => done('none') }],
      tip: 'Sonra kaynak eklersen “<ad> izinleri” yazarak izin verebilirsin.' });
    return;
  }
  card.ask({ title, short: 'İzinli kaynaklar', opts: [
    { label: 'Seçerek', rec: true, sub: 'Yalnız seçtiğin kaynakları görür', say: ['secerek', 'bazilari', 'sec', 'secmeli'], run: () => { card.chose(''); pickEach(card, srcs, new Set(), done); } },
    { label: 'Hepsi', sub: `Bu defterdeki ${srcs.length} kaynak (sonradan eklenenler de)`, say: ['hepsi', 'hepsini', 'tumu', 'tum kaynaklar'], run: () => done('all') },
    { label: 'Hiçbiri', sub: 'Yalnız sohbette yazdığını görür', say: ['hicbiri', 'yok', 'kaynaksiz', 'hic'], run: () => done('none') },
  ], free: (t) => { const p = pickSources(t, srcs); if (!p) return false; card.chose(p.all ? 'Hepsi' : p.none ? 'Hiçbiri' : permText({ src: p.ids }, srcs)); done(p.all ? 'all' : p.none ? 'none' : p.ids); return true; },
  tip: 'Ajan yalnız izin verdiğin kaynakları görür; ötekiler modele hiç gönderilmez. Kaynağın adını da yazabilirsin.' });
}
function pickEach(card, srcs, sel, done) {
  const MAX = 12; const list = srcs.slice(0, MAX);
  const names = () => srcs.filter((s) => sel.has(s.id)).map((s) => `“${cut(s.title, 40)}”`).join(', ');
  card.ask({ title: 'Hangi kaynakları görebilsin? Dokunarak seç, sonra “Bitti”.', short: 'İzinli kaynaklar', opts: [
    ...list.map((s) => ({ label: (sel.has(s.id) ? '✓ ' : '') + cut(s.title, 60), sub: sel.has(s.id) ? 'seçildi — kaldırmak için yeniden dokun' : chars((s.text || '').length),
      run: () => { card.chose(''); if (sel.has(s.id)) sel.delete(s.id); else sel.add(s.id); pickEach(card, srcs, sel, done); } })),
    { label: 'Bitti', rec: sel.size > 0, disabled: !sel.size, sub: sel.size ? `${sel.size} kaynak: ${cut(names(), 90)}` : 'önce en az bir kaynak seç', say: ['bitti', 'tamam', 'devam'], run: () => { card.chose(names()); done([...sel]); } },
  ], free: (t) => { const p = pickSources(t, srcs); if (!p) return false; card.chose(p.all ? 'Hepsi' : p.none ? 'Hiçbiri' : permText({ src: p.ids }, srcs)); done(p.all ? 'all' : p.none ? 'none' : p.ids); return true; },
  tip: `Birden çok numarayı birlikte de yazabilirsin: “1,3” ya da “1-2”.${srcs.length > MAX ? ` İlk ${MAX} kaynak gösteriliyor; ötekileri adıyla yaz.` : ''}` });
}
function askOut(card, cur, done, title = 'Sonuç nereye gitsin?') {
  const say = { chat: ['sohbet', 'sohbete', 'sohbette'], note: ['not', 'nota', 'dokuman', 'belge', 'notlar'], mail: ['e-posta', 'eposta', 'mail', 'e posta'] };
  card.ask({ title, short: 'Sonuç', opts: Object.values(OUTS).map((o) => ({ label: o.label, sub: o.sub, rec: o.id === (cur || 'chat'), say: say[o.id], run: () => done(o.id) })),
    tip: 'Class e-posta göndermez; taslak Notlar’a yazılır, kopyalayıp kendi e-posta uygulamandan gönderirsin.' });
}
function askName(card, task, done) {
  const taken = X.agents().map((a) => a.name);
  const sug = suggestName(task, taken);
  const tryName = (raw) => {
    const n = cleanName(raw);
    if (!n) { card.note('Ad 2–30 harf olsun, en çok 3 kelime.'); return true; }
    if (reservedName(n)) { card.note(`“${n}” bir komut sözcüğü; başka bir ad yaz.`); return true; }
    if (taken.some((x) => fold(x) === fold(n))) { card.note(`“${n}” adında bir ajan zaten var; başka bir ad yaz.`); return true; }
    card.chose(n); done(n); return true;
  };
  card.ask({ title: 'Son adım: ajanın adı ne olsun?', short: 'Ad', opts: [{ label: sug, rec: true, sub: 'önerilen ad', say: ['tamam', 'evet', 'olur'], run: () => done(sug) }], free: tryName,
    tip: `Başka bir ad yazabilirsin. Sonra “@${sug} …” ya da “${sug}: …” yazarak çağırırsın.` });
}
const readyText = (a) => [
  `**${a.name}** hazır.`,
  `- **Görev:** ${a.task}\n- **Görebildiği kaynaklar:** ${permText(a, X.sources())}\n- **Sonuç:** ${OUTS[a.out]?.label || 'Sohbete'}`,
  `Çağırmak için \`@${a.name}\` yaz (görevini yapar) ya da işi ekle: \`${a.name}: bu hafta neler var?\` · Hepsini görmek için: \`ajanlarım\``,
].join('\n\n');

/* ---------- oluştur ---------- */
function createCard(task0, said) {
  if (said) X.userSaid(said);
  const card = X.stepCard({ title: 'Mini ajan oluştur', via: VIA, cls: 'ccMini' });
  const a = { id: uid(), name: '', task: cut(task0, 300), src: 'none', out: 'chat', at: Date.now(), runs: 0 };
  const finish = async (name) => {
    a.name = name;
    if (X.agents().some((x) => fold(x.name) === fold(name))) { card.note(`“${name}” adında bir ajan zaten var.`); return; }
    await X.saveAgents([...X.agents(), a]);
    card.end(readyText(a));
  };
  const step2 = () => askSources(card, { title: `“${cut(a.task, 80)}” — bu ajan hangi kaynakları görebilsin?`, done: (src) => {
    a.src = src;
    askOut(card, a.out, (o) => { a.out = o; askName(card, a.task, finish); });
  } });
  if (a.task) { step2(); return; }
  card.ask({ title: 'Bu ajan ne iş yapsın? Sade bir cümleyle yaz.', short: 'Görev',
    opts: EXAMPLES.map((x) => ({ label: x.label, sub: x.task, run: () => { a.task = x.task; if (x.out) a.out = x.out; step2(); } })),
    free: (t) => { const s = cut(t, 300); if (s.length < 4) return false; a.task = s; card.chose(s); step2(); return true; },
    tip: 'Kendi cümleni yaz: ör. “toplantı notlarımdan yapılacakları çıkarsın”.' });
}

/* ---------- liste, ayarlar, sil ---------- */
function listCard(said, note = '') {
  if (said) X.userSaid(said);
  const card = X.stepCard({ title: 'Mini ajanların', via: VIA, cls: 'ccMini' });
  const main = () => {
    const list = X.agents();
    if (!list.length) {
      card.ask({ title: 'Bu defterde henüz mini ajan yok. Bir tane oluşturalım mı?', short: 'Mini ajan',
        opts: [{ label: 'Oluştur', rec: true, sub: 'adım adım: görev, izinli kaynaklar, sonuç yeri, ad', say: ['evet', 'tamam', 'olustur'], run: () => { card.drop(); createCard('', ''); } }],
        tip: 'Ya da doğrudan yaz: “mini ajan oluştur: kaynaklarımı özetlesin”.', cancel: { label: 'Kapat', run: () => card.drop() } });
      return;
    }
    card.ask({ title: `${list.length} mini ajan var. Hangisiyle ilgilenelim?`, short: 'Ajan',
      opts: [...list.map((a) => ({ label: a.name, sub: `${cut(a.task, 70)} · ${OUTS[a.out]?.label || 'Sohbete'} · ${srcShort(a)}${a.runs ? ` · ${a.runs} kez çalıştı` : ''}`, run: () => menu(a) })),
        { label: 'Yeni ajan oluştur', sub: 'adım adım', say: ['yeni', 'olustur'], run: () => { card.end(`${list.length} mini ajan.`); createCard('', ''); } }],
      tip: 'Çağırmak için “@Ad …” ya da “Ad: …” yaz. Birden çok işi bölüp aynı anda yaptırmak için: “ekip işi: …”.',
      cancel: { label: 'Kapat', run: () => card.end(`${list.length} mini ajan.\n\n${list.map((a) => `- **${a.name}** — ${cut(a.task, 80)}`).join('\n')}`) } });
  };
  const menu = (a) => card.ask({ title: `${a.name}: ne yapalım?`, short: a.name, quote: a.task, opts: [
    { label: 'Görevini şimdi yap', sub: `sonuç: ${OUTS[a.out]?.label || 'Sohbete'}`, say: ['calistir', 'yap', 'baslat'], run: () => { card.end(`${a.name} çağrılıyor.`); runAsk(a, '', `@${a.name}`); } },
    { label: 'Görebildiği kaynakları değiştir', sub: permText(a, X.sources()), run: () => askSources(card, { title: `${a.name} hangi kaynakları görebilsin?`, done: async (src) => { await update(a, { src }); main(); card.note(`${a.name} artık şunları görür: ${permText(a, X.sources())}.`); } }) },
    { label: 'Sonuç yerini değiştir', sub: OUTS[a.out]?.label || 'Sohbete', run: () => askOut(card, a.out, async (out) => { await update(a, { out }); main(); card.note(`${a.name} sonucu artık şuraya yazar: ${OUTS[out].label}.`); }) },
    { label: 'Sil', sub: 'yalnız ajan tanımı silinir; kaynakların ve notların kalır', run: () => confirmDel(card, a, main) },
    { label: 'Geri', say: ['geri', 'listeye don'], run: () => { card.chose(''); main(); } },
  ] });
  main();
  if (note) card.note(note);
}
function confirmDel(card, a, back) {
  card.ask({ title: `${a.name} silinsin mi?`, short: 'Sil', quote: a.task, cancel: false, opts: [
    { label: 'Evet, sil', say: ['evet', 'sil', 'tamam'], run: async () => { await X.saveAgents(X.agents().filter((x) => x.id !== a.id)); if (back && X.agents().length) { back(); card.note(`${a.name} silindi.`); } else card.end(`${a.name} silindi.\n\nKaynakların ve notların yerinde; yalnız ajan tanımı silindi.`); } },
    { label: 'Hayır', say: ['hayir', 'vazgec', 'iptal'], run: () => (back ? back() : card.end(`${a.name} silinmedi.`)) },
  ] });
}
function deleteCard(a, said) {
  if (said) X.userSaid(said);
  confirmDel(X.stepCard({ title: 'Mini ajanı sil', via: VIA, cls: 'ccMini' }), a, null);
}
function permCard(a, said) {
  if (said) X.userSaid(said);
  const card = X.stepCard({ title: `${a.name} · izinler`, via: VIA, cls: 'ccMini' });
  card.ask({ title: `${a.name} şu an şunları görebiliyor: ${permText(a, X.sources())}. Değiştirelim mi?`, short: 'İzinler', opts: [
    { label: 'Değiştir', rec: true, say: ['evet', 'degistir'], run: () => askSources(card, { title: `${a.name} hangi kaynakları görebilsin?`, done: async (src) => { await update(a, { src }); card.end(`${a.name} artık şunları görür: ${permText(a, X.sources())}.`); } }) },
    { label: 'Böyle kalsın', say: ['hayir', 'kalsin'], run: () => card.end(`${a.name} izinleri değişmedi: ${permText(a, X.sources())}.`) },
  ], cancel: false });
}

/* ---------- çalıştır ---------- */
/** İzinli kaynaklardan bütçeye sığan parçalar: önce soruyla eşleşenler, sonra hiç temsil edilmeyen her kaynağın başı */
function pickCtx(query, allowed, budget) {
  if (!allowed.length) return [];
  const out = []; let used = 0;
  const add = (title, text) => { const t = String(text || ''); if (!t || used >= budget) return; const piece = t.slice(0, budget - used); out.push({ title, text: piece }); used += piece.length; };
  for (const h of X.search(query, allowed, 14)) add(h.src.title, h.text);
  for (const s of allowed) if (!out.some((c) => c.title === s.title)) add(s.title, String(s.text || '').slice(0, 700));
  return out;
}
/** Sonucu seçilen yere yazar; sohbette gösterilecek kısa bilgi döner */
async function deliver(out, text, title) {
  if (out === 'note') { await X.saveNote(cut(title, 80), text); return `Notlar’a kaydedildi: “${cut(title, 80)}”.`; }
  if (out === 'mail') {
    const { subject, body } = parseMail(text);
    await X.saveNote(`E-posta taslağı: ${cut(subject || title, 70)}`, `Konu: ${subject || cut(title, 70)}\n\n${body}`);
    return 'E-posta taslağı Notlar’a kaydedildi. Class e-posta göndermez: taslağı kopyalayıp kendi e-posta uygulamandan gönder.';
  }
  return '';
}
function runAsk(agent, task, said) {
  X.askAgentCard(said, { name: `${agent.name} ajanı`, kind: 'text', fn: () => runAgent(agent, task, said), rule: 'mini', sure: true });
}
async function runAgent(agent, task, said) {
  const q = task || agent.task;
  await X.chatTask({ cmd: said, via: `${agent.name} · mini ajan`, label: `${agent.name} çalışıyor`, run: async (set, signal) => {
    const all = X.sources(); const allowed = allowedSources(agent, all);
    const ctx = pickCtx(`${q} ${agent.task}`, allowed, X.budgetChars(1500));
    const head = allowed.length ? `**${agent.name}** · ${allowed.length} izinli kaynaktan ${ctx.length} parça okudu` : `**${agent.name}** · kaynaksız (yalnız yazdığın)`;
    set(`${head}\n\nYazıyor…`);
    const t0 = Date.now();
    const text = String(await X.complete(agentMessages(agent, q, ctx, { mail: agent.out === 'mail' }), { signal, onText: (t) => set(`${head}\n\n${t}`) }) || '').trim();
    if (!text) throw new Error(`${agent.name}: model boş cevap verdi.`);
    const where = await deliver(agent.out, text, `${agent.name}: ${q}`);
    await update(agent, { runs: (agent.runs || 0) + 1, last: Date.now() }).catch(() => {});
    const hidden = all.length - allowed.length;
    const foot = [`_Görebildiği kaynaklar: ${permText(agent, all)}${hidden > 0 ? ` · görmediği: ${hidden} kaynak` : ''} · ${secs(Date.now() - t0)} · ${X.engineLabel()}_`, where].filter(Boolean).join('\n\n');
    return { text: `${text}\n\n${foot}` };
  } }).catch((e) => X.toast(e?.message || String(e)));
}

/* ---------- ekip işi: alt görevler, sonra birleştirme ---------- */
async function teamCard(task0, said) {
  if (said) X.userSaid(said);
  const card = X.stepCard({ title: 'Ekip işi', via: TEAM_VIA, cls: 'ccMini' });
  const job = { task: cut(task0, 1500), subs: [], how: '', src: 'none', out: 'chat' };
  if (!X.hasModel()) {
    card.end('Ekip işi için bir model gerekiyor.\n\nModel seçimi açıldı; bir model seçtikten sonra komutu yeniden yaz. (Deneme motoru alt görev yapamaz.)');
    X.needModel(); return;
  }
  const plan = () => card.ask({ title: `${job.subs.length} alt göreve böldüm. Böyle başlayalım mı?`, short: 'Alt görevler',
    body: X.el('ol', { className: 'miniPlan' }, ...job.subs.map((s) => X.el('li', {}, X.el('b', { textContent: s.title }), s.task !== s.title ? ` — ${cut(s.task, 160)}` : ''))),
    opts: [
      { label: 'Evet, devam', rec: true, say: ['evet', 'tamam', 'olur', 'basla', 'devam'], done: `${job.subs.length} alt görev`, run: srcStep },
      { label: 'Kendim yazayım', sub: 'alt görevleri “;” ile ayırarak yaz', run: () => { card.chose(''); card.note('Alt görevleri yaz: aralarına “;” koy (ör. “giriş yaz; örnek bul; sonuç yaz”).'); } },
    ],
    free: (t) => { const p = parsePlan(t, 5); const xs = p.length >= 2 ? p : splitFallback(t, 5); if (xs.length < 2) return false; job.subs = xs; job.how = 'sen'; card.chose('kendi listen'); plan(); return true; },
    tip: job.how === 'model' ? `Bölen: ${X.engineLabel()}. Alt görevler birbirinden bağımsız yapılır, sonra tek cevapta birleştirilir.`
      : job.how === 'cümle' ? 'Model işi bölemedi; cümlendeki virgül, “;” ve “ve sonra”lardan böldüm.' : 'Alt görevleri sen yazdın.' });
  function srcStep() { askSources(card, { title: 'Ekip hangi kaynakları görebilsin?', done: (src) => { job.src = src; askOut(card, 'chat', (o) => { job.out = o; go(); }); } }); }
  function go() {
    const par = X.parallel();
    card.end(`Ekip işi başladı: ${job.subs.length} alt görev, ${par > 1 ? `aynı anda en çok ${par}` : 'sırayla'}.`);
    runTeam(job, par);
  }
  const ask = (t) => { job.task = cut(t, 1500); split(); };
  async function split() {
    card.busy('Alt görevlere bölünüyor…');
    let subs = [];
    try { subs = parsePlan(await X.complete(planMessages(job.task, 4)), 5); } catch { subs = []; }
    job.how = 'model';
    if (subs.length < 2) { subs = splitFallback(job.task, 5); job.how = 'cümle'; }
    if (!subs.length) subs = [{ title: cut(job.task, 60), task: job.task }];
    job.subs = subs; plan();
  }
  if (job.task) { split(); return; }
  card.ask({ title: 'Ekip ne yapsın? İşi bir cümleyle yaz.', short: 'İş', opts: [],
    free: (t) => { if (t.trim().length < 6) return false; card.chose(cut(t, 80)); ask(t); return true; },
    tip: 'Ör. “ekip işi: kaynaklardan bir özet, 5 soru ve bir sözlük hazırla”.' });
}
function runTeam(job, par) {
  const mail = job.out === 'mail';
  const ICON = { bekliyor: '○', yazıyor: '◐', bitti: '✓', hata: '✕' };
  X.chatTask({ via: TEAM_VIA, label: 'Ekip işi', run: async (set, signal) => {
    const all = X.sources(); const allowed = allowedSources({ src: job.src }, all);
    const st = job.subs.map(() => ({ s: 'bekliyor', ms: 0, err: '' }));
    const mode = par > 1 ? `aynı anda en çok ${par} (çevrimiçi model)` : 'sırayla (yerel model aynı anda tek iş yapar)';
    const paint = (extra = '') => set([
      `**Ekip işi** · ${job.subs.length} alt görev · ${mode}`,
      job.subs.map((x, i) => `${i + 1}. ${ICON[st[i].s]} **${x.title}** — ${st[i].s}${st[i].ms ? ` (${secs(st[i].ms)})` : ''}${st[i].err ? `: ${cut(st[i].err, 120)}` : ''}`).join('\n'),
      extra,
    ].filter(Boolean).join('\n\n'));
    paint();
    const member = { name: 'Ekip üyesi', task: `Ana iş: ${job.task}. Sana verilen alt görevi yap; yalnız kendi parçanı yaz.` };
    const share = Math.round(X.budgetChars(1500) / Math.min(par, job.subs.length));
    const t0 = Date.now();
    const results = await runLimited(job.subs, par, async (sub, i) => {
      if (signal.aborted) return { title: sub.title, text: '' };
      st[i].s = 'yazıyor'; paint(); const s0 = Date.now();
      try {
        const text = String(await X.complete(agentMessages(member, sub.task, pickCtx(`${sub.task} ${job.task}`, allowed, share)), { signal }) || '').trim();
        st[i] = { s: text ? 'bitti' : 'hata', ms: Date.now() - s0, err: text ? '' : 'boş cevap' }; paint();
        return { title: sub.title, text };
      } catch (e) {
        if (signal.aborted) throw e;
        st[i] = { s: 'hata', ms: Date.now() - s0, err: e?.message || String(e) }; paint();
        return { title: sub.title, text: '' };
      }
    });
    const ok = results.filter((r) => r.text);
    if (!ok.length) throw new Error('Alt görevlerin hiçbiri yapılamadı. ' + (st.find((x) => x.err)?.err || ''));
    const wall = Date.now() - t0, sum = st.reduce((n, x) => n + x.ms, 0);
    let merged = '', note = '';
    if (ok.length === 1) merged = ok[0].text;
    else {
      paint('Sonuçlar birleştiriliyor…');
      try { merged = String(await X.complete(mergeMessages(job.task, ok, { mail }), { signal, onText: (t) => paint(`**Birleştirilmiş cevap**\n\n${t}`) }) || '').trim(); } catch (e) { if (signal.aborted) throw e; }
      if (!merged) { merged = ok.map((r, i) => `### ${i + 1}. ${r.title}\n${r.text}`).join('\n\n'); note = 'Birleştirme yapılamadı; alt görevlerin sonuçları ayrı ayrı yazıldı.'; }
    }
    const where = await deliver(job.out, merged, `Ekip işi: ${job.task}`);
    const failed = st.filter((x) => x.s === 'hata').length;
    const hidden = all.length - allowed.length;
    const foot = [
      `_${job.subs.length} alt görev${failed ? ` (${failed} tanesi yapılamadı)` : ''} · ${mode} · süre ${secs(wall)}${par > 1 ? ` (alt görevlerin toplamı ${secs(sum)})` : ''} · görebildiği kaynaklar: ${permText({ src: job.src }, all)}${hidden > 0 ? `, görmediği: ${hidden}` : ''} · ${X.engineLabel()}_`,
      job.subs.map((x, i) => `${i + 1}. ${ICON[st[i].s]} ${x.title}`).join('\n'),
      note, where,
    ].filter(Boolean).join('\n\n');
    return { text: `${merged}\n\n${foot}` };
  } }).catch((e) => X.toast(e?.message || String(e)));
}
