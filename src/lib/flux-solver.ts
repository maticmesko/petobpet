// FLUX — Lights Out solver over GF(2). Ported from user-provided flux-hint.jsx.
// Also generator utilities (scrambling guaranteed solvable boards).

export type FluxBoard = boolean[][];

export function emptyBoard(n: number, fill = true): FluxBoard {
  return Array.from({ length: n }, () => Array.from({ length: n }, () => fill));
}

export function toggle(board: FluxBoard, r: number, c: number): FluxBoard {
  const n = board.length;
  const b = board.map((row) => [...row]);
  const flip = (rr: number, cc: number) => {
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) b[rr][cc] = !b[rr][cc];
  };
  flip(r, c);
  flip(r - 1, c);
  flip(r + 1, c);
  flip(r, c - 1);
  flip(r, c + 1);
  return b;
}

export function isSolved(board: FluxBoard): boolean {
  return board.every((row) => row.every((c) => c === true));
}

/** Solve lights-out — returns which cells to press (1 = press) as a flat Uint8Array length n*n. */
export function solveLightsOut(board: FluxBoard): Uint8Array | null {
  const n = board.length;
  const N = n * n;
  const idx = (r: number, c: number) => r * n + c;

  const A: Uint8Array[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const row = new Uint8Array(N + 1);
      const affect = (rr: number, cc: number) => {
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) row[idx(rr, cc)] = 1;
      };
      affect(r, c);
      affect(r - 1, c);
      affect(r + 1, c);
      affect(r, c - 1);
      affect(r, c + 1);
      row[N] = board[r][c] ? 0 : 1; // need to flip if currently off
      A.push(row);
    }
  }

  // Gauss elimination over GF(2)
  let col = 0;
  for (let r = 0; r < N && col < N; r++, col++) {
    let pivot = -1;
    for (let rr = r; rr < N; rr++)
      if (A[rr][col] === 1) {
        pivot = rr;
        break;
      }
    if (pivot === -1) {
      r--;
      continue;
    }
    if (pivot !== r) {
      const t = A[r];
      A[r] = A[pivot];
      A[pivot] = t;
    }
    for (let rr = 0; rr < N; rr++) {
      if (rr !== r && A[rr][col] === 1) {
        for (let cc = col; cc <= N; cc++) A[rr][cc] ^= A[r][cc];
      }
    }
  }

  const x = new Uint8Array(N);
  for (let r = 0; r < N; r++) {
    let pivotCol = -1;
    for (let cc = 0; cc < N; cc++)
      if (A[r][cc] === 1) {
        pivotCol = cc;
        break;
      }
    if (pivotCol === -1) {
      if (A[r][N] === 1) return null; // inconsistent
      continue;
    }
    x[pivotCol] = A[r][N];
  }
  return x;
}

/** Suggest a single next cell to press to move toward solution. Returns [r,c] or null. */
export function nextHint(board: FluxBoard): [number, number] | null {
  const sol = solveLightsOut(board);
  if (!sol) return null;
  const n = board.length;
  for (let i = 0; i < sol.length; i++) {
    if (sol[i] === 1) return [Math.floor(i / n), i % n];
  }
  return null;
}
