import { renderTrack } from "./synthesis.js";
import type { SynthSpec } from "./synthesis.js";

export interface SynthRequest {
  readonly id: string;
  readonly spec: SynthSpec;
}

export interface SynthResult {
  readonly id: string;
  readonly audio: Blob;
}

addEventListener("message", (event: MessageEvent<SynthRequest>) => {
  const { id, spec } = event.data;
  const result: SynthResult = { id, audio: renderTrack(spec) };
  postMessage(result);
});
