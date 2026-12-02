import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, spyOn, userEvent, waitFor, within } from "storybook/test";

import { canvasStream } from "../internal/story-media.js";
import { CameraPreview } from "./camera-preview.js";
import type { CameraPreviewHandle, CameraPreviewProps } from "./camera-preview.js";
import type { CameraPreviewStatus } from "./status.js";

/*
 * Stories replace the browser's camera with generated canvas streams, so they run without a camera, a permission
 * prompt or the network. Each story installs the fake it needs and restores the real API afterwards.
 */

interface FakeCamera {
  deviceId: string;
  label: string;
  hue: number;
}

const cameras: FakeCamera[] = [
  { deviceId: "front", label: "Front camera", hue: 210 },
  { deviceId: "back", label: "Back camera", hue: 20 },
];

const opened: MediaStream[] = [];

function installCameras(
  options: { list?: FakeCamera[]; fail?: string; permission?: PermissionState } = {},
): () => void {
  const list = options.list ?? cameras;
  const getUserMedia = (constraints: MediaStreamConstraints): Promise<MediaStream> => {
    if (options.fail) return Promise.reject(new DOMException("Camera unavailable in this story.", options.fail));
    const video = typeof constraints.video === "object" ? constraints.video : {};
    const wanted = typeof video.deviceId === "object" && !Array.isArray(video.deviceId) ? video.deviceId.exact : "";
    const camera =
      list.find((item) => item.deviceId === wanted) ??
      (typeof video.facingMode === "object" &&
      !Array.isArray(video.facingMode) &&
      video.facingMode.ideal === "environment"
        ? list[1]
        : undefined) ??
      list.at(0);
    if (!camera) return Promise.reject(new DOMException("No camera is available.", "NotFoundError"));
    const stream = canvasStream(camera.label, { hue: camera.hue, width: 320, height: 240 });
    const track = stream.getVideoTracks().at(0);
    if (track) {
      const original = track.getSettings.bind(track);
      track.getSettings = () => ({
        ...original(),
        deviceId: camera.deviceId,
        facingMode: camera.deviceId === "front" ? "user" : "environment",
      });
    }
    if (constraints.audio) {
      const context = new AudioContext();
      const audio = context.createMediaStreamDestination().stream.getAudioTracks().at(0);
      if (audio) {
        const stop = audio.stop.bind(audio);
        audio.stop = () => {
          stop();
          if (context.state !== "closed") void context.close();
        };
        stream.addTrack(audio);
      }
    }
    opened.push(stream);
    return Promise.resolve(stream);
  };
  const devices = list.map((camera): MediaDeviceInfo => {
    const info = {
      deviceId: camera.deviceId,
      label: camera.label,
      kind: "videoinput" as const,
      groupId: camera.deviceId,
    };
    return Object.assign(info, { toJSON: () => camera });
  });
  const fake = Object.assign(new EventTarget(), {
    getUserMedia,
    enumerateDevices: (): Promise<MediaDeviceInfo[]> => Promise.resolve(devices),
  });
  const permission = Object.assign(new EventTarget(), { state: options.permission ?? "granted" });
  Object.defineProperty(navigator, "mediaDevices", { value: fake, configurable: true });
  Object.defineProperty(navigator, "permissions", {
    value: { query: () => Promise.resolve(permission) },
    configurable: true,
  });
  return () => {
    Reflect.deleteProperty(navigator, "mediaDevices");
    Reflect.deleteProperty(navigator, "permissions");
    for (const stream of opened.splice(0)) for (const track of stream.getTracks()) track.stop();
  };
}

function pauseCameraRequests(): () => void {
  const media = navigator.mediaDevices;
  const open = media.getUserMedia.bind(media);
  let resume: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    resume = resolve;
  });
  media.getUserMedia = async (constraints) => {
    await pending;
    return open(constraints);
  };
  return () => {
    media.getUserMedia = open;
    resume?.();
  };
}

const meta = {
  title: "Media/CameraPreview",
  component: CameraPreview,
  args: { onStatusChange: fn(), onDeviceIdChange: fn(), onStreamChange: fn(), onError: fn() },
  parameters: {
    layout: "padded",
    // Docs renders multiple stories at the same time. Each fake needs its own navigator and permission state.
    docs: { story: { inline: false, height: "30rem" } },
  },
  beforeEach: () => installCameras(),
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "30rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CameraPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The front camera opens and shows mirrored, like a mirror. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Camera preview" });
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
    await expect(args.onStatusChange).toHaveBeenCalledWith("requesting");
    await expect(args.onStatusChange).toHaveBeenLastCalledWith("active");
    await expect(region).toHaveAttribute("data-mirrored");
    await waitFor(() => expect(canvasElement.querySelector("video")?.videoWidth).toBe(320));
  },
};

