"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  ClipboardList,
  FileQuestion,
  Fingerprint,
  ImageOff,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  ShieldX,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { ResultBadge } from "@/app/components/badges";
import {
  Button,
  DataRow,
  HashBlock,
  Notice,
  PageHeader,
  Panel,
  Skeleton,
  buttonClass,
  cx,
} from "@/app/components/ui";
import { API_URL } from "@/lib/config";
import { formatConfidence } from "@/lib/records";
import { supabase } from "@/lib/supabase";

type TestRecord = {
  record_id: string;
  case_id: string | null;
  test_kit: string | null;
  reagent: string | null;
  profile_id: string | null;
  profile_version: string | null;

  result: string | null;
  confidence: number | null;
  operator_id: string | null;

  latitude: number | null;
  longitude: number | null;

  tested_at: string | null;

  image_hash: string | null;
  image_path: string | null;

  verification_status: string | null;

  record_payload: Record<string, unknown> | null;

  signature: string | null;
  signature_algorithm: string | null;
  signing_key_id: string | null;
  record_payload_hash: string | null;
};

export default function VerifyPage() {
  const [recordId, setRecordId] = useState("");

  const [record, setRecord] =
    useState<TestRecord | null>(null);

  const [verifying, setVerifying] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [imageVerified, setImageVerified] =
    useState<boolean | null>(null);

  const [signatureVerified, setSignatureVerified] =
    useState<boolean | null>(null);

  const [payloadHashVerified, setPayloadHashVerified] =
    useState<boolean | null>(null);

  const [overallVerified, setOverallVerified] =
    useState<boolean | null>(null);

  const [calculatedHash, setCalculatedHash] =
    useState("");

  const [calculatedPayloadHash, setCalculatedPayloadHash] =
    useState("");

  /* Object URL of the downloaded evidence image (display only) */
  const [evidenceUrl, setEvidenceUrl] =
    useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (evidenceUrl) URL.revokeObjectURL(evidenceUrl);
    };
  }, [evidenceUrl]);

  /*
   * ------------------------------------------------------
   * Automatically verify ?record=...
   * ------------------------------------------------------
   */

  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const id = params.get("record");

    if (id) {
      setRecordId(id);
      verifyRecord(id);
    }
  }, []);

  /*
   * ------------------------------------------------------
   * SHA-256
   * ------------------------------------------------------
   */

  async function generateSHA256(
    data: ArrayBuffer
  ) {
    const hashBuffer =
      await crypto.subtle.digest(
        "SHA-256",
        data
      );

    return Array.from(
      new Uint8Array(hashBuffer)
    )
      .map((byte) =>
        byte.toString(16).padStart(2, "0")
      )
      .join("");
  }

  /*
   * ------------------------------------------------------
   * Verify record
   * ------------------------------------------------------
   */

  async function verifyRecord(
    suppliedId?: string
  ) {
    const id = (
      suppliedId ?? recordId
    ).trim();

    if (!id) {
      setMessage(
        "Please enter a Record ID."
      );

      setRecord(null);
      setImageVerified(null);
      setSignatureVerified(null);
      setPayloadHashVerified(null);
      setOverallVerified(null);

      setCalculatedHash("");
      setCalculatedPayloadHash("");

      return;
    }

    try {
      setVerifying(true);
      setMessage("");

      setRecord(null);

      setImageVerified(null);
      setSignatureVerified(null);
      setPayloadHashVerified(null);
      setOverallVerified(null);

      setCalculatedHash("");
      setCalculatedPayloadHash("");
      setEvidenceUrl(null);

      /*
       * --------------------------------------------------
       * Retrieve record
       * --------------------------------------------------
       */

      const {
        data,
        error,
      } = await supabase
        .from("test_records")
        .select("*")
        .eq("record_id", id)
        .maybeSingle();

      if (error) {
        throw new Error(
          error.message
        );
      }

      if (!data) {
        setMessage(
          "No record was found with this Record ID."
        );

        return;
      }

      setRecord(data);

      /*
       * --------------------------------------------------
       * IMAGE SHA-256 VERIFICATION
       * --------------------------------------------------
       */

      let imageHashMatches = false;

      if (
        data.image_path &&
        data.image_hash
      ) {
        const {
          data: image,
          error: imageError,
        } = await supabase.storage
          .from("test-images")
          .download(
            data.image_path
          );

        if (imageError) {
          throw new Error(
            `Unable to retrieve stored image: ${imageError.message}`
          );
        }

        if (!image) {
          throw new Error(
            "Stored image could not be retrieved."
          );
        }

        setEvidenceUrl(
          URL.createObjectURL(image)
        );

        const buffer =
          await image.arrayBuffer();

        const currentHash =
          await generateSHA256(
            buffer
          );

        setCalculatedHash(
          currentHash
        );

        imageHashMatches =
          currentHash.toLowerCase() ===
          data.image_hash.toLowerCase();

        setImageVerified(
          imageHashMatches
        );
      } else {
        setImageVerified(false);
      }

      /*
       * --------------------------------------------------
       * DIGITAL SIGNATURE VERIFICATION
       * --------------------------------------------------
       *
       * IMPORTANT:
       *
       * We now use the EXACT payload that was stored
       * when the record was originally signed.
       *
       * This prevents timestamp / serialization changes
       * from causing a false signature failure.
       * --------------------------------------------------
       */

      let signatureMatches = false;
      let payloadHashMatches = false;

      if (
        data.record_payload &&
        data.signature &&
        data.record_payload_hash
      ) {
        const payload =
          data.record_payload;

        const verificationResponse =
          await fetch(
            `${API_URL}/verify-signature`,
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body: JSON.stringify({
                payload,
                signature:
                  data.signature,
              }),
            }
          );

        const verification =
          await verificationResponse
            .json();

        if (!verificationResponse.ok) {
          throw new Error(
            verification.detail ||
              "Digital signature verification failed."
          );
        }

        /*
         * Verify Ed25519 signature.
         */

        signatureMatches =
          verification.signature_valid ===
          true;

        setSignatureVerified(
          signatureMatches
        );

        /*
         * Compare the backend's recalculated
         * payload hash with the stored hash.
         */

        if (
          verification.record_payload_hash
        ) {
          const calculatedHash =
            verification.record_payload_hash;

          setCalculatedPayloadHash(
            calculatedHash
          );

          payloadHashMatches =
            calculatedHash.toLowerCase() ===
            data.record_payload_hash.toLowerCase();
        }

        setPayloadHashVerified(
          payloadHashMatches
        );
      } else {
        /*
         * Old records created before record_payload
         * was added cannot perform digital verification.
         */

        setSignatureVerified(
          false
        );

        setPayloadHashVerified(
          false
        );
      }

      /*
       * --------------------------------------------------
       * OVERALL VERIFICATION
       * --------------------------------------------------
       */

      const completeVerification =
        imageHashMatches &&
        signatureMatches &&
        payloadHashMatches;

      setOverallVerified(
        completeVerification
      );

      if (completeVerification) {
        setMessage(
          "Record integrity verified successfully. Image hash, digital signature, and signed payload hash all match."
        );
      } else {
        setMessage(
          "Record found, but one or more integrity checks failed."
        );
      }

    } catch (error) {
      console.error(
        "Unable to verify record:",
        error
      );

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify the record."
      );

      setOverallVerified(false);

    } finally {
      setVerifying(false);
    }
  }

  /*
   * ------------------------------------------------------
   * Date formatting
   * ------------------------------------------------------
   */

  function formatDate(
    date: string | null
  ) {
    if (!date) {
      return "—";
    }

    return new Date(
      date
    ).toLocaleString();
  }

  /*
   * ------------------------------------------------------
   * UI
   * ------------------------------------------------------
   */

  const inputError = message === "Please enter a Record ID.";

  const status: "idle" | "verifying" | "verified" | "failed" | "invalid" =
    verifying
      ? "verifying"
      : record && overallVerified === true
        ? "verified"
        : record && overallVerified === false
          ? "failed"
          : !record && message && !inputError
            ? "invalid"
            : "idle";

  const signatureState =
    signatureVerified === true && payloadHashVerified === true
      ? true
      : signatureVerified === false || payloadHashVerified === false
        ? false
        : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Record verification"
        title="Verify digital record"
        description="Recalculate the evidence image hash and check the Ed25519 signature of the stored record payload."
      />

      {/* Search */}
      <Panel bodyClassName="p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            verifyRecord();
          }}
        >
          <label htmlFor="recordId" className="block text-[13px] font-medium text-ink">
            Record ID
          </label>

          <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle"
              />
              <input
                id="recordId"
                type="text"
                value={recordId}
                onChange={(e) => setRecordId(e.target.value)}
                placeholder="e.g. NLC-1764421873000"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={inputError || undefined}
                aria-describedby="recordId-help"
                className={cx(
                  "h-11 w-full rounded-md border bg-white pl-10 pr-3 font-mono text-sm text-ink outline-none transition placeholder:font-sans placeholder:text-subtle focus:ring-3",
                  inputError
                    ? "border-danger focus:ring-danger/10"
                    : "border-line focus:border-primary focus:ring-primary/10"
                )}
              />
            </div>

            <Button type="submit" variant="primary" size="lg" disabled={verifying}>
              {verifying ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <ShieldCheck size={15} />
              )}
              {verifying ? "Verifying…" : "Verify record"}
            </Button>
          </div>

          <p
            id="recordId-help"
            className={cx("mt-2 text-xs", inputError ? "text-danger" : "text-muted")}
          >
            {inputError
              ? message
              : "Enter the record identifier printed on the digital record, or open a record from Test Records."}
          </p>
        </form>
      </Panel>

      {/* Idle: explanation */}
      {status === "idle" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Explainer
            icon={Fingerprint}
            title="Image integrity"
            text="The stored evidence image is downloaded and its SHA-256 hash is compared with the hash recorded at capture."
          />
          <Explainer
            icon={KeyRound}
            title="Digital signature"
            text="The exact signed payload is checked against its Ed25519 signature by the NarcoLens backend."
          />
          <Explainer
            icon={ClipboardList}
            title="Payload hash"
            text="The backend recalculates the payload hash and compares it with the hash stored with the record."
          />
        </div>
      )}

      {/* Verifying */}
      {status === "verifying" && (
        <Panel bodyClassName="p-5" className="animate-fade-in">
          <div className="flex items-center gap-4" aria-live="polite">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-primary-soft text-primary">
              <Loader2 size={20} className="animate-spin" />
            </span>
            <div className="flex-1 space-y-2">
              <p className="text-sm font-semibold text-ink">Running integrity checks…</p>
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        </Panel>
      )}

      {/* Invalid / not found */}
      {status === "invalid" && (
        <StatusBanner
          tone="invalid"
          icon={FileQuestion}
          label="Invalid record"
          title={
            message === "No record was found with this Record ID."
              ? "No record matches this ID"
              : "Record could not be retrieved"
          }
          text={message}
          recordId={recordId.trim()}
        />
      )}

      {/* Result */}
      {record && !verifying && (
        <>
          {status === "verified" ? (
            <StatusBanner
              tone="verified"
              icon={ShieldCheck}
              label="Verified"
              title="Record integrity verified"
              text={message}
              recordId={record.record_id}
            />
          ) : (
            <StatusBanner
              tone="failed"
              icon={ShieldX}
              label="Unverified"
              title="Record integrity could not be confirmed"
              text={message}
              recordId={record.record_id}
            />
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              {/* Checks */}
              <Panel title="Integrity checks" bodyClassName="divide-y divide-line">
                <CheckRow
                  label="Image integrity"
                  detail="SHA-256 of stored image matches recorded hash"
                  verified={imageVerified}
                />
                <CheckRow
                  label="Digital signature"
                  detail="Ed25519 signature over the stored payload"
                  verified={signatureVerified}
                />
                <CheckRow
                  label="Payload hash"
                  detail="Recalculated payload hash matches stored hash"
                  verified={payloadHashVerified}
                />
              </Panel>

              {/* Image integrity */}
              <Panel
                title="Image integrity check"
                description="SHA-256 comparison between the recorded hash and the currently stored image."
                actions={<CheckPill verified={imageVerified} />}
                bodyClassName="space-y-4 p-5"
              >
                <HashBlock
                  label="Stored SHA-256"
                  value={record.image_hash}
                  placeholder="No stored hash"
                />
                <HashBlock
                  label="Recalculated SHA-256"
                  value={calculatedHash}
                  placeholder="Not calculated"
                  state={
                    calculatedHash
                      ? imageVerified
                        ? "match"
                        : "mismatch"
                      : null
                  }
                />
              </Panel>

              {/* Digital signature */}
              <Panel
                title="Digital signature verification"
                description="Verification of the exact signed record payload using the NarcoLens signing key."
                actions={<CheckPill verified={signatureState} />}
                bodyClassName="space-y-4 p-5"
              >
                <dl className="grid grid-cols-1 gap-4 rounded-md border border-line bg-surface-2 px-4 py-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] font-medium text-muted">Algorithm</dt>
                    <dd className="mt-0.5 text-[13px] font-medium text-ink">
                      {record.signature_algorithm || "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-medium text-muted">Signing key ID</dt>
                    <dd className="mt-0.5 break-all font-mono text-xs font-medium text-ink">
                      {record.signing_key_id || "—"}
                    </dd>
                  </div>
                </dl>

                <HashBlock
                  label="Stored record payload hash"
                  value={record.record_payload_hash}
                  placeholder="No stored payload hash"
                />
                <HashBlock
                  label="Recalculated record payload hash"
                  value={calculatedPayloadHash}
                  placeholder="Not calculated"
                  state={
                    calculatedPayloadHash
                      ? payloadHashVerified
                        ? "match"
                        : "mismatch"
                      : null
                  }
                />

                {!record.record_payload && (
                  <p className="text-xs leading-5 text-muted">
                    This record was created before signed payloads were stored,
                    so its digital signature cannot be verified.
                  </p>
                )}
              </Panel>
            </div>

            {/* Metadata column */}
            <div className="space-y-6 lg:col-span-4">
              <Panel
                title="Record metadata"
                actions={<ResultBadge result={record.result} />}
                bodyClassName="px-5 py-2"
              >
                <dl className="divide-y divide-line">
                  <DataRow label="Record ID" value={record.record_id} mono />
                  <DataRow label="Case ID" value={record.case_id || "—"} mono />
                  <DataRow label="Test kit" value={record.test_kit || "—"} />
                  <DataRow label="Reagent" value={record.reagent || "—"} />
                  <DataRow
                    label="Profile"
                    mono
                    value={
                      record.profile_id
                        ? `${record.profile_id} v${record.profile_version || "—"}`
                        : "—"
                    }
                  />
                  <DataRow label="Result" value={record.result || "—"} />
                  <DataRow label="Confidence" value={formatConfidence(record.confidence)} />
                  <DataRow label="Operator" value={record.operator_id || "—"} mono />
                  <DataRow label="Tested at" value={formatDate(record.tested_at)} />
                  <DataRow
                    label="Stored status"
                    value={record.verification_status || "—"}
                  />
                </dl>
              </Panel>

              <Panel title="Test location" bodyClassName="p-5">
                {record.latitude != null && record.longitude != null ? (
                  <div className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2.5">
                    <MapPin size={14} className="shrink-0 text-primary" />
                    <span className="font-mono text-xs text-ink">
                      {record.latitude.toFixed(6)}, {record.longitude.toFixed(6)}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-muted">No GPS coordinates stored.</p>
                )}
              </Panel>

              <Panel title="Evidence image" bodyClassName="p-4">
                {evidenceUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={evidenceUrl}
                    alt={`Evidence image for ${record.record_id}`}
                    className="max-h-[320px] w-full animate-fade-in rounded-md bg-navy-950 object-contain ring-1 ring-navy-800"
                  />
                ) : (
                  <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-md bg-surface-2 text-xs text-muted">
                    <ImageOff size={18} />
                    Image not available
                  </div>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}

      <Notice title="Integrity note.">
        SHA-256 verification confirms that the stored image matches its
        recorded hash. Ed25519 verification confirms that the exact stored
        record payload has not been altered since it was signed. These
        integrity checks do not certify the underlying field-test result or
        replace confirmatory laboratory analysis.
      </Notice>
    </div>
  );
}

/*
 * ------------------------------------------------------
 * UI components
 * ------------------------------------------------------
 */

const BANNER_TONES = {
  verified: {
    box: "border-success-line bg-success-soft",
    icon: "bg-success text-white",
    label: "bg-white text-success border-success-line",
    title: "text-[#05603A]",
  },
  failed: {
    box: "border-danger-line bg-danger-soft",
    icon: "bg-danger text-white",
    label: "bg-white text-danger border-danger-line",
    title: "text-[#912018]",
  },
  invalid: {
    box: "border-line-strong bg-white",
    icon: "bg-navy-800 text-white",
    label: "bg-surface-2 text-ink-2 border-line",
    title: "text-ink",
  },
} as const;

function StatusBanner({
  tone,
  icon: Icon,
  label,
  title,
  text,
  recordId,
}: {
  tone: keyof typeof BANNER_TONES;
  icon: LucideIcon;
  label: string;
  title: string;
  text: string;
  recordId: string;
}) {
  const style = BANNER_TONES[tone];

  return (
    <section
      aria-live="polite"
      className={cx(
        "flex animate-pop-in flex-col gap-4 rounded-lg border p-5 shadow-card sm:flex-row sm:items-center",
        style.box
      )}
    >
      <span
        className={cx(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-lg",
          style.icon
        )}
      >
        <Icon size={24} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={cx("text-base font-semibold", style.title)}>{title}</h2>
          <span
            className={cx(
              "rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
              style.label
            )}
          >
            {label}
          </span>
        </div>
        {recordId && (
          <p className="mt-1 break-all font-mono text-[13px] text-ink">{recordId}</p>
        )}
        {text && <p className="mt-1 text-xs leading-5 text-ink-2">{text}</p>}
      </div>

      {tone === "invalid" && (
        <Link href="/test-records" className={buttonClass({ size: "sm" })}>
          Browse records
        </Link>
      )}
    </section>
  );
}

function CheckRow({
  label,
  detail,
  verified,
}: {
  label: string;
  detail: string;
  verified: boolean | null;
}) {
  return (
    <div className="flex items-center gap-3 px-5 py-3.5">
      {verified === true ? (
        <CheckCircle2 size={18} className="shrink-0 animate-pop-in text-success" />
      ) : verified === false ? (
        <XCircle size={18} className="shrink-0 animate-pop-in text-danger" />
      ) : (
        <Circle size={18} className="shrink-0 text-line-strong" />
      )}

      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink">{label}</p>
        <p className="text-xs text-muted">{detail}</p>
      </div>

      <CheckPill verified={verified} />
    </div>
  );
}

function CheckPill({ verified }: { verified: boolean | null }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[11px] font-medium",
        verified === true && "border-success-line bg-success-soft text-success",
        verified === false && "border-danger-line bg-danger-soft text-danger",
        verified === null && "border-line bg-surface-2 text-muted"
      )}
    >
      {verified === true ? "Verified" : verified === false ? "Failed" : "Pending"}
    </span>
  );
}

function Explainer({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-white p-5 shadow-card">
      <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line text-ink-2">
        <Icon size={16} />
      </span>
      <p className="mt-3 text-[13px] font-semibold text-ink">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted">{text}</p>
    </div>
  );
}
