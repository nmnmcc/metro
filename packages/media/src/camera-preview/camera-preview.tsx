import { Button, IconButton, Text } from "@nmnmcc/metro-controls";
import { Icon, classes, useControllableState, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, Ref } from "react";

import { useStableValue } from "../internal/hooks.js";
import { nextDevice, shouldMirror, statusForError, videoConstraints } from "./status.js";
import type { CameraPreviewStatus } from "./status.js";

/** Text for the preview's messages; pass translations through `labels`. */
export interface CameraPreviewLabels {
  preview: string;
  switchCamera: string;
  retry: string;
  requestingTitle: string;
  requestingMessage: string;
  deniedTitle: string;
  deniedMessage: string;
  unavailableTitle: string;
  unavailableMessage: string;
  busyTitle: string;
  busyMessage: string;
  insecureTitle: string;
  insecureMessage: string;
  errorTitle: string;
  errorMessage: string;
}

const defaultLabels: CameraPreviewLabels = {
  preview: "Camera preview",
  switchCamera: "Change camera",
  retry: "Try again",
  requestingTitle: "Starting the camera",
  requestingMessage: "If your browser asks to use the camera, choose Allow.",
  deniedTitle: "Camera access is off",
  deniedMessage: "To use the camera, allow camera access in your browser's settings for this site, then try again.",
  unavailableTitle: "No camera found",
  unavailableMessage: "Connect a camera, or check that it's turned on.",
  busyTitle: "The camera is in use",
  busyMessage: "Close other apps or tabs that use the camera, then try again.",
  insecureTitle: "The camera needs a secure connection",
  insecureMessage: "Open this page over HTTPS to use the camera.",
  errorTitle: "The camera couldn't start",
  errorMessage: "Something went wrong while starting the camera.",
};

/** Options for `CameraPreviewHandle.capturePhoto`. */
export interface CapturePhotoOptions {
  /** Image type when the frame is encoded from the preview (no full-resolution photo capture). The default is PNG. */
  type?: string;
  /** Encoder quality 0–1 for lossy types. */
  quality?: number;
}

/** Imperative camera methods. */
export interface CameraPreviewHandle {
  /** The `<video>` element that shows the preview. */
  readonly element: HTMLVideoElement | null;
  /** The stream being previewed. */
  readonly stream: MediaStream | null;
  /**
   * Takes a still photo: a full-resolution photo through `ImageCapture.takePhoto()` where the camera supports it,
   * otherwise the current frame encoded through a canvas. Photos are never mirrored.
   */
  capturePhoto(options?: CapturePhotoOptions): Promise<Blob>;
}

/** How the picture fills the element (CSS `object-fit`). */
export type CameraFit = "contain" | "cover" | "fill" | "none";

export interface CameraPreviewProps extends Omit<ComponentPropsWithRef<"section">, "ref" | "children" | "onError"> {
  /** A stream to show instead of opening a camera. The preview does not stop tracks it did not open. */
  stream?: MediaStream | null;
  /** Show the camera. Turning it off stops internally opened tracks and removes supplied streams. `true` by default. */
  active?: boolean;
  /** Camera to open (`MediaDeviceInfo.deviceId`). Without one, `facingMode` chooses. */
  deviceId?: string;
  defaultDeviceId?: string;
  onDeviceIdChange?: (deviceId: string) => void;
  /** Preferred camera direction when no device is chosen. The default is `user` (front). */
  facingMode?: "user" | "environment";
  /** Extra video constraints (resolution, frame rate). */
  constraints?: MediaTrackConstraints;
  /** Also open the microphone (for recording the stream). `false` by default. */
  audio?: boolean;
  /** Mirror the picture. `auto` mirrors front-facing cameras, like a mirror. */
  mirrored?: boolean | "auto";
  /** How the picture fills the element. The default is `contain`. */
  fit?: CameraFit;
  /** Offer a "Change camera" button when more than one camera is connected. `true` by default. */
  deviceSwitcher?: boolean;
  /** Accessible name. The default is `labels.preview`. */
  label?: string;
  labels?: Partial<CameraPreviewLabels>;
  /** Methods the app can call (`capturePhoto`) and the underlying elements. */
  ref?: Ref<CameraPreviewHandle>;
  onStatusChange?: (status: CameraPreviewStatus) => void;
  /** The opened stream, or `null` when it stops. */
  onStreamChange?: (stream: MediaStream | null) => void;
  /** The connected cameras (labels appear once access is granted). */
  onDevicesChange?: (devices: MediaDeviceInfo[]) => void;
  onError?: (error: unknown) => void;
}

function encodeFrame(video: HTMLVideoElement, { type = "image/png", quality }: CapturePhotoOptions): Promise<Blob> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height)
    return Promise.reject(new DOMException("The camera has no frame to capture yet.", "InvalidStateError"));
  const canvas = video.ownerDocument.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context)
    return Promise.reject(new DOMException("A canvas is not available to encode the photo.", "NotSupportedError"));
  context.drawImage(video, 0, 0, width, height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new DOMException("The photo could not be encoded.", "EncodingError"));
      },
      type,
      quality,
    );
  });
}

