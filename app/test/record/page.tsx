"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  FileWarning,
  Home,
  ImageOff,
  KeyRound,
  Loader2,
  Printer,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

import { RESULT_RAIL } from "@/app/components/badges";
import { LogoMark } from "@/app/components/Logo";
import WorkflowSteps from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataField,
  EmptyState,
  HashBlock,
  Meter,
  Notice,
  PageHeader,
  Panel,
  Skeleton,
  buttonClass,
  cx,
} from "@/app/components/ui";
import { API_URL } from "@/lib/config";
import { resultKind } from "@/lib/records";
import { supabase } from "@/lib/supabase";

type AnalysisResult = {
  result?: string;
  confidence?: number;
  quality?: string;
  brightness?: number;
  contrast?: number;
  sharpness?: number;

  rgb?: {
    r?: number;
    g?: number;
    b?: number;
  };

  hsv?: {
    h?: number;
    s?: number;
    v?: number;
  };

  lab?: {
    l?: number;
    a?: number;
    b?: number;
  };

  delta_e?: number;
};

type TestLocation = {
  latitude: number;
  longitude: number;
  timestamp?: string;
};

type TestMetadata = {
  caseId: string;
  testKit: string;
  reagent: string;
  profileId: string;
  profileVersion: string;
  operatorId: string;
  startedAt?: string;
};

type SignatureData = {
  signature: string;
  signature_algorithm: string;
  signing_key_id: string;
  record_payload_hash: string;
};

