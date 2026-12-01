export interface Activity {
  readonly id: string;
  readonly name: string;
  /** Line art in a 1600 × 1000 view box. */
  readonly art: string;
}

const waves = (y: number, amplitude = 26, step = 100): string => {
  let d = `M-20 ${y}`;
  for (let x = -20; x < 1640; x += step * 2) {
    d += ` q${step / 2} ${-amplitude} ${step} 0 q${step / 2} ${amplitude} ${step} 0`;
  }
  return `<path d="${d}"/>`;
};

const cloud = (x: number, y: number, s = 1): string =>
  `<path d="M${x} ${y} a${40 * s} ${40 * s} 0 0 1 ${60 * s} ${-40 * s} a${60 * s} ${60 * s} 0 0 1 ${110 * s} ${-10 * s} a${45 * s} ${45 * s} 0 0 1 ${70 * s} ${50 * s} a${30 * s} ${30 * s} 0 0 1 ${-10 * s} ${60 * s} h${-200 * s} a${30 * s} ${30 * s} 0 0 1 ${-30 * s} ${-60 * s} z"/>`;

const bird = (x: number, y: number, s = 1): string =>
  `<path d="M${x} ${y} q${22 * s} ${-26 * s} ${44 * s} 0 q${22 * s} ${-26 * s} ${44 * s} 0"/>`;

const flower = (x: number, y: number, r: number): string => {
  const petals = Array.from({ length: 6 }, (_, index) => {
    const angle = (index / 6) * Math.PI * 2;
    const cx = x + Math.cos(angle) * r * 1.1;
    const cy = y + Math.sin(angle) * r * 1.1;
    return `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r * 0.75).toFixed(1)}" ry="${(r * 0.45).toFixed(1)}" transform="rotate(${((angle * 180) / Math.PI).toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`;
  }).join("");
  return `${petals}<circle cx="${x}" cy="${y}" r="${(r * 0.55).toFixed(1)}"/>`;
};

const sailboat = [
  waves(800, 22, 90),
  waves(880, 26, 110),
  waves(950, 20, 80),
  '<path d="M520 700 H1080 L990 800 H620 Z"/>',
  '<path d="M600 745 H1020"/>',
  '<path d="M800 700 V180"/>',
  '<path d="M815 210 C900 320 1010 520 1060 675 H815 Z"/>',
  '<path d="M785 250 C720 380 640 560 600 675 H785 Z"/>',
  '<path d="M815 380 H950 M815 530 H1020"/>',
  '<path d="M800 180 L870 200 L800 222"/>',
  '<circle cx="1320" cy="210" r="88"/>',
  ...Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2;
    const x0 = 1320 + Math.cos(angle) * 118;
    const y0 = 210 + Math.sin(angle) * 118;
    const x1 = 1320 + Math.cos(angle) * 160;
    const y1 = 210 + Math.sin(angle) * 160;
    return `<path d="M${x0.toFixed(0)} ${y0.toFixed(0)} L${x1.toFixed(0)} ${y1.toFixed(0)}"/>`;
  }),
  cloud(170, 260, 1.1),
  cloud(980, 150, 0.8),
  bird(380, 380),
  bird(470, 330, 0.8),
  bird(1150, 420, 0.7),
  '<path d="M150 690 q40 -60 90 -40 q50 -60 110 -10 q60 -20 80 50 Z"/>',
].join("");

