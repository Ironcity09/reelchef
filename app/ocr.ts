export async function readScreenshot(
  source: string,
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
        resolve((await worker.recognize(source)).data.text.trim());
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
