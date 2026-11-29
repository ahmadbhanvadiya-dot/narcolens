import { supabase } from "@/lib/supabase";

/*
 * Row shape of the `test_records` table.
 */
export type TestRecord = {
  id: string;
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
  created_at: string | null;
  image_hash: string | null;
  image_path: string | null;
  verification_status: string | null;
  record_payload: Record<string, unknown> | null;
  signature: string | null;
  signature_algorithm: string | null;
  signing_key_id: string | null;
  record_payload_hash: string | null;
};

export async function fetchTestRecords() {
  const { data, error } = await supabase
    .from("test_records")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as TestRecord[];
}

/* ---------------------------------------------------------
 * Result helpers
 * --------------------------------------------------------- */

export type ResultKind =
  | "negative"
  | "positive"
  | "inconclusive"
  | "unknown";

export const RESULT_KINDS: Exclude<ResultKind, "unknown">[] = [
  "negative",
  "positive",
  "inconclusive",
];

export const RESULT_LABEL: Record<ResultKind, string> = {
  negative: "Negative",
  positive: "Positive",
  inconclusive: "Inconclusive",
  unknown: "Unknown",
};

/* Chart / indicator colours per result */
export const RESULT_COLOR: Record<ResultKind, string> = {
  negative: "#2F8A5B",
  positive: "#C2463C",
  inconclusive: "#C48F1F",
  unknown: "#9AA6B6",
};

export function resultKind(result: string | null | undefined): ResultKind {
  const normalized = result?.trim().toLowerCase();

  if (normalized === "negative") return "negative";
  if (normalized === "positive") return "positive";
  if (normalized === "inconclusive") return "inconclusive";

  return "unknown";
}

/* A record carries a complete signed payload */
export function isSigned(record: TestRecord) {
  return Boolean(
    record.signature &&
      record.record_payload &&
      record.record_payload_hash
  );
}

export function recordDate(record: TestRecord) {
  return record.tested_at || record.created_at;
}

/* ---------------------------------------------------------
 * Formatting
 * --------------------------------------------------------- */

function parse(date: string | null | undefined) {
  if (!date) return null;

  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(date: string | null | undefined) {
  const parsed = parse(date);

  return parsed
    ? parsed.toLocaleDateString([], {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
}

export function formatTime(date: string | null | undefined) {
  const parsed = parse(date);

  return parsed
    ? parsed.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
}

export function formatDateTime(date: string | null | undefined) {
  const parsed = parse(date);

  return parsed
    ? parsed.toLocaleString([], {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
}

export function formatRelative(date: string | null | undefined) {
  const parsed = parse(date);

  if (!parsed) return "—";

  const seconds = Math.round((Date.now() - parsed.getTime()) / 1000);

  if (seconds < 60) return "Just now";

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;

  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;

  return formatDate(date);
}

export function formatLocation(
  latitude: number | null,
  longitude: number | null,
  digits = 4
) {
  if (latitude == null || longitude == null) {
    return null;
  }

  return `${latitude.toFixed(digits)}, ${longitude.toFixed(digits)}`;
}

export function formatConfidence(confidence: number | null | undefined) {
  return typeof confidence === "number"
    ? `${confidence.toFixed(1)}%`
    : "—";
}

/* Local calendar-day key, e.g. 2026-11-29 */
export function dayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}
