import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import type { CvetoberPuzzle } from "@/lib/extra/cvetober";
import { isPangram, mainCount } from "@/lib/extra/cvetober";
import {
  EDITORIAL_KEYS,
  EDITORIAL_WEEKDAYS,
  EXTRA_GAMES,
  type EditorialKey,
} from "@/lib/extra/games";
import type { LestvicaPuzzle } from "@/lib/extra/lestvica";
import type { NitPuzzle } from "@/lib/extra/nit";
import {
  adminApproveExtraPuzzle,
  adminImportExtraPuzzles,
  adminListExtraPuzzles,
  adminSaveExtraPuzzle,
  adminSetExtraStatus,
  type AdminExtraPuzzle,
} from "@/lib/extra/puzzles.functions";
import type { StopnicePuzzle } from "@/lib/extra/stopnice";
import { formatDateGenitive, getPuzzleDate } from "@/lib/time";

const inp = "w-full rounded border bg-background px-2 py-1.5 text-sm";
const btn = "rounded border px-3 py-1.5 text-sm font-bold disabled:opacity-50";
const WD = ["pon", "tor", "sre", "čet", "pet", "sob", "ned"];
type Filter = "osnutek" | "potrjeno" | "zavrnjeno";
const FILTER_LABEL: Record<Filter, string> = {
  osnutek: "Za pregled",
  potrjeno: "Potrjeno",
  zavrnjeno: "Zavrnjeno",
};

export function ExtraPuzzlesTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-extra"], queryFn: () => adminListExtraPuzzles() });
  const [game, setGame] = useState<EditorialKey>("nit");
  const [filter, setFilter] = useState<Filter>("osnutek");
  const [msg, setMsg] = useState("");
  const today = getPuzzleDate();
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-extra"] });
  const fail = (e: Error) => setMsg(e.message);
  const approve = useMutation({
    mutationFn: (id: string) => adminApproveExtraPuzzle({ data: { id } }),
    onSuccess: (r) => {
      setMsg(`Potrjeno. Izide ${formatDateGenitive(r.date)}.`);
      void refresh();
    },
    onError: fail,
  });
  const approveAll = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await adminApproveExtraPuzzle({ data: { id } });
      return ids.length;
    },
    onSuccess: (n) => setMsg(`Potrjenih ugank: ${n}.`),
    onError: fail,
    onSettled: () => void refresh(),
  });
  const status = useMutation({
    mutationFn: (d: { id: string; status: "osnutek" | "zavrnjeno" }) =>
      adminSetExtraStatus({ data: d }),
    onSuccess: () => {
      setMsg("Shranjeno.");
      void refresh();
    },
    onError: fail,
  });
  const list = rows
    .filter((r) => r.game === game && r.status === filter)
    .sort((a, b) => (a.publication_date ?? "").localeCompare(b.publication_date ?? ""));
  const busy = approve.isPending || approveAll.isPending || status.isPending;

  return (
    <div className="space-y-6">
      <section>
        <h2 className="font-bold">Dodatne uganke</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Igralci vidijo igro samo ob dnevih, ko ima potrjeno uganko. Ob potrditvi dobi prvi prosti
          dan. Že objavljena uganka ostane v arhivu.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {EDITORIAL_KEYS.map((k) => {
            const mine = rows.filter((r) => r.game === k),
              ahead = mine.filter((r) => r.publication_date && r.publication_date > today).length,
              last = mine.reduce(
                (m, r) => (r.publication_date && r.publication_date > m ? r.publication_date : m),
                "",
              );
            return (
              <button
                key={k}
                type="button"
                onClick={() => setGame(k)}
                aria-pressed={game === k}
                className={`rounded border p-3 text-left text-sm ${game === k ? "bg-muted" : ""}`}
              >
                <b className="block">{EXTRA_GAMES[k].name}</b>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {EDITORIAL_WEEKDAYS[k].length === 7
                    ? "vsak dan"
                    : EDITORIAL_WEEKDAYS[k].map((d) => WD[d - 1]).join(", ")}
                </span>
                <span className="mt-1 block text-xs">
                  Za pregled: {mine.filter((r) => r.status === "osnutek").length} · v zalogi:{" "}
                  {ahead}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {last > today ? `zadnja ${formatDateGenitive(last)}` : "ni prihodnjih ugank"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(FILTER_LABEL) as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`${btn} ${filter === f ? "bg-foreground text-background" : ""}`}
            >
              {FILTER_LABEL[f]}
            </button>
          ))}
          {filter === "osnutek" && list.length > 1 && (
            <button
              type="button"
              disabled={busy}
              className={`${btn} ml-auto`}
              onClick={() => {
                if (
                  window.confirm(
                    `Potrdim vseh ${list.length} osnutkov igre ${EXTRA_GAMES[game].name}?`,
                  )
                )
                  approveAll.mutate(list.filter((r) => !r.problem).map((r) => r.id));
              }}
            >
              {approveAll.isPending ? "Potrjujem …" : `Potrdi vse (${list.length})`}
            </button>
          )}
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm">
          {msg}
        </p>
        {q.isLoading ? (
          <p className="text-sm text-muted-foreground">Nalagam …</p>
        ) : q.isError ? (
          <p className="text-sm text-destructive">{q.error.message}</p>
        ) : (
          !list.length && <p className="text-sm text-muted-foreground">Tu ni ugank.</p>
        )}
        <ul className="space-y-3">
          {list.map((r) => (
            <PuzzleRow
              key={r.id}
              row={r}
              today={today}
              busy={busy}
              onApprove={() => approve.mutate(r.id)}
              onStatus={(s) => status.mutate({ id: r.id, status: s })}
              onSaved={() => {
                setMsg("Shranjeno.");
                void refresh();
              }}
            />
          ))}
        </ul>
      </section>
      <Importer
        onDone={(t) => {
          setMsg(t);
          void refresh();
        }}
      />
    </div>
  );
}