async function cameraPermission(): Promise<PermissionStatus | null> {
  try {
    if (!("permissions" in navigator)) return null;
    return await navigator.permissions.query({ name: "camera" });
  } catch {
    return null;
  }
}

/** Browsers leave out `navigator.mediaDevices` on pages that are not secure contexts. */
function cameraDevices(): MediaDevices | undefined {
  return "mediaDevices" in navigator ? navigator.mediaDevices : undefined;
}

/**
 * Show live video with `getUserMedia`. Mirror front cameras and let users switch cameras. Use Metro text to show
 * when access is pending, access was blocked, or there is no camera. Give users a way to try again. Stop the
 * camera when the view unmounts or switches cameras. `ref.capturePhoto()` takes a still photo as a Blob.
 */
export function CameraPreview({
  stream: externalStream,
  active = true,
  deviceId: deviceIdProp,
  defaultDeviceId,
  onDeviceIdChange,
  facingMode = "user",
  constraints,
  audio = false,
  mirrored = "auto",
  fit = "contain",
  deviceSwitcher = true,
  label,
  labels: labelOverrides,
  ref,
  onStatusChange,
  onStreamChange,
  onDevicesChange,
  onError,
  className,
  ...props
}: CameraPreviewProps): ReactElement {
  const labels: CameraPreviewLabels = { ...defaultLabels, ...labelOverrides };
  const platform = useMetroPlatform();
  const rootRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatusState] = useState<CameraPreviewStatus>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [reportedFacing, setReportedFacing] = useState<string>();
  const [deviceId, setDeviceId] = useControllableState<string | undefined>({
    value: deviceIdProp,
    defaultValue: defaultDeviceId,
    onChange: (next) => {
      if (next !== undefined) onDeviceIdChange?.(next);
    },
  });

  const statusRef = useRef<CameraPreviewStatus>("idle");
  const setStatus = useEvent((next: CameraPreviewStatus) => {
    if (statusRef.current === next) return;
    statusRef.current = next;
    setStatusState(next);
    onStatusChange?.(next);
  });
  const publishStream = useEvent((next: MediaStream | null) => {
    if (streamRef.current === next) return;
    streamRef.current = next;
    setStream(next);
    onStreamChange?.(next);
    const settings = next?.getVideoTracks()[0]?.getSettings();
    setReportedFacing(settings?.facingMode);
  });

  const deviceRefresh = useRef(0);
  const refreshDevices = useEvent(async (media: MediaDevices) => {
    const current = ++deviceRefresh.current;
    try {
      const list = (await media.enumerateDevices()).filter((device) => device.kind === "videoinput");
      if (current !== deviceRefresh.current) return;
      setDevices(list);
      onDevicesChange?.(list);
    } catch {
      // Enumeration can fail while the document is hidden; the next devicechange tries again.
    }
  });

  const stableConstraints = useStableValue(constraints);
  const reportError = useEvent((error: unknown) => onError?.(error));
  // A new request object (including a new attempt after "Try again") opens the camera again.
  const request = useMemo(
    () => ({ video: videoConstraints(deviceId, facingMode, stableConstraints), audio, attempt }),
    [deviceId, facingMode, stableConstraints, audio, attempt],
  );
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!active || externalStream === null) {
      publishStream(null);
      setStatus("idle");
      return;
    }

    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    let trackListeners: AbortController | undefined;
    let opened: MediaStream | null = null;
    let displayed: MediaStream | null = null;
    let permission: PermissionStatus | null = null;
    let permissionRevoked = false;

    const release = (): void => {
      trackListeners?.abort();
      if (displayed && video.srcObject === displayed) video.srcObject = null;
      displayed = null;
      for (const track of opened?.getTracks() ?? []) track.stop();
      opened = null;
    };
    const dispose = (): void => {
      lifecycle.abort();
      release();
    };
    const stopPreview = (next: CameraPreviewStatus): void => {
      release();
      publishStream(null);
      setStatus(next);
    };
    const show = async (next: MediaStream): Promise<void> => {
      const tracks = next.getVideoTracks();
      const checkVideo = (): boolean => {
        if (next.getVideoTracks().some((track) => track.readyState === "live")) return true;
        stopPreview(permission?.state === "denied" ? "denied" : "unavailable");
        return false;
      };
      if (!checkVideo()) return;
      trackListeners = new AbortController();
      const onEnded = (): void => {
        checkVideo();
      };
      for (const track of tracks) track.addEventListener("ended", onEnded, { signal: trackListeners.signal });
      displayed = next;
      video.srcObject = next;
      publishStream(next);
      try {
        await video.play();
      } catch (error) {
        if (signal.aborted || displayed !== next) return;
        stopPreview("error");
        reportError(error);
        return;
      }
      if (!signal.aborted && displayed === next) setStatus("active");
    };

    if (externalStream) {
      void show(externalStream);
      return dispose;
    }

    publishStream(null);
    const media = cameraDevices();
    if (!media) {
      setStatus(window.isSecureContext ? "unavailable" : "insecure");
      return;
    }
    setStatus("requesting");
    const requestCamera = async (): Promise<void> => {
      let next: MediaStream;
      try {
        next = await media.getUserMedia({ video: request.video, audio: request.audio });
      } catch (error) {
        if (signal.aborted) return;
        if (!permissionRevoked) setStatus(statusForError(error));
        reportError(error);
        void refreshDevices(media);
        return;
      }
      if (signal.aborted || permissionRevoked) {
        for (const track of next.getTracks()) track.stop();
        return;
      }
      opened = next;
      void show(next);
      void refreshDevices(media);
    };

    const watchPermission = async (): Promise<void> => {
      const result = await cameraPermission();
      if (signal.aborted || !result) return;
      permission = result;
      permission.addEventListener(
        "change",
        () => {
          if (result.state === "denied") {
            permissionRevoked = true;
            stopPreview("denied");
          } else if (result.state === "granted" && statusRef.current === "denied") {
            setAttempt((value) => value + 1);
          }
        },
        { signal },
      );
    };
    void requestCamera();
    void watchPermission();
    return dispose;
  }, [externalStream, active, request, publishStream, refreshDevices, reportError, setStatus]);

  // Follow camera hot-plugging.
  useEffect(() => {
    const media = cameraDevices();
    if (!media) return;
    const onChange = (): void => {
      void refreshDevices(media);
    };
    media.addEventListener("devicechange", onChange);
    void refreshDevices(media);
    return () => {
      deviceRefresh.current += 1;
      media.removeEventListener("devicechange", onChange);
    };
  }, [refreshDevices]);

  useImperativeHandle(
    ref,
    () => ({
      get element() {
        return videoRef.current;
      },
      get stream() {
        return streamRef.current;
      },
      async capturePhoto(options: CapturePhotoOptions = {}): Promise<Blob> {
        const video = videoRef.current;
        const source = streamRef.current;
        const track = source?.getVideoTracks().find((candidate) => candidate.readyState === "live");
        if (!video || !track || video.srcObject !== source) {
          throw new DOMException("The camera is not running.", "InvalidStateError");
        }
        if ("ImageCapture" in globalThis && options.type === undefined) {
          try {
            return await new ImageCapture(track).takePhoto();
          } catch {
            // Cameras without photo support (and synthetic streams) fall back to the preview frame.
          }
        }
        if (
          videoRef.current !== video ||
          streamRef.current !== source ||
          video.srcObject !== source ||
          video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
        ) {
          throw new DOMException("The camera has no frame to capture yet.", "InvalidStateError");
        }
        return encodeFrame(video, options);
      },
    }),
    [],
  );

  const mirror = shouldMirror(mirrored, reportedFacing, facingMode);
  const message =
    status === "requesting"
      ? { title: labels.requestingTitle, text: labels.requestingMessage, retry: false, alert: false }
      : status === "denied"
        ? { title: labels.deniedTitle, text: labels.deniedMessage, retry: true, alert: true }
        : status === "unavailable"
          ? { title: labels.unavailableTitle, text: labels.unavailableMessage, retry: true, alert: true }
          : status === "busy"
            ? { title: labels.busyTitle, text: labels.busyMessage, retry: true, alert: true }
            : status === "insecure"
              ? { title: labels.insecureTitle, text: labels.insecureMessage, retry: false, alert: true }
              : status === "error"
                ? { title: labels.errorTitle, text: labels.errorMessage, retry: true, alert: true }
                : null;
  const availableDevices = devices.filter((device) => device.deviceId);
  const canSwitch = deviceSwitcher && externalStream === undefined && active && availableDevices.length > 1;
  const currentDevice = deviceId ?? stream?.getVideoTracks()[0]?.getSettings().deviceId;

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={label ?? props["aria-label"] ?? labels.preview}
      tabIndex={props.tabIndex ?? -1}
      className={classes("metro-camera-preview", `metro-camera-preview--${platform}`, className)}
      data-status={status}
      data-mirrored={mirror ? "" : undefined}
    >
      <video
        ref={videoRef}
        className="metro-camera-preview-video"
        autoPlay
        muted
        playsInline
        disablePictureInPicture
        aria-hidden="true"
        style={{ objectFit: fit }}
        hidden={status !== "active"}
      />
      {message && (
        <div className="metro-camera-preview-message" role={message.alert ? "alert" : "status"}>
          <Icon name={status === "requesting" ? "camera" : status === "insecure" ? "lock" : "warning"} />
          <Text as="p" textStyle="subtitle">
            {message.title}
          </Text>
          <Text as="p" textStyle="body" muted>
            {message.text}
          </Text>
          {message.retry && externalStream === undefined && (
            <Button
              onClick={(event) => {
                if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
                  rootRef.current?.focus({ preventScroll: true });
                }
                setAttempt((value) => value + 1);
              }}
            >
              {labels.retry}
            </Button>
          )}
        </div>
      )}
      {canSwitch && (
        <IconButton
          className="metro-camera-preview-switch"
          icon="sync"
          label={labels.switchCamera}
          onClick={() => {
            const next = nextDevice(availableDevices, currentDevice);
            if (next) setDeviceId(next);
          }}
        />
      )}
    </section>
  );
}