/** The back camera is not mirrored. */
export const BackCamera: Story = {
  args: { facingMode: "environment" },
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Camera preview" });
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
    await expect(region).not.toHaveAttribute("data-mirrored");
  },
};

/** With two cameras, "Change camera" switches to the next one and stops the previous camera. */
export const ChangeCamera: Story = {
  args: { defaultDeviceId: "front" },
  play: async ({ args, canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Camera preview" });
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
    const first = opened.at(-1);
    const switchCamera = await canvas.findByRole("button", { name: "Change camera" });
    const resume = pauseCameraRequests();
    try {
      switchCamera.focus();
      await userEvent.keyboard("{Enter}");
      await expect(args.onDeviceIdChange).toHaveBeenLastCalledWith("back");
      await waitFor(() => expect(region).toHaveAttribute("data-status", "requesting"));
      await expect(canvas.getByRole("status")).toHaveTextContent("Starting the camera");
      await expect(region).not.toHaveAttribute("aria-busy");
      await expect(canvasElement.querySelector("video")?.srcObject).toBeNull();
      await expect(switchCamera).toHaveFocus();
    } finally {
      resume();
    }
    await waitFor(() => expect(opened.length).toBe(2));
    await expect(first?.getVideoTracks()[0]?.readyState).toBe("ended");
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
    await expect(switchCamera).toHaveFocus();
    await expect(region).not.toHaveAttribute("data-mirrored");
    await waitFor(() => expect(canvasElement.querySelector("video")?.videoWidth).toBe(320));
    const bounds = switchCamera.getBoundingClientRect();
    const target = switchCamera.ownerDocument.elementFromPoint(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
    await expect(switchCamera.contains(target)).toBe(true);
  },
};

/** The user blocked camera access: the message explains how to turn it back on. */
export const Denied: Story = {
  beforeEach: () => installCameras({ fail: "NotAllowedError", permission: "denied" }),
  play: async ({ args, canvas }) => {
    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("Camera access is off");
    await expect(args.onError).toHaveBeenCalled();
    await expect(within(alert).getByRole("button", { name: "Try again" })).toBeEnabled();
  },
};

/** No camera is connected. Try again asks again. */
export const NoCamera: Story = {
  beforeEach: () => installCameras({ fail: "NotFoundError" }),
  play: async ({ args, canvas }) => {
    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("No camera found");
    const preview = canvas.getByRole("region", { name: "Camera preview" });
    await expect(preview.getAnimations({ subtree: true })).toHaveLength(0);
    within(alert).getByRole("button", { name: "Try again" }).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onStatusChange).toHaveBeenCalledTimes(4));
    await expect(args.onStatusChange).toHaveBeenLastCalledWith("unavailable");
    await expect(preview).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Try again" })).toHaveFocus();
  },
};

/** Translated instructions and recovery actions can grow past the viewfinder's usual height. */
export const LocalizedStatus: Story = {
  beforeEach: () => installCameras({ fail: "NotFoundError" }),
  parameters: { platform: "phone" },
  args: {
    lang: "de",
    labels: {
      unavailableTitle: "Kameraberechtigungseinstellungen prüfen",
      unavailableMessage:
        "Schließen Sie eine Kamera an und prüfen Sie, ob sie eingeschaltet ist. Öffnen Sie anschließend die Einstellungen Ihres Browsers und kontrollieren Sie, ob diese Website auf Ihre Kamera zugreifen darf. Falls eine andere Anwendung dieselbe Kamera verwendet, schließen Sie diese Anwendung oder wählen Sie dort eine andere Kamera aus. Kehren Sie dann zu dieser Seite zurück und versuchen Sie erneut, die Kamera zu starten.",
      retry: "Erneut versuchen",
    },
  },
  render: (args) => (
    <div style={{ inlineSize: "min(100%, 18rem)" }}>
      <CameraPreview {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const alert = await canvas.findByRole("alert");
    const preview = canvas.getByRole("region", { name: "Camera preview" }).getBoundingClientRect();
    const title = within(alert).getByText("Kameraberechtigungseinstellungen prüfen").getBoundingClientRect();
    const retry = within(alert).getByRole("button", { name: "Erneut versuchen" }).getBoundingClientRect();
    await expect(title.width).toBeLessThan(preview.width);
    await expect(retry.bottom).toBeLessThan(preview.bottom);
  },
};

/** Another app holds the camera. */
export const Busy: Story = {
  beforeEach: () => installCameras({ fail: "NotReadableError" }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("The camera is in use");
  },
};

/** If video playback fails, the preview releases its camera and allows a retry. */
export const PlaybackError: Story = {
  beforeEach: () => {
    const play = spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(
      new DOMException("Preview playback is blocked.", "NotAllowedError"),
    );
    return () => {
      play.mockRestore();
    };
  },
  play: async ({ args, canvas, canvasElement }) => {
    const preview = canvas.getByRole("region", { name: "Camera preview" });
    const video = canvasElement.querySelector("video");
    await expect(await canvas.findByRole("alert")).toHaveTextContent("The camera couldn't start");
    await expect(args.onError).toHaveBeenCalled();
    await expect(args.onStatusChange).not.toHaveBeenCalledWith("active");
    await expect(video?.srcObject).toBeNull();
    await expect(opened.at(-1)?.getVideoTracks()[0]?.readyState).toBe("ended");
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(preview).toHaveAttribute("data-status", "active"));
    await waitFor(() => expect(video?.videoWidth).toBe(320));
  },
};

