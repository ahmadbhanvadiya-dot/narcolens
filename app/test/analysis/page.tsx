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

import { RESULT_RAIL, ResultBadge } from "@/app/components/badges";
import WorkflowSteps, { CaseContextBar } from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataRow,
  Meter,
  Notice,
  PageHeader,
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
    <div className="space-y-8">
      <PageHeader
        title="Image analysis"
        description="Measure the captured image against the selected colour profile and review the preliminary result."
        actions={
          <Link href="/test/capture" className={buttonClass()}>
            <ArrowLeft size={16} />
            Back to capture
          </Link>
        }
      />

      <WorkflowSteps current={3} />

      {metadata && (
        <CaseContextBar
          fields={[
            { label: "Case reference", value: metadata.caseId, mono: true },
            { label: "Method", value: metadata.reagent },
            { label: "Profile", value: metadata.profileId, mono: true },
            { label: "Profile version", value: metadata.profileVersion, mono: true },
          ]}
        />
      )}

      {error && (
        <Alert tone="danger" title="Analysis could not be completed">
          {error}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Specimen image */}
        <section className="min-w-0 lg:col-span-5">
          <div className="overflow-hidden rounded-md bg-navy-900 shadow-raised">
            <div className="relative flex min-h-[260px] items-center justify-center bg-navy-950 sm:min-h-[340px]">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt="Captured field test"
                  className="max-h-[480px] w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-navy-300">
                  <ImageOff size={26} strokeWidth={1.5} />
                  <p className="text-[13px]">No captured image available.</p>
                </div>
              )}

              {analyzing && (
                <span className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/10">
                  <span className="block h-full w-2/5 animate-indeterminate bg-[#7EA2F0]" />
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
              <span className="font-semibold text-white">Submitted image</span>
              <span className="font-mono text-xs text-navy-300">
                {analysis
                  ? `${analysis.image.width} × ${analysis.image.height} px`
                  : metadata
                    ? `${metadata.profileId} v${metadata.profileVersion}`
                    : ""}
              </span>
            </div>
          </div>

          {image ? (
            <Button
              variant={analysis ? "secondary" : "primary"}
              size="lg"
              onClick={runAnalysis}
              disabled={analyzing || !metadata}
              className="mt-4 w-full"
            >
              {analyzing ? (
                <Loader2 size={16} className="animate-spin" />
              ) : analysis ? (
                <RotateCcw size={16} />
              ) : (
                <Play size={16} />
              )}
              {analyzing ? "Analysing image…" : analysis ? "Run analysis again" : "Run analysis"}
            </Button>
          ) : (
            <Link href="/test/capture" className={buttonClass({ size: "lg", className: "mt-4 w-full" })}>
              Return to capture
            </Link>
          )}
        </section>

        {/* Report */}
        <section
          aria-live="polite"
          className="min-w-0 rounded-md border border-line bg-white shadow-card lg:col-span-7"
        >
          <header className="flex items-center justify-between gap-3 border-b border-line-soft px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Analysis report</h2>
              <p className="text-[13px] text-muted">Returned by the NarcoLens analysis service</p>
            </div>
            {result && <ResultBadge result={result.result} />}
          </header>

          {!analysis && !analyzing && (
            <div className="px-6 py-10">
              <ScanSearch size={28} strokeWidth={1.5} className="text-subtle" />
              <p className="mt-3 text-[15px] font-semibold text-ink">Ready for analysis</p>
              <p className="mt-1 max-w-[52ch] text-[13px] leading-5 text-muted">
                Run the analysis to measure the image. The following is sent to the
                analysis service:
              </p>
              <dl className="mt-4 max-w-sm divide-y divide-line-soft border-y border-line-soft">
                <DataRow label="Image" value={image ? "Captured image" : "Missing"} />
                <DataRow label="Method" value={metadata?.reagent ?? "—"} />
                <DataRow
                  label="Profile"
                  mono
                  value={metadata ? `${metadata.profileId} v${metadata.profileVersion}` : "—"}
                />
              </dl>
            </div>
          )}

          {analyzing && (
            <div className="space-y-5 px-6 py-6">
              <div>
                <p className="text-[15px] font-semibold text-ink">Processing image</p>
                <p className="text-[13px] text-muted">
                  Measuring colour against {metadata?.profileId} v{metadata?.profileVersion}.
                </p>
                <span className="mt-3 block h-1 overflow-hidden rounded-full bg-surface-3">
                  <span className="block h-full w-2/5 animate-indeterminate rounded-full bg-primary" />
                </span>
              </div>
              <Skeleton className="h-24 w-full" />
              <div className="grid grid-cols-4 gap-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
              <Skeleton className="h-32 w-full" />
            </div>
          )}

          {result && (
            <div className="animate-fade-in">
              {/* Preliminary result */}
              <div className="grid gap-5 border-b border-line-soft px-6 py-6 sm:grid-cols-[1fr_auto]">
                <div className="relative pl-4">
                  <span
                    aria-hidden="true"
                    className={cx("absolute inset-y-0 left-0 w-1 rounded-full", RESULT_RAIL[kind])}
                  />
                  <p className="text-[13px] font-medium text-muted">Preliminary result</p>
                  <p
                    className={cx(
                      "mt-0.5 text-[30px] font-bold leading-tight tracking-[-0.02em]",
                      kind === "positive" && "text-danger",
                      kind === "negative" && "text-success",
                      kind === "inconclusive" && "text-warning",
                      kind === "unknown" && "text-ink"
                    )}
                  >
                    {result.result}
                  </p>

                  <div className="mt-4 max-w-sm">
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="text-muted">Confidence</span>
                      <span className="text-base font-bold tabular text-ink">
                        {result.confidence.toFixed(2)}%
                      </span>
                    </div>
                    <Meter value={result.confidence} className="mt-2 h-2" />
                    <div className="mt-1 flex justify-between text-xs tabular text-subtle">
                      <span>0</span>
                      <span>50</span>
                      <span>100</span>
                    </div>
                  </div>
                </div>

                <figure className="flex items-center gap-3 sm:flex-col sm:items-end sm:text-right">
                  <span
                    className="h-16 w-16 shrink-0 rounded-md border border-black/10 shadow-card"
                    style={{ background: `rgb(${result.rgb.r}, ${result.rgb.g}, ${result.rgb.b})` }}
                  />
                  <figcaption>
                    <span className="block text-xs text-muted">Measured colour</span>
                    <span className="block font-mono text-[12.5px] text-ink-2">
                      rgb({result.rgb.r}, {result.rgb.g}, {result.rgb.b})
                    </span>
                  </figcaption>
                </figure>
              </div>

              {/* Image quality */}
              <div className="border-b border-line-soft px-6 py-5">
                <h3 className="text-sm font-semibold text-ink">Image quality</h3>
                <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[5px] border border-line-soft bg-line-soft sm:grid-cols-4">
                  <Metric label="Quality" value={result.quality} />
                  <Metric label="Brightness" value={String(result.brightness)} />
                  <Metric label="Contrast" value={String(result.contrast)} />
                  <Metric label="Sharpness" value={String(result.sharpness)} />
                </dl>
              </div>

              {/* Colour measurements */}
              <div className="border-b border-line-soft px-6 py-5">
                <h3 className="text-sm font-semibold text-ink">Colour measurements</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-[13px]">
                    <thead>
                      <tr className="text-left text-xs text-muted">
                        <th scope="col" className="pb-2 font-medium">Colour space</th>
                        <th scope="col" className="pb-2 font-medium" colSpan={3}>Values</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-soft border-t border-line-soft">
                      <ColourRow space="RGB" values={[["R", String(result.rgb.r)], ["G", String(result.rgb.g)], ["B", String(result.rgb.b)]]} />
                      <ColourRow space="HSV" values={[["H", `${result.hsv.h}°`], ["S", String(result.hsv.s)], ["V", String(result.hsv.v)]]} />
                      <ColourRow space="CIELAB" values={[["L*", String(result.lab.l)], ["a*", String(result.lab.a)], ["b*", String(result.lab.b)]]} />
                      {result.reference_lab && (
                        <ColourRow
                          space="Reference L*a*b*"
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

                <dl className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-xs text-muted">Reference calibration</dt>
                    <dd
                      className={cx(
                        "mt-1 inline-flex items-center gap-1.5 text-sm font-semibold",
                        result.calibration?.enabled ? "text-success" : "text-warning"
                      )}
                    >
                      <span
                        className={cx(
                          "h-2 w-2 rounded-full",
                          result.calibration?.enabled ? "bg-success-mark" : "bg-warning-mark"
                        )}
                      />
                      {result.calibration?.enabled ? "Active" : "Unavailable"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Colour difference (CIE76 ΔE)</dt>
                    <dd className="mt-0.5 text-xl font-bold tabular text-ink">
                      {result.delta_e.toFixed(2)}
                    </dd>
                  </div>
                </dl>
              </div>

              {result.prototype_notice && (
                <div className="border-b border-line-soft px-6 py-4">
                  <Alert tone="warning" title="Prototype notice">
                    {result.prototype_notice}
                  </Alert>
                </div>
              )}

              <div className="flex flex-col gap-3 rounded-b-md bg-surface-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] text-muted">
                  Next: hash, sign and store the digital record.
                </p>
                <Link
                  href="/test/record"
                  className={buttonClass({ variant: "primary", size: "lg" })}
                >
                  Create digital record
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          )}
        </section>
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

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3.5 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-[15px] font-bold tabular text-ink">{value}</dd>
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
      <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-ink-2">
        {space}
      </th>
      {values.map(([label, value]) => (
        <td key={label} className="py-2.5 pr-4 tabular">
          <span className="mr-1.5 text-xs text-muted">{label}</span>
          <span className="font-mono font-medium text-ink">{value}</span>
        </td>
      ))}
    </tr>
  );
}