export default function DigitalRecordPage() {
  const router = useRouter();

  const [image, setImage] =
    useState<string | null>(null);

  const [analysis, setAnalysis] =
    useState<AnalysisResult | null>(null);

  const [metadata, setMetadata] =
    useState<TestMetadata | null>(null);

  const [location, setLocation] =
    useState<TestLocation | null>(null);

  const [saving, setSaving] =
    useState(false);

  const [saved, setSaved] =
    useState(false);

  const [error, setError] =
    useState("");

  const [recordId, setRecordId] =
    useState("");

  const [imageHash, setImageHash] =
    useState("");

  const [signatureData, setSignatureData] =
    useState<SignatureData | null>(null);

  const [loaded, setLoaded] =
    useState(false);

  /*
   * Load temporary test data.
   */
  useEffect(() => {
    const capturedImage =
      sessionStorage.getItem(
        "narcolens_captured_image"
      );

    const savedAnalysis =
      sessionStorage.getItem(
        "narcolens_analysis"
      );

    const savedMetadata =
      sessionStorage.getItem(
        "narcolens_test_metadata"
      );

    const savedLocation =
      sessionStorage.getItem(
        "narcolens_test_location"
      );

    if (capturedImage) {
      setImage(capturedImage);
    }

    if (savedAnalysis) {
      try {
        setAnalysis(
          JSON.parse(savedAnalysis)
        );
      } catch (err) {
        console.error(
          "Unable to read analysis:",
          err
        );
      }
    }

    if (savedMetadata) {
      try {
        setMetadata(
          JSON.parse(savedMetadata)
        );
      } catch (err) {
        console.error(
          "Unable to read test metadata:",
          err
        );
      }
    }

    if (savedLocation) {
      try {
        const parsed =
          JSON.parse(savedLocation);

        if (
          typeof parsed.latitude ===
            "number" &&
          typeof parsed.longitude ===
            "number"
        ) {
          setLocation({
            latitude:
              parsed.latitude,
            longitude:
              parsed.longitude,
            timestamp:
              typeof parsed.timestamp ===
              "string"
                ? parsed.timestamp
                : undefined,
          });
        }
      } catch (err) {
        console.error(
          "Unable to read location:",
          err
        );
      }
    }

    setLoaded(true);
  }, []);

  const generateRecordId = () => {
    return `NLC-${Date.now()}`;
  };

  /*
   * Calculate SHA-256 for the captured image.
   */
  const calculateSHA256 = async (
    blob: Blob
  ) => {
    const buffer =
      await blob.arrayBuffer();

    const hashBuffer =
      await crypto.subtle.digest(
        "SHA-256",
        buffer
      );

    const hashArray = Array.from(
      new Uint8Array(hashBuffer)
    );

    return hashArray
      .map((byte) =>
        byte
          .toString(16)
          .padStart(2, "0")
      )
      .join("");
  };

  /*
   * Save the complete digital record.
   */
  const saveRecord = async () => {
    if (!image) {
      setError(
        "No captured image was found."
      );
      return;
    }

    if (!analysis) {
      setError(
        "No analysis result was found."
      );
      return;
    }

    if (!metadata) {
      setError(
        "Test metadata was not found. Please restart the test."
      );
      return;
    }

    setSaving(true);
    setError("");

    try {
      /*
       * Generate unique record ID.
       */
      const newRecordId =
        generateRecordId();

      setRecordId(newRecordId);

      /*
       * Convert the captured image
       * into a Blob.
       */
      const imageResponse =
        await fetch(image);

      const blob =
        await imageResponse.blob();

      /*
       * Calculate image SHA-256.
       */
      const calculatedImageHash =
        await calculateSHA256(blob);

      setImageHash(
        calculatedImageHash
      );

      /*
       * Storage path.
       */
      const filePath =
        `${newRecordId}.jpg`;

      /*
       * Upload image to Supabase Storage.
       */
      const {
        error: uploadError,
      } = await supabase.storage
        .from("test-images")
        .upload(
          filePath,
          blob,
          {
            contentType:
              "image/jpeg",
            upsert: false,
          }
        );

      if (uploadError) {
        throw new Error(
          `Image upload failed: ${uploadError.message}`
        );
      }

      /*
       * Read saved GPS information.
       */
      const savedLocation =
        sessionStorage.getItem(
          "narcolens_test_location"
        );

      let latitude:
        | number
        | null = null;

      let longitude:
        | number
        | null = null;

      let testedAt =
        new Date().toISOString();

      if (savedLocation) {
        try {
          const parsed =
            JSON.parse(
              savedLocation
            );

          latitude =
            typeof parsed.latitude ===
            "number"
              ? parsed.latitude
              : null;

          longitude =
            typeof parsed.longitude ===
            "number"
              ? parsed.longitude
              : null;

          if (
            typeof parsed.timestamp ===
            "string"
          ) {
            testedAt =
              parsed.timestamp;
          }
        } catch (locationError) {
          console.error(
            "Unable to read saved location:",
            locationError
          );
        }
      }

      /*
       * Build the record payload.
       *
       * This is the exact object that will
       * be digitally signed by FastAPI.
       */
      const record = {
        record_id:
          newRecordId,

        case_id:
          metadata.caseId,

        test_kit:
          metadata.testKit,

        reagent:
          metadata.reagent,

        profile_id:
          metadata.profileId,

        profile_version:
          metadata.profileVersion,

        result:
          analysis.result ??
          "Inconclusive",

        confidence:
          typeof analysis.confidence ===
          "number"
            ? analysis.confidence
            : 0,

        operator_id:
          metadata.operatorId,

        latitude,

        longitude,

        tested_at:
          testedAt,

        image_hash:
          calculatedImageHash,

        image_path:
          filePath,
      };

      /*
       * -------------------------------------------------
       * DIGITAL SIGNATURE
       * -------------------------------------------------
       *
       * Send the record to FastAPI.
       *
       * The private Ed25519 key stays on the
       * backend and NEVER reaches the browser.
       */
      const signingResponse =
        await fetch(
          `${API_URL}/sign-record`,
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            body: JSON.stringify(
              record
            ),
          }
        );

      if (!signingResponse.ok) {
        const errorData =
          await signingResponse
            .json()
            .catch(() => null);

        throw new Error(
          errorData?.detail ||
            "Unable to digitally sign the record."
        );
      }

      const signingData =
        await signingResponse.json();

      /*
       * Validate signing response.
       */
      if (
        signingData.status !==
          "success" ||
        !signingData.signature ||
        !signingData.record_payload_hash
      ) {
        throw new Error(
          "Digital signing service returned an invalid response."
        );
      }

      const signedData: SignatureData =
        {
          signature:
            signingData.signature,

          signature_algorithm:
            signingData.signature_algorithm,

          signing_key_id:
            signingData.signing_key_id,

          record_payload_hash:
            signingData.record_payload_hash,
        };

      setSignatureData(
        signedData
      );

      /*
       * -------------------------------------------------
       * FINAL DATABASE RECORD
       * -------------------------------------------------
       */
    const signedRecord = {
  ...record,

  // Store the exact payload that was signed.
  record_payload: record,

  signature:
    signedData.signature,

  signature_algorithm:
    signedData.signature_algorithm,

  signing_key_id:
    signedData.signing_key_id,

  record_payload_hash:
    signedData.record_payload_hash,

  verification_status:
    "Created",
};
      /*
       * Insert signed record into Supabase.
       */
      const {
        error: insertError,
      } = await supabase
        .from("test_records")
        .insert(
          signedRecord
        );

      if (insertError) {
        throw new Error(
          `Record creation failed: ${insertError.message}`
        );
      }

      /*
       * Record successfully saved.
       */
      setSaved(true);

      /*
       * Clear temporary test data.
       */
      sessionStorage.removeItem(
        "narcolens_captured_image"
      );

      sessionStorage.removeItem(
        "narcolens_analysis"
      );

      sessionStorage.removeItem(
        "narcolens_test_location"
      );

      sessionStorage.removeItem(
        "narcolens_test_metadata"
      );
    } catch (err) {
      console.error(
        "Unable to save record:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save digital record."
      );
    } finally {
      setSaving(false);
    }
  };

  /*
   * Automatically save once all
   * required data has loaded.
   */
  useEffect(() => {
    if (
      image &&
      analysis &&
      metadata &&
      !saved &&
      !saving
    ) {
      saveRecord();
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    image,
    analysis,
    metadata,
  ]);

  const nothingToSave =
    loaded && !saving && !saved && !error && !(image && analysis && metadata);

  const resultLabel = analysis?.result ?? "Inconclusive";
  const kind = resultKind(resultLabel);

  return (
    <div className="space-y-8">
      <div className="print-hidden space-y-8">
        <PageHeader
          title="Digital test record"
          description="The image, analysis, location and cryptographic integrity data are stored together as one tamper-evident record."
          actions={
            saved ? (
              <>
                <Button onClick={() => window.print()}>
                  <Printer size={16} />
                  Print
                </Button>
                <Button
                  variant="primary"
                  onClick={() => router.push(`/verify?record=${recordId}`)}
                >
                  <ShieldCheck size={16} />
                  Verify record
                </Button>
              </>
            ) : undefined
          }
        />

        <WorkflowSteps current={4} complete={saved} />

        {error && (
          <Alert
            tone="danger"
            title="The record could not be created"
            action={
              image && analysis && metadata && !saving ? (
                <Button size="sm" onClick={() => void saveRecord()}>
                  Try again
                </Button>
              ) : undefined
            }
          >
            {error}
          </Alert>
        )}

        {saved && (
          <div className="flex animate-pop-in items-center gap-3 rounded-md border border-success-line bg-success-soft px-4 py-3">
            <CheckCircle2 size={20} className="shrink-0 text-success" />
            <p className="text-sm text-ink-2">
              <span className="font-semibold text-success">Record created.</span>{" "}
              The image, hash and digital signature have been stored.
            </p>
          </div>
        )}
      </div>

      {/* Creating */}
      {saving && (
        <div aria-live="polite" className="mx-auto max-w-[980px] overflow-hidden rounded-md border border-line bg-white shadow-sheet">
          <div className="h-1.5 bg-navy-900" />
          <div className="px-6 py-6 sm:px-10">
            <div className="flex items-center gap-3">
              <Loader2 size={20} className="animate-spin text-primary" />
              <p className="text-base font-semibold text-ink">Creating digital record</p>
            </div>
            <p className="mt-1 text-[13px] text-muted">
              Uploading the image, generating its SHA-256 hash, signing the record and
              storing it. Keep this page open.
            </p>
            <span className="mt-4 block h-1 overflow-hidden rounded-full bg-surface-3">
              <span className="block h-full w-2/5 animate-indeterminate rounded-full bg-primary" />
            </span>

            <div className="mt-8 grid gap-6 md:grid-cols-[200px_1fr]">
              <Skeleton className="h-4 w-32" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-40 w-full" />
            </div>
          </div>
        </div>
      )}

      {/* No data */}
      {nothingToSave && (
        <Panel>
          <EmptyState
            icon={FileWarning}
            title="No test in progress"
            description="There is no captured image and analysis waiting to be recorded. Start a new field test to create a record."
            action={
              <Link href="/test" className={buttonClass({ variant: "primary", size: "sm" })}>
                <ScanLine size={15} />
                Start new test
              </Link>
            }
          />
        </Panel>
      )}

      {/* Record document */}
      {saved && metadata && (
        <article
          aria-label={`Digital test record ${recordId}`}
          className="print-sheet mx-auto max-w-[980px] animate-fade-in overflow-hidden rounded-md border border-line bg-white shadow-sheet"
        >
          <div className="h-1.5 bg-navy-900" />

          {/* Letterhead */}
          <header className="grid gap-6 px-6 pb-6 pt-7 sm:px-10 md:grid-cols-[1fr_auto] md:items-start">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <LogoMark size={30} tone="mono" />
                <div className="leading-tight">
                  <p className="text-[15px] font-bold text-ink">NarcoLens</p>
                  <p className="text-[13px] text-muted">Digital field test record</p>
                </div>
              </div>

              <p className="mt-6 text-xs font-medium text-muted">Record number</p>
              <p className="mt-0.5 break-all font-mono text-[26px] font-medium leading-tight tracking-[-0.01em] text-ink">
                {recordId}
              </p>
              {location?.timestamp && (
                <p className="mt-1.5 text-[13px] text-muted">
                  Tested {new Date(location.timestamp).toLocaleString([], {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>

            {signatureData && (
              <div className="animate-pop-in rounded-md border-2 border-navy-900 px-4 py-3 md:min-w-[210px]">
                <p className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ShieldCheck size={18} className="text-primary" />
                  Digitally signed
                </p>
                <dl className="mt-2 space-y-0.5 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Algorithm</dt>
                    <dd className="font-semibold text-ink">{signatureData.signature_algorithm}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Key</dt>
                    <dd className="truncate font-mono text-ink">{signatureData.signing_key_id}</dd>
                  </div>
                </dl>
              </div>
            )}
          </header>

          <div className="mx-6 border-t-2 border-navy-900 sm:mx-10" />
          <div className="mx-6 mt-[3px] border-t border-navy-900 sm:mx-10" />

          {/* 1 */}
          <DocSection number={1} title="Test information">
            <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <DataField label="Case reference" value={metadata.caseId} mono />
              <DataField label="Test kit" value={metadata.testKit} />
              <DataField label="Method" value={metadata.reagent} />
              <DataField label="Analysis profile" value={`${metadata.profileId} v${metadata.profileVersion}`} mono />
              <DataField label="Operator" value={metadata.operatorId} mono />
              <DataField label="Record status" value="Created" />
            </dl>
          </DocSection>

          {/* 2 */}
          <DocSection number={2} title="Preliminary result">
            <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
              <div className="relative pl-4">
                <span aria-hidden="true" className={cx("absolute inset-y-0 left-0 w-1 rounded-full", RESULT_RAIL[kind])} />
                <p className="text-xs font-medium text-muted">Result</p>
                <p
                  className={cx(
                    "text-[28px] font-bold leading-tight",
                    kind === "positive" && "text-danger",
                    kind === "negative" && "text-success",
                    kind === "inconclusive" && "text-warning",
                    kind === "unknown" && "text-ink"
                  )}
                >
                  {resultLabel}
                </p>
              </div>
              <div className="min-w-[200px]">
                <p className="text-xs font-medium text-muted">Confidence</p>
                <p className="text-xl font-bold tabular text-ink">
                  {typeof analysis?.confidence === "number" ? `${analysis.confidence.toFixed(1)}%` : "—"}
                </p>
                {typeof analysis?.confidence === "number" && (
                  <Meter value={analysis.confidence} className="mt-1.5 w-48" />
                )}
              </div>
            </div>
            <p className="mt-4 max-w-[64ch] text-[13px] leading-5 text-muted">
              This is a presumptive result from image analysis. Confirmatory laboratory
              testing is required where applicable.
            </p>
          </DocSection>

          {/* 3 */}
          <DocSection number={3} title="Evidence image">
            <figure>
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt="Captured field test"
                  className="max-h-[440px] w-full rounded-[4px] border border-line bg-navy-950 object-contain"
                />
              ) : (
                <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-[4px] bg-surface-2 text-[13px] text-muted">
                  <ImageOff size={22} />
                  Image unavailable
                </div>
              )}
              <figcaption className="mt-2 text-[13px] text-muted">
                Figure 1. Evidence image as captured. Its SHA-256 hash is recorded in section 5.
              </figcaption>
            </figure>
          </DocSection>

          {/* 4 */}
          <DocSection number={4} title="Test location">
            {location ? (
              <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
                <DataField label="Latitude" value={location.latitude.toFixed(6)} mono />
                <DataField label="Longitude" value={location.longitude.toFixed(6)} mono />
                {location.timestamp && (
                  <DataField label="GPS fix time" value={new Date(location.timestamp).toLocaleString()} />
                )}
              </dl>
            ) : (
              <Alert tone="warning" title="Location unavailable">
                No GPS coordinates were available for this test.
              </Alert>
            )}
          </DocSection>

          {/* 5 */}
          <DocSection number={5} title="Cryptographic integrity">
            <div className="space-y-5">
              <HashBlock label="Image SHA-256" value={imageHash} placeholder="Hash unavailable" />

              {signatureData && (
                <>
                  <HashBlock label="Record payload hash (SHA-256)" value={signatureData.record_payload_hash} />
                  <HashBlock label="Ed25519 signature" value={signatureData.signature} />
                </>
              )}

              <p className="flex items-start gap-2.5 text-[13px] leading-5 text-muted">
                <KeyRound size={16} className="mt-0.5 shrink-0 text-subtle" />
                The image hash detects any change to the stored image. The signature,
                created by the NarcoLens backend with a private key that never leaves the
                server, protects the record payload.
              </p>
            </div>
          </DocSection>

          {/* Footer */}
          <footer className="mt-2 border-t border-line bg-surface-2 px-6 py-5 text-[13px] leading-5 text-muted sm:px-10">
            Verify this record at any time on the Verify record page using record number{" "}
            <span className="font-mono text-ink-2">{recordId}</span>. NarcoLens results are
            presumptive and do not replace confirmatory laboratory analysis.
          </footer>
        </article>
      )}

      {/* Actions */}
      {saved && (
        <div className="print-hidden mx-auto flex max-w-[980px] flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <Button variant="primary" size="lg" onClick={() => router.push(`/verify?record=${recordId}`)}>
            <ShieldCheck size={16} />
            Verify record
          </Button>
          <Button size="lg" onClick={() => router.push("/test-records")}>
            <ClipboardList size={16} />
            View test records
          </Button>
          <Button size="lg" onClick={() => router.push("/test")}>
            <ScanLine size={16} />
            Start new test
          </Button>
          <Button variant="ghost" size="lg" onClick={() => router.push("/")}>
            <Home size={16} />
            Back to dashboard
          </Button>
        </div>
      )}

      {!saved && (
        <Notice title="Prototype notice.">
          NarcoLens provides presumptive digital analysis for demonstration
          purposes. Results do not replace confirmatory laboratory testing.
        </Notice>
      )}
    </div>
  );
}

function DocSection({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 border-b border-line-soft px-6 py-7 last:border-b-0 sm:px-10 md:grid-cols-[200px_1fr] md:gap-8">
      <h2 className="flex items-baseline gap-3 text-[15px] font-semibold text-ink">
        <span className="font-mono text-[13px] font-medium text-subtle">{number}.</span>
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