/** Without the camera API (an insecure page), the preview says why. */
export const Insecure: Story = {
  beforeEach: () => {
    Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
    const secure = Object.getOwnPropertyDescriptor(window, "isSecureContext");
    Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
    return () => {
      Reflect.deleteProperty(navigator, "mediaDevices");
      if (secure) Object.defineProperty(window, "isSecureContext", secure);
      else Reflect.deleteProperty(window, "isSecureContext");
    };
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("The camera needs a secure connection");
    await expect(canvas.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  },
};

function CaptureDemo(props: CameraPreviewProps) {
  const camera = useRef<CameraPreviewHandle>(null);
  const [active, setActive] = useState(true);
  const [status, setStatus] = useState<CameraPreviewStatus>("idle");
  const [photo, setPhoto] = useState<string>("");
  const capture = async (): Promise<void> => {
    try {
      const blob = await camera.current?.capturePhoto();
      if (blob) setPhoto(`${blob.type} ${blob.size > 0 ? "captured" : "empty"}`);
    } catch {
      setPhoto("A photo could not be captured. Try again when the preview is ready.");
    }
  };
  return (
    <div className="sb-metro-stack">
      <CameraPreview
        {...props}
        ref={camera}
        active={active}
        onStatusChange={(next) => {
          setStatus(next);
          props.onStatusChange?.(next);
        }}
      />
      <div className="sb-metro-actions">
        <Button
          variant="accent"
          disabled={status !== "active"}
          onClick={() => {
            void capture();
          }}
        >
          Take photo
        </Button>
        <Button onClick={() => setActive((value) => !value)}>{active ? "Turn camera off" : "Turn camera on"}</Button>
      </div>
      <output>{photo}</output>
    </div>
  );
}

/** `ref.capturePhoto()` returns a Blob; turning the preview off stops the camera. */
export const CapturePhoto: Story = {
  render: (args) => <CaptureDemo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Camera preview" });
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
    await waitFor(() => expect(canvasElement.querySelector("video")?.videoWidth).toBe(320));
    await userEvent.click(canvas.getByRole("button", { name: "Take photo" }));
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("image/png captured"));
    const stream = opened.at(-1);
    await userEvent.click(canvas.getByRole("button", { name: "Turn camera off" }));
    await expect(stream?.getVideoTracks()[0]?.readyState).toBe("ended");
    await expect(args.onStreamChange).toHaveBeenLastCalledWith(null);
    await expect(canvas.getByRole("button", { name: "Take photo" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Turn camera on" }));
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
  },
};

function CameraSessionDemo(props: CameraPreviewProps) {
  const [active, setActive] = useState(true);
  return (
    <div className="sb-metro-stack">
      <CameraPreview {...props} active={active} />
      <div className="sb-metro-actions">
        <Button onClick={() => setActive((value) => !value)}>{active ? "Turn camera off" : "Turn camera on"}</Button>
        <Button
          onClick={() => {
            const track = opened.at(-1)?.getVideoTracks()[0];
            if (!track) return;
            track.stop();
            track.dispatchEvent(new Event("ended"));
          }}
        >
          Disconnect camera
        </Button>
        <Button
          onClick={() => {
            void navigator.permissions.query({ name: "camera" }).then((permission) => {
              Object.assign(permission, { state: permission.state === "granted" ? "denied" : "granted" });
              return permission.dispatchEvent(new Event("change"));
            });
          }}
        >
          Change camera permission
        </Button>
      </div>
    </div>
  );
}

/** Losing a device or permission releases the entire owned stream, including its microphone. */
export const CameraSession: Story = {
  args: { audio: true },
  render: (args) => <CameraSessionDemo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    const preview = canvas.getByRole("region", { name: "Camera preview" });
    const video = canvasElement.querySelector("video");
    await waitFor(() => expect(preview).toHaveAttribute("data-status", "active"));
    const disconnected = opened.at(-1);
    await expect(disconnected?.getAudioTracks()[0]?.readyState).toBe("live");
    await userEvent.click(canvas.getByRole("button", { name: "Disconnect camera" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("No camera found");
    await expect(video?.srcObject).toBeNull();
    await expect(disconnected?.getAudioTracks()[0]?.readyState).toBe("ended");
    await expect(args.onStreamChange).toHaveBeenLastCalledWith(null);

    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(preview).toHaveAttribute("data-status", "active"));
    const revoked = opened.at(-1);
    await userEvent.click(canvas.getByRole("button", { name: "Change camera permission" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Camera access is off");
    await expect(revoked?.getTracks().map((track) => track.readyState)).toEqual(["ended", "ended"]);
    await expect(video?.srcObject).toBeNull();

    await userEvent.click(canvas.getByRole("button", { name: "Change camera permission" }));
    await waitFor(() => expect(preview).toHaveAttribute("data-status", "active"));
    await expect(video?.srcObject).toBe(opened.at(-1));
    await userEvent.click(canvas.getByRole("button", { name: "Turn camera off" }));
    await userEvent.click(canvas.getByRole("button", { name: "Change camera permission" }));
    await expect(preview).toHaveAttribute("data-status", "idle");
    await expect(video?.srcObject).toBeNull();

    const resume = pauseCameraRequests();
    const count = opened.length;
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Turn camera on" }));
      await expect(preview).toHaveAttribute("data-status", "requesting");
      await userEvent.click(canvas.getByRole("button", { name: "Turn camera off" }));
    } finally {
      resume();
    }
    await waitFor(() => expect(opened.length).toBe(count + 1));
    await expect(
      opened
        .at(-1)
        ?.getTracks()
        .map((track) => track.readyState),
    ).toEqual(["ended", "ended"]);
    await expect(preview).toHaveAttribute("data-status", "idle");
    await expect(video?.srcObject).toBeNull();
  },
};

function ExternalStreamDemo(props: CameraPreviewProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [active, setActive] = useState(true);
  const [mounted, setMounted] = useState(true);
  return (
    <div className="sb-metro-stack">
      {mounted && <CameraPreview {...props} stream={stream} active={active} />}
      {stream ? (
        <div className="sb-metro-actions">
          <Button onClick={() => setActive((value) => !value)}>{active ? "Hide preview" : "Show preview"}</Button>
          <Button onClick={() => setMounted((value) => !value)}>{mounted ? "Remove preview" : "Add preview"}</Button>
        </div>
      ) : (
        <Button
          onClick={() => {
            void navigator.mediaDevices.getUserMedia({ video: true }).then(setStream);
          }}
        >
          Provide a stream
        </Button>
      )}
    </div>
  );
}

/** Turning off an externally managed preview removes its video without releasing the caller's camera. */
export const ExternalStream: Story = {
  render: (args) => <ExternalStreamDemo {...args} />,
  play: async ({ args, canvas, canvasElement }) => {
    const preview = canvas.getByRole("region", { name: "Camera preview" });
    const video = canvasElement.querySelector("video");
    await userEvent.click(canvas.getByRole("button", { name: "Provide a stream" }));
    await waitFor(() => expect(preview).toHaveAttribute("data-status", "active"));
    const stream = opened.at(-1);
    await waitFor(() => expect(video?.srcObject).toBe(stream));
    await userEvent.click(canvas.getByRole("button", { name: "Hide preview" }));
    await expect(preview).toHaveAttribute("data-status", "idle");
    await waitFor(() => expect(video?.srcObject).toBeNull());
    await expect(args.onStreamChange).toHaveBeenLastCalledWith(null);
    await expect(stream?.getVideoTracks()[0]?.readyState).toBe("live");
    await userEvent.click(canvas.getByRole("button", { name: "Show preview" }));
    await waitFor(() => expect(video?.srcObject).toBe(stream));
    await userEvent.click(canvas.getByRole("button", { name: "Remove preview" }));
    await expect(preview).not.toBeInTheDocument();
    await waitFor(() => expect(video?.srcObject).toBeNull());
    await expect(stream?.getVideoTracks()[0]?.readyState).toBe("live");
  },
};

/** Phone: a portrait viewfinder. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole("region", { name: "Camera preview" });
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
  },
};
