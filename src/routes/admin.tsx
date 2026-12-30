import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { adminLogin, adminStatus, adminVerifyTotp } from "@/lib/admin.functions";
import { ADMIN_TOKEN_STORAGE_KEY } from "@/lib/admin-token-middleware";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Top5ob5" },
      { name: "description", content: "Administracija dnevnih ugank." },
      { property: "og:title", content: "Admin — Top5ob5" },
      { property: "og:description", content: "Administracija dnevnih ugank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const status = useQuery({ queryKey: ["admin-status"], queryFn: () => adminStatus() });
  if (status.isLoading) return <div className="p-6 text-sm text-muted-foreground">Preverjam…</div>;
  if (!status.data?.authed) return <LoginForm onLogin={() => status.refetch()} />;
  return <Outlet />;
}

const DEVICE_KEY = "top5-admin-device";

function deviceId(): string {
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id || id.length < 16) {
    id = crypto.randomUUID() + crypto.randomUUID().slice(0, 8);
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : "naprava";
  const br = /Chrome/.test(ua)
    ? "Chrome"
    : /Safari/.test(ua)
      ? "Safari"
      : /Firefox/.test(ua)
        ? "Firefox"
        : "brskalnik";
  return `${os} · ${br}`;
}

type Step =
  | { kind: "password" }
  | { kind: "totp"; ticket: string }
  | { kind: "enroll"; secret: string; qr: string; uri: string; ticket: string };

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [err, setErr] = useState<string | null>(null);

  const login = useMutation({
    mutationFn: (password: string) => adminLogin({ data: { password } }),
    onSuccess: (res) => {
      setPw("");
      if (!res.ok) {
        if (res.stage === "locked") {
          setErr(`Preveč poskusov. Poskusi znova v ${Math.ceil((res.retryInSec ?? 0) / 60)} min.`);
        } else {
          setErr(`Napačno geslo. Še ${res.remaining ?? 0} poskusov do zaklepa.`);
        }
        return;
      }
      if (res.stage === "enroll") {
        setStep({
          kind: "enroll",
          secret: res.secret,
          qr: res.qr,
          uri: res.uri,
          ticket: res.ticket,
        });
      } else {
        setStep({ kind: "totp", ticket: res.ticket });
      }
    },
    onError: (e: Error) => setErr(e.message),
  });

  const verify = useMutation({
    mutationFn: (value: string) =>
      adminVerifyTotp({
        data: {
          code: value,
          deviceId: deviceId(),
          deviceLabel: deviceLabel(),
          ticket: step.kind === "password" ? undefined : step.ticket,
        },
      }),
    onSuccess: (res) => {
      setCode("");
      if (!res.ok) {
        if (res.stage === "locked") {
          setErr(`Preveč poskusov. Poskusi znova v ${Math.ceil((res.retryInSec ?? 0) / 60)} min.`);
        } else if (res.stage === "password") {
          setErr("Seja je potekla. Vnesi geslo znova.");
          setStep({ kind: "password" });
        } else {
          setErr(`Napačna koda. Še ${res.remaining ?? 0} poskusov do zaklepa.`);
        }
        return;
      }
      window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.token);
      onLogin();
    },
    onError: (e: Error) => setErr(e.message),
  });

  return (
    <main className="admin-ui min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErr(null);
          if (step.kind === "password") login.mutate(pw);
          else verify.mutate(code);
        }}
        className="admin-card w-full max-w-sm p-6"
      >
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-foreground font-serif text-base font-black text-background">
            5
          </div>
          <div>
            <h1 className="text-[15px] font-bold leading-tight">Top5ob5 · Admin</h1>
            <p className="text-[11px] uppercase tracking-widest text-[color:var(--admin-muted)]">
              Nadzorna plošča
            </p>
          </div>
        </div>

        {step.kind === "password" && (
          <>
            <p className="mt-4 text-[13px] text-[color:var(--admin-muted)]">
              Vnesi geslo za dostop.
            </p>
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="mt-2 w-full"
              placeholder="Geslo"
              autoComplete="current-password"
              autoFocus
            />
          </>
        )}

        {step.kind === "enroll" && (
          <>
            <p className="mt-4 text-[13px] text-[color:var(--admin-muted)]">
              Enkratna nastavitev: skeniraj QR kodo v aplikaciji (Google Authenticator, Authy,
              1Password) in vpiši 6-mestno kodo.
            </p>
            <img
              src={step.qr}
              alt="QR koda za dvofaktorsko avtentikacijo"
              className="mt-3 mx-auto rounded-md border"
              width={200}
              height={200}
            />
            <p className="mt-2 break-all text-center text-[11px] text-[color:var(--admin-muted)]">
              Ročni vnos: <span className="font-mono">{step.secret}</span>
            </p>
          </>
        )}

        {step.kind !== "password" && (
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="mt-3 w-full text-center font-mono tracking-[0.4em]"
            placeholder="000000"
            autoFocus
          />
        )}

        {err && <div className="mt-2 text-[12px] font-semibold text-red-600">{err}</div>}

        <button
          type="submit"
          disabled={login.isPending || verify.isPending}
          className="mt-4 w-full bg-[color:var(--admin-accent)] py-2.5 text-[13px] text-white disabled:opacity-50"
        >
          {login.isPending || verify.isPending
            ? "Preverjam…"
            : step.kind === "password"
              ? "Naprej"
              : "Potrdi kodo"}
        </button>

        {step.kind !== "password" && (
          <button
            type="button"
            className="mt-2 w-full bg-transparent py-1 text-[12px] text-[color:var(--admin-muted)] underline"
            onClick={() => {
              setStep({ kind: "password" });
              setErr(null);
              setCode("");
            }}
          >
            Nazaj na geslo
          </button>
        )}
      </form>
    </main>
  );
}
