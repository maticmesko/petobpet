/**
 * Dovoljena imena dogodkov (allowlist). Vnos zavrne vse, kar ni na tem seznamu.
 * Isti seznam uporabljata odjemalec in strežnik.
 */

export const EVENT_ALLOWLIST = [
  // Naslovnica in spletna stran
  "session_started",
  "page_viewed",
  "homepage_viewed",
  "homepage_engaged",
  "homepage_exited",
  "game_card_impression",
  "game_selected",
  "scroll_depth_reached",
  "navigation_clicked",
  "archive_viewed",
  "druzbe_viewed",
  "explainer_opened",
  "explainer_completed",
  "pwa_install_prompt_shown",
  "pwa_installed",
  "retention_prompt_shown",
  "retention_prompt_dismissed",
  "retention_prompt_completed",
  "reminder_enabled",
  "reminder_disabled",
  "reminder_opened",

  // Življenjski cikel uganke
  "puzzle_viewed",
  "puzzle_started",
  "puzzle_action",
  "puzzle_progress",
  "puzzle_mistake",
  "hint_requested",
  "hint_revealed",
  "puzzle_paused",
  "puzzle_resumed",
  "puzzle_exited",
  "puzzle_completed",
  "replay_started",
  "feedback_submitted",

  // Dnevni tok
  "next_game_cta_shown",
  "next_game_clicked",
  "homepage_returned_after_game",
  "daily_5of5_completed",
  "celebration_shown",
  "celebration_finished",
  "result_share_clicked",
  "result_share_success",
  "result_share_failed",
  "compliment_variant_shown",

  // Družbe
  "group_created",
  "group_invite_created",
  "group_invite_copied",
  "group_invite_opened",
  "group_joined",
  "group_leaderboard_viewed",
  "direct_challenge_sent",
  "direct_challenge_opened",
  "sunday_summary_viewed",

  // Tehnični dogodki
  "frontend_error",
  "api_error",
  "database_error",
  "audio_load_failed",
  "audio_play_failed",
  "share_failed",
  "offline_state_detected",
  "web_vitals_measured",
] as const;

export type EventName = (typeof EVENT_ALLOWLIST)[number];

export const EVENT_ALLOWSET: ReadonlySet<string> = new Set(EVENT_ALLOWLIST);

export function isAllowedEvent(name: string): name is EventName {
  return EVENT_ALLOWSET.has(name);
}

/** Omejitve za sanitizacijo lastnosti dogodka. */
export const MAX_PROPERTY_KEYS = 30;
export const MAX_PROPERTY_STRING_LENGTH = 300;
export const MAX_BATCH_EVENTS = 40;
export const MAX_PAYLOAD_BYTES = 96 * 1024;

/** Ključi, ki jih nikoli ne shranjujemo (zasebnost). */
export const FORBIDDEN_PROPERTY_KEYS = [
  "ip",
  "ip_address",
  "email",
  "password",
  "token",
  "fingerprint",
  "latitude",
  "longitude",
  "geo",
  "raw_guess",
  "guess_text",
] as const;
