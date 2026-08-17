/**
 * Centralni retention prompt manager.
 *
 * `pickNextAction(ctx)` odgovori na eno vprašanje: kaj je danes naslednja
 * najbolj primerna akcija za tega uporabnika? Vrne največ eno akcijo.
 *
 * Prioriteta: SAVE_STREAK > INSTALL_PWA > ENABLE_REMINDER > INVITE_GROUP > NONE
 */
import {
  RETENTION_RULES,
  ruleFor,
  type RetentionAction,
  type RetentionContext,
  type RetentionDecision,
} from "./actions";
import {
  actionState,
  promptedToday,
  readState,
  recordCompleted,
  recordDismissed,
  recordShown,
} from "./state";

export interface PickResult {
  action: RetentionDecision;
  /** Razlog za odločitev (za analitiko in razhroščevanje). */
  reason: string;
}

/** Ali je posamezna akcija trenutno na voljo (brez globalnega dnevnega cooldowna)? */
export function evaluateAction(action: RetentionAction, ctx: RetentionContext): PickResult {
  const rule = ruleFor(action);
  const st = actionState(action);
  if (st.completedAt) return { action: "NONE", reason: `${action}:completed` };
  if (rule.maxShows !== undefined && st.count >= rule.maxShows)
    return { action: "NONE", reason: `${action}:max_shows` };
  if (st.snoozeUntil && Date.now() < st.snoozeUntil)
    return { action: "NONE", reason: `${action}:cooldown` };
  if (!rule.eligible(ctx)) return { action: "NONE", reason: `${action}:not_eligible` };
  return { action, reason: `${action}:eligible` };
}

export function pickNextAction(ctx: RetentionContext): PickResult {
  if (typeof window === "undefined") return { action: "NONE", reason: "ssr" };
  if (promptedToday(readState())) return { action: "NONE", reason: "daily_cap" };

  const ordered = [...RETENTION_RULES].sort((a, b) => a.priority - b.priority);
  for (const rule of ordered) {
    const res = evaluateAction(rule.action, ctx);
    if (res.action !== "NONE") return res;
  }
  return { action: "NONE", reason: "no_eligible_action" };
}

export function markShown(action: RetentionAction) {
  recordShown(action);
}

export function markDismissed(action: RetentionAction) {
  recordDismissed(action, ruleFor(action).dismissQuietDays);
}

export function markCompleted(action: RetentionAction) {
  recordCompleted(action);
}
