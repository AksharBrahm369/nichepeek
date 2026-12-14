import { AsyncLocalStorage } from "node:async_hooks";

const analysisSignal = new AsyncLocalStorage<AbortSignal>();

export async function withAnalysisDeadline<T>(
  timeoutMs: number,
  run: () => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("Analysis deadline exceeded")),
    timeoutMs,
  );
  const deadlineReached = new Promise<never>((_resolve, reject) => {
    controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
  });

  try {
    return await analysisSignal.run(controller.signal, () => Promise.race([run(), deadlineReached]));
  } finally {
    clearTimeout(timeout);
  }
}

export function getAnalysisSignal(): AbortSignal | undefined {
  return analysisSignal.getStore();
}

export function createAnalysisRequestSignal(timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  const deadline = getAnalysisSignal();
  return deadline ? AbortSignal.any([deadline, timeout]) : timeout;
}
