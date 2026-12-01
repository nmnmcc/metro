import {
  AppBar,
  AppBarButton,
  AppBarGroup,
  Flyout,
  IconButton,
  MetroProvider,
  useCharms,
  useEvent,
  useToasts,
} from "@nmnmcc/metro";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { PaintEngine, brushRadius } from "./engine/engine.js";
import type { EngineStatus, InputPoint, ToolId } from "./engine/engine.js";
import { ClearIcon, PaperIcon } from "./icons.js";
import { copyPicture, pictureName, pngBlob, prepareSurface, savePicture, thumbnailBlob } from "./painting-io.js";
import { dryingSeconds, usePreferences } from "./preferences.js";
import { PaperFields } from "./settings.js";
import { createPainting, getPainting, putPainting } from "./store.js";
import type { Painting, PaintingFiles } from "./store.js";
import { ToolPalette, initialPalette, toolForKey, toolSizes, withMix } from "./tool-palette.js";
import type { PaletteState } from "./tool-palette.js";

type Paper = Painting["paper"];
type Rgb = PaletteState["color"];
type Dab = PaletteState["dabs"][number];

const idle: EngineStatus = { canUndo: false, canRedo: false, wet: 0, drying: false, revision: 0 };
const COMPACT_WIDTH = 900;

function PaperPicker({ paper, onPaper }: { paper: Paper; onPaper: (paper: Paper) => void }): ReactElement {
  return (
    <div className="paint-paper-picker">
      <PaperFields paper={paper} onPaper={onPaper} />
    </div>
  );
}

function pointFrom(event: PointerEvent, canvas: HTMLCanvasElement, engine: PaintEngine, pen: boolean): InputPoint {
  const box = canvas.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * engine.width;
  const y = ((event.clientY - box.top) / box.height) * engine.height;
  if (event.pointerType !== "pen" || !pen) return { x, y, pressure: 0.65, tilt: 0 };
  const pressure = event.pressure > 0 ? event.pressure : 0.5;
  const altitude = (event as PointerEvent & { altitudeAngle?: number }).altitudeAngle;
  const tilt =
    typeof altitude === "number"
      ? 1 - altitude / (Math.PI / 2)
      : Math.min(1, Math.hypot(event.tiltX, event.tiltY) / 90);
  return { x, y, pressure, tilt: Math.min(1, Math.max(0, tilt)) };
}

