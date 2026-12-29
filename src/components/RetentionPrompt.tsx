import { useEffect, useState } from "react";
import { X, Share, Plus } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { ENABLE_REMINDER_EMAIL_COPY, RETENTION_COPY } from "@/lib/retention/actions";
import { useRetentionPrompt } from "@/lib/retention/useRetentionPrompt";
import { getInstallPreview, isIos, markInstalled } from "@/lib/pwa/install-state";
import { setEmailPreferences } from "@/lib/account-email.functions";
import { enablePush, pushSupport } from "@/lib/notify/push-client";
import { track } from "@/lib/analytics/client";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Enotna retention kartica. Kaj se prikaže, odloči izključno
 * `useRetentionPrompt()` → `pickNextAction()`. Tu je samo predstavitev.
 */
export function RetentionPrompt() {
  const { action, preview, dismiss, complete } = useRetentionPrompt();
  const navigate = useNavigate();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const installPreview = getInstallPreview();
  const ios = installPreview ? installPreview === "ios" : isIos();

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      markInstalled();
      complete();
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!action) return null;
  const pushOk = pushSupport() === "ok";
  const copy =
    action === "ENABLE_REMINDER" && !pushOk ? ENABLE_REMINDER_EMAIL_COPY : RETENTION_COPY[action];
  const iosInstall = action === "INSTALL_PWA" && ios;

  async function primary() {
    switch (action) {
      case "INSTALL_PWA": {
        if (!deferred) return complete();
        try {
          await deferred.prompt();
          const choice = await deferred.userChoice;
          if (choice.outcome === "accepted") {
            markInstalled();
            complete();
          } else dismiss();
        } catch {
          dismiss();
        }
        return;
      }
      case "ENABLE_REMINDER": {
        if (pushOk) {
          const res = await enablePush();
          if (res.ok) {
            track("reminder_enabled", { channel: "push", source: "prompt" });
            complete();
          } else dismiss();
          return;
        }
        try {
          await setEmailPreferences({ data: { reminders: true } });
          track("reminder_enabled", { channel: "email", source: "prompt" });
        } catch {
          /* tiho — uporabnik lahko uredi v nastavitvah */
        }
        complete();
        return;
      }
      case "INVITE_GROUP": {
        complete();
        navigate({ to: "/druzbe" });
        return;
      }
      case "SAVE_STREAK": {
        complete();
        navigate({ to: "/" });
        return;
      }
    }
  }

  const showPrimary = action !== "INSTALL_PWA" || (!ios && !!deferred);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[90] px-3 pb-[calc(env(safe-area-inset-bottom)+12px)]"
      role="dialog"
      aria-label={copy.title}
    >
      <div className="mx-auto max-w-md border-2 border-foreground bg-background p-4 shadow-[6px_6px_0_0_var(--foreground)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-sans text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              {copy.eyebrow}
              {preview && (
                <span className="rounded bg-primary px-1.5 py-0.5 text-[0.55rem] font-black text-primary-foreground">
                  PREVIEW
                </span>
              )}
            </p>
            <h2 className="mt-1 font-serif text-xl font-black leading-tight">{copy.title}</h2>
          </div>
          <button
            onClick={dismiss}
            aria-label="Zapri"
            className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {iosInstall ? (
          <div className="mt-3 space-y-2 text-sm">
            <p className="text-muted-foreground">
              Dve potezi in uganke so ti vsak dan na dosegu prsta:
            </p>
            <p className="flex items-center gap-2">
              <Share className="h-4 w-4" aria-hidden /> 1. Odpri <strong>Deli</strong> (Share)
            </p>
            <p className="flex items-center gap-2">
              <Plus className="h-4 w-4" aria-hidden /> 2. Izberi <strong>Na začetni zaslon</strong>
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{copy.body}</p>
        )}

        <div className="mt-4 flex gap-2">
          {showPrimary && (
            <button
              onClick={primary}
              className="flex-1 border-2 border-foreground bg-foreground px-4 py-2.5 font-sans text-sm font-bold text-background"
            >
              {copy.primary}
            </button>
          )}
          <button
            onClick={dismiss}
            className="flex-1 border-2 border-foreground bg-background px-4 py-2.5 font-sans text-sm font-bold"
          >
            {iosInstall ? "Razumem" : copy.secondary}
          </button>
        </div>
      </div>
    </div>
  );
}
