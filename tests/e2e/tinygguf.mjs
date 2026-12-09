/* Uçtan uca testler için bellekte üretilen küçücük llama GGUF (≈350 KB, rastgele ağırlık).
   Amaç gerçek bir modelin yerine geçmek değil, tarayıcıdaki zinciri denemek: indir → yükle → sohbette üret → önbellekten aç.
   Çıktı anlamsızdır ama hep geçerli metindir: sözlükte bayt parçaları (Türkçe harfler için) durur, çıktı matrisi onları
   neredeyse hiç seçtirmez (rastgele bayt geçersiz UTF-8 olur ve llama.cpp'nin JSON katmanı hata verir).
   context_length gerçek mini modeller gibi geniştir; uygulamanın n_ctx'i (telefon 2048 / PC 8192) aynen uygulanır. */
export function tinyGguf({ ctx = 32768 } = {}) {
  const out = [];
  const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v); out.push(b); };
  const u64 = (v) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); out.push(b); };
  const f32 = (v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); out.push(b); };
  const i32 = (v) => { const b = Buffer.alloc(4); b.writeInt32LE(v); out.push(b); };
  const str = (s) => { const b = Buffer.from(s, 'utf8'); u64(b.length); out.push(b); };
  const E = 64, H = 2, FF = 128;
  const tokens = ['<unk>', '<s>', '</s>']; const types = [2, 3, 3];
  for (let i = 0; i < 256; i++) { tokens.push('<0x' + i.toString(16).toUpperCase().padStart(2, '0') + '>'); types.push(6); }
  const words = ['▁']; for (let c = 33; c < 127; c++) words.push(String.fromCharCode(c));
  for (const w of ['merhaba', 'bu', 'bir', 've', 'deneme', 'model', 'yanıt']) words.push('▁' + w);
  for (const t of words) { tokens.push(t); types.push(1); }
  const V = tokens.length;
  const kv = [
    ['general.architecture', 8, 'llama'], ['general.name', 8, 'tiny-test'], ['general.alignment', 4, 32],
    ['llama.context_length', 4, ctx], ['llama.embedding_length', 4, E], ['llama.block_count', 4, 1], ['llama.feed_forward_length', 4, FF],
    ['llama.attention.head_count', 4, H], ['llama.attention.head_count_kv', 4, H], ['llama.attention.layer_norm_rms_epsilon', 6, 1e-5], ['llama.rope.dimension_count', 4, E / H],
    ['tokenizer.ggml.model', 8, 'llama'], ['tokenizer.ggml.tokens', 9, [8, tokens]], ['tokenizer.ggml.scores', 9, [6, tokens.map((_, i) => -i)]], ['tokenizer.ggml.token_type', 9, [5, types]],
    ['tokenizer.ggml.bos_token_id', 4, 1], ['tokenizer.ggml.eos_token_id', 4, 2], ['tokenizer.ggml.unknown_token_id', 4, 0],
  ];
  const tensors = [['token_embd.weight', [E, V]], ['output_norm.weight', [E]], ['output.weight', [E, V]],
    ['blk.0.attn_norm.weight', [E]], ['blk.0.attn_q.weight', [E, E]], ['blk.0.attn_k.weight', [E, E]], ['blk.0.attn_v.weight', [E, E]], ['blk.0.attn_output.weight', [E, E]],
    ['blk.0.ffn_norm.weight', [E]], ['blk.0.ffn_gate.weight', [E, FF]], ['blk.0.ffn_down.weight', [FF, E]], ['blk.0.ffn_up.weight', [E, FF]]];
  out.push(Buffer.from('GGUF')); u32(3); u64(tensors.length); u64(kv.length);
  const val = (t, v) => { if (t === 8) str(v); else if (t === 4) u32(v); else if (t === 6) f32(v); else if (t === 5) i32(v); else if (t === 9) { u32(v[0]); u64(v[1].length); v[1].forEach((x) => val(v[0], x)); } };
  for (const [k, t, v] of kv) { str(k); u32(t); val(t, v); }
  const pad = (n) => (n + 31) & ~31; let off = 0;
  for (const [name, dims] of tensors) { str(name); u32(dims.length); dims.forEach(u64); u32(0); u64(off); off = pad(off + dims.reduce((a, b) => a * b, 1) * 4); }
  let head = Buffer.concat(out); head = Buffer.concat([head, Buffer.alloc(pad(head.length) - head.length)]);
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x7fffffff - 0.5) * 0.1; };
  /* gömmelerin 0. boyutu sabit büyük → normalize gizli durumda h0 hep pozitif; çıktı matrisinde bayt / <unk> / <s>
     satırlarının 0. bileşeni çok negatif, düz parçalarınki ve </s> pozitif */
  const okOut = (v) => v === 2 || v >= 3 + 256;
  const w0 = (name, i) => { const v = Math.floor(i / E), e = i % E;
    if (name === 'token_embd.weight' && e === 0) return 10;
    if (name === 'output.weight' && e === 0) return okOut(v) ? 1 : -5;
    return /norm/.test(name) ? 1 : rnd(); };
  const data = tensors.map(([name, dims]) => { const n = dims.reduce((a, b) => a * b, 1); const b = Buffer.alloc(pad(n * 4)); for (let i = 0; i < n; i++) b.writeFloatLE(w0(name, i), i * 4); return b; });
  return Buffer.concat([head, ...data]);
}