function PuzzleRow({
  row: r,
  today,
  busy,
  onApprove,
  onStatus,
  onSaved,
}: {
  row: AdminExtraPuzzle;
  today: string;
  busy: boolean;
  onApprove: () => void;
  onStatus: (s: "osnutek" | "zavrnjeno") => void;
  onSaved: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const published = !!r.publication_date && r.publication_date <= today;
  const content = useMemo(() => JSON.parse(r.content) as unknown, [r.content]);
  return (
    <li className="rounded border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">{r.title}</h3>
        <span className="text-xs text-muted-foreground">
          {r.publication_date
            ? `${published ? "izšlo" : "izide"} ${formatDateGenitive(r.publication_date)}`
            : "brez datuma"}
        </span>
      </div>
      {r.problem && <p className="mt-1 text-sm text-destructive">{r.problem}</p>}
      {edit ? (
        <Editor
          row={r}
          content={content}
          onClose={() => setEdit(false)}
          onSaved={() => {
            setEdit(false);
            onSaved();
          }}
        />
      ) : (
        <>
          {!r.problem && (
            <div className="mt-2 text-sm">
              <Preview game={r.game} content={content} />
            </div>
          )}
          {r.note && <p className="mt-2 text-xs text-muted-foreground">{r.note}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {r.status !== "potrjeno" && (
              <button
                type="button"
                disabled={busy || !!r.problem}
                onClick={onApprove}
                className={`${btn} bg-foreground text-background`}
              >
                Potrdi
              </button>
            )}
            <button type="button" onClick={() => setEdit(true)} className={btn}>
              Uredi
            </button>
            {r.status === "osnutek" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onStatus("zavrnjeno")}
                className={btn}
              >
                Zavrni
              </button>
            )}
            {r.status !== "osnutek" && !published && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onStatus("osnutek")}
                className={btn}
              >
                Vrni v pregled
              </button>
            )}
          </div>
        </>
      )}
    </li>
  );
}

