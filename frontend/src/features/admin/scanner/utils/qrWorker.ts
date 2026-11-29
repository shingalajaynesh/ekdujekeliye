import jsQR from 'jsqr';

interface DecodeRequest {
  id: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
  inversionAttempts: 'dontInvert' | 'onlyInvert' | 'attemptBoth';
}

self.onmessage = (event: MessageEvent<DecodeRequest>) => {
  const { id, buffer, width, height, inversionAttempts } = event.data;
  const startedAt = performance.now();

  try {
    const data = new Uint8ClampedArray(buffer);
    const result = jsQR(data, width, height, {
      inversionAttempts: inversionAttempts || 'dontInvert'
    });
    const durationMs = Math.round(performance.now() - startedAt);
    self.postMessage({
      id,
      text: result?.data ? result.data.trim() : null,
      durationMs
    });
  } catch {
    self.postMessage({
      id,
      text: null,
      durationMs: Math.round(performance.now() - startedAt)
    });
  }
};
