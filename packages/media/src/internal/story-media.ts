/*
 * Generated media for stories and tests: nothing here touches the network, so runs are deterministic.
 * Not exported from the package.
 */

/** A mono 16-bit PCM WAV file with a quiet sine tone, as bytes. */
export function sineWav(
  seconds: number,
  {
    sampleRate = 8000,
    frequency = 440,
    amplitude = 0.2,
  }: { sampleRate?: number; frequency?: number; amplitude?: number } = {},
): Uint8Array {
  const samples = Math.round(seconds * sampleRate);
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string): void => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.codePointAt(index) ?? 0);
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let index = 0; index < samples; index += 1) {
    const value = Math.sin((2 * Math.PI * frequency * index) / sampleRate) * amplitude;
    view.setInt16(44 + index * 2, Math.round(value * 0x7fff), true);
  }
  return bytes;
}

/** An object URL for a generated WAV tone. */
export function sineWavUrl(seconds: number): string {
  return URL.createObjectURL(new Blob([new Uint8Array(sineWav(seconds))], { type: "audio/wav" }));
}

function pad(value: number, size = 2): string {
  return String(value).padStart(size, "0");
}

/** WebVTT timestamp (`hh:mm:ss.ttt`). */
function stamp(seconds: number): string {
  const totalMilliseconds = Math.round(seconds * 1000);
  const whole = Math.floor(totalMilliseconds / 1000);
  const ms = totalMilliseconds % 1000;
  return `${pad(Math.floor(whole / 3600))}:${pad(Math.floor((whole % 3600) / 60))}:${pad(whole % 60)}.${pad(ms, 3)}`;
}

/** An object URL for a WebVTT file. */
export function vttUrl(cues: readonly { start: number; end: number; text: string }[]): string {
  const body = cues.map((cue) => `${stamp(cue.start)} --> ${stamp(cue.end)}\n${cue.text}`).join("\n\n");
  return URL.createObjectURL(new Blob([`WEBVTT\n\n${body}\n`], { type: "text/vtt" }));
}

/**
 * A live video stream drawn on a canvas: moving color bars and a frame counter. `label` is drawn in the frame
 * so stories can tell cameras apart. Stop the returned stream's tracks to stop drawing.
 */
export function canvasStream(
  label: string,
  { width = 320, height = 180, hue = 210 }: { width?: number; height?: number; hue?: number } = {},
): MediaStream {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  let frame = 0;
  const draw = (): void => {
    if (!context) return;
    frame += 1;
    for (let index = 0; index < 6; index += 1) {
      context.fillStyle = `hsl(${(hue + index * 40 + frame) % 360} 70% 45%)`;
      context.fillRect((index * width) / 6, 0, width / 6 + 1, height);
    }
    context.fillStyle = "#000";
    context.fillRect(0, height - 36, width, 36);
    context.fillStyle = "#fff";
    context.font = "16px sans-serif";
    context.fillText(`${label} · ${frame}`, 10, height - 12);
  };
  draw();
  const timer = setInterval(draw, 1000 / 15);
  const stream = canvas.captureStream(15);
  for (const track of stream.getTracks()) {
    const stop = track.stop.bind(track);
    track.stop = () => {
      clearInterval(timer);
      stop();
    };
  }
  return stream;
}

/** A tiny PNG poster as a data URI (a flat accent-neutral gradient drawn on a canvas). */
export function posterDataUrl(
  text: string,
  { width = 320, height = 180 }: { width?: number; height?: number } = {},
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#1b4f8a";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#fff";
    context.font = "300 28px sans-serif";
    context.fillText(text, 16, height - 20);
  }
  return canvas.toDataURL("image/png");
}
