function waitFor(video: HTMLVideoElement, event: string, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      video.removeEventListener(event, ok);
      video.removeEventListener("error", fail);
    };
    const ok = () => {
      finish();
      resolve();
    };
    const fail = () => {
      finish();
      reject(Error("Video nicht lesbar."));
    };
    const timer = setTimeout(fail, 8000);
    signal.addEventListener("abort", fail);
    video.addEventListener(event, ok);
    video.addEventListener("error", fail);
  });
}

// Decode only one frame at a time to keep memory bounded on phones.
export async function scanVideo(
  file: File,
  signal: AbortSignal,
  visit: (data: string, index: number, total: number) => Promise<void>,
) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  try {
    const loaded = waitFor(video, "loadedmetadata", signal);
    video.src = url;
    video.load();
    await loaded;
    if (
      !Number.isFinite(video.duration) ||
      !video.duration ||
      !video.videoWidth
    )
      throw Error();
    const count = Math.min(10, Math.max(2, Math.ceil(video.duration / 3)));
    const scale = Math.min(
      1,
      1280 / Math.max(video.videoWidth, video.videoHeight),
    );
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    let previous = "";
    for (let i = 0; i < count; i++) {
      const sought = waitFor(video, "seeked", signal);
      video.currentTime = (video.duration * (i + 0.5)) / count;
      await sought;
      signal.throwIfAborted();
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.9);
      if (data !== previous) await visit(data, i + 1, count);
      previous = data;
    }
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
    canvas.width = 0;
  }
}
