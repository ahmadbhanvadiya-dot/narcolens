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

  /* When the last verification finished (display only) */
  const [checkedAt, setCheckedAt] =
    useState<Date | null>(null);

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
      setCheckedAt(new Date());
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

  const passed = [imageVerified, signatureVerified, payloadHashVerified].filter((v) => v === true).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Verify record"
        description="Recalculate the evidence image hash and check the Ed25519 signature of the stored record payload."
      />

      {/* Lookup */}
      <form
        className="rounded-md border border-line bg-white p-5 shadow-card"
        onSubmit={(event) => {
          event.preventDefault();
          verifyRecord();
        }}
      >
        <label htmlFor="recordId" className="block text-[15px] font-semibold text-ink">
          Record number
        </label>

        <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              size={18}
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
                "h-12 w-full rounded-[5px] border bg-white pl-11 pr-3 font-mono text-base text-ink outline-none transition placeholder:font-sans placeholder:text-[15px] placeholder:text-subtle focus:ring-3",
                inputError
                  ? "border-danger focus:ring-danger/15"
                  : "border-line-strong hover:border-navy-300 focus:border-primary focus:ring-primary/15"
              )}
            />
          </div>

          <Button type="submit" variant="dark" size="lg" disabled={verifying} className="h-12 sm:min-w-[170px]">
            {verifying ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={17} />}
            {verifying ? "Verifying…" : "Verify record"}
          </Button>
        </div>

        <p id="recordId-help" className={cx("mt-2 text-[13px]", inputError ? "text-danger" : "text-muted")}>
          {inputError
            ? message
            : "The record number is printed on the digital record. You can also open a record from Test records."}
        </p>
      </form>

      {/* Idle: procedure */}
      {status === "idle" && (
        <section aria-label="Verification procedure" className="rounded-md border border-line bg-white shadow-card">
          <h2 className="border-b border-line-soft px-6 py-4 text-[15px] font-semibold text-ink">
            What is checked
          </h2>
          <ol className="grid divide-y divide-line-soft md:grid-cols-3 md:divide-x md:divide-y-0">
            <Procedure
              number={1}
              icon={Fingerprint}
              title="Image integrity"
              text="The stored evidence image is downloaded and its SHA-256 hash is compared with the hash recorded at capture."
            />
            <Procedure
              number={2}
              icon={KeyRound}
              title="Digital signature"
              text="The exact signed payload is checked against its Ed25519 signature by the NarcoLens backend."
            />
            <Procedure
              number={3}
              icon={ClipboardList}
              title="Payload hash"
              text="The backend recalculates the payload hash and compares it with the hash stored with the record."
            />
          </ol>
        </section>
      )}

      {/* Verifying */}
      {status === "verifying" && (
        <article aria-live="polite" className="overflow-hidden rounded-md border border-line bg-white shadow-sheet">
          <div className="h-1.5 bg-navy-300" />
          <div className="px-6 py-6 sm:px-8">
            <p className="text-[13px] text-muted">Integrity verification report</p>
            <p className="mt-1 font-mono text-[22px] font-medium text-ink">{recordId.trim() || "—"}</p>
            <span className="mt-4 block h-1 overflow-hidden rounded-full bg-surface-3">
              <span className="block h-full w-2/5 animate-indeterminate rounded-full bg-primary" />
            </span>
          </div>
          <ul className="divide-y divide-line-soft border-t border-line-soft">
            {["Image integrity", "Digital signature", "Payload hash"].map((label) => (
              <li key={label} className="flex items-center gap-3 px-6 py-4 sm:px-8">
                <Loader2 size={18} className="animate-spin text-subtle" />
                <span className="flex-1 text-sm font-semibold text-ink">{label}</span>
                <span className="text-[13px] text-muted">Checking</span>
              </li>
            ))}
          </ul>
        </article>
      )}

      {/* Invalid / not found */}
      {status === "invalid" && (
        <article aria-live="polite" className="animate-fade-in overflow-hidden rounded-md border border-line bg-white shadow-sheet">
          <div className="h-1.5 bg-navy-700" />
          <div className="grid gap-6 px-6 py-6 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
            <div className="min-w-0">
              <p className="text-[13px] text-muted">Integrity verification report</p>
              <p className="mt-1 break-all font-mono text-[22px] font-medium text-ink">{recordId.trim()}</p>
              <p className="mt-2 text-sm text-ink-2">{message}</p>
            </div>
            <Verdict
              tone="invalid"
              icon={FileQuestion}
              title={message === "No record was found with this Record ID." ? "No record found" : "Not retrievable"}
              detail="Nothing was verified"
            />
          </div>
          <div className="border-t border-line-soft bg-surface-2 px-6 py-3.5 sm:px-8">
            <Link href="/test-records" className={buttonClass({ size: "sm" })}>
              Browse test records
            </Link>
          </div>
        </article>
      )}

      {/* Report */}
      {record && !verifying && (
        <article
          aria-live="polite"
          aria-label={`Integrity verification report for ${record.record_id}`}
          className="animate-fade-in overflow-hidden rounded-md border border-line bg-white shadow-sheet"
        >
          <div className={cx("h-1.5", status === "verified" ? "bg-success-mark" : "bg-danger-mark")} />

          {/* Report header */}
          <header className="grid gap-6 px-6 py-6 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
            <div className="min-w-0">
              <p className="text-[13px] text-muted">Integrity verification report</p>
              <p className="mt-1 break-all font-mono text-[24px] font-medium leading-tight text-ink">
                {record.record_id}
              </p>
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
                <div className="flex gap-1.5">
                  <dt className="text-muted">Case</dt>
                  <dd className="font-mono font-medium text-ink">{record.case_id || "—"}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted">Checked</dt>
                  <dd className="font-medium text-ink">
                    {checkedAt
                      ? checkedAt.toLocaleString([], {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })
                      : "—"}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted">Methods</dt>
                  <dd className="font-medium text-ink">SHA-256, Ed25519</dd>
                </div>
              </dl>
            </div>

            {status === "verified" ? (
              <Verdict tone="verified" icon={ShieldCheck} title="Verified" detail={`${passed} of 3 checks passed`} />
            ) : (
              <Verdict tone="failed" icon={ShieldX} title="Not verified" detail={`${passed} of 3 checks passed`} />
            )}
          </header>

          {message && (
            <p
              className={cx(
                "border-y px-6 py-3 text-[13px] sm:px-8",
                status === "verified"
                  ? "border-success-line bg-success-soft text-ink-2"
                  : "border-danger-line bg-danger-soft text-ink-2"
              )}
            >
              {message}
            </p>
          )}

          {/* Checks */}
          <section className="px-6 py-6 sm:px-8">
            <h2 className="text-[15px] font-semibold text-ink">Checks</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-line text-xs font-semibold text-muted">
                    <th scope="col" className="w-10 pb-2" />
                    <th scope="col" className="pb-2">Check</th>
                    <th scope="col" className="pb-2">Compared</th>
                    <th scope="col" className="pb-2 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  <CheckRow
                    label="Image integrity"
                    detail="SHA-256 of the stored image against the recorded hash"
                    verified={imageVerified}
                  />
                  <CheckRow
                    label="Digital signature"
                    detail="Ed25519 signature over the stored payload"
                    verified={signatureVerified}
                  />
                  <CheckRow
                    label="Payload hash"
                    detail="Recalculated payload hash against the stored hash"
                    verified={payloadHashVerified}
                  />
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid border-t border-line-soft lg:grid-cols-12">
            {/* Technical detail */}
            <div className="min-w-0 divide-y divide-line-soft lg:col-span-8">
              <section className="px-6 py-6 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-semibold text-ink">Image integrity</h2>
                  <CheckPill verified={imageVerified} />
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  SHA-256 of the image currently in storage, compared with the hash recorded at capture.
                </p>
                <div className="mt-4 space-y-4">
                  <HashBlock label="Recorded SHA-256" value={record.image_hash} placeholder="No stored hash" />
                  <HashBlock
                    label="Recalculated SHA-256"
                    value={calculatedHash}
                    placeholder="Not calculated"
                    state={calculatedHash ? (imageVerified ? "match" : "mismatch") : null}
                  />
                </div>
              </section>

              <section className="px-6 py-6 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-semibold text-ink">Digital signature</h2>
                  <CheckPill verified={signatureState} />
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  Verification of the exact signed payload with the NarcoLens public key.
                </p>

                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted">Algorithm</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink">{record.signature_algorithm || "—"}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Signing key</dt>
                    <dd className="mt-0.5 break-all font-mono text-[13px] text-ink">{record.signing_key_id || "—"}</dd>
                  </div>
                </dl>

                <div className="mt-4 space-y-4">
                  <HashBlock
                    label="Stored payload hash"
                    value={record.record_payload_hash}
                    placeholder="No stored payload hash"
                  />
                  <HashBlock
                    label="Recalculated payload hash"
                    value={calculatedPayloadHash}
                    placeholder="Not calculated"
                    state={calculatedPayloadHash ? (payloadHashVerified ? "match" : "mismatch") : null}
                  />
                </div>

                {!record.record_payload && (
                  <p className="mt-4 text-[13px] leading-5 text-muted">
                    This record was created before signed payloads were stored, so its
                    signature cannot be verified.
                  </p>
                )}
              </section>
            </div>

            {/* Record metadata */}
            <aside className="min-w-0 border-t border-line-soft bg-surface-2 lg:col-span-4 lg:border-l lg:border-t-0">
              <section className="px-6 py-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-semibold text-ink">Record</h2>
                  <ResultBadge result={record.result} />
                </div>
                <dl className="mt-2 divide-y divide-line">
                  <DataRow label="Test kit" value={record.test_kit || "—"} />
                  <DataRow label="Method" value={record.reagent || "—"} />
                  <DataRow
                    label="Profile"
                    mono
                    value={record.profile_id ? `${record.profile_id} v${record.profile_version || "—"}` : "—"}
                  />
                  <DataRow label="Result" value={record.result || "—"} />
                  <DataRow label="Confidence" value={formatConfidence(record.confidence)} />
                  <DataRow label="Operator" value={record.operator_id || "—"} mono />
                  <DataRow label="Tested" value={formatDate(record.tested_at)} />
                  <DataRow label="Stored status" value={record.verification_status || "—"} />
                  <DataRow
                    label="Location"
                    mono
                    value={
                      record.latitude != null && record.longitude != null
                        ? `${record.latitude.toFixed(6)}, ${record.longitude.toFixed(6)}`
                        : "Not recorded"
                    }
                  />
                </dl>
              </section>

              <section className="border-t border-line px-6 py-6">
                <h2 className="text-[15px] font-semibold text-ink">Evidence image</h2>
                <figure className="mt-3">
                  {evidenceUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={evidenceUrl}
                      alt={`Evidence image for ${record.record_id}`}
                      className="max-h-[300px] w-full animate-fade-in rounded-[4px] border border-line bg-navy-950 object-contain"
                    />
                  ) : (
                    <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-[4px] border border-line bg-white text-[13px] text-muted">
                      <ImageOff size={20} />
                      Image not available
                    </div>
                  )}
                  <figcaption className="mt-2 text-xs text-muted">
                    Image as currently held in storage.
                  </figcaption>
                </figure>
              </section>
            </aside>
          </div>
        </article>
      )}

      <Notice title="Integrity note.">
        SHA-256 verification confirms that the stored image matches its recorded
        hash. Ed25519 verification confirms that the stored record payload has
        not been altered since it was signed. Neither check certifies the
        field-test result or replaces confirmatory laboratory analysis.
      </Notice>
    </div>
  );
}

