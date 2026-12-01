import { useSyncExternalStore } from "react";
import { buildEmptyDatabase, buildSeedDatabase } from "./seed";
import type { Database, NotificationKind } from "./types";
import { nowIn } from "./utils";

/**
 * Single source of truth for the demo. Every service reads and writes here.
 * Persisted in localStorage, so it is demo data only: never put real patient
 * information or credentials in it.
 */
export const STORAGE_KEY = "clinicflow_mock_db_v1";

const LISTS = ["patients", "doctors", "appointments", "records", "notes", "leads", "payments", "expenses", "staff", "activity", "notifications"] as const;

type Snapshot = { db: Database; problem: "" | "corrupt" | "unavailable" };

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function isDatabase(value: unknown): value is Database {
  const db = value as Database | null;
  return !!db && db.version === 1 && LISTS.every((key) => Array.isArray(db[key])) && !!db.settings?.clinic && !!db.onboarding && !!db.counters;
}

function read(): Snapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const db = buildSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      return { db, problem: "" };
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isDatabase(parsed)) return { db: parsed, problem: "" };
    } catch {
      /* handled below */
    }
    // Don't silently overwrite: the UI offers a restore.
    return { db: buildEmptyDatabase(), problem: "corrupt" };
  } catch {
    return { db: buildSeedDatabase(), problem: "unavailable" };
  }
}

function current(): Snapshot {
  return (snapshot ??= read());
}

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export const getDb = () => current().db;

/** Applies a change atomically: if `change` throws, nothing is saved. */
export function mutate<T>(change: (db: Database) => T): T {
  if (current().problem === "corrupt") throw new Error("Demo data is damaged. Restore the seed data first.");
  const draft = structuredClone(current().db);
  const result = change(draft);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    throw new Error("Couldn’t save: browser storage is full or blocked. Try a smaller image or reset the demo data.");
  }
  publish({ db: draft, problem: "" });
  return result;
}

function replace(db: Database) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw new Error("Couldn’t save: browser storage is full or blocked.");
  }
  publish({ db, problem: "" });
}

/** Reload the sample clinic. */
export const restoreSeedData = () => replace(buildSeedDatabase());
/** Remove every record and start with an empty clinic. */
export const resetDemoData = () => replace(buildEmptyDatabase());

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) publish(read());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useDb = () => useSyncExternalStore(subscribe, () => current()).db;
export const useDbProblem = () => useSyncExternalStore(subscribe, () => current()).problem;

/* ── helpers used by the services ─────────────────────────────────────── */

/** Simulated network latency so loading states are real. */
export const latency = (ms = 300) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function write<T>(change: (db: Database) => T): Promise<T> {
  await latency();
  return mutate(change);
}

export function nextId(db: Database, prefix: string): string {
  db.counters[prefix] = (db.counters[prefix] ?? 0) + 1;
  return `${prefix}-${String(db.counters[prefix]).padStart(4, "0")}`;
}

export const today = (db: Database) => nowIn(db.settings.clinic.timezone).date;
export const stamp = (db: Database) => {
  const now = nowIn(db.settings.clinic.timezone);
  return `${now.date}T${now.time}`;
};

export function notify(db: Database, kind: NotificationKind, text: string, href: string) {
  if (!db.settings.notifications[kind]) return;
  db.notifications.unshift({ id: nextId(db, "NTF"), kind, text, href, at: stamp(db), read: false });
  db.notifications.length = Math.min(db.notifications.length, 40);
}

export function logActivity(db: Database, text: string) {
  db.activity.unshift({ id: nextId(db, "ACT"), text, at: stamp(db) });
  db.activity.length = Math.min(db.activity.length, 60);
}

export function find<T extends { id: string }>(rows: T[], id: string, label: string): T {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`${label} not found. It may have been removed.`);
  return row;
}
