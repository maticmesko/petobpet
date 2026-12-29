/**
 * Spletna potisna obvestila (Web Push) brez zunanjih knjižnic — samo WebCrypto,
 * zato teče v Node in v »workers« okolju.
 *
 * - RFC 8291: šifriranje vsebine (aes128gcm) za brskalnikov ključ p256dh + auth.
 * - RFC 8292: VAPID glava (ES256 JWT), s katero se strežnik predstavi push storitvi.
 *
 * Datoteka ne pozna nobenih skrivnosti; ključe ji poda klicatelj.
 */

const enc = new TextEncoder();

export function b64urlEncode(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(str: string): Uint8Array {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data as BufferSource));
}

/** Iz nestisnjenega javnega ključa P-256 (65 bajtov) naredi JWK. */
function jwkFromRaw(raw: Uint8Array, d?: string): JsonWebKey {
  if (raw.length !== 65 || raw[0] !== 4) throw new Error("Neveljaven javni ključ P-256");
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x: b64urlEncode(raw.slice(1, 33)),
    y: b64urlEncode(raw.slice(33, 65)),
    ext: true,
  };
  if (d) jwk.d = d;
  return jwk;
}

export interface VapidKeys {
  /** Javni ključ, base64url, 65 bajtov (gre v brskalnik kot applicationServerKey). */
  publicKey: string;
  /** Zasebni skalar d, base64url (32 bajtov). */
  privateKey: string;
}

/** Ustvari nov par VAPID ključev. */
export async function generateVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { publicKey: b64urlEncode(raw), privateKey: jwk.d as string };
}

/** VAPID glava Authorization za dano končno točko (RFC 8292). */
export async function vapidAuthorization(
  endpoint: string,
  keys: VapidKeys,
  subject: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const aud = new URL(endpoint).origin;
  const header = b64urlEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64urlEncode(
    enc.encode(JSON.stringify({ aud, exp: nowSec + 12 * 3600, sub: subject })),
  );
  const unsigned = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwkFromRaw(b64urlDecode(keys.publicKey), keys.privateKey),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  // WebCrypto vrne podpis kot r||s (64 bajtov), kar je točno oblika JWS ES256.
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(unsigned)),
  );
  return `vapid t=${unsigned}.${b64urlEncode(sig)}, k=${keys.publicKey}`;
}

export interface EncryptOptions {
  /** Za teste: fiksni začasni ključ strežnika (javni raw base64url + zasebni d). */
  asPublic?: string;
  asPrivate?: string;
  /** Za teste: fiksna sol (16 bajtov, base64url). */
  salt?: string;
}

/**
 * Šifrira vsebino po RFC 8291 (en zapis, aes128gcm). Vrne celotno telo zahteve.
 */
export async function encryptPayload(
  plaintext: Uint8Array,
  uaPublicB64: string,
  authSecretB64: string,
  opts: EncryptOptions = {},
): Promise<Uint8Array> {
  const uaPublic = b64urlDecode(uaPublicB64);
  const authSecret = b64urlDecode(authSecretB64);

  let asPrivateKey: CryptoKey;
  let asPublic: Uint8Array;
  if (opts.asPublic && opts.asPrivate) {
    asPublic = b64urlDecode(opts.asPublic);
    asPrivateKey = await crypto.subtle.importKey(
      "jwk",
      jwkFromRaw(asPublic, opts.asPrivate),
      { name: "ECDH", namedCurve: "P-256" },
      false,
      ["deriveBits"],
    );
  } else {
    const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair;
    asPrivateKey = pair.privateKey;
    asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  }

  const uaKey = await crypto.subtle.importKey(
    "raw",
    uaPublic as BufferSource,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asPrivateKey, 256),
  );

  const salt = opts.salt ? b64urlDecode(opts.salt) : crypto.getRandomValues(new Uint8Array(16));

  // HKDF po korakih iz RFC 8291 §3.4 (en blok, zato zadošča en HMAC na izhod).
  const prkKey = await hmac(authSecret, ecdhSecret);
  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hmac(prkKey, concat(keyInfo, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (
    await hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))
  ).slice(0, 16);
  const nonce = (
    await hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))
  ).slice(0, 12);

  // Zadnji (edini) zapis: vsebina + ločilo 0x02.
  const padded = concat(plaintext, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey(
    "raw",
    cek as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as BufferSource },
      aesKey,
      padded as BufferSource,
    ),
  );

  const rs = 4096;
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, rs, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushResult {
  ok: boolean;
  status: number;
  /** Naročnina ne obstaja več (404/410) — izklopi jo. */
  gone: boolean;
  error?: string;
}

/** Pošlje eno potisno obvestilo. Vsebina je JSON, ki ga prebere sw-push.js. */
export async function sendWebPush(
  target: PushTarget,
  payload: unknown,
  keys: VapidKeys,
  opts: { subject: string; ttl?: number; topic?: string; urgency?: "low" | "normal" | "high" },
): Promise<PushResult> {
  try {
    const body = await encryptPayload(
      enc.encode(JSON.stringify(payload)),
      target.p256dh,
      target.auth,
    );
    const headers: Record<string, string> = {
      Authorization: await vapidAuthorization(target.endpoint, keys, opts.subject),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(opts.ttl ?? 4 * 3600),
      Urgency: opts.urgency ?? "normal",
    };
    if (opts.topic) headers.Topic = opts.topic;
    const res = await fetch(target.endpoint, { method: "POST", headers, body: body as BodyInit });
    const gone = res.status === 404 || res.status === 410;
    if (res.ok) return { ok: true, status: res.status, gone: false };
    let text = "";
    try {
      text = (await res.text()).slice(0, 300);
    } catch {
      /* ignore */
    }
    return { ok: false, status: res.status, gone, error: text || res.statusText };
  } catch (e) {
    return { ok: false, status: 0, gone: false, error: e instanceof Error ? e.message : String(e) };
  }
}
