export function StreakBadge({ current, freezesLeft }: { current: number; freezesLeft: number }) {
  return (
    <section className="mt-4">
      <div className="rounded-2xl bg-slate-900 p-5 flex items-center justify-between text-white">
        <div className="flex items-center gap-4">
          <div className="text-4xl">🔥</div>
          <div>
            <div className="text-2xl font-extrabold tabular">{current}</div>
            <div className="text-xs text-slate-400 font-medium">Dnevni niz</div>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-white/10 px-4 py-2 rounded-xl">
          <div className="text-xl">❄️</div>
          <div className="text-xs leading-tight">
            <span className="block font-bold">{freezesLeft} na voljo</span>
            <span className="text-white/60">Zamrznitev niza</span>
          </div>
        </div>
      </div>
    </section>
  );
}