function Preview({ game, content }: { game: EditorialKey; content: unknown }) {
  if (game === "nit") {
    const p = content as NitPuzzle;
    return (
      <>
        <p>{p.words.join(" · ")}</p>
        <p className="mt-1">
          <b>{p.answer}</b>{" "}
          <span className="text-xs text-muted-foreground">(prizna: {p.keys.join(", ")})</span>
        </p>
        {p.decoys.map((d) => (
          <p key={d.reply} className="mt-1 text-xs text-muted-foreground">
            {d.keys.join(", ")} → {d.reply}
          </p>
        ))}
      </>
    );
  }
  if (game === "stopnice") {
    const p = content as StopnicePuzzle;
    return (
      <>
        <p className="font-bold tracking-wide">{p.chain.join(" → ")}</p>
        <ol className="mt-1 list-decimal pl-5">
          {p.chain.slice(1, -1).map((w) => (
            <li key={w}>
              <b>{w}</b>: {p.clues[w]}
            </li>
          ))}
        </ol>
        <p className="mt-1 text-xs text-muted-foreground">Vrh + dno: {p.combo}</p>
      </>
    );
  }
  if (game === "lestvica") {
    const p = content as LestvicaPuzzle;
    return (
      <>
        <p>{p.question}</p>
        <ol className="mt-1 list-decimal pl-5">
          {p.top.map((t) => (
            <li key={t.name}>
              <b>{t.name}</b>
              {t.alias?.length ? (
                <span className="text-xs text-muted-foreground"> ({t.alias.join(", ")})</span>
              ) : null}
            </li>
          ))}
        </ol>
        {p.near.length > 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            Skoraj: {p.near.map((n) => `${n.rank ? `${n.rank}. ` : ""}${n.name}`).join(", ")}
          </p>
        )}
        <p className="mt-1 text-xs">{p.source}</p>
      </>
    );
  }
  const p = content as CvetoberPuzzle;
  return (
    <>
      <p className="text-base font-bold uppercase tracking-widest">
        <u>{p.center}</u> {p.letters.join(" ")}
      </p>
      <p className="mt-1">
        {mainCount(p)} besed, {p.max} točk, {p.words.length - mainCount(p)} redkih. Pangrami:{" "}
        {p.words
          .filter((w) => !w.b && w.f.some(isPangram))
          .map((w) => w.k)
          .join(", ")}
      </p>
      <details className="mt-1 text-xs text-muted-foreground">
        <summary className="cursor-pointer">Vse besede</summary>
        {p.words
          .filter((w) => !w.b)
          .map((w) => w.k)
          .join(", ")}
        {mainCount(p) < p.words.length && (
          <>
            <br />
            Redke:{" "}
            {p.words
              .filter((w) => w.b)
              .map((w) => w.k)
              .join(", ")}
          </>
        )}
      </details>
    </>
  );
}

