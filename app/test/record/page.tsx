"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileWarning,
  Fingerprint,
  Home,
  ImageOff,
  KeyRound,
  Loader2,
  MapPin,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

import { ResultBadge } from "@/app/components/badges";
import WorkflowSteps from "@/app/components/WorkflowSteps";
import {
  Alert,
  Button,
  DataField,
  EmptyState,
  HashBlock,
  Notice,
  PageHeader,
  Panel,
  buttonClass,
} from "@/app/components/ui";
import { API_URL } from "@/lib/config";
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 4 of 4"
        title="Digital test record"
        description="The captured image, analysis, location and cryptographic integrity data are stored together as one tamper-evident record."
      />

      <WorkflowSteps current={4} />

      {/* Error */}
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

      {/* Saving */}
      {saving && (
        <Panel bodyClassName="p-5" className="animate-fade-in">
          <div className="flex items-start gap-4" aria-live="polite">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
              <Loader2 size={18} className="animate-spin" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Creating digital record…</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                Uploading the image, generating the integrity hash and signing
                the record. Keep this page open.
              </p>
              <ol className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-ink-2">
                {["Upload evidence image", "SHA-256 image hash", "Ed25519 signature", "Store record"].map(
                  (step, index) => (
                    <li key={step} className="flex items-center gap-1.5">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-surface-2 text-[9px] font-semibold text-muted">
                        {index + 1}
                      </span>
                      {step}
                    </li>
                  )
                )}
              </ol>
            </div>
          </div>
        </Panel>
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
                <ScanLine size={14} />
                Start new test
              </Link>
            }
          />
        </Panel>
      )}

      {/* Saved */}
      {saved && (
        <>
          <div className="flex animate-pop-in flex-col gap-4 rounded-lg border border-success-line bg-success-soft p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-success shadow-card">
                <CheckCircle2 size={20} />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#05603A]">
                  Digital record created
                </h2>
                <p className="mt-0.5 text-xs leading-5 text-ink-2">
                  Stored with image integrity data and an Ed25519 digital signature.
                </p>
                <p className="mt-1.5 font-mono text-[13px] font-medium text-ink">{recordId}</p>
              </div>
            </div>

            <Button
              variant="primary"
              onClick={() => router.push(`/verify?record=${recordId}`)}
            >
              <ShieldCheck size={15} />
              Verify record
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Record details */}
            {metadata && (
              <Panel
                className="lg:col-span-8"
                title="Record details"
                description="Stored metadata for this field test"
                actions={<ResultBadge result={analysis?.result ?? "Inconclusive"} />}
                bodyClassName="p-5"
              >
                <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
                  <DataField label="Record ID" value={recordId} mono />
                  <DataField label="Case ID" value={metadata.caseId} mono />
                  <DataField label="Test kit" value={metadata.testKit} />
                  <DataField label="Reagent" value={metadata.reagent} />
                  <DataField
                    label="Profile"
                    value={`${metadata.profileId} v${metadata.profileVersion}`}
                    mono
                  />
                  <DataField label="Operator" value={metadata.operatorId} mono />
                  <DataField label="Result" value={analysis?.result ?? "Inconclusive"} />
                  <DataField
                    label="Confidence"
                    value={
                      typeof analysis?.confidence === "number"
                        ? `${analysis.confidence.toFixed(1)}%`
                        : "—"
                    }
                  />
                </dl>
              </Panel>
            )}

            {/* Location */}
            <Panel
              className="lg:col-span-4"
              title="Test location"
              description="Device GPS captured during testing"
              bodyClassName="p-5"
            >
              {location ? (
                <dl className="space-y-4">
                  <div className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2.5">
                    <MapPin size={14} className="shrink-0 text-primary" />
                    <span className="font-mono text-xs text-ink">
                      {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <DataField label="Latitude" value={location.latitude.toFixed(6)} mono />
                    <DataField label="Longitude" value={location.longitude.toFixed(6)} mono />
                  </div>
                  {location.timestamp && (
                    <DataField
                      label="GPS timestamp"
                      value={new Date(location.timestamp).toLocaleString()}
                    />
                  )}
                </dl>
              ) : (
                <Alert tone="warning" title="Location unavailable">
                  No GPS coordinates were available for this test.
                </Alert>
              )}
            </Panel>

            {/* Captured image */}
            <Panel
              className="lg:col-span-5"
              title="Evidence image"
              bodyClassName="p-4 sm:p-5"
            >
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt="Captured field test"
                  className="max-h-[420px] w-full rounded-md bg-navy-950 object-contain ring-1 ring-navy-800"
                />
              ) : (
                <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-md bg-surface-2 text-xs text-muted">
                  <ImageOff size={20} />
                  Image unavailable
                </div>
              )}
            </Panel>

            {/* Integrity */}
            <Panel
              className="lg:col-span-7"
              title="Cryptographic integrity"
              description="Hashes and signature bound to this record"
              bodyClassName="space-y-5 p-5"
            >
              <HashBlock label="Image SHA-256" value={imageHash} placeholder="Hash unavailable" />

              {signatureData && (
                <>
                  <HashBlock label="Digital signature" value={signatureData.signature} />

                  <dl className="grid grid-cols-2 gap-4">
                    <DataField label="Algorithm" value={signatureData.signature_algorithm} />
                    <DataField label="Signing key" value={signatureData.signing_key_id} mono />
                  </dl>

                  <HashBlock
                    label="Record payload hash"
                    value={signatureData.record_payload_hash}
                  />

                  <div className="flex items-start gap-3 rounded-md border border-success-line bg-success-soft p-3.5">
                    <KeyRound size={15} className="mt-0.5 shrink-0 text-success" />
                    <p className="text-xs leading-5 text-ink-2">
                      <span className="font-semibold text-[#05603A]">
                        Digital signature created.
                      </span>{" "}
                      Signed by the NarcoLens backend using Ed25519. The private
                      signing key remains on the server.
                    </p>
                  </div>
                </>
              )}

              <div className="flex items-start gap-3 rounded-md border border-line bg-surface-2 p-3.5">
                <Fingerprint size={15} className="mt-0.5 shrink-0 text-subtle" />
                <p className="text-xs leading-5 text-muted">
                  <span className="font-semibold text-ink-2">Tamper detection.</span>{" "}
                  The image SHA-256 hash checks whether the stored image changed.
                  The Ed25519 signature provides cryptographic integrity for the
                  record payload.
                </p>
              </div>
            </Panel>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2.5 border-t border-line pt-6 sm:flex-row sm:flex-wrap">
            <Button
              variant="primary"
              size="lg"
              onClick={() => router.push(`/verify?record=${recordId}`)}
            >
              <ShieldCheck size={15} />
              Verify record
            </Button>
            <Button size="lg" onClick={() => router.push("/test-records")}>
              <ClipboardList size={15} />
              View test records
            </Button>
            <Button size="lg" onClick={() => router.push("/test")}>
              <ScanLine size={15} />
              Start new test
            </Button>
            <Button variant="ghost" size="lg" onClick={() => router.push("/")}>
              <Home size={15} />
              Back to dashboard
              <ArrowRight size={14} />
            </Button>
          </div>
        </>
      )}

      <Notice title="Prototype notice.">
        NarcoLens provides presumptive digital analysis for demonstration
        purposes. Results do not replace confirmatory laboratory testing.
      </Notice>
    </div>
  );
}
