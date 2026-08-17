/**
 * Persistenca stanja retention pozivov (per naprava, localStorage).
 * Beleži: kdaj prikazano, kdaj zaprto, kdaj izvedeno, števec in cooldown.
 */
import type { RetentionAction } from "./actions";

const KEY = "t5.retention.v1";

/** Igralni dan se obrne ob 5:00 po ljubljanskem času (isti zamik kot povsod). */
export function gameDayKey(now = new Date()): string {
  const lj = new Date(now.getTime() + 2 * 60 * 60 * 1000); // UTC+2
  lj.setUTCHours(lj.getUTCHours() - 5);
  return lj.toISOString().slice(0, 10);
}

export interface ActionState {
  shownAt: number | null;
  dismissedAt: number | null;
  completedAt: number | null;
  snoozeUntil: number | null;
  count: number;
}

export interface RetentionState {
  /** Igralni dan zadnjega prikazanega poziva (globalni cooldown 1/dan). */
  lastPromptDay: string | null;
  actions: Partial<Record<RetentionAction, ActionState>>;
}

const EMPTY_ACTION: ActionState = {
  shownAt: null,
  dismissedAt: null,
  completedAt: null,
  snoozeUntil: null,
  count: 0,
};

const EMPTY: RetentionState = { lastPromptDay: null, actions: {} };

function safeParse(raw: string | null): RetentionState | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as RetentionState;
    if (!p || typeof p !== "object") return null;
    return { lastPromptDay: p.lastPromptDay ?? null, actions: p.actions ?? {} };
  } catch {
    return null;
  }
}

/** Enkratna migracija starih PWA ključev, da že namenščeni/zavrnjeni ne dobijo poziva znova. */
function migrateFromPwa(): RetentionState {
  const state: RetentionState = { lastPromptDay: null, actions: {} };
  try {
    const installed = localStorage.getItem("t5.pwa.installed.v1") === "1";
    const dismissed = Number(localStorage.getItem("t5.pwa.installDismissedAt.v1") ?? 0);
    if (installed || dismissed) {
      state.actions.INSTALL_PWA = {
        ...EMPTY_ACTION,
        completedAt: installed ? Date.now() : null,
        dismissedAt: dismissed || null,
        snoozeUntil: dismissed ? dismissed + 7 * 24 * 60 * 60 * 1000 : null,
        count: dismissed ? 1 : 0,
      };
    }
  } catch {
    /* ignore */
  }
  return state;
}

export function readState(): RetentionState {
  if (typeof localStorage === "undefined") return EMPTY;
  const existing = safeParse(localStorage.getItem(KEY));
  if (existing) return existing;
  const migrated = migrateFromPwa();
  writeState(migrated);
  return migrated;
}

export function writeState(state: RetentionState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function actionState(action: RetentionAction, state = readState()): ActionState {
  return { ...EMPTY_ACTION, ...(state.actions[action] ?? {}) };
}

function update(action: RetentionAction, patch: Partial<ActionState>) {
  const state = readState();
  state.actions[action] = { ...actionState(action, state), ...patch };
  writeState(state);
}

export function recordShown(action: RetentionAction) {
  const state = readState();
  const prev = actionState(action, state);
  state.actions[action] = { ...prev, shownAt: Date.now(), count: prev.count + 1 };
  state.lastPromptDay = gameDayKey();
  writeState(state);
}

export function recordDismissed(action: RetentionAction, quietDays: number) {
  const now = Date.now();
  update(action, { dismissedAt: now, snoozeUntil: now + quietDays * 24 * 60 * 60 * 1000 });
}

export function recordCompleted(action: RetentionAction) {
  update(action, { completedAt: Date.now(), snoozeUntil: null });
}

/** Ali smo danes že prikazali kakšen poziv? */
export function promptedToday(state = readState()): boolean {
  return state.lastPromptDay === gameDayKey();
}

export function resetRetentionState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