const LABEL: Record<string, string> = {
  words: "Besede",
  answer: "Odgovor",
  keys: "Koreni, ki štejejo za pravilno",
  decoys: "Vabe",
  reply: "Odziv",
  chain: "Veriga od vrha do dna",
  clues: "Namigi",
  combo: "Vrh + dno skupaj",
  headline: "Naslov",
  question: "Vprašanje",
  source: "Vir",
  top: "Pet mest",
  near: "Skoraj (ne vzame poskusa)",
  name: "Ime",
  alias: "Druga imena",
  rank: "Mesto",
};
type Json = string | number | Json[] | { [k: string]: Json };
/** Obrazec za poljubno uganko: seznami besed so ločeni z vejico. */
function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Json;
  onChange: (v: Json) => void;
}) {
  if (typeof value === "string" || typeof value === "number")
    return (
      <label className="block text-xs">
        {label}
        <input
          className={`${inp} mt-0.5`}
          type={typeof value === "number" ? "number" : "text"}
          value={value}
          onChange={(e) =>
            onChange(typeof value === "number" ? Number(e.target.value) : e.target.value)
          }
        />
      </label>
    );
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === "string"))
      return <ListField label={label} value={value as string[]} onChange={onChange} />;
    return (
      <fieldset className="rounded border p-2">
        <legend className="px-1 text-xs font-bold">{label}</legend>
        <div className="space-y-2">
          {value.map((v, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="grid flex-1 gap-1.5 sm:grid-cols-2">
                {Object.entries(v as Record<string, Json>).map(([k, x]) => (
                  <Field
                    key={k}
                    label={k === "keys" ? "Koreni, ki sprožijo odziv" : (LABEL[k] ?? k)}
                    value={x}
                    onChange={(n) =>
                      onChange(
                        value.map((o, j) => (j === i ? ({ ...(o as object), [k]: n } as Json) : o)),
                      )
                    }
                  />
                ))}
              </div>
              {(label === LABEL.decoys || label === LABEL.near) && (
                <button
                  type="button"
                  aria-label={`Odstrani ${i + 1}. vnos`}
                  className="mt-4 px-2"
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <fieldset className="rounded border p-2">
      <legend className="px-1 text-xs font-bold">{label}</legend>
      <div className="grid gap-1.5">
        {Object.entries(value).map(([k, v]) => (
          <Field
            key={k}
            label={LABEL[k] ?? k}
            value={v}
            onChange={(n) => onChange({ ...value, [k]: n })}
          />
        ))}
      </div>
    </fieldset>
  );
}
function ListField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const [text, setText] = useState(value.join(", "));
  return (
    <label className="block text-xs">
      {label}
      <input
        className={`${inp} mt-0.5`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(
            e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          );
        }}
      />
    </label>
  );
}
function Editor({
  row,
  content,
  onClose,
  onSaved,
}: {
  row: AdminExtraPuzzle;
  content: unknown;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(row.title);
  const [date, setDate] = useState(row.publication_date);
  const [value, setValue] = useState(content as Json);
  const save = useMutation({
    mutationFn: () =>
      adminSaveExtraPuzzle({
        data: { id: row.id, title, content: JSON.stringify(fix(row.game, value)), date },
      }),
    onSuccess: onSaved,
  });
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-xs">
        Delovni naslov (igralci ga ne vidijo)
        <input
          className={`${inp} mt-0.5`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      {row.publication_date && row.publication_date > getPuzzleDate() && (
        <label className="block text-xs">
          Datum objave
          <input
            type="date"
            className={`${inp} mt-0.5`}
            value={date ?? ""}
            onChange={(e) => setDate(e.target.value || null)}
          />
        </label>
      )}
      {row.game === "cvetober" ? (
        <p className="text-xs text-muted-foreground">
          Besed za Cvetober tu ni mogoče urejati. Zavrni uganko in uvozi popravljeno.
        </p>
      ) : (
        Object.entries(value as Record<string, Json>).map(([k, v]) => (
          <Field
            key={k}
            label={LABEL[k] ?? k}
            value={v}
            onChange={(n) => setValue({ ...(value as Record<string, Json>), [k]: n })}
          />
        ))
      )}
      {save.isError && (
        <p role="alert" className="text-sm text-destructive">
          {save.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={save.isPending}
          onClick={() => save.mutate()}
          className={`${btn} bg-foreground text-background`}
        >
          {save.isPending ? "Shranjujem …" : "Shrani"}
        </button>
        <button type="button" onClick={onClose} className={btn}>
          Prekliči
        </button>
      </div>
    </div>
  );
}
/** Ob spremembi besede v verigi namig ostane pri istem mestu. */
function fix(game: EditorialKey, v: Json): Json {
  if (game !== "stopnice") return v;
  const p = v as unknown as StopnicePuzzle,
    old = Object.values(p.clues),
    chain = p.chain.map((w) => w.toLocaleUpperCase("sl"));
  return {
    ...p,
    chain,
    clues: Object.fromEntries(chain.slice(1, -1).map((w, i) => [w, p.clues[w] ?? old[i] ?? ""])),
  } as unknown as Json;
}

function Importer({ onDone }: { onDone: (t: string) => void }) {
  const [json, setJson] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const imp = useMutation({
    mutationFn: () => adminImportExtraPuzzles({ data: { json } }),
    onSuccess: (r) => {
      onDone(
        `Uvoženih: ${r.added}, že obstoječih: ${r.skipped}${r.problems.length ? `. Zavrnjene: ${r.problems.join("; ")}` : "."}`,
      );
      setJson("");
      if (file.current) file.current.value = "";
    },
  });
  return (
    <section className="rounded border p-4">
      <h2 className="font-bold">Uvoz osnutkov</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Datoteka JSON s seznamom ugank: game, title, content in po želji note. Uvožene čakajo na
        pregled.
      </p>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        aria-label="Datoteka JSON"
        className="mt-2 block text-sm"
        onChange={(e) => {
          void e.target.files?.[0]?.text().then(setJson);
        }}
      />
      <button
        type="button"
        disabled={!json || imp.isPending}
        onClick={() => imp.mutate()}
        className={`${btn} mt-3`}
      >
        {imp.isPending ? "Uvažam …" : "Uvozi"}
      </button>
      {imp.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {imp.error.message}
        </p>
      )}
    </section>
  );
}
