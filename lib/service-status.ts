import { useSyncExternalStore } from "react";

import { API_URL } from "@/lib/config";

/*
 * Shared health status of the analysis / signing API.
 * One poller serves every subscriber (top bar, dashboard).
 */

export type ServiceStatus = {
  state: "checking" | "online" | "offline";
  latencyMs: number | null;
  checkedAt: number | null;
};

const INITIAL: ServiceStatus = { state: "checking", latencyMs: null, checkedAt: null };
const POLL_MS = 60_000;

let status: ServiceStatus = INITIAL;
let timer: number | null = null;
const listeners = new Set<() => void>();

function publish(next: ServiceStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

async function check() {
  const started = performance.now();

  try {
    const response = await fetch(`${API_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });

    publish({
      state: response.ok ? "online" : "offline",
      latencyMs: response.ok ? Math.round(performance.now() - started) : null,
      checkedAt: Date.now(),
    });
  } catch {
    publish({ state: "offline", latencyMs: null, checkedAt: Date.now() });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  if (timer === null) {
    void check();
    timer = window.setInterval(check, POLL_MS);
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0 && timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

export function useServiceStatus() {
  return useSyncExternalStore(
    subscribe,
    () => status,
    () => INITIAL
  );
}
