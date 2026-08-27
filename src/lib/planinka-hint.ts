/**
 * Planinka — pomoč, ki nadaljuje igralčevo TRENUTNO pot.
 *
 * Namesto obrezovanja na shranjeno rešitev poiščemo dopolnitev igralčeve poti
 * (Hamiltonova pot skozi vsa prosta polja, ki spoštuje kontrolne točke).
 * Če igralčeva pot ni več rešljiva, jo krajšamo, dokler dopolnitev ne obstaja.
 */

export interface PlaninkaBoard {
  /** Velikost mreže (N x N). */
  n: number;
  /** Ravna polja, ki jih ni dovoljeno obiskati. */
  blocked: ReadonlySet<number>;
  /** Bariere med sosednjimi polji — ključ `min-max`. */
  walls: ReadonlySet<string>;
  /** Številka kontrolne točke po polju (0 = ni kontrolna točka). */
  checks: Int8Array | number[];
  /** Koliko polj mora pot obiskati. */
  total: number;
  /** Najvišja številka kontrolne točke (cilj). */
  maxCheck: number;
}

const NODE_LIMIT = 1_500_000;

function neighbors(board: PlaninkaBoard, cell: number): number[] {
  const { n, blocked, walls } = board;
  const r = Math.floor(cell / n);
  const c = cell % n;
  const out: number[] = [];
  const push = (rr: number, cc: number) => {
    if (rr < 0 || cc < 0 || rr >= n || cc >= n) return;
    const b = rr * n + cc;
    if (blocked.has(b)) return;
    const key = cell < b ? `${cell}-${b}` : `${b}-${cell}`;
    if (walls.has(key)) return;
    out.push(b);
  };
  push(r - 1, c);
  push(r + 1, c);
  push(r, c - 1);
  push(r, c + 1);
  return out;
}

function nextCheckpointFor(board: PlaninkaBoard, path: readonly number[]): number {
  let n = 1;
  for (const cell of path) {
    const chk = board.checks[cell];
    if (chk) n = chk + 1;
  }
  return n;
}

/** Ali je pot (kot jo je narisal igralec) sploh veljavna? */
export function isValidPrefix(board: PlaninkaBoard, path: readonly number[]): boolean {
  if (path.length === 0) return true;
  if (board.checks[path[0]] !== 1) return false;
  const seen = new Set<number>();
  let expect = 1;
  for (let i = 0; i < path.length; i++) {
    const cell = path[i];
    if (board.blocked.has(cell) || seen.has(cell)) return false;
    seen.add(cell);
    if (i > 0 && !neighbors(board, path[i - 1]).includes(cell)) return false;
    const chk = board.checks[cell];
    if (chk) {
      if (chk !== expect) return false;
      expect = chk + 1;
    }
  }
  return true;
}

/**
 * Poišče dopolnitev poti do konca (vsa prosta polja, zadnja je zadnja kontrolna točka).
 * Vrne celotno pot (vključno s podano predpono) ali null.
 */
