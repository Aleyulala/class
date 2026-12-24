/* Tek yardım (docs/help.js): kartta yazan her örnek gerçekten tanınan bir cümledir; hiçbiri sessizce modele gitmez. */
import test from 'node:test';
import assert from 'node:assert/strict';

import { HELP, HELP_LEAD, HELP_SAY, helpText } from '../docs/help.js';
import { planFor } from '../docs/jarvis.js';
import { slideIntent } from '../docs/chatcmd.js';
import { toolMatch, natMatch, trRestore } from '../docs/agents/route.js';
import { quickItem, settingsIntent } from '../docs/setchat.js';
import { compactIntent, leanIntent } from '../docs/compact.js';
import { devIntent } from '../docs/devmgr.js';
import { miniIntent } from '../docs/miniagents.js';
import { personalIntent } from '../docs/personal.js';
import { createAudit } from '../docs/agents/audit.js';
import { createAgents } from '../docs/agents/core.js';
import { createHarnesses } from '../docs/agents/harness.js';
import { createMemoryStore } from '../docs/agents/store.js';
import { registerCoreTools, createTools } from '../docs/agents/tools.js';

const bridge = { engine: { kind: 'none' }, complete: async () => '', current: () => ({ id: 'nb' }), enabledSources: () => [{ title: 'K', text: 'metin' }], putOutput: async () => {}, addOutput: async (o) => o, chatTask: async () => {}, toast: () => {} };
const store = createMemoryStore(), audit = createAudit(store), harnesses = createHarnesses({ bridge, fetchImpl: null }), tools = registerCoreTools(createTools());
const agents = createAgents({ store, audit, harnesses, tools, bridge }); agents.registerBuiltins();

/** Cümleyi kim tanıyor? '' = kimse (modele giderdi) */
const by = (t) => (slideIntent(t) ? 'şerit' : settingsIntent(t) || quickItem(t) ? 'ayar' : compactIntent(t) ? 'sıkıştırma' : leanIntent(t)?.kind === 'noteLast' ? 'not' : planFor(t)?.rest === '' ? 'komut'
  : devIntent(t) ? 'cihaz' : miniIntent(t, []) ? 'mini' : personalIntent(t) ? 'kişisel' : toolMatch(trRestore(t)) ? 'araç' : natMatch(t) ? 'stüdyo' : (agents.match(t)?.score || 0) >= 8 ? 'ajan' : '');

test('karttaki her örnek tanınan bir cümle', () => {
  for (const g of HELP) for (const t of g.ex) assert.notEqual(by(t), '', `${g.name}: “${t}” tanınmıyor`);
});

test('açıklamalardaki tırnaklı cümleler de tanınıyor', () => {
  for (const g of HELP) for (const [, t] of g.note.matchAll(/“([^”]{12,})”/g)) if (t !== 'Genel sohbet') assert.notEqual(by(t), '', `${g.name}: “${t}”`);
});

test('kart kısa ve tekrarsız: en çok 9 konu, konu başına en çok 8 örnek, örnek en çok 34 karakter', () => {
  assert.ok(HELP.length <= 9);
  const all = HELP.flatMap((g) => g.ex);
  assert.equal(new Set(all).size, all.length, 'aynı örnek iki kez yazılmaz');
  assert.equal(new Set(HELP.map((g) => g.id)).size, HELP.length);
  for (const g of HELP) { assert.ok(g.ex.length >= 4 && g.ex.length <= 8, g.name); for (const t of g.ex) assert.ok(t.length <= 34, `${t} (${t.length})`); }
});

test('düz metin hâli kartla aynı içeriği taşır; sesli karşılık kısa', () => {
  const t = helpText(); assert.ok(t.includes(HELP_LEAD));
  for (const g of HELP) { assert.ok(t.includes(`**${g.name}:**`), g.name); for (const x of g.ex) assert.ok(t.includes(`“${x}”`), x); }
  assert.ok(HELP_SAY.length < 260);
});