const teapot = [
  '<path d="M0 820 H1600"/>',
  '<path d="M140 820 V990 M1460 820 V990"/>',
  '<path d="M520 780 C420 760 400 560 500 470 C560 410 760 400 840 470 C940 560 920 760 820 780 Z"/>',
  '<path d="M540 470 C560 420 780 420 800 470"/>',
  '<path d="M600 430 C610 380 730 380 740 430"/>',
  '<circle cx="670" cy="360" r="28"/>',
  '<path d="M520 560 C430 540 360 470 330 400 L300 380 L340 360 C380 430 430 470 520 500"/>',
  '<path d="M850 520 C990 500 1010 700 860 730"/>',
  '<path d="M870 555 C950 555 955 680 868 690"/>',
  '<path d="M460 620 C560 650 780 650 880 620"/>',
  '<path d="M500 660 q40 -30 80 0 q40 30 80 0 q40 -30 80 0 q40 30 80 0"/>',
  '<ellipse cx="670" cy="790" rx="190" ry="22"/>',
  '<ellipse cx="1180" cy="790" rx="190" ry="34"/>',
  '<path d="M1060 640 H1300 L1280 740 C1270 790 1090 790 1080 740 Z"/>',
  '<path d="M1300 665 C1380 660 1380 735 1285 735"/>',
  '<path d="M1110 600 C1080 560 1130 530 1110 490 M1180 600 C1150 560 1200 530 1180 490 M1250 600 C1220 560 1270 530 1250 490"/>',
  '<path d="M1080 690 C1140 705 1220 705 1290 690"/>',
  '<circle cx="250" cy="730" r="50"/>',
  '<path d="M250 680 C230 650 260 630 250 610 M230 690 L210 660 M270 690 L290 660"/>',
  '<path d="M1440 160 v180 M1380 160 h120 M1380 160 l60 -60 l60 60"/>',
  '<rect x="1340" y="340" width="200" height="150"/>',
  '<path d="M1340 420 h200 M1440 340 v150"/>',
].join("");

const owl = [
  '<path d="M80 640 C400 600 900 700 1520 610"/>',
  '<path d="M80 680 C420 650 900 740 1520 650"/>',
  '<path d="M1200 640 C1260 560 1340 540 1420 560 C1350 600 1290 630 1200 640 Z"/>',
  '<path d="M300 630 C250 560 180 540 110 550 C170 590 230 620 300 630 Z"/>',
  '<path d="M1000 660 C1040 720 1100 750 1180 750 C1130 710 1070 680 1000 660 Z"/>',
  '<path d="M800 230 C640 230 590 380 600 480 C610 600 690 650 800 650 C910 650 990 600 1000 480 C1010 380 960 230 800 230 Z"/>',
  '<path d="M630 300 L610 200 L700 255"/>',
  '<path d="M970 300 L990 200 L900 255"/>',
  '<circle cx="720" cy="360" r="68"/>',
  '<circle cx="880" cy="360" r="68"/>',
  '<circle cx="728" cy="366" r="26"/>',
  '<circle cx="872" cy="366" r="26"/>',
  '<path d="M800 400 L776 440 L800 470 L824 440 Z"/>',
  '<path d="M640 420 C580 500 600 600 690 640"/>',
  '<path d="M960 420 C1020 500 1000 600 910 640"/>',
  '<path d="M740 520 q20 20 40 0 q20 20 40 0 q20 20 40 0 M720 570 q20 20 40 0 q20 20 40 0 q20 20 40 0 q20 20 40 0"/>',
  '<path d="M740 645 v30 M760 645 v34 M780 645 v30 M820 645 v30 M840 645 v34 M860 645 v30"/>',
  '<path d="M1300 130 a120 120 0 1 0 110 170 a95 95 0 1 1 -110 -170 Z"/>',
  ...[
    [220, 140],
    [420, 90],
    [1050, 120],
    [520, 250],
    [1500, 420],
    [160, 380],
  ].map(
    ([x = 0, y = 0]) =>
      `<path d="M${x} ${y - 18} L${x + 6} ${y - 6} L${x + 18} ${y} L${x + 6} ${y + 6} L${x} ${y + 18} L${x - 6} ${y + 6} L${x - 18} ${y} L${x - 6} ${y - 6} Z"/>`,
  ),
  '<path d="M0 990 C300 900 500 960 800 900 C1100 840 1300 940 1600 880"/>',
].join("");

const lighthouse = [
  '<path d="M700 760 L740 300 H900 L940 760 Z"/>',
  '<path d="M725 600 H915 M716 690 H924 M733 500 H907 M740 410 H900"/>',
  '<path d="M720 300 H920 V270 H720 Z"/>',
  '<path d="M745 270 V170 H895 V270"/>',
  '<path d="M795 270 V170 M845 270 V170"/>',
  '<path d="M730 170 L820 100 L910 170 Z"/>',
  '<path d="M820 100 V70"/>',
  '<path d="M895 200 L1300 120 M895 240 L1300 320"/>',
  '<path d="M745 200 L340 120 M745 240 L340 320"/>',
  '<path d="M790 760 V680 a30 30 0 0 1 60 0 V760"/>',
  '<path d="M560 760 C600 700 680 690 700 760 M940 760 C980 690 1060 700 1100 760"/>',
  '<path d="M480 840 C520 760 640 740 700 760 H960 C1040 740 1140 770 1180 840 Z"/>',
  '<path d="M380 860 C420 820 470 820 500 850 M1150 850 C1190 815 1240 820 1270 860"/>',
  waves(880, 18, 80),
  waves(950, 22, 100),
  cloud(160, 520, 0.9),
  cloud(1240, 560, 1),
  bird(420, 420, 0.8),
  bird(1200, 420, 0.9),
  bird(1290, 380, 0.6),
].join("");

