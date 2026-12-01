import { photo } from "@metro-demo/photos";
import type { ReactElement, ReactNode } from "react";

import type { Album, ArtStyle } from "./catalog.js";

function tone(hue: number, lightness: number, chroma: number): string {
  return `oklch(${lightness} ${chroma} ${hue})`;
}

function palette(art: ArtStyle): { base: string; ink: string; mid: string; glow: string } {
  return art.light
    ? {
        base: tone(art.hue, 0.86, 0.07),
        ink: tone(art.second, 0.42, 0.16),
        mid: tone(art.hue, 0.66, 0.16),
        glow: tone(art.second, 0.75, 0.15),
      }
    : {
        base: tone(art.hue, 0.24, 0.06),
        ink: tone(art.second, 0.78, 0.15),
        mid: tone(art.hue, 0.45, 0.14),
        glow: tone(art.second, 0.6, 0.18),
      };
}

function Motif({ art }: { art: ArtStyle }): ReactNode {
  const { base, ink, mid, glow } = palette(art);
  switch (art.kind) {
    case "rings":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          {[44, 34, 24, 14].map((radius, index) => (
            <circle
              key={radius}
              cx="62"
              cy="58"
              r={radius}
              fill="none"
              stroke={index % 2 === 0 ? ink : mid}
              strokeWidth={index === 3 ? 6 : 2.5}
            />
          ))}
          <circle cx="62" cy="58" r="5" fill={glow} />
        </>
      );
    case "bands":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          {[0, 1, 2, 3, 4].map((band) => (
            <rect
              key={band}
              x="0"
              y={18 + band * 15}
              width={100 - band * 14}
              height="9"
              fill={band % 2 === 0 ? mid : ink}
            />
          ))}
        </>
      );
    case "grid":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          {Array.from({ length: 25 }, (_, cell) => {
            const x = (cell % 5) * 18 + 7;
            const y = Math.floor(cell / 5) * 18 + 7;
            const on = (cell * 7 + art.hue) % 5 < 2;
            return (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width="14"
                height="14"
                fill={on ? ink : mid}
                opacity={on ? 1 : 0.55}
              />
            );
          })}
        </>
      );
    case "sun":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          <circle cx="50" cy="62" r="30" fill={glow} />
          {[0, 1, 2, 3, 4, 5].map((line) => (
            <rect key={line} x="0" y={66 + line * 6} width="100" height="3" fill={base} />
          ))}
          <rect x="0" y="92" width="100" height="8" fill={ink} />
        </>
      );
    case "waves":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          {[0, 1, 2, 3, 4, 5].map((wave) => (
            <path
              key={wave}
              d={`M-5 ${30 + wave * 11} q 13 -10 26 0 t 26 0 t 26 0 t 26 0 t 26 0`}
              fill="none"
              stroke={wave % 2 === 0 ? ink : mid}
              strokeWidth="3"
            />
          ))}
        </>
      );
    case "split":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          <polygon points="0,100 100,0 100,100" fill={mid} />
          <circle cx="34" cy="38" r="16" fill={ink} />
          <rect x="58" y="62" width="26" height="26" fill={glow} />
        </>
      );
    case "dots":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          {Array.from({ length: 36 }, (_, dot) => {
            const x = (dot % 6) * 16 + 10;
            const y = Math.floor(dot / 6) * 16 + 10;
            const size = 2 + ((dot * 5 + art.second) % 6);
            return <circle key={`${x}-${y}`} cx={x} cy={y} r={size} fill={dot % 3 === 0 ? ink : glow} />;
          })}
        </>
      );
    case "photo":
      return (
        <>
          <rect width="100" height="100" fill={base} />
          {art.photo && (
            <image
              href={photo(art.photo)}
              width="100"
              height="100"
              preserveAspectRatio="xMidYMid slice"
              opacity="0.92"
            />
          )}
          <rect width="100" height="100" fill={mid} opacity="0.28" style={{ mixBlendMode: "color" }} />
          <rect x="8" y="80" width="30" height="4" fill={ink} />
        </>
      );
    default:
      return <rect width="100" height="100" fill={base} />;
  }
}

/** Generated cover art for a fictional album: a flat geometric design or a tinted photo. */
export function AlbumArt({ album, className }: { album: Album; className?: string }): ReactElement {
  return (
    <svg
      className={className ? `music-art ${className}` : "music-art"}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-album={album.id}
    >
      <Motif art={album.art} />
    </svg>
  );
}
