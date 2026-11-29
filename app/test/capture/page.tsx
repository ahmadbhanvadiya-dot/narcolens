"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Circle,
  ImageUp,
  Loader2,
  MapPin,
  RotateCcw,
  Sun,
  Crosshair,
  Focus,
} from "lucide-react";

import WorkflowSteps from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataField,
  Notice,
  PageHeader,
  Panel,
  buttonClass,
  cx,
} from "@/app/components/ui";

type TestMetadata = {
  caseId: string;
  testKit: string;
  reagent: string;
  profileId: string;
  profileVersion: string;
  operatorId: string;
  startedAt: string;
};

type TestLocation = {
  latitude: number;
  longitude: number;
  timestamp: string;
};

export default function CapturePage() {
  const router = useRouter();

  const videoRef =
    useRef<HTMLVideoElement | null>(null);

  const canvasRef =
    useRef<HTMLCanvasElement | null>(null);

  const streamRef =
    useRef<MediaStream | null>(null);

  const [metadata, setMetadata] =
    useState<TestMetadata | null>(null);

  const [image, setImage] =
    useState<string | null>(null);

  const [location, setLocation] =
    useState<TestLocation | null>(null);

  const [cameraReady, setCameraReady] =
    useState(false);

  const [cameraError, setCameraError] =
    useState("");

  const [locationError, setLocationError] =
    useState("");

  const [loadingLocation, setLoadingLocation] =
    useState(false);

  /*
   * ----------------------------------------------------
   * Load active test metadata
   * ----------------------------------------------------
   */

  useEffect(() => {
    const savedMetadata =
      sessionStorage.getItem(
        "narcolens_test_metadata"
      );

    if (!savedMetadata) {
      router.replace("/test");
      return;
    }

    try {
      const parsed =
        JSON.parse(savedMetadata);

      setMetadata(parsed);
    } catch (error) {
      console.error(
        "Unable to read test metadata:",
        error
      );

      router.replace("/test");
    }
  }, [router]);

  /*
   * ----------------------------------------------------
   * Start camera
   * ----------------------------------------------------
   */

  useEffect(() => {
    if (!metadata) {
      return;
    }

    startCamera();

    return () => {
      stopCamera();
    };
  }, [metadata]);

  async function startCamera() {
    try {
      setCameraError("");

      if (
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraError(
          "Camera access is not supported by this browser."
        );

        return;
      }

      const stream =
        await navigator.mediaDevices.getUserMedia(
          {
            video: {
              facingMode: {
                ideal: "environment",
              },

              width: {
                ideal: 1920,
              },

              height: {
                ideal: 1080,
              },
            },

            audio: false,
          }
        );

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject =
          stream;

        await videoRef.current.play();

        setCameraReady(true);
      }
    } catch (error) {
      console.error(
        "Camera error:",
        error
      );

      setCameraError(
        "Unable to access the camera. Please allow camera permission or upload an image from your files."
      );

      setCameraReady(false);
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) =>
          track.stop()
        );

      streamRef.current = null;
    }
  }

  /*
   * ----------------------------------------------------
   * Capture image
   * ----------------------------------------------------
   */

  function captureImage() {
    const video =
      videoRef.current;

    const canvas =
      canvasRef.current;

    if (!video || !canvas) {
      return;
    }

    if (
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      setCameraError(
        "Camera image is not ready yet. Please try again."
      );

      return;
    }

    canvas.width =
      video.videoWidth;

    canvas.height =
      video.videoHeight;

    const context =
      canvas.getContext("2d");

    if (!context) {
      return;
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const capturedImage =
      canvas.toDataURL(
        "image/jpeg",
        0.92
      );

    setImage(capturedImage);

    sessionStorage.setItem(
      "narcolens_captured_image",
      capturedImage
    );
  }

  /*
   * ----------------------------------------------------
   * Upload image from files
   * ----------------------------------------------------
   */

  function handleFileUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    if (
      ![
        "image/jpeg",
        "image/png",
        "image/webp",
      ].includes(file.type)
    ) {
      setCameraError(
        "Please select a JPEG, PNG, or WebP image."
      );

      return;
    }

    const reader =
      new FileReader();

    reader.onload = () => {
      const result =
        reader.result;

      if (
        typeof result !== "string"
      ) {
        return;
      }

      setImage(result);

      sessionStorage.setItem(
        "narcolens_captured_image",
        result
      );

      setCameraError("");
    };

    reader.readAsDataURL(file);
  }

  /*
   * ----------------------------------------------------
   * GPS
   * ----------------------------------------------------
   */

  function getLocation() {
    setLocationError(
      ""
    );

    if (
      !navigator.geolocation
    ) {
      setLocationError(
        "Geolocation is not supported by this browser."
      );

      return;
    }

    setLoadingLocation(
      true
    );

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const savedLocation: TestLocation =
          {
            latitude:
              position.coords.latitude,

            longitude:
              position.coords.longitude,

            timestamp:
              new Date().toISOString(),
          };

        setLocation(
          savedLocation
        );

        sessionStorage.setItem(
          "narcolens_test_location",
          JSON.stringify(
            savedLocation
          )
        );

        setLoadingLocation(
          false
        );

        setLocationError(
          ""
        );
      },

      (error) => {
        console.error(
          "Location error:",
          error
        );

        let message =
          "Unable to capture device location.";

        if (
          error.code ===
          error.PERMISSION_DENIED
        ) {
          message =
            "Location permission was denied. Please allow location access to continue.";
        }

        if (
          error.code ===
          error.POSITION_UNAVAILABLE
        ) {
          message =
            "The device location is currently unavailable.";
        }

        if (
          error.code ===
          error.TIMEOUT
        ) {
          message =
            "Location request timed out. Please try again.";
        }

        setLocationError(
          message
        );

        setLoadingLocation(
          false
        );
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }

  /*
   * ----------------------------------------------------
   * Continue to analysis
   * ----------------------------------------------------
   */

  function continueToAnalysis() {
    if (!image) {
      setCameraError(
        "Capture or upload a test image before continuing."
      );

      return;
    }

    if (!location) {
      setLocationError(
        "Test location is required before continuing."
      );

      return;
    }

    if (!metadata) {
      setCameraError(
        "Test metadata is missing. Please restart the test."
      );

      return;
    }

    /*
     * Make sure the latest values are persisted.
     */
    sessionStorage.setItem(
      "narcolens_test_metadata",
      JSON.stringify(metadata)
    );

    sessionStorage.setItem(
      "narcolens_captured_image",
      image
    );

    sessionStorage.setItem(
      "narcolens_test_location",
      JSON.stringify(location)
    );

    router.push(
      "/test/analysis"
    );
  }

  /*
   * ----------------------------------------------------
   * Retake
   * ----------------------------------------------------
   */

  function retakeImage() {
    setImage(null);

    sessionStorage.removeItem(
      "narcolens_captured_image"
    );

    if (
      !streamRef.current
    ) {
      startCamera();
    }
  }

  /*
   * ----------------------------------------------------
   * UI
   * ----------------------------------------------------
   */

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 2 of 4"
        title="Capture test image"
        description="Photograph the field-test result together with the reference colour card, then attach the device location."
      />

      <WorkflowSteps current={2} />

      {/* Active test */}
      {metadata && (
        <Panel bodyClassName="px-5 py-4">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <DataField label="Case ID" value={metadata.caseId} mono />
            <DataField label="Reagent" value={metadata.reagent} />
            <DataField
              label="Profile"
              value={`${metadata.profileId} v${metadata.profileVersion}`}
              mono
            />
            <DataField label="Operator" value={metadata.operatorId} mono />
          </dl>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Camera */}
        <Panel
          className="lg:col-span-8"
          title="Camera capture"
          description="Keep the reference card and test result inside the guides."
          actions={
            <span
              className={cx(
                "inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium",
                image
                  ? "border-primary-line bg-primary-soft text-primary"
                  : cameraReady
                    ? "border-success-line bg-success-soft text-success"
                    : "border-line bg-surface-2 text-muted"
              )}
            >
              <span
                className={cx(
                  "h-1.5 w-1.5 rounded-full",
                  image ? "bg-primary" : cameraReady ? "bg-[#12B76A]" : "bg-subtle"
                )}
              />
              {image ? "Image captured" : cameraReady ? "Camera live" : "Camera offline"}
            </span>
          }
          bodyClassName="p-4 sm:p-5"
        >
          {/* Viewfinder */}
          <div className="relative overflow-hidden rounded-md bg-navy-950 ring-1 ring-navy-800">
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt="Captured field test"
                className="block aspect-video w-full animate-fade-in object-contain"
              />
            )}

            {/* Kept mounted so the live stream survives a retake */}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={cx(
                "aspect-video w-full object-cover",
                image ? "hidden" : "block"
              )}
            />

            {/* Waiting for camera */}
            {!image && !cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-[#7D8CA3]">
                <Camera size={26} strokeWidth={1.5} />
                <p className="text-xs">
                  {cameraError ? "Camera unavailable" : "Starting camera…"}
                </p>
              </div>
            )}

            {/* Capture guides */}
            {!image && (
              <div className="pointer-events-none absolute inset-0">
                <Guide className="left-[18%] right-[18%] top-[12%] h-[30%]" label="Reference card" />
                <Guide className="bottom-[12%] left-[18%] right-[18%] h-[32%]" label="Test result" />
              </div>
            )}

            {image && (
              <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded bg-navy-950/75 px-2 py-1 text-[10px] font-medium text-white backdrop-blur">
                <CheckCircle2 size={11} className="text-[#12B76A]" />
                Captured frame
              </span>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />

          {cameraError && (
            <Alert tone="warning" className="mt-4">
              {cameraError}
            </Alert>
          )}

          {/* Controls */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            {!image ? (
              <>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={captureImage}
                  disabled={!cameraReady}
                  className="flex-1"
                >
                  <Camera size={16} />
                  Capture image
                </Button>

                <label className={buttonClass({ size: "lg", className: "cursor-pointer" })}>
                  <ImageUp size={16} />
                  Upload from files
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleFileUpload}
                  />
                </label>
              </>
            ) : (
              <>
                <Button size="lg" onClick={retakeImage} className="flex-1">
                  <RotateCcw size={15} />
                  Retake image
                </Button>

                <label className={buttonClass({ size: "lg", className: "flex-1 cursor-pointer" })}>
                  <ImageUp size={16} />
                  Upload different image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleFileUpload}
                  />
                </label>
              </>
            )}
          </div>
        </Panel>

        {/* Readiness */}
        <div className="space-y-4 lg:col-span-4">
          <Panel
            title="Test readiness"
            description="Image and location are required before analysis."
            bodyClassName="divide-y divide-line"
          >
            <ReadinessItem
              ready={Boolean(image)}
              title="Test image"
              detail={image ? "Captured and stored for this session" : "Capture or upload an image"}
            />

            <div className="p-4">
              <div className="flex items-start gap-3">
                <ReadinessIcon ready={Boolean(location)} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">Device location</p>
                  <p className="mt-0.5 text-xs text-muted">
                    GPS coordinates are attached to the digital record.
                  </p>

                  {location && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded bg-surface-2 px-2 py-1 font-mono text-[11px] text-ink-2">
                      <MapPin size={11} className="text-subtle" />
                      {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                    </p>
                  )}

                  <Button
                    size="sm"
                    onClick={getLocation}
                    disabled={loadingLocation}
                    className="mt-3 w-full"
                  >
                    {loadingLocation ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Crosshair size={13} />
                    )}
                    {loadingLocation
                      ? "Getting location…"
                      : location
                        ? "Refresh location"
                        : "Get device location"}
                  </Button>

                  {locationError && (
                    <p role="alert" className="mt-2 text-[11px] leading-4 text-danger">
                      {locationError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <ReadinessItem
              ready={Boolean(metadata)}
              title="Analysis profile"
              detail={metadata ? `${metadata.profileId} v${metadata.profileVersion}` : "Loading profile"}
            />

            <div className="p-4">
              <Button
                variant="primary"
                size="lg"
                onClick={continueToAnalysis}
                disabled={!image || !location || !metadata}
                className="w-full"
              >
                Continue to analysis
                <ArrowRight size={15} />
              </Button>
            </div>
          </Panel>

          <Panel title="Capture guidance" bodyClassName="px-5 py-3">
            <dl className="divide-y divide-line">
              <Guidance icon={Focus} text="Reference card visible in the upper guide area." />
              <Guidance icon={Focus} text="Test result visible in the lower guide area." />
              <Guidance icon={Sun} text="Avoid glare, heavy shadows and motion blur." />
            </dl>
          </Panel>
        </div>
      </div>

      <Notice title="Presumptive analysis.">
        NarcoLens is a digital documentation and analysis prototype.
        Image-based results do not replace confirmatory laboratory testing.
      </Notice>
    </div>
  );
}

/*
 * ------------------------------------------------------
 * Small UI components
 * ------------------------------------------------------
 */

function Guide({ className, label }: { className: string; label: string }) {
  return (
    <div className={cx("absolute rounded-sm border border-white/55", className)}>
      {/* Corner brackets */}
      <span className="absolute -left-px -top-px h-4 w-4 border-l-2 border-t-2 border-white" />
      <span className="absolute -right-px -top-px h-4 w-4 border-r-2 border-t-2 border-white" />
      <span className="absolute -bottom-px -left-px h-4 w-4 border-b-2 border-l-2 border-white" />
      <span className="absolute -bottom-px -right-px h-4 w-4 border-b-2 border-r-2 border-white" />
      <span className="absolute left-2 top-2 rounded-sm bg-navy-950/70 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-white">
        {label}
      </span>
    </div>
  );
}

function ReadinessIcon({ ready }: { ready: boolean }) {
  return ready ? (
    <CheckCircle2 size={18} className="mt-px shrink-0 animate-pop-in text-success" />
  ) : (
    <Circle size={18} className="mt-px shrink-0 text-line-strong" />
  );
}

function ReadinessItem({
  ready,
  title,
  detail,
}: {
  ready: boolean;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 p-4">
      <ReadinessIcon ready={ready} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-ink">{title}</p>
          <span
            className={cx(
              "text-[11px] font-medium",
              ready ? "text-success" : "text-warning"
            )}
          >
            {ready ? "Ready" : "Required"}
          </span>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted">{detail}</p>
      </div>
    </div>
  );
}

function Guidance({ icon: Icon, text }: { icon: typeof Sun; text: string }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <Icon size={14} className="mt-0.5 shrink-0 text-subtle" />
      <dd className="text-xs leading-5 text-ink-2">{text}</dd>
    </div>
  );
}
