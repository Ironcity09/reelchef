export async function withOCR(
  run: (read: (source: string) => Promise<string>) => Promise<string>,
  progress: (value: string) => void,
  signal: AbortSignal,
) {
  const { createWorker, OEM } = await import("tesseract.js");
  const root = location.origin + "/ocr";
  if (signal.aborted) return "";
  let stop = () => {};
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let cancelled = false;
  const operation = new Promise<string>((resolve, reject) => {
    const fail = () => reject(Error("Texterkennung nicht verfügbar."));
    timeout = setTimeout(fail, 90000);
    signal.addEventListener("abort", fail, { once: true });
    createWorker("deu", OEM.LSTM_ONLY, {
      workerPath: root + "/worker.min.js",
      langPath: root,
      corePath: root + "/tesseract-core-lstm.wasm.js",
      errorHandler: fail,
      logger: (event) => {
        if (!cancelled && event.status === "recognizing text")
          progress(
            "Text erkennen · " + Math.round(event.progress * 100) + " %",
          );
      },
    })
      .then(async (worker) => {
        if (cancelled) return worker.terminate();
        stop = () => void worker.terminate();
        resolve(
          await run(async (source) => {
            signal.throwIfAborted();
            const { data } = await worker.recognize(source);
            return data.text.trim();
          }),
        );
      })
      .catch(fail);
  });
  try {
    return await operation;
  } finally {
    cancelled = true;
    clearTimeout(timeout);
    stop();
  }
}

export function readScreenshot(
  source: string,
  progress: (value: string) => void,
  signal: AbortSignal,
) {
  return withOCR((read) => read(source), progress, signal);
}
