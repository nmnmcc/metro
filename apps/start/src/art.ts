/** Tile pictures are drawn on a canvas at twice their size and handed to tiles as PNG addresses. */
export function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.scale(2, 2);
  draw(context);
  return canvas.toDataURL("image/png");
}

const shape = (context: CanvasRenderingContext2D, color: string, path: string): void => {
  const outline = new Path2D(path);
  context.fillStyle = color;
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas fill, not an array fill
  context.fill(outline);
};

interface Sitter {
  readonly backdrop: string;
  readonly skin: string;
  readonly hair: string;
  readonly shirt: string;
  /** 0: short, 1: long, 2: bun, 3: curly. */
  readonly style: 0 | 1 | 2 | 3;
}

const sitters: readonly Sitter[] = [
  { backdrop: "#9fc3d6", skin: "#e2b48f", hair: "#3b2a20", shirt: "#2f5d7c", style: 1 },
  { backdrop: "#e6c27a", skin: "#8d5a3b", hair: "#1d1512", shirt: "#7a3b2e", style: 3 },
  { backdrop: "#b7d3a8", skin: "#f0c9a6", hair: "#a0522d", shirt: "#44624a", style: 0 },
  { backdrop: "#d9a9b5", skin: "#c68d62", hair: "#2a1d17", shirt: "#5b3d6b", style: 2 },
  { backdrop: "#c9c3e6", skin: "#f3d2b5", hair: "#d8b26a", shirt: "#3a4d8f", style: 1 },
  { backdrop: "#f0b27a", skin: "#6e4630", hair: "#121010", shirt: "#1f6f6a", style: 0 },
  { backdrop: "#a8d0cf", skin: "#e8bc96", hair: "#5c3a24", shirt: "#8f3b4a", style: 3 },
];

/** A flat, made-up head-and-shoulders portrait. */
export function portrait(index: number, size = 150): string {
  const sitter = sitters[index % sitters.length];
  if (!sitter) return "";
  const { backdrop, skin, hair, shirt, style } = sitter;
  return paint(size, size, (context) => {
    context.scale(size / 150, size / 150);
    context.fillStyle = backdrop;
    context.fillRect(0, 0, 150, 150);
    if (style === 1) shape(context, hair, "M42 70c0-34 16-48 33-48s33 14 33 48v40H42z");
    if (style === 2) shape(context, hair, "M60 30a15 15 0 1 0 30 0a15 15 0 1 0-30 0z");
    if (style === 3) shape(context, hair, "M37 58a38 38 0 1 0 76 0a38 38 0 1 0-76 0z");
    shape(context, shirt, "M22 150c4-30 24-44 53-44s49 14 53 44z");
    shape(context, skin, "M66 88h18v22H66z");
    context.beginPath();
    context.ellipse(75, 66, 25, 29, 0, 0, Math.PI * 2);
    context.fillStyle = skin;
    context.fill();
    if (style !== 3) shape(context, hair, "M49 62c0-22 11-34 26-34s26 12 26 34c-6-10-15-15-26-15s-20 5-26 15z");
  });
}

const paintings: readonly (readonly [string, string, string, string])[] = [
  ["#f3e6c8", "#e07a3f", "#2f5d8a", "#f2c14e"],
  ["#e9eef2", "#5a8f6a", "#c84b31", "#2d4059"],
];

/** A loose abstract painting on paper, as Paint would save one. */
export function painting(index: number, width = 310, height = 150): string {
  const [paper, hill, stroke, sun] = paintings[index % paintings.length] ?? ["#fff", "#000", "#000", "#000"];
  return paint(width, height, (context) => {
    context.fillStyle = paper;
    context.fillRect(0, 0, width, height);
    context.globalAlpha = 0.75;
    shape(
      context,
      hill,
      `M0 ${height * 0.62}C${width * 0.25} ${height * 0.45} ${width * 0.5} ${height * 0.8} ${width} ${height * 0.55}V${height}H0z`,
    );
    context.globalAlpha = 0.85;
    context.beginPath();
    context.arc(width * 0.72, height * 0.3, height * 0.16, 0, Math.PI * 2);
    context.fillStyle = sun;
    context.fill();
    context.globalAlpha = 0.8;
    context.strokeStyle = stroke;
    context.lineWidth = height * 0.06;
    context.lineCap = "round";
    context.stroke(
      new Path2D(
        `M${width * 0.1} ${height * 0.35}C${width * 0.3} ${height * 0.15} ${width * 0.4} ${height * 0.5} ${width * 0.55} ${height * 0.28}`,
      ),
    );
  });
}

/** A document page with a title bar and lines of text. */
export function page(accent: string): string {
  return paint(90, 120, (context) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 90, 120);
    context.fillStyle = accent;
    context.fillRect(12, 14, 56, 10);
    context.fillStyle = "#c9c9c9";
    for (let line = 0; line < 9; line++) context.fillRect(12, 40 + line * 9, line % 3 === 2 ? 40 : 66, 4);
  });
}

/** Album art: bold rings in two colours. */
export function albumArt(first: string, second: string): string {
  return paint(150, 150, (context) => {
    context.fillStyle = first;
    context.fillRect(0, 0, 150, 150);
    context.strokeStyle = second;
    context.lineWidth = 14;
    context.beginPath();
    context.arc(75, 75, 52, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = second;
    context.beginPath();
    context.arc(75, 75, 22, 0, Math.PI * 2);
    context.fill();
  });
}

/** The account picture of the signed-in (made-up) user. */
export const accountPicture: string = portrait(4, 80);
