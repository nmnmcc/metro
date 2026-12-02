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
import {
  copyPicture,
  pictureName,
  pngBlob,
  prepareSurface,
  savePicture,
  saveSnapshot,
  waitForSnapshot,
} from "./painting-io.js";
import { dryingSeconds, usePreferences } from "./preferences.js";
import { PaperFields } from "./settings.js";
import { COMPACT_WIDTH, createPainting, getPainting } from "./store.js";
import type { Painting, PaintingFiles } from "./store.js";
import { ToolPalette, initialPalette, toolForKey, toolSizes, withMix } from "./tool-palette.js";
import type { PaletteState } from "./tool-palette.js";

type Paper = Painting["paper"];
type Rgb = PaletteState["color"];
type Dab = PaletteState["dabs"][number];

const idle: EngineStatus = { canUndo: false, canRedo: false, wet: 0, drying: false, revision: 0 };
type Failure = "unsupported" | "lost" | "load";

const failureMessages: Record<Failure, { title: string; body: string }> = {
  unsupported: {
    title: "This device can’t run the paint simulation.",
    body: "Paint needs WebGL 2 with floating-point render targets. Try another browser or turn on hardware acceleration.",
  },
  lost: {
    title: "The paint simulation stopped.",
    body: "Reload the page to open the last saved version of this painting.",
  },
  load: {
    title: "Paint couldn’t open this painting.",
    body: "Try opening it again from My paintings.",
  },
};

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
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PaintEngine | null>(null);
  const picture = useRef<Blob | null>(files?.picture ?? null);
  const saved = useRef(0);
  const requested = useRef(0);
  const saving = useRef<Promise<boolean> | null>(null);
  const navigating = useRef(false);
  const [status, setStatus] = useState<EngineStatus>(idle);
  const statusRef = useRef(idle);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hasPicture, setHasPicture] = useState(Boolean(files?.picture));
  const [ready, setReady] = useState(false);
  const [paper, setPaper] = useState(initial.paper);
  const [compact, setCompact] = useState(false);
  const [palette, setPalette] = useState<PaletteState>(initialPalette);
  const sizes = useRef<Record<ToolId, number>>(toolSizes());
  const brushSize = useEvent(() => palette.size);
  const pressureOn = useEvent(() => preferences.pressure);
  const dryingTime = useEvent(() => dryingSeconds(preferences.drying));

  const save = useEvent((): Promise<boolean> => {
    const engine = engineRef.current;
    const revision = statusRef.current.revision;
    if (!engine || revision === requested.current) return saving.current ?? Promise.resolve(true);
    requested.current = revision;
    const next: Painting = { ...initial, paper: engine.paper, modified: Date.now(), touched: true };
    const work = saveSnapshot(next, engine).then(
      (full) => {
        picture.current = full;
        saved.current = revision;
        setHasPicture(true);
        return true;
      },
      () => {
        if (requested.current === revision) requested.current = saved.current;
        toasts.show({ title: "Paint couldn’t save", body: "Try saving a picture or check this browser’s storage." });
        return false;
      },
    );
    saving.current = work;
    return work;
  });

  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    const engine = PaintEngine.create({
      canvas,
      width: initial.width,
      height: initial.height,
      paper: initial.paper,
      onStatus: (next) => {
        statusRef.current = next;
        if (active) setStatus(next);
      },
      onContextLost: () => {
        active = false;
        engineRef.current = null;
        setFailure("lost");
      },
    });
    if (!engine) {
      setFailure("unsupported");
      return;
    }
    engineRef.current = engine;
    engine.setDryingTime(dryingTime());
    const prepare = async (): Promise<void> => {
      try {
        await prepareSurface(engine, initial, files, () => active);
        if (active) setReady(true);
      } catch {
        if (active) setFailure("load");
      }
    };
    void prepare();
    return () => {
      active = false;
      if (engineRef.current === engine) {
        engine.end();
        void save();
      }
      engineRef.current = null;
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
    if (status.revision === requested.current) return;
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
    if (!ready || failure) return;
    const canvas = canvasRef.current;
    const ring = cursor.current;
    if (!canvas || !ring) return;
    let active: number | null = null;
    const showCursor = (event: PointerEvent): void => {
      const engine = engineRef.current;
      if (!engine || event.pointerType === "touch") {
        ring.hidden = true;
        return;
      }
      const box = canvas.getBoundingClientRect();
      const stageBox = canvas.parentElement?.getBoundingClientRect() ?? box;
      const predicted = (event as Partial<PointerEvent>).getPredictedEvents?.().at(-1) ?? event;
      const diameter = Math.max(4, (brushRadius(brushSize()) * 2 * box.width) / engine.width);
      ring.hidden = false;
      ring.style.inlineSize = `${diameter}px`;
      ring.style.blockSize = `${diameter}px`;
      ring.style.transform = `translate(${predicted.clientX - stageBox.left - diameter / 2}px, ${predicted.clientY - stageBox.top - diameter / 2}px)`;
    };
    const down = (event: PointerEvent): void => {
      const engine = engineRef.current;
      if (!engine || active !== null || event.button !== 0) return;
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
      if (active !== null && event.pointerId !== active) return;
      showCursor(event);
      const engine = engineRef.current;
      if (!engine || event.pointerId !== active) return;
      const samples = (event as Partial<PointerEvent>).getCoalescedEvents?.() ?? [];
      const events = samples.length > 0 ? samples : [event];
      engine.extend(events.map((sample) => pointFrom(sample, canvas, engine, pressureOn())));
    };
    const up = (event: PointerEvent): void => {
      if (event.pointerId !== active) return;
      active = null;
      engineRef.current?.end();
      if (event.type !== "pointerup") ring.hidden = true;
    };
    const leave = (event: PointerEvent): void => {
      if (event.pointerId !== active) ring.hidden = true;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("lostpointercapture", up);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [brushSize, pressureOn, ready, failure]);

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
    if (!engine || !ready || failure) return picture.current;
    return pngBlob(await engine.pixels());
  };

  const exportPicture = async (): Promise<void> => {
    try {
      const blob = await currentPicture();
      if (blob && (await savePicture(blob, pictureName()))) toasts.show({ title: "Picture saved" });
    } catch {
      toasts.show({ title: "Paint couldn’t export this picture" });
    }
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
            try {
              const painting = currentPicture().then((blob) => {
                if (!blob) throw new Error("Paint couldn’t create a picture.");
                return blob;
              });
              const [, copied] = await Promise.all([painting, copyPicture(painting)]);
              if (copied) {
                toasts.show({ title: "Picture copied" });
                return;
              }
            } catch {
              // A canvas or clipboard failure uses the same recovery action.
            }
            toasts.show({ title: "Paint couldn’t copy this picture", body: "Use Save as a picture to keep a copy." });
          },
        },
      ],
    },
  });

  const share = async (invoker: HTMLElement): Promise<void> => {
    try {
      picture.current = await currentPicture();
      charms.invoke("share", invoker);
    } catch {
      toasts.show({ title: "Paint couldn’t share this picture" });
    }
  };

  const navigateAfterSave = async (navigate: () => void | Promise<void>): Promise<void> => {
    if (navigating.current) return;
    navigating.current = true;
    try {
      engineRef.current?.end();
      if (await save()) await navigate();
    } catch {
      toasts.show({
        title: "Paint couldn’t start a painting",
        body: "Check that this browser’s storage is available.",
      });
    } finally {
      navigating.current = false;
    }
  };

  const goHome = (): Promise<void> => navigateAfterSave(onHome);

  const startNew = (): Promise<void> =>
    navigateAfterSave(async () => onOpen(await createPainting({ kind: "blank" }, preferences.paper)));

  // Keyboard shortcuts for the canvas.
  useEffect(() => {
    if (!ready || failure) return;
    const keys = (event: KeyboardEvent): void => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        target?.closest("input, textarea, select, [contenteditable], dialog, [role='dialog']")
      )
        return;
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
  }, [ready, failure]);

  if (failure)
    return <PaintingFailure failure={failure} onHome={onHome} onExport={hasPicture ? exportPicture : undefined} />;

  return (
    <MetroProvider className="paint-studio" data-compact={compact || undefined}>
      <title>Painting – Paint</title>
      <main className="paint-stage" ref={stage} aria-label="Painting canvas" aria-busy={!ready || undefined}>
        <h1 ref={heading} className="paint-visually-hidden" tabIndex={-1}>
          Painting
        </h1>
        {!ready && <output className="paint-loading">Opening painting…</output>}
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
                  trigger={<AppBarButton icon={<PaperIcon />} label="Paper" disabled={!ready} keepOpen />}
                >
                  <PaperPicker paper={paper} onPaper={changePaper} />
                </Flyout>
                <AppBarButton icon={<ClearIcon />} label="Clear" disabled={!ready} onClick={clear} />
              </>
            }
            create={<AppBarButton icon="add" label="New" onClick={() => void startNew()} />}
          >
            <AppBarButton icon="undo" label="Undo" disabled={!status.canUndo} keepOpen onClick={undo} />
            <AppBarButton icon="redo" label="Redo" disabled={!status.canRedo} keepOpen onClick={redo} />
            <AppBarButton icon="save" label="Save picture" disabled={!ready} onClick={() => void exportPicture()} />
            <AppBarButton
              icon="share"
              label="Share"
              disabled={!ready}
              onClick={(event) => void share(event.currentTarget)}
            />
          </AppBar>
        </AppBarGroup>
      </main>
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

function PaintingFailure({
  failure,
  onHome,
  onExport,
}: {
  failure: Failure;
  onHome: () => void;
  onExport?: (() => Promise<void>) | undefined;
}): ReactElement {
  const { title, body } = failureMessages[failure];
  return (
    <main className="paint-failed">
      <title>Painting – Paint</title>
      <div role="alert">
        <h1 className="metro-type--subheader">{title}</h1>
        <p>{body}</p>
      </div>
      {onExport && (
        <button type="button" className="paint-text-button" onClick={() => void onExport()}>
          Save last picture
        </button>
      )}
      <button type="button" className="paint-text-button" onClick={onHome}>
        Go back to your paintings
      </button>
    </main>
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
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      await waitForSnapshot(id);
      const found = await getPainting(id).catch(() => null);
      if (!active) return;
      if (found) setRecord(found);
      else setFailed(true);
    };
    void load();
    return () => {
      active = false;
    };
  }, [id]);
  if (failed) return <PaintingFailure failure="load" onHome={onHome} />;
  if (!record)
    return (
      <div className="paint-studio paint-studio--loading">
        <output>Opening painting…</output>
      </div>
    );
  return <Studio painting={record.painting} files={record.files} onHome={onHome} onOpen={onOpen} />;
}
