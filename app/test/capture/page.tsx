"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Circle,
  Crosshair,
  Focus,
  ImageUp,
  Loader2,
  RotateCcw,
  Sun,
} from "lucide-react";

import WorkflowSteps, { CaseContextBar } from "@/app/components/WorkflowSteps";
import {
  Button,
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

  const requirements = [
    { label: "Test image", done: Boolean(image) },
    { label: "Device location", done: Boolean(location) },
    { label: "Analysis profile", done: Boolean(metadata) },
  ];
  const completeCount = requirements.filter((r) => r.done).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Capture test image"
        description="Photograph the reaction beside the reference colour card, then attach the device location."
      />

      <WorkflowSteps current={2} />

      {metadata && (
        <CaseContextBar
          fields={[
            { label: "Case reference", value: metadata.caseId, mono: true },
            { label: "Method", value: metadata.reagent },
            { label: "Profile", value: `${metadata.profileId} v${metadata.profileVersion}`, mono: true },
            { label: "Operator", value: metadata.operatorId, mono: true },
          ]}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Viewfinder console */}
        <section
          aria-label="Camera capture"
          className="min-w-0 overflow-hidden rounded-md bg-navy-900 shadow-raised lg:col-span-8"
        >
          <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-white">Camera capture</h2>
              <p className="text-[13px] text-navy-300">
                Keep the reference card and the test result inside the guides.
              </p>
            </div>

            <span
              className={cx(
                "inline-flex h-7 items-center gap-2 rounded-[4px] px-2.5 text-[13px] font-semibold transition-colors",
                image
                  ? "bg-primary/20 text-[#B9CBF5]"
                  : cameraReady
                    ? "bg-success-mark/20 text-[#9FD9B9]"
                    : "bg-white/10 text-navy-300"
              )}
            >
              <span
                className={cx(
                  "h-2 w-2 rounded-full",
                  image ? "bg-[#7EA2F0]" : cameraReady ? "bg-[#5BC28A]" : "bg-navy-300"
                )}
              />
              {image ? "Frame captured" : cameraReady ? "Camera live" : "Camera offline"}
            </span>
          </header>

          <div className="relative mx-5 overflow-hidden rounded-[4px] bg-navy-950 ring-1 ring-white/10">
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
              className={cx("aspect-video w-full object-cover", image ? "hidden" : "block")}
            />

            {!image && !cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-navy-300">
                <Camera size={28} strokeWidth={1.5} />
                <p className="text-[13px]">
                  {cameraError ? "Camera unavailable. Upload an image instead." : "Starting camera…"}
                </p>
              </div>
            )}

            {!image && (
              <div className="pointer-events-none absolute inset-0">
                <Guide className="left-[16%] right-[16%] top-[10%] h-[32%]" label="Reference card" />
                <Guide className="bottom-[10%] left-[16%] right-[16%] h-[34%]" label="Test result" />
              </div>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />

          {/* Controls */}
          <div className="flex flex-col gap-2.5 px-5 py-4 sm:flex-row sm:items-center">
            {!image ? (
              <>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={captureImage}
                  disabled={!cameraReady}
                  className="sm:min-w-[200px]"
                >
                  <Camera size={17} />
                  Capture image
                </Button>
                <UploadButton label="Upload from files" onChange={handleFileUpload} />
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={retakeImage}
                  className={buttonClass({
                    size: "lg",
                    className: "border-white/20 bg-white/5 text-white hover:border-white/40 hover:bg-white/10",
                  })}
                >
                  <RotateCcw size={16} />
                  Retake image
                </button>
                <UploadButton label="Upload different image" onChange={handleFileUpload} />
              </>
            )}
          </div>

          {cameraError && (
            <p role="alert" className="flex items-start gap-2 border-t border-white/10 px-5 py-3 text-[13px] text-[#F3C77A]">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {cameraError}
            </p>
          )}
        </section>

        {/* Requirements */}
        <aside className="space-y-5 lg:col-span-4">
          <Panel title="Requirements" bodyClassName="">
            <div className="px-5 pt-4">
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="text-muted">Ready for analysis</span>
                <span className="font-bold tabular text-ink">
                  {completeCount} of {requirements.length}
                </span>
              </div>
              <span className="mt-2 flex gap-1">
                {requirements.map((item) => (
                  <span
                    key={item.label}
                    className={cx(
                      "h-1.5 flex-1 rounded-full transition-colors duration-300",
                      item.done ? "bg-success-mark" : "bg-surface-3"
                    )}
                  />
                ))}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-line-soft border-t border-line-soft">
              <Requirement
                done={Boolean(image)}
                title="Test image"
                detail={image ? "Captured for this session" : "Capture or upload an image"}
              />

              <li className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <RequirementIcon done={Boolean(location)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">Device location</p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      GPS coordinates are attached to the record.
                    </p>

                    {location && (
                      <p className="mt-2 font-mono text-[13px] text-ink-2">
                        {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                      </p>
                    )}

                    <Button
                      size="sm"
                      onClick={getLocation}
                      disabled={loadingLocation}
                      className="mt-3"
                    >
                      {loadingLocation ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Crosshair size={14} />
                      )}
                      {loadingLocation
                        ? "Getting location…"
                        : location
                          ? "Refresh location"
                          : "Get device location"}
                    </Button>

                    {locationError && (
                      <p role="alert" className="mt-2 text-[13px] leading-5 text-danger">
                        {locationError}
                      </p>
                    )}
                  </div>
                </div>
              </li>

              <Requirement
                done={Boolean(metadata)}
                title="Analysis profile"
                detail={metadata ? `${metadata.profileId} v${metadata.profileVersion}` : "Loading profile"}
                mono={Boolean(metadata)}
              />
            </ul>

            <div className="border-t border-line bg-surface-2 p-4">
              <Button
                variant="primary"
                size="lg"
                onClick={continueToAnalysis}
                disabled={!image || !location || !metadata}
                className="w-full"
              >
                Continue to analysis
                <ArrowRight size={16} />
              </Button>
            </div>
          </Panel>

          <div className="px-1">
            <p className="text-[15px] font-semibold text-ink">Capture guidance</p>
            <ul className="mt-2.5 space-y-2 text-[13px] leading-5 text-ink-2">
              <Guidance icon={Focus} text="Reference card fully visible in the upper guide." />
              <Guidance icon={Focus} text="Test result fully visible in the lower guide." />
              <Guidance icon={Sun} text="Avoid glare, heavy shadows and motion blur." />
            </ul>
          </div>
        </aside>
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

function UploadButton({
  label,
  onChange,
}: {
  label: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label
      className={buttonClass({
        size: "lg",
        className:
          "cursor-pointer border-white/20 bg-white/5 text-white hover:border-white/40 hover:bg-white/10 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-white",
      })}
    >
      <ImageUp size={17} />
      {label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={onChange}
      />
    </label>
  );
}

function Guide({ className, label }: { className: string; label: string }) {
  return (
    <div className={cx("absolute", className)}>
      <span className="absolute inset-0 border border-dashed border-white/35" />
      <span className="absolute -left-px -top-px h-5 w-5 border-l-2 border-t-2 border-white" />
      <span className="absolute -right-px -top-px h-5 w-5 border-r-2 border-t-2 border-white" />
      <span className="absolute -bottom-px -left-px h-5 w-5 border-b-2 border-l-2 border-white" />
      <span className="absolute -bottom-px -right-px h-5 w-5 border-b-2 border-r-2 border-white" />
      <span className="absolute left-2.5 top-2.5 rounded-[3px] bg-navy-950/75 px-2 py-0.5 text-xs font-medium text-white">
        {label}
      </span>
    </div>
  );
}

function RequirementIcon({ done }: { done: boolean }) {
  return done ? (
    <CheckCircle2 size={20} className="mt-px shrink-0 animate-pop-in text-success-mark" />
  ) : (
    <Circle size={20} className="mt-px shrink-0 text-line-strong" />
  );
}

function Requirement({
  done,
  title,
  detail,
  mono = false,
}: {
  done: boolean;
  title: string;
  detail: string;
  mono?: boolean;
}) {
  return (
    <li className="flex items-start gap-3 px-5 py-4">
      <RequirementIcon done={done} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <span className={cx("text-xs font-semibold", done ? "text-success" : "text-warning")}>
            {done ? "Ready" : "Required"}
          </span>
        </div>
        <p className={cx("mt-0.5 truncate text-[13px] text-muted", mono && "font-mono")}>{detail}</p>
      </div>
    </li>
  );
}

function Guidance({ icon: Icon, text }: { icon: typeof Sun; text: string }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon size={16} className="mt-0.5 shrink-0 text-subtle" />
      {text}
    </li>
  );
}
