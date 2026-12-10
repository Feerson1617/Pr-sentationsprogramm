// Expose phase names, never document data. A test harness can observe the real renderer clock.
export function liveMark(phase: string) {
  window.dispatchEvent(new CustomEvent("folio:live-phase", { detail: phase }));
}
export function bounded<T>(
  work: Promise<T>,
  limit: number,
  label: string,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () =>
      settle(() => reject(new DOMException("Abgebrochen", "AbortError")));
    const timer = setTimeout(
      () =>
        settle(() =>
          reject(
            new Error(
              label + " dauert ungewöhnlich lange. Bitte erneut versuchen.",
            ),
          ),
        ),
      limit,
    );
    const settle = (fn: () => void) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      fn();
    };
    signal?.addEventListener("abort", stop, { once: true });
    work.then(
      (v) => settle(() => resolve(v)),
      (e) => settle(() => reject(e)),
    );
    if (signal?.aborted) stop();
  });
}