const butterfly = [
  '<path d="M800 330 C770 330 760 360 760 390 V600 C760 640 840 640 840 600 V390 C840 360 830 330 800 330 Z"/>',
  '<circle cx="800" cy="300" r="34"/>',
  '<path d="M785 272 C760 200 720 160 680 150 M815 272 C840 200 880 160 920 150"/>',
  '<circle cx="676" cy="148" r="12"/>',
  '<circle cx="924" cy="148" r="12"/>',
  '<path d="M760 400 C680 230 470 150 380 220 C300 290 380 470 560 500 C640 512 720 480 760 460 Z"/>',
  '<path d="M840 400 C920 230 1130 150 1220 220 C1300 290 1220 470 1040 500 C960 512 880 480 840 460 Z"/>',
  '<path d="M760 480 C690 500 540 540 520 640 C500 740 640 770 720 680 C750 650 760 600 760 560 Z"/>',
  '<path d="M840 480 C910 500 1060 540 1080 640 C1100 740 960 770 880 680 C850 650 840 600 840 560 Z"/>',
  '<circle cx="520" cy="300" r="56"/>',
  '<circle cx="1080" cy="300" r="56"/>',
  '<circle cx="640" cy="400" r="26"/>',
  '<circle cx="960" cy="400" r="26"/>',
  '<path d="M590 610 a40 40 0 1 0 80 0 a40 40 0 1 0 -80 0 M930 610 a40 40 0 1 0 80 0 a40 40 0 1 0 -80 0"/>',
  '<path d="M440 230 C460 290 500 360 560 420 M1160 230 C1140 290 1100 360 1040 420"/>',
  '<path d="M240 1000 C250 900 230 820 260 760 M1340 1000 C1330 900 1360 830 1330 770 M120 1000 C130 940 120 900 140 860 M1480 1000 C1470 930 1490 890 1470 850"/>',
  flower(260, 720, 40),
  flower(1330, 730, 44),
  flower(140, 830, 28),
  flower(1470, 820, 28),
  '<path d="M250 880 C200 850 180 860 160 880 C200 900 220 900 250 880 Z M1340 890 C1390 860 1410 870 1430 890 C1390 910 1370 910 1340 890 Z"/>',
].join("");

const balloons = [
  '<path d="M800 120 C620 120 520 250 520 390 C520 520 640 610 730 680 H870 C960 610 1080 520 1080 390 C1080 250 980 120 800 120 Z"/>',
  '<path d="M800 120 C720 200 700 520 760 680 M800 120 C880 200 900 520 840 680 M800 120 C640 200 580 470 650 620 M800 120 C960 200 1020 470 950 620"/>',
  '<path d="M540 330 C700 360 900 360 1060 330 M560 470 C700 500 900 500 1040 470"/>',
  '<path d="M735 680 L750 760 M865 680 L850 760 M770 680 L770 760 M830 680 L830 760"/>',
  '<path d="M740 760 H860 V830 H740 Z"/>',
  '<path d="M740 785 H860 M770 760 V830 M800 760 V830 M830 760 V830"/>',
  '<path d="M1280 260 C1200 260 1160 320 1160 380 C1160 440 1210 480 1250 510 H1310 C1350 480 1400 440 1400 380 C1400 320 1360 260 1280 260 Z"/>',
  '<path d="M1280 260 C1250 320 1250 450 1270 510 M1280 260 C1310 320 1310 450 1290 510 M1170 360 C1240 375 1320 375 1395 360"/>',
  '<path d="M1255 510 L1262 545 M1305 510 L1298 545 M1255 545 H1305 V580 H1255 Z"/>',
  '<path d="M300 420 C240 420 210 460 210 505 C210 550 245 580 275 600 H325 C355 580 390 550 390 505 C390 460 360 420 300 420 Z"/>',
  '<path d="M300 420 C280 470 280 560 292 600 M300 420 C320 470 320 560 308 600"/>',
  '<path d="M280 600 L285 625 M320 600 L315 625 M280 625 H320 V650 H280 Z"/>',
  cloud(100, 220, 0.9),
  cloud(1200, 130, 0.7),
  cloud(1000, 640, 0.6),
  '<path d="M0 860 C200 780 400 800 560 860 C740 920 900 800 1100 820 C1300 840 1450 790 1600 820"/>',
  '<path d="M0 940 C300 880 600 930 900 900 C1200 870 1400 930 1600 900"/>',
  '<path d="M300 870 v-60 a26 26 0 1 1 0 -2 M1250 840 v-70 a30 30 0 1 1 0 -2"/>',
  bird(540, 200, 0.8),
  bird(620, 170, 0.6),
].join("");

