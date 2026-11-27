/** Paints a small landscape picture as a PNG data URL for stories (no network, no external files). */
export function storyPicture(width: number, height: number, sky = "#2d7d9a"): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#f0a30a";
  context.beginPath();
  context.arc(width * 0.78, height * 0.28, Math.min(width, height) * 0.13, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#1e4d2b";
  context.beginPath();
  context.moveTo(0, height);
  context.lineTo(width * 0.34, height * 0.39);
  context.lineTo(width * 0.6, height * 0.83);
  context.lineTo(width * 0.75, height * 0.61);
  context.lineTo(width, height);
  context.closePath();
  context.fill();
  return canvas.toDataURL("image/png");
}