export function completePath(board: PlaninkaBoard, prefix: readonly number[]): number[] | null {
  if (prefix.length === 0) return null;
  if (!isValidPrefix(board, prefix)) return null;

  const cellCount = board.n * board.n;
  const visited = new Uint8Array(cellCount);
  for (const c of prefix) visited[c] = 1;

  // Predizračunani sosedi — bistveno hitreje kot sproten izračun v DFS.
  const adj: number[][] = new Array(cellCount);
  const free: number[] = [];
  for (let i = 0; i < cellCount; i++) {
    if (board.blocked.has(i)) {
      adj[i] = [];
      continue;
    }
    adj[i] = neighbors(board, i);
    free.push(i);
  }

  // Ciljno polje (najvišja kontrolna točka) — pot se mora končati tam.
  let endCell = -1;
  for (const i of free) if (board.checks[i] === board.maxCheck) endCell = i;

  const path = [...prefix];
  let nodes = 0;
  let expect = nextCheckpointFor(board, prefix);

  const freeDeg = (cell: number) => {
    let d = 0;
    for (const nb of adj[cell]) if (!visited[nb]) d++;
    return d;
  };

  /** Vsa neobiskana polja morajo biti dosegljiva iz trenutnega polja. */
  const reachableAll = (from: number, remaining: number): boolean => {
    if (remaining === 0) return true;
    const stack = [from];
    const seen = new Uint8Array(cellCount);
    seen[from] = 1;
    let count = 0;
    let sawEnd = false;
    while (stack.length) {
      const cur = stack.pop()!;
      for (const nb of adj[cur]) {
        if (visited[nb] || seen[nb]) continue;
        seen[nb] = 1;
        count++;
        if (nb === endCell) sawEnd = true;
        stack.push(nb);
      }
    }
    if (count < remaining) return false;
    if (endCell >= 0 && !visited[endCell] && !sawEnd) return false;
    return true;
  };

  /**
   * Stopnjevanje: nobeno neobiskano polje ne sme ostati brez izhoda,
   * največ eno (ciljno) ima lahko samo eno povezavo.
   */
  const degreesOk = (current: number): boolean => {
    let deadEnds = 0;
    for (const cell of free) {
      if (visited[cell]) continue;
      let d = 0;
      for (const nb of adj[cell]) if (!visited[nb]) d++;
      const touchesCurrent = adj[cell].includes(current) ? 1 : 0;
      const total = d + touchesCurrent;
      if (total === 0) return false;
      if (total === 1) {
        // Polje z eno samo povezavo je lahko le zaključek poti.
        if (cell !== endCell) return false;
        deadEnds++;
        if (deadEnds > 1) return false;
      }
    }
    return true;
  };

  const dfs = (cell: number): boolean => {
    if (path.length === board.total) {
      return board.checks[cell] === board.maxCheck;
    }
    if (++nodes > NODE_LIMIT) return false;
    const remaining = board.total - path.length;
    if (!reachableAll(cell, remaining)) return false;
    if (!degreesOk(cell)) return false;

    const cands = adj[cell].filter((nb) => {
      if (visited[nb]) return false;
      const chk = board.checks[nb];
      if (chk && chk !== expect) return false;
      // Cilj (najvišja točka) sme biti le zadnji korak.
      if (chk === board.maxCheck && remaining !== 1) return false;
      return true;
    });
    // Najprej polja z manj prostimi sosedi (Warnsdorff) — hitreje najde pot.
    cands.sort((a, b) => freeDeg(a) - freeDeg(b));

    for (const nb of cands) {
      const chk = board.checks[nb];
      visited[nb] = 1;
      path.push(nb);
      const prevExpect = expect;
      if (chk) expect = chk + 1;
      if (dfs(nb)) return true;
      expect = prevExpect;
      path.pop();
      visited[nb] = 0;
      if (nodes > NODE_LIMIT) return false;
    }
    return false;
  };

  return dfs(prefix[prefix.length - 1]) ? path : null;
}

/**
 * Namig: ohrani čim več igralčeve poti in dodaj naslednje pravilne korake.
 * Da je namig res uporaben, razkrijemo korake do naslednjega odločitvenega
 * mesta (vse vsiljene korake, kjer je pot enolična), najmanj enega.
 * `fallbackSolution` (shranjena rešitev) se uporabi le, če dopolnitve ne najdemo.
 */
export function planinkaHintPath(
  board: PlaninkaBoard,
  path: readonly number[],
  fallbackSolution: readonly number[],
): number[] {
  const start = fallbackSolution[0] ?? -1;

  /** Koliko korakov naprej razkrijemo: vsi enolični (vsiljeni) koraki. */
  const revealCount = (full: readonly number[], from: number): number => {
    const visited = new Set(full.slice(0, from));
    let reveal = 0;
    for (let i = from; i < full.length; i++) {
      const prev = full[i - 1];
      visited.add(full[i - 1]);
      const opts = neighbors(board, prev).filter((nb) => !visited.has(nb));
      reveal++;
      // Ustavimo se, ko ima igralec spet resnično izbiro.
      if (opts.length > 1 && reveal >= 1) break;
      if (reveal >= 4) break;
    }
    return Math.max(1, reveal);
  };

  if (path.length === 0) {
    // Prvi namig pokaže vsaj dve polji, da je vidna tudi črta med njima.
    const done = completePath(board, [start]);
    const full = done ?? fallbackSolution;
    return full.slice(0, Math.max(2, 1 + revealCount(full, 1)));
  }

  for (let k = path.length; k >= 1; k--) {
    const prefix = path.slice(0, k);
    const done = completePath(board, prefix);
    if (done) {
      const reveal = revealCount(done, k);
      return done.slice(0, Math.min(k + reveal, done.length));
    }
  }

  // Zasilna možnost: obreži na najdaljšo skupno predpono s shranjeno rešitvijo.
  let common = 0;
  while (
    common < path.length &&
    common < fallbackSolution.length &&
    path[common] === fallbackSolution[common]
  ) {
    common++;
  }
  return fallbackSolution.slice(0, Math.max(2, Math.min(common + 1, fallbackSolution.length)));
}