/*
 * ------------------------------------------------------
 * UI components
 * ------------------------------------------------------
 */

const VERDICT_TONES = {
  verified: { box: "border-success-mark text-success", icon: "bg-success-mark" },
  failed: { box: "border-danger-mark text-danger", icon: "bg-danger-mark" },
  invalid: { box: "border-navy-700 text-ink", icon: "bg-navy-700" },
} as const;

function Verdict({
  tone,
  icon: Icon,
  title,
  detail,
}: {
  tone: keyof typeof VERDICT_TONES;
  icon: LucideIcon;
  title: string;
  detail: string;
}) {
  const style = VERDICT_TONES[tone];

  return (
    <div className={cx("flex animate-pop-in items-center gap-4 rounded-md border-2 bg-white px-5 py-4 md:min-w-[250px]", style.box)}>
      <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white", style.icon)}>
        <Icon size={22} />
      </span>
      <div>
        <p className="text-xl font-bold leading-tight">{title}</p>
        <p className="mt-0.5 text-[13px] font-medium text-muted">{detail}</p>
      </div>
    </div>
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
    <tr>
      <td className="py-3.5">
        {verified === true ? (
          <CheckCircle2 size={20} className="animate-pop-in text-success-mark" />
        ) : verified === false ? (
          <XCircle size={20} className="animate-pop-in text-danger-mark" />
        ) : (
          <Circle size={20} className="text-line-strong" />
        )}
      </td>
      <th scope="row" className="py-3.5 pr-4 text-sm font-semibold text-ink">
        {label}
      </th>
      <td className="py-3.5 pr-4 text-[13px] text-muted">{detail}</td>
      <td className="py-3.5 text-right">
        <CheckPill verified={verified} />
      </td>
    </tr>
  );
}

function CheckPill({ verified }: { verified: boolean | null }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[4px] border px-2 text-xs font-semibold transition-colors duration-300",
        verified === true && "border-success-line bg-success-soft text-success",
        verified === false && "border-danger-line bg-danger-soft text-danger",
        verified === null && "border-line bg-surface-2 text-muted"
      )}
    >
      {verified === true ? "Passed" : verified === false ? "Failed" : "Not run"}
    </span>
  );
}

function Procedure({
  number,
  icon: Icon,
  title,
  text,
}: {
  number: number;
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <li className="px-6 py-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
          {number}
        </span>
        <Icon size={17} className="text-subtle" />
      </div>
      <p className="mt-3 text-[15px] font-semibold text-ink">{title}</p>
      <p className="mt-1 text-[13px] leading-5 text-muted">{text}</p>
    </li>
  );
}