function svg(body: string): string {
  return `<svg viewBox="0 0 1600 1000">${body}</svg>`;
}

export const activities: readonly Activity[] = [
  { id: "sailboat", name: "Sailboat", art: svg(sailboat) },
  { id: "owl", name: "Night owl", art: svg(owl) },
  { id: "teapot", name: "Teatime", art: svg(teapot) },
  { id: "lighthouse", name: "Lighthouse", art: svg(lighthouse) },
  { id: "butterfly", name: "Butterfly", art: svg(butterfly) },
  { id: "balloons", name: "Balloons", art: svg(balloons) },
];

const number = (element: Element, name: string): number => Number(element.getAttribute(name) ?? 0);

/** SVG path data for one shape of the line art. */
function pathOf(element: Element): string {
  switch (element.localName) {
    case "path": {
      return element.getAttribute("d") ?? "";
    }
    case "circle": {
      const [x, y, r] = [number(element, "cx"), number(element, "cy"), number(element, "r")];
      return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    }
    case "ellipse": {
      const [x, y, rx, ry] = [
        number(element, "cx"),
        number(element, "cy"),
        number(element, "rx"),
        number(element, "ry"),
      ];
      const angle = Number(/rotate\(([-\d.]+)/u.exec(element.getAttribute("transform") ?? "")?.[1] ?? 0);
      const dx = rx * Math.cos((angle * Math.PI) / 180);
      const dy = rx * Math.sin((angle * Math.PI) / 180);
      const arc = `A${rx} ${ry} ${angle} 1 0`;
      return `M${x - dx} ${y - dy}${arc} ${x + dx} ${y + dy}${arc} ${x - dx} ${y - dy}Z`;
    }
    case "rect": {
      const [x, y, w, h] = [
        number(element, "x"),
        number(element, "y"),
        number(element, "width"),
        number(element, "height"),
      ];
      return `M${x} ${y}h${w}v${h}h${-w}Z`;
    }
    default: {
      return "";
    }
  }
}

const cache = new Map<string, readonly Path2D[]>();

function shapes(activity: Activity): readonly Path2D[] {
  const cached = cache.get(activity.id);
  if (cached) return cached;
  const document = new DOMParser().parseFromString(activity.art, "text/html");
  const paths = Array.from(document.querySelectorAll("svg > *"), (element) => new Path2D(pathOf(element)));
  cache.set(activity.id, paths);
  return paths;
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Strokes the line art centered in a `width` × `height` area. */
function draw(context: Context, activity: Activity, width: number, height: number, inset: number): void {
  const scale = Math.min(width / 1600, height / 1000) * inset;
  context.save();
  context.translate((width - 1600 * scale) / 2, (height - 1000 * scale) / 2);
  context.scale(scale, scale);
  context.strokeStyle = "#1c1c1c";
  context.lineWidth = 7;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const path of shapes(activity)) context.stroke(path);
  context.restore();
}

const thumbnails = new Map<string, string>();

/** A small picture of the line art for the home page. */
export function activityThumbnail(activity: Activity): string {
  const cached = thumbnails.get(activity.id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 300;
  const context = canvas.getContext("2d");
  if (!context) return "";
  draw(context, activity, canvas.width, canvas.height, 0.92);
  const url = canvas.toDataURL("image/png");
  thumbnails.set(activity.id, url);
  return url;
}

export function findActivity(id: string): Activity | undefined {
  return activities.find((activity) => activity.id === id);
}

/** Draws the line art centered in a transparent canvas the size of the painting. */
export function rasterizeActivity(activity: Activity, width: number, height: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context) draw(context, activity, width, height, 0.94);
  return canvas;
}
