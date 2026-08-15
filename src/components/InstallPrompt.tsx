import { useEffect, useState } from "react";
import { X, Share, Plus } from "lucide-react";
import {
  canShowInstallPrompt,
  dismissInstall,
  getInstallPreview,
  isIos,
  markInstalled,
  recordActiveDay,
} from "@/lib/pwa/install-state";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Povabilo »Dodaj Top5ob5 na začetni zaslon«.
 * Prikaže se šele po tretjem aktivnem dnevu; ob zavrnitvi 7 dni mir.
 */
export function InstallPrompt() {
  const [open, setOpen] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const preview = getInstallPreview();
  const ios = preview ? preview === "ios" : isIos();

  useEffect(() => {
    // Preview način: takoj pokaži prompt, ne glede na aktivne dni.
    if (preview) {
      setOpen(true);
      return;
    }

    recordActiveDay();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      if (canShowInstallPrompt()) setOpen(true);
    };
    const onInstalled = () => {
      markInstalled();
      setOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // iOS ne pozna beforeinstallprompt — pokažemo navodila za Share → Na začetni zaslon.
    let t: ReturnType<typeof setTimeout> | undefined;
    if (isIos()) {
      t = setTimeout(() => {
        if (canShowInstallPrompt()) setOpen(true);
      }, 2500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      if (t) clearTimeout(t);
    };
  }, [preview]);

  if (!open) return null;

  const close = () => {
    if (!preview) dismissInstall();
    setOpen(false);
  };

  const install = async () => {
    if (!deferred) return;
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") markInstalled();
      else if (!preview) dismissInstall();
    } catch {
      if (!preview) dismissInstall();
    }
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[90] px-3 pb-[calc(env(safe-area-inset-bottom)+12px)]"
      role="dialog"
      aria-label="Dodaj Top5ob5 na začetni zaslon"
    >
      <div className="mx-auto max-w-md border-2 border-foreground bg-background p-4 shadow-[6px_6px_0_0_var(--foreground)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-sans text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Top5ob5
              {preview && (
                <span className="rounded bg-primary px-1.5 py-0.5 text-[0.55rem] font-black text-primary-foreground">
                  PREVIEW
                </span>
              )}
            </p>
            <h2 className="mt-1 font-serif text-xl font-black leading-tight">
              Dodaj Top5ob5 na začetni zaslon
            </h2>
          </div>
          <button
            onClick={close}
            aria-label="Zapri"
            className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {ios ? (
          <div className="mt-3 space-y-2 text-sm">
            <p className="text-muted-foreground">Dve potezi in uganke so ti vsak dan na dosegu prsta:</p>
            <p className="flex items-center gap-2">
              <Share className="h-4 w-4" aria-hidden /> 1. Odpri <strong>Deli</strong> (Share)
            </p>
            <p className="flex items-center gap-2">
              <Plus className="h-4 w-4" aria-hidden /> 2. Izberi <strong>Na začetni zaslon</strong>
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Namesti aplikacijo in odpri dnevne uganke z enim dotikom — brez brskalnika.
          </p>
        )}

        <div className="mt-4 flex gap-2">
          {!ios && deferred && (
            <button
              onClick={install}
              className="flex-1 border-2 border-foreground bg-foreground px-4 py-2.5 font-sans text-sm font-bold text-background"
            >
              Namesti
            </button>
          )}
          <button
            onClick={close}
            className="flex-1 border-2 border-foreground bg-background px-4 py-2.5 font-sans text-sm font-bold"
          >
            {ios ? "Razumem" : "Ne zdaj"}
          </button>
        </div>
      </div>
    </div>
  );
}
