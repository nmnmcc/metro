import { absorbance } from "./color.js";
import type { Rgb } from "./color.js";
import { clampRect, createFramebuffer, createProgram, createTexture, intersects, padRect, unionRect } from "./gl.js";
import type { Program, Rect } from "./gl.js";
import { PAPER_TILE, generatePaper, paperTextureInfo, paperTintInfo } from "./paper.js";
import type { Paper, PaperTexture } from "./paper.js";
import {
  commitFragment,
  displayFragment,
  docVertex,
  dryBrushFragment,
  loadFragment,
  packFragment,
  photoFragment,
  screenVertex,
  simulateFragment,
  unpackFragment,
  wetBrushFragment,
} from "./shaders.js";

export type ToolId = "oil" | "watercolor" | "pastel" | "pencil" | "knife" | "eraser";
type WetTool = "oil" | "watercolor";

export interface Brush {
  readonly tool: ToolId;
  readonly color: Rgb;
  /** 1 to 100 on the size control. */
  readonly size: number;
}

export interface InputPoint {
  readonly x: number;
  readonly y: number;
  /** 0 to 1. */
  readonly pressure: number;
  /** 0 (upright) to 1 (flat on its side). */
  readonly tilt: number;
}

export interface EngineStatus {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** How much of the wet paint is left to dry, 0 to 1. */
  readonly wet: number;
  readonly drying: boolean;
  /** Counts committed changes, so the owner knows when to save. */
  readonly revision: number;
}

interface Segment {
  readonly p0: InputPoint;
  readonly p1: InputPoint;
  readonly r0: number;
  readonly r1: number;
  readonly a0: number;
  readonly a1: number;
}

interface Snapshot {
  readonly rect: Rect;
  /** Pixel buffers on the GPU: reading into them and writing back from them never waits for the GPU. */
  readonly dry: readonly [WebGLBuffer, WebGLBuffer];
  readonly wet: readonly [WebGLBuffer, WebGLBuffer] | null;
  readonly type: number;
  readonly bytes: number;
}

interface WetInfo {
  readonly rect: Rect | null;
  readonly remaining: number;
  readonly span: number;
  readonly tool: WetTool;
}

interface PixelEntry {
  readonly kind: "pixels";
  readonly rect: Rect;
  readonly before: Snapshot;
  readonly wetBefore: WetInfo;
  after: Snapshot | null;
  wetAfter: WetInfo | null;
}

interface PaperEntry {
  readonly kind: "paper";
  readonly before: Paper;
  readonly after: Paper;
}

type Entry = PixelEntry | PaperEntry;

interface PendingStroke {
  readonly rect: Rect;
  readonly wetBefore: WetInfo;
  readonly wetCopied: boolean;
}

const tools: ReadonlySet<string> = new Set<ToolId>(["oil", "watercolor", "pastel", "pencil", "knife", "eraser"]);
const wetCodes: Record<ToolId, number> = { oil: 0, watercolor: 1, pastel: 3, pencil: 3, knife: 2, eraser: 3 };
const UNDO_BUDGET = 900 * 1024 * 1024;
const BLEED = 24;
const MAGIC = 0x50_4e_54_31;

export function isTool(value: unknown): value is ToolId {
  return typeof value === "string" && tools.has(value);
}

/** Brush radius in painting pixels for a position of the size control. */
export function brushRadius(size: number): number {
  return 0.8 + 0.0095 * size * size;
}

function shape(tool: ToolId, radius: number, point: InputPoint): { r: number; a: number } {
  const p = point.pressure;
  switch (tool) {
    case "oil": {
      return { r: radius * (0.55 + 0.45 * p), a: 0.45 + 0.55 * p };
    }
    case "watercolor": {
      return { r: radius * (0.6 + 0.4 * p), a: 0.4 + 0.6 * p };
    }
    case "pastel": {
      return { r: radius * (0.7 + 0.3 * p) * (1 + point.tilt * 1.2), a: p * (1 - point.tilt * 0.3) };
    }
    case "pencil": {
      return { r: radius * (0.5 + 0.5 * p) * (1 + point.tilt * 2.5), a: p * (1 - point.tilt * 0.45) };
    }
    case "knife": {
      return { r: radius, a: 1 };
    }
    case "eraser": {
      return { r: radius * (0.6 + 0.4 * p), a: 0.6 + 0.4 * p };
    }
  }
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t2 * t);
}

function lerpPoint(a: InputPoint, b: InputPoint, t: number): InputPoint {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    pressure: a.pressure + (b.pressure - a.pressure) * t,
    tilt: a.tilt + (b.tilt - a.tilt) * t,
  };
}

export interface EngineOptions {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  readonly paper: Paper;
  readonly onStatus: (status: EngineStatus) => void;
  readonly onContextLost?: () => void;
}

/**
 * The painting surface: a wet layer that water, pigment and oil move through on the GPU, a dry layer the wet paint
 * settles into, and the paper under both. Strokes are integrated along each segment, so the result does not depend
 * on how often the pointer reports.
 */