function Studio({
  painting: initial,
  files,
  onHome,
  onOpen,
}: {
  painting: Painting;
  files: PaintingFiles | null;
  onHome: () => void;
  onOpen: (id: string) => void;
}): ReactElement {
  const preferences = usePreferences();
  const toasts = useToasts();
  const stage = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PaintEngine | null>(null);
  const painting = useRef(initial);
  const picture = useRef<Blob | null>(files?.picture ?? null);
  const saved = useRef(0);
  const saving = useRef<Promise<void> | null>(null);
  const [status, setStatus] = useState<EngineStatus>(idle);
  const statusRef = useRef(idle);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [paper, setPaper] = useState(initial.paper);
  const [compact, setCompact] = useState(false);
  const [palette, setPalette] = useState<PaletteState>(initialPalette);
  const sizes = useRef<Record<ToolId, number>>(toolSizes());
  const brushSize = useEvent(() => palette.size);
  const pressureOn = useEvent(() => preferences.pressure);
  const dryingTime = useEvent(() => dryingSeconds(preferences.drying));

  const save = useEvent(async (): Promise<void> => {
    const engine = engineRef.current;
    if (!engine) return;
    const revision = statusRef.current.revision;
    if (revision === saved.current) return;
    saved.current = revision;
    const data = engine.serialize();
    const pixels = engine.pixels();
    const next: Painting = { ...painting.current, paper: engine.paper, modified: Date.now(), touched: true };
    painting.current = next;
    const work = (async () => {
      const image = await pixels;
      const [blob, thumbnail, full] = await Promise.all([data, thumbnailBlob(image), pngBlob(image)]);
      picture.current = full;
      painting.current = { ...painting.current, thumbnail };
      await putPainting(painting.current, { data: blob, picture: full });
    })();
    saving.current = work;
    try {
      await work;
    } catch {
      toasts.show({ title: "Paint couldn’t save", body: "This browser’s storage is full or unavailable." });
    }
  });

  // Create the surface once per painting.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = PaintEngine.create({
      canvas,
      width: initial.width,
      height: initial.height,
      paper: initial.paper,
      onStatus: (next) => {
        statusRef.current = next;
        setStatus(next);
      },
    });
    if (!engine) {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    engine.setDryingTime(dryingTime());
    let active = true;
    const prepare = async (): Promise<void> => {
      await prepareSurface(engine, initial, files, () => active);
      if (active) setReady(true);
    };
    void prepare();
    return () => {
      active = false;
      engineRef.current = null;
      if (statusRef.current.revision !== saved.current) void save();
      engine.dispose();
    };
  }, [initial, files, save, dryingTime]);

  useEffect(() => {
    engineRef.current?.setDryingTime(dryingSeconds(preferences.drying));
  }, [preferences.drying]);

  useEffect(() => {
    engineRef.current?.setBrush({ tool: palette.tool, color: palette.color, size: palette.size });
  }, [palette.tool, palette.color, palette.size]);

  // Autosave a moment after each change.
  useEffect(() => {
    if (status.revision === saved.current) return;
    const timer = setTimeout(() => void save(), 1500);
    return () => clearTimeout(timer);
  }, [status.revision, save]);

  // Fit the painting into the stage and size the drawing buffer to the screen.
  useLayoutEffect(() => {
    const element = stage.current;
    const canvas = canvasRef.current;
    if (!element || !canvas) return;
    const fit = (): void => {
      const box = element.getBoundingClientRect();
      setCompact(window.innerWidth < COMPACT_WIDTH);
      const scale = Math.min(box.width / initial.width, box.height / initial.height);
      const width = Math.max(1, Math.floor(initial.width * scale));
      const height = Math.max(1, Math.floor(initial.height * scale));
      canvas.style.inlineSize = `${width}px`;
      canvas.style.blockSize = `${height}px`;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      engineRef.current?.resize(width * ratio, height * ratio);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [initial.width, initial.height]);

  // Pointer input: pen, touch and mouse, with every coalesced sample.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ring = cursor.current;
    if (!canvas || !ring) return;
    let active: number | null = null;
    let penSeen = false;
    const showCursor = (event: PointerEvent): void => {
      const engine = engineRef.current;
      if (!engine || event.pointerType === "touch") {
        ring.hidden = true;
        return;
      }
      const box = canvas.getBoundingClientRect();
      const stageBox = canvas.parentElement?.getBoundingClientRect() ?? box;
      const predicted = event.getPredictedEvents().at(-1) ?? event;
      const diameter = Math.max(4, (brushRadius(brushSize()) * 2 * box.width) / engine.width);
      ring.hidden = false;
      ring.style.inlineSize = `${diameter}px`;
      ring.style.blockSize = `${diameter}px`;
      ring.style.transform = `translate(${predicted.clientX - stageBox.left - diameter / 2}px, ${predicted.clientY - stageBox.top - diameter / 2}px)`;
    };
    const down = (event: PointerEvent): void => {
      const engine = engineRef.current;
      if (!engine || active !== null) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.pointerType === "pen") penSeen = true;
      if (event.pointerType === "touch" && penSeen) return;
      event.preventDefault();
      active = event.pointerId;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic events have no active pointer to capture.
      }
      engine.begin(pointFrom(event, canvas, engine, pressureOn()));
      showCursor(event);
    };
    const move = (event: PointerEvent): void => {
      showCursor(event);
      const engine = engineRef.current;
      if (!engine || event.pointerId !== active) return;
      const samples = event.getCoalescedEvents();
      const events = samples.length > 0 ? samples : [event];
      engine.extend(events.map((sample) => pointFrom(sample, canvas, engine, pressureOn())));
    };
    const up = (event: PointerEvent): void => {
      if (event.pointerId !== active) return;
      active = null;
      engineRef.current?.end();
    };
    const leave = (event: PointerEvent): void => {
      if (event.pointerId !== active) ring.hidden = true;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [brushSize, pressureOn]);

  const chooseTool = (tool: ToolId): void => {
    setPalette((current) => ({ ...current, tool, size: sizes.current[tool] }));
  };
  const chooseSize = (size: number): void => {
    sizes.current[palette.tool] = size;
    setPalette((current) => ({ ...current, size }));
  };
  const chooseColor = (color: Rgb, source: string | null): void => {
    setPalette((current) => ({
      ...current,
      color,
      source,
      tool: current.tool === "eraser" || current.tool === "knife" ? "oil" : current.tool,
      size: current.tool === "eraser" || current.tool === "knife" ? sizes.current.oil : current.size,
    }));
  };
  const mix = (dabs: readonly Dab[]): void => {
    setPalette((current) => withMix(current, dabs));
  };

  const undo = (): void => engineRef.current?.undo();
  const redo = (): void => engineRef.current?.redo();
  const dry = (): void => engineRef.current?.dry();
  const clear = (): void => engineRef.current?.clear();
  const changePaper = (next: Paper): void => {
    setPaper(next);
    engineRef.current?.setPaper(next);
  };

  const currentPicture = async (): Promise<Blob | null> => {
    const engine = engineRef.current;
    if (!engine) return picture.current;
    return pngBlob(await engine.pixels());
  };

  const exportPicture = async (): Promise<void> => {
    const blob = await currentPicture();
    if (blob && (await savePicture(blob, pictureName()))) toasts.show({ title: "Picture saved" });
  };

  const charms = useCharms({
    share: {
      data: () =>
        picture.current
          ? {
              title: "My painting",
              text: "A painting made in Paint",
              files: [new File([picture.current], pictureName(), { type: "image/png" })],
            }
          : { title: "My painting", text: "A painting made in Paint" },
      targets: [
        { id: "save", label: "Save as a picture", onShare: () => exportPicture() },
        {
          id: "copy",
          label: "Copy the picture",
          onShare: async () => {
            const blob = await currentPicture();
            if (blob && (await copyPicture(blob))) toasts.show({ title: "Picture copied" });
          },
        },
      ],
    },
  });

  const share = async (invoker: HTMLElement): Promise<void> => {
    const blob = await currentPicture();
    if (blob) {
      picture.current = blob;
      const file = new File([blob], pictureName(), { type: "image/png" });
      const data = { title: "My painting", files: [file] };
      if ("share" in navigator && navigator.canShare(data)) {
        try {
          await navigator.share(data);
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
    }
    charms.invoke("share", invoker);
  };

  const goHome = async (): Promise<void> => {
    await save();
    await saving.current;
    onHome();
  };

  const startNew = async (): Promise<void> => {
    await save();
    onOpen(await createPainting({ kind: "blank" }, preferences.paper));
  };

  // Keyboard shortcuts for the canvas.
  useEffect(() => {
    const keys = (event: KeyboardEvent): void => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.defaultPrevented || target?.closest("input, textarea, select, [contenteditable], dialog")) return;
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (command && (key === "z" || key === "y")) {
        event.preventDefault();
        if (key === "y" || event.shiftKey) engineRef.current?.redo();
        else engineRef.current?.undo();
        return;
      }
      if (command || event.altKey) return;
      const tool = toolForKey(event.key);
      if (tool) {
        setPalette((current) => ({ ...current, tool, size: sizes.current[tool] }));
      } else if (event.key === "[" || event.key === "]") {
        setPalette((current) => {
          const size = Math.min(100, Math.max(1, current.size + (event.key === "]" ? 4 : -4)));
          sizes.current[current.tool] = size;
          return { ...current, size };
        });
      } else if (key === "d") {
        engineRef.current?.dry();
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);

  if (failed) {
    return (
      <div className="paint-failed" role="alert">
        <p className="metro-type--subheader">This device can’t run the paint simulation.</p>
        <p>
          Paint needs WebGL 2 with floating-point render targets. Try another browser or turn on hardware acceleration.
        </p>
        <button type="button" className="paint-text-button" onClick={onHome}>
          Go back to your paintings
        </button>
      </div>
    );
  }

  return (
    <MetroProvider className="paint-studio" data-compact={compact || undefined}>
      <title>Painting – Paint</title>
      <h1 className="paint-visually-hidden">Painting</h1>
      <section
        className="paint-stage"
        ref={stage}
        aria-label="Painting canvas. Draw with a pen, a finger or the mouse."
      >
        <canvas ref={canvasRef} className="paint-canvas" data-ready={ready || undefined} />
        <div ref={cursor} className="paint-cursor" hidden aria-hidden="true" />
        <IconButton className="paint-back" icon="back" label="Home" onClick={() => void goHome()} />
        <AppBarGroup>
          <AppBar label="Navigation" edge="top" trigger={false}>
            <AppBarButton icon="home" label="Home" onClick={() => void goHome()} />
          </AppBar>
          <AppBar
            label="Painting commands"
            canvasRef={canvasRef}
            start={
              <>
                <Flyout
                  title="Paper"
                  className="paint-flyout"
                  trigger={<AppBarButton icon={<PaperIcon />} label="Paper" keepOpen />}
                >
                  <PaperPicker paper={paper} onPaper={changePaper} />
                </Flyout>
                <AppBarButton icon={<ClearIcon />} label="Clear" onClick={clear} />
              </>
            }
            create={<AppBarButton icon="add" label="New" onClick={() => void startNew()} />}
          >
            <AppBarButton icon="undo" label="Undo" disabled={!status.canUndo} keepOpen onClick={undo} />
            <AppBarButton icon="redo" label="Redo" disabled={!status.canRedo} keepOpen onClick={redo} />
            <AppBarButton icon="save" label="Save picture" onClick={() => void exportPicture()} />
            <AppBarButton icon="share" label="Share" onClick={(event) => void share(event.currentTarget)} />
          </AppBar>
        </AppBarGroup>
      </section>
      <ToolPalette
        state={palette}
        status={status}
        compact={compact}
        onTool={chooseTool}
        onSize={chooseSize}
        onColor={chooseColor}
        onMix={mix}
        onDry={dry}
        onUndo={undo}
      />
    </MetroProvider>
  );
}

export function PaintingView({
  id,
  onHome,
  onOpen,
}: {
  id: string;
  onHome: () => void;
  onOpen: (id: string) => void;
}): ReactElement {
  const [record, setRecord] = useState<{ painting: Painting; files: PaintingFiles | null } | null>(null);
  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      const found = await getPainting(id).catch(() => null);
      if (!active) return;
      if (found) setRecord(found);
      else onHome();
    };
    void load();
    return () => {
      active = false;
    };
  }, [id, onHome]);
  if (!record) return <div className="paint-studio paint-studio--loading" aria-busy="true" />;
  return <Studio painting={record.painting} files={record.files} onHome={onHome} onOpen={onOpen} />;
}
