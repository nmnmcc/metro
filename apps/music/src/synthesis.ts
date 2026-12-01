import type { Track } from "./catalog.js";

export type SynthSpec = Pick<Track, "seconds" | "tempo" | "root" | "pattern">;

const sampleRate = 22_050;
const tau = 2 * Math.PI;
const chordDegrees = [0, 5, 8, 3];
const melodicDegrees = [12, 7, 15, 19, 10, 15, 7, 17];

function noteFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

export function renderTrack(track: SynthSpec): Blob {
  const frames = track.seconds * sampleRate;
  const buffer = new ArrayBuffer(44 + frames * 2);
  const header = new DataView(buffer);
  header.setUint32(0, 0x52494646);
  header.setUint32(4, buffer.byteLength - 8, true);
  header.setUint32(8, 0x57415645);
  header.setUint32(12, 0x666d7420);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  header.setUint32(36, 0x64617461);
  header.setUint32(40, frames * 2, true);

  const beatLength = 60 / track.tempo;
  const chords = chordDegrees.map((degree) => {
    const root = track.root + degree;
    return {
      pad: [0, degree === 0 ? 3 : 4, 7].map((interval) => noteFrequency(root + interval + 12)),
      melody: melodicDegrees.map((interval) => noteFrequency(root + interval)),
      bass: noteFrequency(root),
    };
  });
  const pulse = track.pattern === "pulse";
  const drift = track.pattern === "drift";
  const subdivisions = pulse ? 2 : 1;
  const subdivisionLength = beatLength / subdivisions;
  let chord = chords[0];
  let bassPhase = 0;
  const padPhases = [0, 1, 2];
  const padDetune = [1, 1.001, 0.998];
  let bar = -1;
  let noise = track.root;

  for (let frame = 0; frame < frames; frame += 1) {
    const time = frame / sampleRate;
    const nextBar = Math.floor(time / (beatLength * 4));
    if (bar !== nextBar) {
      bar = nextBar;
      chord = chords[bar % chords.length];
    }
    if (!chord) continue;

    const beatTime = time % beatLength;
    const tickTime = time % subdivisionLength;
    const beat = Math.floor(time / beatLength);
    const tick = Math.floor(time / subdivisionLength);
    const fade = Math.min(1, time * 2.5, (track.seconds - time) * 1.1);
    const padSwell = 0.55 + 0.38 * Math.sin(tau * time * (drift ? 0.16 : 0.3));
    const melodyFrequency = chord.melody[(tick + bar * 3) % melodicDegrees.length] ?? 440;
    const melodyPosition = tau * melodyFrequency * tickTime;
    const melodyEnvelope = Math.min(1, tickTime * 95) * Math.exp(-tickTime * (drift ? 4 : 8));
    const melody = (Math.sin(melodyPosition) + 0.24 * Math.sin(melodyPosition * 2)) * melodyEnvelope * 0.16;
    const bassEnvelope = Math.min(1, beatTime * 85) * Math.exp(-beatTime * 4);
    const bass = Math.sin(bassPhase) * bassEnvelope * (pulse ? 0.22 : 0.15);
    bassPhase = (bassPhase + (tau * chord.bass) / sampleRate) % tau;

    let pad = 0;
    for (const [voice, frequency] of chord.pad.entries()) {
      const phase = padPhases[voice] ?? 0;
      pad += Math.sin(phase) + 0.18 * Math.sin(phase * 2);
      padPhases[voice] = (phase + (tau * frequency * (padDetune[voice] ?? 1)) / sampleRate) % tau;
    }

    noise = (Math.imul(noise, 1_664_525) + 1_013_904_223) >>> 0;
    const hiss = (noise / 2_147_483_648 - 1) * Math.exp(-tickTime * 90) * (pulse ? 0.085 : 0.025);
    const kick = Math.sin(tau * (48 * beatTime + 1.7 * (1 - Math.exp(-beatTime * 25))));
    const kickGain = beat % 2 === 0 || pulse ? Math.exp(-beatTime * 26) * (pulse ? 0.25 : 0.13) : 0;
    const sample = fade * (pad * padSwell * 0.065 + melody + bass + hiss + kick * kickGain);
    header.setInt16(44 + frame * 2, Math.round(sample * 32_767), true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}
