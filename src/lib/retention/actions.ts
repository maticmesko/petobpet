/**
 * Centralni register retention akcij.
 *
 * Ena sama točka resnice: prioriteta, pogoji upravičenosti, cooldowni in
 * besedilo. Nikoli ne dodajaj `if streak === 3` v komponente — dodaj pravilo tu.
 */

export const RETENTION_ACTIONS = [
  "SAVE_STREAK",
  "INSTALL_PWA",
  "ENABLE_REMINDER",
  "INVITE_GROUP",
] as const;

export type RetentionAction = (typeof RETENTION_ACTIONS)[number];
export type RetentionDecision = RetentionAction | "NONE";

export function isRetentionAction(v: unknown): v is RetentionAction {
  return typeof v === "string" && (RETENTION_ACTIONS as readonly string[]).includes(v);
}

/** Kontekst uporabnika za odločanje. Vse vrednosti so že razrešene. */
export interface RetentionContext {
  /** Trenutni dnevni niz (0, če ga ni). */
  streak: number;
  /** Ali je igralec danes že kvalificiral niz (odigral dnevno igro). */
  qualifiedToday: boolean;
  /** Število rešenih dnevnih iger danes (0–5). */
  solvedDaily: number;
  /** Aktivni dnevi (lokalno beleženi). */
  activeDays: number;
  /** Ali aplikacija teče kot namenščena (standalone). */
  standalone: boolean;
  /** Ali je bil PWA že namenščen. */
  installed: boolean;
  /** Prijavljen uporabnik. */
  signedIn: boolean;
  /** Dnevni e-opomniki vklopljeni. */
  remindersEnabled: boolean;
  /** Število družb, v katerih je uporabnik. */
  groupsCount: number;
}

export interface RetentionRule {
  action: RetentionAction;
  /** Nižja številka = višja prioriteta. */
  priority: number;
  /** Dnevi mirovanja po zavrnitvi. */
  dismissQuietDays: number;
  /** Največ toliko prikazov skupaj (undefined = brez omejitve). */
  maxShows?: number;
  eligible: (ctx: RetentionContext) => boolean;
}

export const RETENTION_RULES: RetentionRule[] = [
  {
    action: "SAVE_STREAK",
    priority: 1,
    dismissQuietDays: 1,
    eligible: (c) => c.streak >= 2 && !c.qualifiedToday,
  },
  {
    action: "INSTALL_PWA",
    priority: 2,
    dismissQuietDays: 7,
    eligible: (c) => !c.standalone && !c.installed && c.activeDays >= 3,
  },
  {
    action: "ENABLE_REMINDER",
    priority: 3,
    dismissQuietDays: 14,
    maxShows: 3,
    eligible: (c) => c.signedIn && !c.remindersEnabled && c.activeDays >= 3,
  },
  {
    action: "INVITE_GROUP",
    priority: 4,
    dismissQuietDays: 10,
    maxShows: 4,
    eligible: (c) => c.solvedDaily >= 5 && c.groupsCount === 0,
  },
];

export function ruleFor(action: RetentionAction): RetentionRule {
  return RETENTION_RULES.find((r) => r.action === action)!;
}

export interface RetentionCopy {
  eyebrow: string;
  title: string;
  body: string;
  primary: string;
  secondary: string;
}

export const RETENTION_COPY: Record<RetentionAction, RetentionCopy> = {
  SAVE_STREAK: {
    eyebrow: "Dnevni niz",
    title: "Reši svoj niz — še danes",
    body: "Ena dnevna uganka je dovolj, da niz ostane živ. Vzame le nekaj minut.",
    primary: "Igraj zdaj",
    secondary: "Ne zdaj",
  },
  INSTALL_PWA: {
    eyebrow: "Top5ob5",
    title: "Dodaj Top5ob5 na začetni zaslon",
    body: "Namesti aplikacijo in odpri dnevne uganke z enim dotikom — brez brskalnika.",
    primary: "Namesti",
    secondary: "Ne zdaj",
  },
  ENABLE_REMINDER: {
    eyebrow: "Opomnik",
    title: "Naj te zjutraj počakamo v nabiralniku",
    body: "Vsak dan ob 5.00 izide nova izdaja. Pošljemo ti kratek opomnik, da je ne zamudiš.",
    primary: "Vklopi opomnik",
    secondary: "Ne zdaj",
  },
  INVITE_GROUP: {
    eyebrow: "Družbe",
    title: "5/5 je lepše v družbi",
    body: "Ustvari zasebno družbo in primerjaj dnevne rezultate s prijatelji.",
    primary: "Ustvari družbo",
    secondary: "Ne zdaj",
  },
};