export class PaintEngine {
  readonly width: number;
  readonly height: number;
  readonly #gl: WebGL2RenderingContext;
  readonly #canvas: HTMLCanvasElement;
  readonly #onStatus: (status: EngineStatus) => void;
  readonly #onContextLost: (() => void) | undefined;
  readonly #programs: {
    wet: Program;
    dry: Program;
    load: Program;
    simulate: Program;
    commit: Program;
    display: Program;
    exportDisplay: Program;
    pack: Program;
    unpack: Program;
    photo: Program;
  };
  readonly #vao: WebGLVertexArrayObject;
  readonly #layers: { m: WebGLTexture; b: WebGLTexture; pig: WebGLTexture; state: WebGLTexture };
  readonly #scratch: readonly [WebGLTexture, WebGLTexture];
  readonly #scratchTarget: WebGLFramebuffer;
  readonly #checkpoint: { m: WebGLTexture; b: WebGLTexture; pig: WebGLTexture; state: WebGLTexture };
  readonly #single = new Map<WebGLTexture, WebGLFramebuffer>();
  readonly #load: readonly [WebGLTexture, WebGLTexture];
  readonly #loadTargets: readonly [WebGLFramebuffer, WebGLFramebuffer];
  #loadIndex: 0 | 1 = 0;
  #loadReset = true;
  #paperTexture: WebGLTexture;
  #lineTexture: WebGLTexture;
  #hasLine = false;
  #paper: Paper;
  #readType: number;

  #brush: Brush = { tool: "oil", color: [0.1, 0.2, 0.6], size: 40 };
  #nextBrush = this.#brush;
  #dryingSeconds = 15;
  #queue: Segment[] = [];
  #points: InputPoint[] = [];
  #stroking = false;
  #strokeLength = 0;
  #strokeRect: Rect | null = null;
  #strokeWetBefore: WetInfo = { rect: null, remaining: 0, span: 1, tool: "watercolor" };
  #strokeWetCopied = false;
  #pending: PendingStroke | null = null;
  #pendingTimer = 0;
  #undo: Entry[] = [];
  #redo: Entry[] = [];
  #memory = 0;

  #wetRect: Rect | null = null;
  #wetUntil = 0;
  #wetSpan = 1;
  #wetTool: WetTool = "watercolor";
  #dryingUntil = 0;
  #raf = 0;
  #last = 0;
  #dirty = true;
  #revision = 0;
  #status: EngineStatus = { canUndo: false, canRedo: false, wet: 0, drying: false, revision: 0 };
  #statusAt = 0;
  #disposed = false;

  private constructor(options: EngineOptions, gl: WebGL2RenderingContext) {
    this.#gl = gl;
    this.#canvas = options.canvas;
    this.width = options.width;
    this.height = options.height;
    this.#onStatus = options.onStatus;
    this.#onContextLost = options.onContextLost;
    this.#paper = options.paper;
    const program = (fragment: string, vertex = docVertex): Program => createProgram(gl, vertex, fragment);
    this.#programs = {
      wet: program(wetBrushFragment),
      dry: program(dryBrushFragment),
      load: program(loadFragment),
      simulate: program(simulateFragment),
      commit: program(commitFragment),
      display: program(displayFragment, screenVertex),
      exportDisplay: program(displayFragment),
      pack: program(packFragment),
      unpack: program(unpackFragment),
      photo: program(photoFragment),
    };
    this.#vao = gl.createVertexArray();
    const layer = (): WebGLTexture => createTexture(gl, this.width, this.height, "float");
    this.#layers = { m: layer(), b: layer(), pig: layer(), state: layer() };
    this.#checkpoint = { m: layer(), b: layer(), pig: layer(), state: layer() };
    this.#scratch = [layer(), layer()];
    this.#scratchTarget = createFramebuffer(gl, this.#scratch);
    this.#load = [createTexture(gl, 1, 1, "float"), createTexture(gl, 1, 1, "float")];
    this.#loadTargets = [createFramebuffer(gl, [this.#load[0]]), createFramebuffer(gl, [this.#load[1]])] as const;
    this.#paperTexture = gl.createTexture();
    this.#lineTexture = createTexture(gl, 1, 1, "byte");
    this.#uploadPaper(options.paper.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#target(this.#layers.m));
    this.#readType = Number(gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE));
    if (gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT) !== gl.RGBA) this.#readType = gl.FLOAT;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.#clearLayers(null);
    options.canvas.addEventListener("webglcontextlost", this.#lost);
  }

  /** Returns `null` when the browser cannot run the paint simulation (no WebGL 2 or no float render targets). */
  static create(options: EngineOptions): PaintEngine | null {
    const gl = options.canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      desynchronized: true,
      powerPreference: "high-performance",
    });
    if (!gl) return null;
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
    try {
      return new PaintEngine(options, gl);
    } catch {
      return null;
    }
  }

  #lost = (): void => {
    this.#disposed = true;
    cancelAnimationFrame(this.#raf);
    clearTimeout(this.#pendingTimer);
    this.#onContextLost?.();
  };

  dispose(): void {
    this.#disposed = true;
    cancelAnimationFrame(this.#raf);
    clearTimeout(this.#pendingTimer);
    this.#canvas.removeEventListener("webglcontextlost", this.#lost);
    const gl = this.#gl;
    for (const program of Object.values(this.#programs)) gl.deleteProgram(program.program);
    for (const framebuffer of this.#single.values()) gl.deleteFramebuffer(framebuffer);
    for (const framebuffer of [this.#scratchTarget, ...this.#loadTargets]) gl.deleteFramebuffer(framebuffer);
    for (const texture of [
      ...Object.values(this.#layers),
      ...Object.values(this.#checkpoint),
      ...this.#scratch,
      ...this.#load,
      this.#paperTexture,
      this.#lineTexture,
    ]) {
      gl.deleteTexture(texture);
    }
    gl.deleteVertexArray(this.#vao);
    for (const entry of this.#undo) this.#release(entry);
    this.#undo = [];
    this.#discardRedo();
  }

  get paper(): Paper {
    return this.#paper;
  }

  // Settings

  setBrush(brush: Brush): void {
    this.#nextBrush = brush;
  }

  #pickUpBrush(): void {
    const brush = this.#nextBrush;
    if (
      brush.tool !== this.#brush.tool ||
      brush.color[0] !== this.#brush.color[0] ||
      brush.color[1] !== this.#brush.color[1] ||
      brush.color[2] !== this.#brush.color[2]
    ) {
      this.#loadReset = true;
    }
    this.#brush = brush;
  }

  /** Seconds a watercolor wash takes to dry; oil takes about eight times as long. `Infinity` keeps paint wet. */
  setDryingTime(seconds: number): void {
    if (seconds === this.#dryingSeconds) return;
    this.#dryingSeconds = seconds;
    if (this.#wetRect) {
      const now = performance.now();
      const fraction = Number.isFinite(this.#wetSpan) ? Math.max(0, (this.#wetUntil - now) / this.#wetSpan) : 1;
      this.#wetSpan = this.#spanFor(this.#wetTool);
      this.#wetUntil = Number.isFinite(this.#wetSpan) ? now + this.#wetSpan * fraction : Infinity;
    }
    this.#schedule();
  }

  setPaper(paper: Paper): void {
    if (paper.texture === this.#paper.texture && paper.tint === this.#paper.tint) return;
    this.#settlePending();
    this.#push({ kind: "paper", before: this.#paper, after: paper });
    this.#applyPaper(paper);
    this.#changed();
  }

  #applyPaper(paper: Paper): void {
    if (paper.texture !== this.#paper.texture) this.#uploadPaper(paper.texture);
    this.#paper = paper;
    this.#dirty = true;
    this.#schedule();
  }

  #uploadPaper(texture: PaperTexture): void {
    const gl = this.#gl;
    const levels = Math.log2(PAPER_TILE) + 1;
    gl.deleteTexture(this.#paperTexture);
    const next = gl.createTexture();
    this.#paperTexture = next;
    gl.bindTexture(gl.TEXTURE_2D, next);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, PAPER_TILE, PAPER_TILE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PAPER_TILE, PAPER_TILE, gl.RGBA, gl.UNSIGNED_BYTE, generatePaper(texture));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }

  /** Line art drawn above the paint (activities). Pass a canvas the size of the painting. */
  setLineArt(source: TexImageSource | null): void {
    const gl = this.#gl;
    gl.deleteTexture(this.#lineTexture);
    if (source) {
      this.#lineTexture = createTexture(gl, this.width, this.height, "byte");
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, source);
      this.#hasLine = true;
    } else {
      this.#lineTexture = createTexture(gl, 1, 1, "byte");
      this.#hasLine = false;
    }
    this.#dirty = true;
    this.#schedule();
  }

  /** Puts a photo, already cropped to the painting size, onto the paper as dry paint. */
  setPhoto(source: TexImageSource): void {
    const gl = this.#gl;
    const texture = createTexture(gl, this.width, this.height, "byte", { linear: false });
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const full = { x0: 0, y0: 0, x1: this.width, y1: this.height };
    this.#pass(this.#programs.photo, full, { u_photo: texture });
    this.#copy(full, this.#layers.m, this.#layers.b);
    gl.deleteTexture(texture);
    this.#dirty = true;
    this.#schedule();
  }

  /** Sets the size of the drawing buffer in device pixels. */
  resize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.#canvas.width !== w) this.#canvas.width = w;
    if (this.#canvas.height !== h) this.#canvas.height = h;
    this.#dirty = true;
    this.#render();
  }

  // Strokes

  begin(point: InputPoint): void {
    if (this.#disposed || this.#stroking) return;
    this.#settlePending();
    this.#pickUpBrush();
    this.#stroking = true;
    this.#points = [point];
    this.#strokeLength = 0;
    this.#strokeRect = null;
    this.#seed = Math.random() * 100;
    this.#strokeWetBefore = this.#wetInfo();
    const full = { x0: 0, y0: 0, x1: this.width, y1: this.height };
    this.#blit(full, this.#layers.m, this.#checkpoint.m);
    this.#blit(full, this.#layers.b, this.#checkpoint.b);
    this.#strokeWetCopied = this.#wetRect !== null;
    if (this.#wetRect) {
      this.#blit(full, this.#layers.pig, this.#checkpoint.pig);
      this.#blit(full, this.#layers.state, this.#checkpoint.state);
    }
  }

  #seed = 0;

  extend(points: readonly InputPoint[]): void {
    if (!this.#stroking) return;
    for (const point of points) {
      const last = this.#points.at(-1);
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.4) continue;
      if (last) this.#strokeLength += Math.hypot(point.x - last.x, point.y - last.y);
      this.#points.push(point);
      const q = this.#points;
      if (q.length === 3) this.#curve(q[0], q[0], q[1], q[2]);
      if (q.length === 4) {
        this.#curve(q[0], q[1], q[2], q[3]);
        q.shift();
      }
    }
    this.#schedule();
  }

  end(): void {
    if (!this.#stroking) return;
    const q = this.#points;
    const last = q.at(-1);
    const previous = q.at(-2);
    if (last && previous) {
      this.#curve(q.at(-3) ?? previous, previous, last, last);
    } else if (last && this.#strokeLength < 1) {
      this.#emit(last, last);
    }
    this.#stroking = false;
    this.#points = [];
    this.#process();
    const rect = unionRect(unionRect(this.#strokeRect, this.#strokeWetBefore.rect), this.#wetRect);
    if (rect) {
      this.#discardRedo();
      this.#pending = { rect, wetBefore: this.#strokeWetBefore, wetCopied: this.#strokeWetCopied };
      this.#pendingTimer = window.setTimeout(() => this.#settlePending(), 60);
      this.#changed();
    }
    this.#schedule();
  }

  cancel(): void {
    this.end();
  }

  #curve(
    a: InputPoint | undefined,
    b: InputPoint | undefined,
    c: InputPoint | undefined,
    d: InputPoint | undefined,
  ): void {
    if (!a || !b || !c || !d) return;
    const radius = brushRadius(this.#brush.size);
    const length = Math.hypot(c.x - b.x, c.y - b.y);
    const step = Math.max(1.2, radius * 0.3);
    const count = Math.min(32, Math.max(1, Math.ceil(length / step)));
    let from = b;
    for (let index = 1; index <= count; index += 1) {
      const t = index / count;
      const linear = lerpPoint(b, c, t);
      const to: InputPoint = {
        ...linear,
        x: catmull(a.x, b.x, c.x, d.x, t),
        y: catmull(a.y, b.y, c.y, d.y, t),
      };
      this.#emit(from, to);
      from = to;
    }
  }

  #emit(p0: InputPoint, p1: InputPoint): void {
    const radius = brushRadius(this.#brush.size);
    const s0 = shape(this.#brush.tool, radius, p0);
    const s1 = shape(this.#brush.tool, radius, p1);
    this.#queue.push({ p0, p1, r0: s0.r, r1: s1.r, a0: s0.a, a1: s1.a });
  }

  // Frame loop

  #schedule(): void {
    if (this.#raf || this.#disposed) return;
    this.#raf = requestAnimationFrame(this.#frame);
  }

  #frame = (time: number): void => {
    this.#raf = 0;
    if (this.#disposed) return;
    const dt = this.#last ? Math.min((time - this.#last) / 1000, 0.05) : 1 / 60;
    this.#last = time;
    this.#process();
    if (this.#wetRect) this.#simulate(dt, time);
    this.#render();
    this.#report(time);
    if (this.#queue.length > 0 || this.#wetRect || this.#dirty) this.#schedule();
    else this.#last = 0;
  };

  #process(): void {
    if (this.#queue.length === 0) return;
    const segments = this.#queue;
    this.#queue = [];
    for (const segment of segments) this.#apply(segment);
    this.#dirty = true;
  }

  #spanFor(tool: WetTool): number {
    if (!Number.isFinite(this.#dryingSeconds)) return Infinity;
    return this.#dryingSeconds * 1000 * (tool === "oil" ? 8 : 1);
  }

  #apply(segment: Segment): void {
    const { p0, p1 } = segment;
    const reach = Math.max(segment.r0, segment.r1) + 2;
    const bounds = clampRect(
      {
        x0: Math.min(p0.x, p1.x) - reach,
        y0: Math.min(p0.y, p1.y) - reach,
        x1: Math.max(p0.x, p1.x) + reach,
        y1: Math.max(p0.y, p1.y) + reach,
      },
      this.width,
      this.height,
    );
    if (!bounds) return;
    this.#strokeRect = unionRect(this.#strokeRect, bounds);
    const tool = this.#brush.tool;
    const k = absorbance(this.#brush.color);
    const uniforms = {
      u_p0: [p0.x, p0.y],
      u_p1: [p1.x, p1.y],
      u_r: [segment.r0, segment.r1],
      u_a: [segment.a0, segment.a1],
      u_seed: [this.#seed],
    };
    const wet = (): void => {
      this.#pass(
        this.#programs.wet,
        bounds,
        { u_pig: this.#layers.pig, u_state: this.#layers.state, u_load: this.#load[this.#loadIndex] },
        { ...uniforms, u_k: k, u_tool: [wetCodes[tool]] },
      );
      this.#copy(bounds, this.#layers.pig, this.#layers.state);
    };
    const dry = (code: number): void => {
      this.#pass(
        this.#programs.dry,
        bounds,
        { u_m: this.#layers.m, u_b: this.#layers.b },
        { ...uniforms, u_color: [...this.#brush.color], u_tool: [code], u_tilt: [p1.tilt] },
      );
      this.#copy(bounds, this.#layers.m, this.#layers.b);
    };
    const touchesWet = this.#wetRect !== null && intersects(this.#wetRect, bounds);
    switch (tool) {
      case "oil": {
        this.#updateLoad(p1, segment.r1, k);
        wet();
        this.#markWet(bounds, tool);
        break;
      }
      case "watercolor": {
        wet();
        this.#markWet(bounds, tool);
        break;
      }
      case "pastel": {
        dry(0);
        break;
      }
      case "pencil": {
        dry(1);
        break;
      }
      case "knife": {
        if (touchesWet) {
          wet();
          this.#wetRect = unionRect(this.#wetRect, clampRect(padRect(bounds, BLEED), this.width, this.height));
        }
        dry(2);
        break;
      }
      case "eraser": {
        if (touchesWet) wet();
        dry(3);
        break;
      }
    }
  }

  #markWet(bounds: Rect, tool: WetTool): void {
    const grown = clampRect(padRect(bounds, BLEED), this.width, this.height);
    const hadWet = this.#wetRect !== null;
    this.#wetRect = unionRect(this.#wetRect, grown);
    const span = this.#spanFor(tool);
    const until = performance.now() + span;
    if (!hadWet || until > this.#wetUntil || (until === this.#wetUntil && tool === "oil")) {
      this.#wetUntil = until;
      this.#wetSpan = span;
      this.#wetTool = tool;
    }
    this.#dryingUntil = 0;
  }

  #updateLoad(center: InputPoint, radius: number, k: Rgb): void {
    const gl = this.#gl;
    const program = this.#programs.load;
    const next: 0 | 1 = this.#loadIndex === 0 ? 1 : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#loadTargets[next]);
    gl.viewport(0, 0, 1, 1);
    gl.disable(gl.SCISSOR_TEST);
    this.#use(
      program,
      { u_load: this.#load[this.#loadIndex], u_pig: this.#layers.pig, u_state: this.#layers.state },
      {
        u_rect: [0, 0, this.width, this.height],
        u_center: [center.x, center.y],
        u_radius: [radius],
        u_k: k,
        u_reset: [this.#loadReset ? 1 : 0],
        u_pickup: [0.55],
        u_refill: [0.025],
      },
    );
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.#loadIndex = next;
    this.#loadReset = false;
  }

  #simulate(dt: number, now: number): void {
    const rect = this.#wetRect;
    if (!rect) return;
    const drying = this.#dryingUntil > 0;
    const rate = Number.isFinite(this.#dryingSeconds) ? 1.25 / this.#dryingSeconds : 0;
    const boost = drying ? 40 : 1;
    const evaporate = Math.max(rate, drying ? 0.08 : 0) * dt * boost;
    this.#pass(
      this.#programs.commit,
      rect,
      { u_m: this.#layers.m, u_b: this.#layers.b, u_pig: this.#layers.pig, u_state: this.#layers.state },
      { u_force: [0] },
    );
    this.#copy(rect, this.#layers.m, this.#layers.b);
    this.#pass(
      this.#programs.simulate,
      rect,
      { u_pig: this.#layers.pig, u_state: this.#layers.state },
      { u_evaporate: [evaporate], u_max: [this.width - 1, this.height - 1] },
    );
    this.#copy(rect, this.#layers.pig, this.#layers.state);
    this.#dirty = true;
    const finished = drying ? now >= this.#dryingUntil : now >= this.#wetUntil + 400;
    if (finished && !this.#stroking) this.#finishDrying();
  }

  #finishDrying(): void {
    const rect = this.#wetRect;
    this.#dryingUntil = 0;
    if (!rect) return;
    this.#pass(
      this.#programs.commit,
      rect,
      { u_m: this.#layers.m, u_b: this.#layers.b, u_pig: this.#layers.pig, u_state: this.#layers.state },
      { u_force: [1] },
    );
    this.#copy(rect, this.#layers.m, this.#layers.b);
    this.#clearWet(rect);
    this.#wetRect = null;
    this.#wetUntil = 0;
    this.#dirty = true;
    this.#revision += 1;
    this.#report(performance.now(), true);
  }

  /** Dries every wet stroke quickly, like the hair dryer. */
  dry(): void {
    if (!this.#wetRect || this.#stroking) return;
    this.#dryingUntil = performance.now() + 900;
    this.#report(performance.now(), true);
    this.#schedule();
  }

  // Undo

  get canUndo(): boolean {
    return this.#undo.length > 0 || this.#pending !== null;
  }

  undo(): void {
    if (this.#stroking) return;
    this.#settlePending();
    const entry = this.#undo.pop();
    if (!entry) return;
    if (entry.kind === "paper") {
      this.#applyPaper(entry.before);
    } else {
      entry.wetAfter = this.#wetInfo();
      entry.after = this.#capture(entry.rect, this.#layers, this.#wetRect !== null);
      this.#memory += entry.after.bytes;
      this.#restore(entry.before, entry.wetBefore);
    }
    this.#redo.push(entry);
    this.#trim();
    this.#changed();
  }

  redo(): void {
    if (this.#stroking) return;
    this.#settlePending();
    const entry = this.#redo.pop();
    if (!entry) return;
    if (entry.kind === "paper") {
      this.#applyPaper(entry.after);
    } else if (entry.after && entry.wetAfter) {
      this.#restore(entry.after, entry.wetAfter);
      this.#drop(entry.after);
      entry.after = null;
    }
    this.#undo.push(entry);
    this.#changed();
  }

  clear(): void {
    if (this.#stroking) return;
    this.#settlePending();
    const full = { x0: 0, y0: 0, x1: this.width, y1: this.height };
    const before = this.#capture(full, this.#layers, this.#wetRect !== null);
    this.#memory += before.bytes;
    this.#push({ kind: "pixels", rect: full, before, wetBefore: this.#wetInfo(), after: null, wetAfter: null });
    this.#clearLayers(null);
    this.#wetRect = null;
    this.#wetUntil = 0;
    this.#dryingUntil = 0;
    this.#changed();
  }

  #wetInfo(): WetInfo {
    return {
      rect: this.#wetRect,
      remaining: Math.max(0, this.#wetUntil - performance.now()),
      span: this.#wetSpan,
      tool: this.#wetTool,
    };
  }

  #settlePending(): void {
    clearTimeout(this.#pendingTimer);
    const pending = this.#pending;
    if (!pending) return;
    this.#pending = null;
    const before = this.#capture(pending.rect, this.#checkpoint, pending.wetCopied);
    this.#memory += before.bytes;
    this.#push({
      kind: "pixels",
      rect: pending.rect,
      before,
      wetBefore: pending.wetBefore,
      after: null,
      wetAfter: null,
    });
  }

  #push(entry: Entry): void {
    this.#undo.push(entry);
    this.#discardRedo();
    this.#trim();
  }

  #discardRedo(): void {
    for (const entry of this.#redo) this.#release(entry);
    this.#redo = [];
  }

  #release(entry: Entry): void {
    if (entry.kind !== "pixels") return;
    this.#drop(entry.before);
    if (entry.after) this.#drop(entry.after);
  }

  #drop(snapshot: Snapshot): void {
    this.#memory -= snapshot.bytes;
    for (const buffer of [...snapshot.dry, ...(snapshot.wet ?? [])]) this.#gl.deleteBuffer(buffer);
  }

  #trim(): void {
    while (this.#memory > UNDO_BUDGET && this.#undo.length > 1) {
      const oldest = this.#undo.shift();
      if (oldest) this.#release(oldest);
    }
  }

  #capture(
    rect: Rect,
    source: { m: WebGLTexture; b: WebGLTexture; pig: WebGLTexture; state: WebGLTexture },
    withWet: boolean,
  ): Snapshot {
    const gl = this.#gl;
    const width = rect.x1 - rect.x0;
    const height = rect.y1 - rect.y0;
    const type = this.#readType === gl.HALF_FLOAT ? gl.HALF_FLOAT : gl.FLOAT;
    const size = width * height * 4 * (type === gl.HALF_FLOAT ? 2 : 4);
    const read = (texture: WebGLTexture): WebGLBuffer => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_COPY);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.#target(texture));
      gl.readPixels(rect.x0, rect.y0, width, height, gl.RGBA, type, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return buffer;
    };
    const wet = withWet ? ([read(source.pig), read(source.state)] as const) : null;
    const dry = [read(source.m), read(source.b)] as const;
    return { rect, dry, wet, type, bytes: size * (wet ? 4 : 2) };
  }

  #restore(snapshot: Snapshot, wet: WetInfo): void {
    const gl = this.#gl;
    const { rect } = snapshot;
    const width = rect.x1 - rect.x0;
    const height = rect.y1 - rect.y0;
    const write = (texture: WebGLTexture, buffer: WebGLBuffer): void => {
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buffer);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, rect.x0, rect.y0, width, height, gl.RGBA, snapshot.type, 0);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    };
    write(this.#layers.m, snapshot.dry[0]);
    write(this.#layers.b, snapshot.dry[1]);
    if (snapshot.wet) {
      write(this.#layers.pig, snapshot.wet[0]);
      write(this.#layers.state, snapshot.wet[1]);
    } else {
      this.#clearWet(rect);
    }
    this.#wetRect = wet.rect;
    this.#wetSpan = wet.span;
    this.#wetTool = wet.tool;
    this.#wetUntil = wet.rect ? performance.now() + wet.remaining : 0;
    this.#dryingUntil = 0;
    this.#dirty = true;
    this.#schedule();
  }

  /** Reads a framebuffer attachment without blocking: the copy goes to a GPU buffer and is fetched after a fence. */
  #readLater(
    framebuffer: WebGLFramebuffer,
    attachment: number,
    out: Uint8Array<ArrayBuffer> | Uint8ClampedArray<ArrayBuffer>,
  ): Promise<void> {
    const gl = this.#gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, out.byteLength, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.readBuffer(attachment);
    gl.readPixels(0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return new Promise((resolve, reject) => {
      const poll = (): void => {
        const status = sync && !gl.isContextLost() ? gl.clientWaitSync(sync, 0, 0) : gl.WAIT_FAILED;
        if (status === gl.WAIT_FAILED) {
          if (sync) gl.deleteSync(sync);
          gl.deleteBuffer(buffer);
          reject(new Error("Paint could not read the drawing surface."));
          return;
        }
        if (status === gl.TIMEOUT_EXPIRED) {
          setTimeout(poll, 8);
          return;
        }
        gl.deleteSync(sync);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteBuffer(buffer);
        resolve();
      };
      setTimeout(poll, 8);
    });
  }

  #changed(): void {
    this.#revision += 1;
    this.#dirty = true;
    this.#report(performance.now(), true);
    this.#schedule();
  }

  #report(now: number, force = false): void {
    if (!force && now - this.#statusAt < 200) return;
    this.#statusAt = now;
    let wet = 0;
    if (this.#wetRect) {
      wet = Number.isFinite(this.#wetUntil) ? Math.min(1, Math.max(0.02, (this.#wetUntil - now) / this.#wetSpan)) : 1;
      if (this.#dryingUntil) wet = Math.min(wet, Math.max(0, (this.#dryingUntil - now) / 900));
    }
    const status: EngineStatus = {
      canUndo: this.canUndo,
      canRedo: this.#redo.length > 0,
      wet: Math.round(wet * 50) / 50,
      drying: this.#dryingUntil > 0,
      revision: this.#revision,
    };
    const previous = this.#status;
    if (
      previous.canUndo === status.canUndo &&
      previous.canRedo === status.canRedo &&
      previous.wet === status.wet &&
      previous.drying === status.drying &&
      previous.revision === status.revision
    ) {
      return;
    }
    this.#status = status;
    this.#onStatus(status);
  }

  // GPU wiring

  #target(texture: WebGLTexture): WebGLFramebuffer {
    const existing = this.#single.get(texture);
    if (existing) return existing;
    const framebuffer = createFramebuffer(this.#gl, [texture]);
    this.#single.set(texture, framebuffer);
    return framebuffer;
  }

  #use(program: Program, textures: Record<string, WebGLTexture>, uniforms: Record<string, readonly number[]>): void {
    const gl = this.#gl;
    gl.useProgram(program.program);
    gl.bindVertexArray(this.#vao);
    let unit = 0;
    const all = { u_paper: this.#paperTexture, ...textures };
    for (const [name, texture] of Object.entries(all)) {
      const location = program.uniforms.get(name);
      if (!location) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(location, unit);
      unit += 1;
    }
    const values: Record<string, readonly number[]> = { u_size: [this.width, this.height], ...uniforms };
    for (const [name, value] of Object.entries(values)) {
      const location = program.uniforms.get(name);
      if (!location) continue;
      const integer = name === "u_tool" || name === "u_part" || name === "u_max";
      if (integer) {
        if (value.length === 1) gl.uniform1i(location, value[0] ?? 0);
        else gl.uniform2i(location, value[0] ?? 0, value[1] ?? 0);
        continue;
      }
      switch (value.length) {
        case 1: {
          gl.uniform1f(location, value[0] ?? 0);
          break;
        }
        case 2: {
          gl.uniform2f(location, value[0] ?? 0, value[1] ?? 0);
          break;
        }
        case 3: {
          gl.uniform3f(location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0);
          break;
        }
        default: {
          gl.uniform4f(location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0, value[3] ?? 0);
        }
      }
    }
  }

  /** Draws `program` over `rect` into the scratch pair. */
  #pass(
    program: Program,
    rect: Rect,
    textures: Record<string, WebGLTexture>,
    uniforms: Record<string, readonly number[]> = {},
  ): void {
    const gl = this.#gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#scratchTarget);
    gl.viewport(0, 0, this.width, this.height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    this.#use(program, textures, { u_rect: [rect.x0, rect.y0, rect.x1, rect.y1], ...uniforms });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Copies the scratch pair back into two layers. */
  #copy(rect: Rect, first: WebGLTexture, second: WebGLTexture): void {
    this.#blit(rect, this.#scratch[0], first);
    this.#blit(rect, this.#scratch[1], second);
  }

  #blit(rect: Rect, from: WebGLTexture, to: WebGLTexture): void {
    const gl = this.#gl;
    // Creating a framebuffer changes both bindings, so resolve both targets before binding either.
    const source = this.#target(from);
    const destination = this.#target(to);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, destination);
    gl.blitFramebuffer(
      rect.x0,
      rect.y0,
      rect.x1,
      rect.y1,
      rect.x0,
      rect.y0,
      rect.x1,
      rect.y1,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }

  #fill(texture: WebGLTexture, rect: Rect | null, value: readonly [number, number, number, number]): void {
    const gl = this.#gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#target(texture));
    gl.viewport(0, 0, this.width, this.height);
    if (rect) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
    }
    gl.clearBufferfv(gl.COLOR, 0, value);
    gl.disable(gl.SCISSOR_TEST);
  }

  #clearWet(rect: Rect | null): void {
    this.#fill(this.#layers.pig, rect, [0, 0, 0, 0]);
    this.#fill(this.#layers.state, rect, [0, 0, 0, 0]);
  }

  #clearLayers(rect: Rect | null): void {
    this.#fill(this.#layers.m, rect, [1, 1, 1, 0]);
    this.#fill(this.#layers.b, rect, [0, 0, 0, 0]);
    this.#clearWet(rect);
    this.#dirty = true;
  }

  #displayUniforms(): Record<string, readonly number[]> {
    return {
      u_paperColor: [...paperTintInfo(this.#paper.tint).color],
      u_relief: [paperTextureInfo(this.#paper.texture).relief],
      u_hasLine: [this.#hasLine ? 1 : 0],
    };
  }

  #displayTextures(): Record<string, WebGLTexture> {
    return {
      u_m: this.#layers.m,
      u_b: this.#layers.b,
      u_pig: this.#layers.pig,
      u_state: this.#layers.state,
      u_line: this.#lineTexture,
    };
  }

  #render(): void {
    if (!this.#dirty || this.#disposed) return;
    this.#dirty = false;
    const gl = this.#gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.#canvas.width, this.#canvas.height);
    this.#use(this.#programs.display, this.#displayTextures(), this.#displayUniforms());
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Files

  /** The painting as it looks, at full size. */
  async pixels(): Promise<ImageData> {
    if (this.#disposed) throw new Error("Paint’s drawing surface is unavailable.");
    const gl = this.#gl;
    const texture = createTexture(gl, this.width, this.height, "byte", { linear: false });
    const target = createFramebuffer(gl, [texture]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.width, this.height);
    this.#use(this.#programs.exportDisplay, this.#displayTextures(), {
      ...this.#displayUniforms(),
      u_rect: [0, 0, this.width, this.height],
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const data = new Uint8ClampedArray(this.width * this.height * 4);
    const done = this.#readLater(target, gl.COLOR_ATTACHMENT0, data);
    gl.deleteFramebuffer(target);
    gl.deleteTexture(texture);
    await done;
    return new ImageData(data, this.width, this.height);
  }

  /** Every layer, including wet paint, compressed for storage. */
  async serialize(): Promise<Blob> {
    if (this.#disposed) throw new Error("Paint’s drawing surface is unavailable.");
    this.#settlePending();
    const gl = this.#gl;
    const parts = [0, 1, 2, 3].map(() => createTexture(gl, this.width, this.height, "byte", { linear: false }));
    const target = createFramebuffer(gl, parts);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.width, this.height);
    this.#use(
      this.#programs.pack,
      { u_m: this.#layers.m, u_b: this.#layers.b, u_pig: this.#layers.pig, u_state: this.#layers.state },
      { u_rect: [0, 0, this.width, this.height] },
    );
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const hasWet = this.#wetRect !== null;
    const count = hasWet ? 4 : 2;
    const size = this.width * this.height * 4;
    const header = new Uint32Array([MAGIC, this.width, this.height, hasWet ? 1 : 0]);
    const chunks = Array.from({ length: count }, () => new Uint8Array(size));
    const reads = chunks.map((chunk, index) => this.#readLater(target, gl.COLOR_ATTACHMENT0 + index, chunk));
    gl.deleteFramebuffer(target);
    for (const texture of parts) gl.deleteTexture(texture);
    await Promise.all(reads);
    const stream = new Blob([header, ...chunks]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Response(stream).blob();
  }

  async load(blob: Blob): Promise<boolean> {
    let buffer: ArrayBuffer;
    try {
      const stream = blob.stream().pipeThrough(new DecompressionStream("gzip"));
      buffer = await new Response(stream).arrayBuffer();
    } catch {
      return false;
    }
    if (this.#disposed || buffer.byteLength < 16) return false;
    const header = new Uint32Array(buffer, 0, 4);
    if (header[0] !== MAGIC || header[1] !== this.width || header[2] !== this.height) return false;
    if (header[3] !== 0 && header[3] !== 1) return false;
    const hasWet = header[3] === 1;
    const size = this.width * this.height * 4;
    if (buffer.byteLength !== 16 + size * (hasWet ? 4 : 2)) return false;
    const chunk = (index: number): Uint8Array => new Uint8Array(buffer, 16 + index * size, size);
    const gl = this.#gl;
    const full = { x0: 0, y0: 0, x1: this.width, y1: this.height };
    const upload = (data: Uint8Array): WebGLTexture => {
      const texture = createTexture(gl, this.width, this.height, "byte", { linear: false });
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return texture;
    };
    const unpack = (first: number, part: number, a: WebGLTexture, b: WebGLTexture): void => {
      const t0 = upload(chunk(first));
      const t1 = upload(chunk(first + 1));
      this.#pass(this.#programs.unpack, full, { u_0: t0, u_1: t1 }, { u_part: [part] });
      this.#copy(full, a, b);
      gl.deleteTexture(t0);
      gl.deleteTexture(t1);
    };
    unpack(0, 0, this.#layers.m, this.#layers.b);
    if (hasWet) {
      unpack(2, 1, this.#layers.pig, this.#layers.state);
      const pigment = chunk(2);
      const state = chunk(3);
      let x0 = this.width;
      let y0 = this.height;
      let x1 = 0;
      let y1 = 0;
      let hasOil = false;
      for (let y = 0; y < this.height; y += 1) {
        for (let x = 0; x < this.width; x += 1) {
          const index = (y * this.width + x) * 4;
          if (!state[index] && !state[index + 1] && !pigment[index + 3]) continue;
          if (state[index + 2]) hasOil = true;
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x + 1);
          y1 = Math.max(y1, y + 1);
        }
      }
      if (x1 > x0) {
        this.#wetRect = clampRect(padRect({ x0, y0, x1, y1 }, BLEED), this.width, this.height);
        this.#wetTool = hasOil ? "oil" : "watercolor";
        this.#wetSpan = this.#spanFor(this.#wetTool);
        this.#wetUntil = performance.now() + this.#wetSpan;
      }
    }
    this.#dirty = true;
    this.#schedule();
    return true;
  }
}
