"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ImageOff,
  Loader2,
  Play,
  RotateCcw,
  ScanSearch,
} from "lucide-react";

import WorkflowSteps from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataField,
  Notice,
  PageHeader,
  Panel,
  Skeleton,
  buttonClass,
  cx,
} from "@/app/components/ui";
import { API_URL } from "@/lib/config";
import { resultKind } from "@/lib/records";

type TestMetadata = {
  caseId: string;
  testKit: string;
  reagent: string;
  profileId: string;
  profileVersion: string;
  operatorId: string;
  startedAt: string;
};

type AnalysisData = {
  result: string;
  confidence: number;
  quality: string;
  brightness: number;
  contrast: number;
  sharpness: number;

  rgb: {
    r: number;
    g: number;
    b: number;
  };

  hsv: {
    h: number;
    s: number;
    v: number;
  };

  lab: {
    l: number;
    a: number;
    b: number;
  };

  reference_lab?: {
    l: number;
    a: number;
    b: number;
  };

  delta_e: number;

  calibration?: {
    enabled: boolean;
  };

  prototype_notice?: string;
};

type AnalysisResponse = {
  status: string;

  image: {
    width: number;
    height: number;
  };

  analysis: AnalysisData;
};

export default function AnalysisPage() {
  const [image, setImage] =
    useState("");

  const [metadata, setMetadata] =
    useState<TestMetadata | null>(null);

  const [analysis, setAnalysis] =
    useState<AnalysisResponse | null>(null);

  const [analyzing, setAnalyzing] =
    useState(false);

  const [error, setError] =
    useState("");

  useEffect(() => {
    const capturedImage =
      sessionStorage.getItem(
        "narcolens_captured_image"
      );

    const savedMetadata =
      sessionStorage.getItem(
        "narcolens_test_metadata"
      );

    if (!capturedImage) {
      setError(
        "No captured image was found."
      );
    } else {
      setImage(capturedImage);
    }

    if (!savedMetadata) {
      setError(
        "Test profile information was not found. Please restart the test."
      );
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

      setError(
        "Unable to read the selected test profile."
      );
    }
  }, []);

  async function runAnalysis() {
    if (!image) {
      setError(
        "No captured image is available."
      );
      return;
    }

    if (!metadata) {
      setError(
        "No test profile is available."
      );
      return;
    }

    try {
      setAnalyzing(true);
      setError("");
      setAnalysis(null);

      /*
       * Convert captured image into Blob
       */
      const response =
        await fetch(image);

      const blob =
        await response.blob();

      /*
       * Create multipart request
       */
      const formData =
        new FormData();

      formData.append(
        "file",
        blob,
        "narcolens-capture.jpg"
      );

      /*
       * Send selected analysis profile
       * alongside the image.
       */
      formData.append(
        "profile_id",
        metadata.profileId
      );

      formData.append(
        "profile_version",
        metadata.profileVersion
      );

      /*
       * Also send the reagent name.
       * This makes the request easier to
       * inspect/debug on the backend.
       */
      formData.append(
        "reagent",
        metadata.reagent
      );

      const apiResponse =
        await fetch(
          `${API_URL}/analyze`,
          {
            method: "POST",
            body: formData,
          }
        );

      if (!apiResponse.ok) {
        let message =
          "Image analysis failed.";

        try {
          const errorData =
            await apiResponse.json();

          message =
            errorData.detail ||
            message;
        } catch {
          // Keep default message.
        }

        throw new Error(message);
      }

      const data: AnalysisResponse =
        await apiResponse.json();

      /*
       * Store only the analysis object.
       */
      sessionStorage.setItem(
        "narcolens_analysis",
        JSON.stringify(
          data.analysis
        )
      );

      setAnalysis(data);

    } catch (error) {
      console.error(
        "Analysis error:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Unable to connect to the analysis server."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  const result = analysis?.analysis;
  const kind = resultKind(result?.result);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 3 of 4"
        title="Image analysis"
        description="Analyse the captured field-test image against the selected colour profile."
        actions={
          <Link href="/test/capture" className={buttonClass()}>
            <ArrowLeft size={14} />
            Back to capture
          </Link>
        }
      />

      <WorkflowSteps current={3} />

      {/* Current test */}
      {metadata && (
        <Panel bodyClassName="px-5 py-4">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <DataField label="Case ID" value={metadata.caseId} mono />
            <DataField label="Reagent" value={metadata.reagent} />
            <DataField label="Profile" value={metadata.profileId} mono />
            <DataField label="Version" value={metadata.profileVersion} mono />
          </dl>
        </Panel>
      )}

      {error && <Alert tone="danger" title="Analysis unavailable">{error}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Image */}
        <Panel
          className="lg:col-span-7"
          title="Captured image"
          description="Image submitted to the analysis engine."
          actions={
            <span className="rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-[11px] text-ink-2">
              {metadata?.profileId || "PROFILE"}
            </span>
          }
          bodyClassName="p-4 sm:p-5"
        >
          <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-md bg-navy-950 ring-1 ring-navy-800 sm:min-h-[380px]">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt="Captured field test"
                className="max-h-[520px] w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-[#7D8CA3]">
                <ImageOff size={24} strokeWidth={1.5} />
                <p className="text-xs">No captured image available.</p>
              </div>
            )}

            {/* Scanning line while processing */}
            {analyzing && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 animate-[scan_1.6s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-primary/25 to-transparent"
                style={{ height: "30%" }}
              />
            )}
          </div>

          {image ? (
            <Button
              variant="primary"
              size="lg"
              onClick={runAnalysis}
              disabled={analyzing || !metadata}
              className="mt-4 w-full"
            >
              {analyzing ? (
                <Loader2 size={15} className="animate-spin" />
              ) : analysis ? (
                <RotateCcw size={15} />
              ) : (
                <Play size={15} />
              )}
              {analyzing
                ? "Analysing…"
                : analysis
                  ? "Run analysis again"
                  : "Run analysis"}
            </Button>
          ) : (
            <Link
              href="/test/capture"
              className={buttonClass({ size: "lg", className: "mt-4 w-full" })}
            >
              Return to capture
            </Link>
          )}
        </Panel>

        {/* Results */}
        <Panel
          className="lg:col-span-5"
          title="Analysis results"
          description="Returned by the NarcoLens analysis engine."
          bodyClassName="p-5"
        >
          {!analysis && !analyzing && (
            <div className="rounded-md border border-dashed border-line-strong bg-surface-2 px-5 py-8 text-center">
              <ScanSearch size={22} className="mx-auto text-subtle" />
              <p className="mt-3 text-[13px] font-medium text-ink">
                Ready for analysis
              </p>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-muted">
                The image and the{" "}
                <span className="font-medium text-ink-2">
                  {metadata?.reagent || "selected test profile"}
                </span>{" "}
                profile will be sent to the analysis engine.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="space-y-4" aria-live="polite">
              <div className="flex items-center gap-3 rounded-md border border-primary-line bg-primary-soft px-4 py-3">
                <Loader2 size={16} className="animate-spin text-primary" />
                <div>
                  <p className="text-[13px] font-medium text-[#1E3A8A]">
                    Running profile-aware analysis
                  </p>
                  <p className="text-xs text-ink-2">
                    Processing the image against the selected profile.
                  </p>
                </div>
              </div>
              <Skeleton className="h-24 w-full" />
              <div className="grid grid-cols-3 gap-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
              <Skeleton className="h-20 w-full" />
            </div>
          )}

          {result && (
            <div className="animate-fade-in space-y-5">
              {/* Preliminary result */}
              <div
                className={cx(
                  "rounded-md border p-4",
                  kind === "positive" && "border-danger-line bg-danger-soft",
                  kind === "negative" && "border-success-line bg-success-soft",
                  kind === "inconclusive" && "border-warning-line bg-warning-soft",
                  kind === "unknown" && "border-line bg-surface-2"
                )}
              >
                <p className="text-[11px] font-medium text-muted">Preliminary result</p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <p
                    className={cx(
                      "text-2xl font-semibold tracking-tight",
                      kind === "positive" && "text-danger",
                      kind === "negative" && "text-success",
                      kind === "inconclusive" && "text-warning",
                      kind === "unknown" && "text-ink"
                    )}
                  >
                    {result.result}
                  </p>
                  <span
                    className="h-9 w-9 shrink-0 rounded-md border border-white shadow-card ring-1 ring-black/5"
                    style={{ background: `rgb(${result.rgb.r}, ${result.rgb.g}, ${result.rgb.b})` }}
                    title="Measured sample colour"
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-muted">Confidence</span>
                  <span className="font-semibold tabular-nums text-ink">
                    {result.confidence.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/80">
                  <span
                    className="block h-full rounded-full bg-navy-800 transition-[width] duration-700 ease-out"
                    style={{ width: `${Math.max(0, Math.min(100, result.confidence))}%` }}
                  />
                </div>
              </div>

              {/* Image quality */}
              <MetricGroup title="Image quality">
                <Metric label="Quality" value={result.quality} />
                <Metric label="Brightness" value={String(result.brightness)} />
                <Metric label="Contrast" value={String(result.contrast)} />
                <Metric label="Sharpness" value={String(result.sharpness)} />
              </MetricGroup>

              {/* Colour measurements */}
              <div>
                <p className="mb-2 text-[11px] font-medium text-muted">Colour measurements</p>
                <table className="w-full overflow-hidden rounded-md border border-line text-xs">
                  <tbody className="divide-y divide-line">
                    <ColourRow
                      space="RGB"
                      values={[
                        ["R", String(result.rgb.r)],
                        ["G", String(result.rgb.g)],
                        ["B", String(result.rgb.b)],
                      ]}
                    />
                    <ColourRow
                      space="HSV"
                      values={[
                        ["H", `${result.hsv.h}°`],
                        ["S", String(result.hsv.s)],
                        ["V", String(result.hsv.v)],
                      ]}
                    />
                    <ColourRow
                      space="CIELAB"
                      values={[
                        ["L*", String(result.lab.l)],
                        ["a*", String(result.lab.a)],
                        ["b*", String(result.lab.b)],
                      ]}
                    />
                    {result.reference_lab && (
                      <ColourRow
                        space="Reference"
                        values={[
                          ["L*", String(result.reference_lab.l)],
                          ["a*", String(result.reference_lab.a)],
                          ["b*", String(result.reference_lab.b)],
                        ]}
                      />
                    )}
                  </tbody>
                </table>
              </div>

              {/* Calibration + Delta E */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-line p-3">
                  <p className="text-[11px] font-medium text-muted">Reference calibration</p>
                  <p
                    className={cx(
                      "mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-semibold",
                      result.calibration?.enabled ? "text-success" : "text-warning"
                    )}
                  >
                    <span
                      className={cx(
                        "h-1.5 w-1.5 rounded-full",
                        result.calibration?.enabled ? "bg-[#12B76A]" : "bg-[#F5A524]"
                      )}
                    />
                    {result.calibration?.enabled ? "Active" : "Unavailable"}
                  </p>
                </div>
                <div className="rounded-md border border-line p-3">
                  <p className="text-[11px] font-medium text-muted">Colour difference · CIE76 ΔE</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
                    {result.delta_e.toFixed(2)}
                  </p>
                </div>
              </div>

              {result.prototype_notice && (
                <Alert tone="warning" title="Prototype notice">
                  {result.prototype_notice}
                </Alert>
              )}

              <Link
                href="/test/record"
                className={buttonClass({ variant: "primary", size: "lg", className: "w-full" })}
              >
                Continue to digital record
                <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </Panel>
      </div>

      <Notice title="Presumptive analysis.">
        NarcoLens provides digital support for field-test interpretation and
        documentation. Results do not replace confirmatory laboratory testing.
      </Notice>
    </div>
  );
}

/*
 * ------------------------------------------------------
 * UI helpers
 * ------------------------------------------------------
 */

function MetricGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-medium text-muted">{title}</p>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
        {children}
      </dl>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-2.5">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-[13px] font-semibold tabular-nums text-ink">
        {value}
      </dd>
    </div>
  );
}

function ColourRow({
  space,
  values,
}: {
  space: string;
  values: [string, string][];
}) {
  return (
    <tr>
      <th scope="row" className="w-24 bg-surface-2 px-3 py-2 text-left text-[11px] font-medium text-muted">
        {space}
      </th>
      {values.map(([label, value]) => (
        <td key={label} className="px-3 py-2 tabular-nums">
          <span className="mr-1.5 text-[11px] text-subtle">{label}</span>
          <span className="font-mono font-medium text-ink">{value}</span>
        </td>
      ))}
    </tr>
  );
}
