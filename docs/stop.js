export function raceAbort(work, signal) {
  const task = Promise.resolve().then(() => work);
  if (!signal) return task;
  task.catch(() => {});
  let onAbort = null;
  const aborted = new Promise((_, reject) => {
    onAbort = () => reject(new DOMException('İptal edildi', 'AbortError'));
    if (signal.aborted) onAbort(); else signal.addEventListener('abort', onAbort, { once: true });
  });
  return Promise.race([task, aborted]).finally(() => signal.removeEventListener('abort', onAbort));
}

/* Durdur bekçisi. İptal gelince çağıran hemen serbest kalır (stopped reddedilir); arkadaki iş kendi kendine bitmezse sert durdurma
   (hardStop: çalıştırıcıyı kapatır, model yeniden yüklenmek zorunda kalır) devreye girer.
   - çıktı başladıysa: grace kadar beklenir (çalıştırıcı iptali bir sonraki sözcük parçasında görür);
   - çıktı yoksa: patience kadar beklenir (0 = hemen sert durdur). Çalıştırıcı soruyu dilim dilim okuyorsa iptali dilim arasında görür;
     çağıran dilim süresine göre bir sabır verir, böylece okuma sırasında Durdur modeli kapatmaz.
   grace ve patience sayı ya da iptal anında çağrılan işlev olabilir. */
export function createStopGuard({ signal, hasOutput = () => false, activeTasks = [], hardStop = () => {}, grace = 300, patience = 0 } = {}) {
  let done = false;
  let onAbort = null;
  const stop = () => { try { hardStop(); } catch {} };
  const ms = (v) => { try { return Math.max(0, Number(typeof v === 'function' ? v() : v) || 0); } catch { return 0; } };
  const stopped = signal ? new Promise((_, reject) => {
    onAbort = () => {
      const abortedAt = Date.now();
      const wait = hasOutput() ? Math.max(1, ms(grace)) : ms(patience);
      if (!wait) { if (!done) stop(); }
      else {
        const timer = setTimeout(() => {
          const newer = [...activeTasks].some((t) => t?.startedAt > abortedAt && !t.signal?.aborted);
          if (!done && !newer) stop();
        }, wait);
        timer.unref?.();
      }
      reject(new DOMException('İptal edildi', 'AbortError'));
    };
    if (signal.aborted) onAbort(); else signal.addEventListener('abort', onAbort, { once: true });
  }) : null;
  return {
    stopped,
    markDone() { done = true; },
    cleanup() { if (signal && onAbort) signal.removeEventListener('abort', onAbort); },
  };
}
