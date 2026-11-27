import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@nmnmcc/metro-controls";
import { canvasStream } from "../internal/story-media.js";
import { CameraPreview } from "./camera-preview.js";
import type { CameraPreviewHandle, CameraPreviewProps } from "./camera-preview.js";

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

/** Event listener stand-in for the fakes; they never fire events. */
function noop(): void {
  // Fake devices never change.
}

function installCameras(
  options: { list?: FakeCamera[]; fail?: string; permission?: PermissionState } = {},
): () => void {
  const list = options.list ?? cameras;
  const getUserMedia = (constraints: MediaStreamConstraints): Promise<MediaStream> => {
    if (options.fail) return Promise.reject(new DOMException("Camera unavailable in this story.", options.fail));
    const video = typeof constraints.video === "object" ? constraints.video : {};
    const wanted = typeof video.deviceId === "object" && !Array.isArray(video.deviceId) ? video.deviceId.exact : "";
    const camera = list.find((item) => item.deviceId === wanted) ?? list[0];
    if (!camera) return Promise.reject(new DOMException("No camera is available.", "NotFoundError"));
    const stream = canvasStream(camera.label, { hue: camera.hue, width: 320, height: 240 });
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
  const fake = {
    getUserMedia,
    enumerateDevices: (): Promise<MediaDeviceInfo[]> => Promise.resolve(devices),
    addEventListener: noop,
    removeEventListener: noop,
  };
  const permission = {
    state: options.permission ?? "granted",
    addEventListener: noop,
    removeEventListener: noop,
  };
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

const meta = {
  title: "Media/CameraPreview",
  component: CameraPreview,
  args: { onStatusChange: fn(), onDeviceIdChange: fn(), onStreamChange: fn(), onError: fn() },
  parameters: { layout: "padded" },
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
    await userEvent.click(await canvas.findByRole("button", { name: "Change camera" }));
    await expect(args.onDeviceIdChange).toHaveBeenLastCalledWith("back");
    await waitFor(() => expect(opened.length).toBe(2));
    await expect(first?.getVideoTracks()[0]?.readyState).toBe("ended");
    await waitFor(() => expect(region).toHaveAttribute("data-status", "active"));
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
    await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(args.onStatusChange).toHaveBeenCalledTimes(4));
    await expect(args.onStatusChange).toHaveBeenLastCalledWith("unavailable");
  },
};

/** Another app holds the camera. */
export const Busy: Story = {
  beforeEach: () => installCameras({ fail: "NotReadableError" }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("alert")).toHaveTextContent("The camera is in use");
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
  const [photo, setPhoto] = useState<string>("");
  const capture = async (): Promise<void> => {
    const blob = await camera.current?.capturePhoto();
    if (blob) setPhoto(`${blob.type} ${blob.size > 0 ? "captured" : "empty"}`);
  };
  return (
    <div style={{ display: "grid", gap: "0.625rem" }}>
      <CameraPreview {...props} ref={camera} active={active} />
      <div style={{ display: "flex", gap: "0.625rem" }}>
        <Button
          variant="accent"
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
