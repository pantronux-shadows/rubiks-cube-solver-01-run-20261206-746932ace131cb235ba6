import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';

const fIdx = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET: readonly (readonly number[])[] = [
  [fIdx('U', 9), fIdx('R', 1), fIdx('F', 3)],
  [fIdx('U', 7), fIdx('F', 1), fIdx('L', 3)],
  [fIdx('U', 1), fIdx('L', 1), fIdx('B', 3)],
  [fIdx('U', 3), fIdx('B', 1), fIdx('R', 3)],
  [fIdx('D', 3), fIdx('F', 9), fIdx('R', 7)],
  [fIdx('D', 1), fIdx('L', 9), fIdx('F', 7)],
  [fIdx('D', 7), fIdx('B', 9), fIdx('L', 7)],
  [fIdx('D', 9), fIdx('R', 9), fIdx('B', 7)],
];

const EDGE_FACELET: readonly (readonly number[])[] = [
  [fIdx('U', 6), fIdx('R', 2)],
  [fIdx('U', 8), fIdx('F', 2)],
  [fIdx('U', 4), fIdx('L', 2)],
  [fIdx('U', 2), fIdx('B', 2)],
  [fIdx('D', 6), fIdx('R', 8)],
  [fIdx('D', 2), fIdx('F', 8)],
  [fIdx('D', 4), fIdx('L', 8)],
  [fIdx('D', 8), fIdx('B', 8)],
  [fIdx('F', 6), fIdx('R', 4)],
  [fIdx('F', 4), fIdx('L', 6)],
  [fIdx('B', 6), fIdx('L', 4)],
  [fIdx('B', 4), fIdx('R', 6)],
];

const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface CubieMove {
  cp: readonly number[];
  co: readonly number[];
  ep: readonly number[];
  eo: readonly number[];
}

const BASIC: readonly CubieMove[] = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

class Cube {
  cp: Int8Array;
  co: Int8Array;
  ep: Int8Array;
  eo: Int8Array;

  constructor(src?: Cube) {
    if (src) {
      this.cp = src.cp.slice();
      this.co = src.co.slice();
      this.ep = src.ep.slice();
      this.eo = src.eo.slice();
    } else {
      this.cp = Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7]);
      this.co = new Int8Array(8);
      this.ep = Int8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      this.eo = new Int8Array(12);
    }
  }

  cornerMultiply(m: CubieMove): this {
    const cp = new Int8Array(8);
    const co = new Int8Array(8);
    for (let to = 0; to < 8; to++) {
      const from = m.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + m.co[to]) % 3;
    }
    this.cp = cp;
    this.co = co;
    return this;
  }

  edgeMultiply(m: CubieMove): this {
    const ep = new Int8Array(12);
    const eo = new Int8Array(12);
    for (let to = 0; to < 12; to++) {
      const from = m.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + m.eo[to]) & 1;
    }
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  static fromFacelets(s: string): Cube {
    const c = new Cube();
    for (let i = 0; i < 8; i++) {
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
      const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
      const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
      const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
      c.cp[i] = j;
      c.co[i] = ori;
    }
    for (let i = 0; i < 12; i++) {
      const a = s[EDGE_FACELET[i][0]];
      const b = s[EDGE_FACELET[i][1]];
      let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
      let o = 0;
      if (j < 0) {
        j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
        o = 1;
      }
      c.ep[i] = j;
      c.eo[i] = o;
    }
    return c;
  }
}

const Cnk = (n: number, k: number): number => {
  if (n < k) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) {
    s *= i;
    s /= j;
  }
  return s;
};

const factorial = (n: number): number => {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

const rotateLeft = (a: Int8Array, l: number, r: number): void => {
  const t = a[l];
  for (let i = l; i < r; i++) a[i] = a[i + 1];
  a[r] = t;
};

const rotateRight = (a: Int8Array, l: number, r: number): void => {
  const t = a[r];
  for (let i = r; i > l; i--) a[i] = a[i - 1];
  a[l] = t;
};

interface CoordCodec {
  set(cube: Cube, index: number): Cube;
  get(cube: Cube): number;
}

function permutationIndex(corners: boolean, start: number, end: number, fromEnd = false): CoordCodec {
  const maxOur = end - start;
  const maxB = factorial(maxOur + 1);
  const maxAll = corners ? 7 : 11;
  const our = new Int8Array(maxOur + 1);
  return {
    set(cube: Cube, index: number): Cube {
      for (let i = 0; i <= maxOur; i++) our[i] = i + start;
      let b = index % maxB;
      let a = (index / maxB) | 0;
      const perm = corners ? cube.cp : cube.ep;
      for (let i = 0; i <= maxAll; i++) perm[i] = -1;
      for (let j = 1; j <= maxOur; j++) {
        let k = b % (j + 1);
        b = (b / (j + 1)) | 0;
        while (k > 0) {
          rotateRight(our, 0, j);
          k--;
        }
      }
      let x = maxOur;
      if (fromEnd) {
        for (let j = 0; j <= maxAll; j++) {
          const c = Cnk(maxAll - j, x + 1);
          if (a - c >= 0) {
            perm[j] = our[maxOur - x];
            a -= c;
            x--;
          }
        }
      } else {
        for (let j = maxAll; j >= 0; j--) {
          const c = Cnk(j, x + 1);
          if (a - c >= 0) {
            perm[j] = our[x];
            a -= c;
            x--;
          }
        }
      }
      return cube;
    },
    get(cube: Cube): number {
      const perm = corners ? cube.cp : cube.ep;
      our.fill(-1);
      let a = 0;
      let b = 0;
      let x = 0;
      if (fromEnd) {
        for (let j = maxAll; j >= 0; j--) {
          if (start <= perm[j] && perm[j] <= end) {
            a += Cnk(maxAll - j, x + 1);
            our[maxOur - x] = perm[j];
            x++;
          }
        }
      } else {
        for (let j = 0; j <= maxAll; j++) {
          if (start <= perm[j] && perm[j] <= end) {
            a += Cnk(j, x + 1);
            our[x] = perm[j];
            x++;
          }
        }
      }
      for (let j = maxOur; j >= 0; j--) {
        let k = 0;
        while (our[j] !== start + j) {
          rotateLeft(our, 0, j);
          k++;
        }
        b = (j + 1) * b + k;
      }
      return a * maxB + b;
    },
  };
}

const COORD: Record<string, CoordCodec> = {
  twist: {
    set(cube: Cube, twist: number): Cube {
      let parity = 0;
      for (let i = 6; i >= 0; i--) {
        const ori = twist % 3;
        twist = (twist / 3) | 0;
        cube.co[i] = ori;
        parity += ori;
      }
      cube.co[7] = (3 - (parity % 3)) % 3;
      return cube;
    },
    get(cube: Cube): number {
      let v = 0;
      for (let i = 0; i <= 6; i++) v = 3 * v + cube.co[i];
      return v;
    },
  },
  flip: {
    set(cube: Cube, flip: number): Cube {
      let parity = 0;
      for (let i = 10; i >= 0; i--) {
        const ori = flip & 1;
        flip >>= 1;
        cube.eo[i] = ori;
        parity += ori;
      }
      cube.eo[11] = (2 - (parity & 1)) & 1;
      return cube;
    },
    get(cube: Cube): number {
      let v = 0;
      for (let i = 0; i <= 10; i++) v = (v << 1) | cube.eo[i];
      return v;
    },
  },
  URFtoDLF: permutationIndex(true, 0, 5),
  URtoUL: permutationIndex(false, 0, 2),
  UBtoDF: permutationIndex(false, 3, 5),
  URtoDF: permutationIndex(false, 0, 5),
  FRtoBR: permutationIndex(false, 8, 11, true),
};

const cornerParity = (cube: Cube): number => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s & 1;
};

const N_TWIST = 2187;
const N_FLIP = 2048;
const N_FRtoBR = 11880;
const N_SLICE1 = 495;
const N_SLICE2 = 24;
const N_URFtoDLF = 20160;
const N_URtoDF = 20160;
const N_URtoUL = 1320;
const N_UBtoDF = 1320;
const N_PARITY = 2;

const PARITY_MOVE = [
  Int8Array.from([1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1]),
  Int8Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
];

const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out: number[] = [];
  for (let face = 0; face < 6; face++) {
    if (last === 6 || (face !== last && face !== last - 3)) {
      for (let p = 0; p < 3; p++) out.push(face * 3 + p);
    }
  }
  return Int8Array.from(out);
});

const NEXT2 = Array.from({ length: 7 }, (_, last) =>
  Int8Array.from(MOVES2.filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3))),
);

let twistMove!: Int32Array;
let flipMove!: Int32Array;
let frtobrMove!: Int32Array;
let slice1Move!: Int32Array;
let urftodlfMove!: Int32Array;
let urtodfMove!: Int32Array;
let urtoulMove!: Int32Array;
let ubtodfMove!: Int32Array;
let mergeTable!: Int32Array;

let sliceTwistPrune!: Uint8Array;
let sliceFlipPrune!: Uint8Array;
let twistFlipPrune!: Uint8Array;
let sliceURFtoDLFParityPrune!: Uint8Array;
let sliceURtoDFParityPrune!: Uint8Array;

function buildMoveTable(corners: boolean, coordName: string, size: number): Int32Array {
  const table = new Int32Array(size * 18);
  const cube = new Cube();
  const codec = COORD[coordName];
  for (let i = 0; i < size; i++) {
    codec.set(cube, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        if (corners) cube.cornerMultiply(BASIC[j]);
        else cube.edgeMultiply(BASIC[j]);
        table[i * 18 + j * 3 + k] = codec.get(cube);
      }
      if (corners) cube.cornerMultiply(BASIC[j]);
      else cube.edgeMultiply(BASIC[j]);
    }
  }
  return table;
}

function buildPruneBfs(size: number, moves: readonly number[], step: (idx: number, m: number) => number): Uint8Array {
  const table = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  table[0] = 0;
  queue[0] = 0;
  let head = 0;
  let tail = 1;
  const nMoves = moves.length;
  while (head < tail) {
    const idx = queue[head++];
    const d = table[idx] + 1;
    for (let k = 0; k < nMoves; k++) {
      const next = step(idx, moves[k]);
      if (table[next] === 255) {
        table[next] = d;
        queue[tail++] = next;
      }
    }
  }
  return table;
}

function initTables(): void {
  twistMove = buildMoveTable(true, 'twist', N_TWIST);
  flipMove = buildMoveTable(false, 'flip', N_FLIP);
  frtobrMove = buildMoveTable(false, 'FRtoBR', N_FRtoBR);
  slice1Move = new Int32Array(N_SLICE1 * 18);
  for (let s = 0; s < N_SLICE1; s++) {
    for (let m = 0; m < 18; m++) {
      slice1Move[s * 18 + m] = (frtobrMove[s * 24 * 18 + m] / 24) | 0;
    }
  }
  urftodlfMove = buildMoveTable(true, 'URFtoDLF', N_URFtoDLF);
  urtodfMove = buildMoveTable(false, 'URtoDF', N_URtoDF);
  urtoulMove = buildMoveTable(false, 'URtoUL', N_URtoUL);
  ubtodfMove = buildMoveTable(false, 'UBtoDF', N_UBtoDF);

  mergeTable = new Int32Array(336 * 336);
  const a = new Cube();
  const b = new Cube();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      COORD.URtoUL.set(a, x);
      COORD.UBtoDF.set(b, y);
      let ok = true;
      for (let i = 0; i < 8; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) {
            ok = false;
            break;
          }
          b.ep[i] = a.ep[i];
        }
      }
      mergeTable[x * 336 + y] = ok ? COORD.URtoDF.get(b) : -1;
    }
  }

  const allMoves = Array.from({ length: 18 }, (_, m) => m);
  sliceTwistPrune = buildPruneBfs(N_SLICE1 * N_TWIST, allMoves, (i, m) => {
    const slice = i % N_SLICE1;
    const twist = (i / N_SLICE1) | 0;
    return twistMove[twist * 18 + m] * N_SLICE1 + slice1Move[slice * 18 + m];
  });
  sliceFlipPrune = buildPruneBfs(N_SLICE1 * N_FLIP, allMoves, (i, m) => {
    const slice = i % N_SLICE1;
    const flip = (i / N_SLICE1) | 0;
    return flipMove[flip * 18 + m] * N_SLICE1 + slice1Move[slice * 18 + m];
  });
  twistFlipPrune = buildPruneBfs(N_TWIST * N_FLIP, allMoves, (i, m) => {
    const flip = i & 2047;
    const twist = i >> 11;
    return (twistMove[twist * 18 + m] << 11) | flipMove[flip * 18 + m];
  });
  sliceURFtoDLFParityPrune = buildPruneBfs(N_SLICE2 * N_URFtoDLF * N_PARITY, MOVES2, (i, m) => {
    const parity = i & 1;
    const tmp = i >> 1;
    const slice = tmp % N_SLICE2;
    const c = (tmp / N_SLICE2) | 0;
    return (urftodlfMove[c * 18 + m] * N_SLICE2 + frtobrMove[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
  sliceURtoDFParityPrune = buildPruneBfs(N_SLICE2 * N_URtoDF * N_PARITY, MOVES2, (i, m) => {
    const parity = i & 1;
    const tmp = i >> 1;
    const slice = tmp % N_SLICE2;
    const c = (tmp / N_SLICE2) | 0;
    return (urtodfMove[c * 18 + m] * N_SLICE2 + frtobrMove[slice * 18 + m]) * 2 + PARITY_MOVE[parity][m];
  });
}

const ROT_FACE_FWD = [1, 2, 0, 4, 5, 3]; // U->R, R->F, F->U, D->L, L->B, B->D
const ROT_FACE_INV = [2, 0, 1, 5, 3, 4]; // R->U, F->R, U->F, L->D, B->L, D->B

function rotateFaceletsURF(s: string): string {
  const out = new Array<string>(54);
  const mapColor = (c: string): string => FACES[ROT_FACE_FWD[FACES.indexOf(c)]];
  const put = (dstFace: number, dstIdx: number, srcFace: number, srcIdx: number): void => {
    out[dstFace * 9 + dstIdx] = mapColor(s[srcFace * 9 + srcIdx]);
  };
  // U -> R (180 deg), R -> F (90 cw), F -> U (90 cw)
  // D -> L (0 deg), L -> B (90 ccw), B -> D (90 cw)
  const cw = [6, 3, 0, 7, 4, 1, 8, 5, 2];
  const ccw = [2, 5, 8, 1, 4, 7, 0, 3, 6];
  const rot180 = [8, 7, 6, 5, 4, 3, 2, 1, 0];
  for (let i = 0; i < 9; i++) {
    put(1, i, 0, rot180[i]);
    put(2, i, 1, cw[i]);
    put(0, i, 2, cw[i]);
    put(4, i, 3, i);
    put(5, i, 4, ccw[i]);
    put(3, i, 5, cw[i]);
  }
  return out.join('');
}

function invertCube(c: Cube): Cube {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv;
}

interface OrientationState {
  axis: number;
  isInv: boolean;
  flip0: number;
  twist0: number;
  frtobr0: number;
  slice0: number;
  parity0: number;
  urftodlf0: number;
  urtoul0: number;
  ubtodf0: number;
}

function makeOrientation(cube: Cube, axis: number, isInv: boolean): OrientationState {
  const frtobr0 = COORD.FRtoBR.get(cube);
  return {
    axis,
    isInv,
    flip0: COORD.flip.get(cube),
    twist0: COORD.twist.get(cube),
    frtobr0,
    slice0: (frtobr0 / 24) | 0,
    parity0: cornerParity(cube),
    urftodlf0: COORD.URFtoDLF.get(cube),
    urtoul0: COORD.URtoUL.get(cube),
    ubtodf0: COORD.UBtoDF.get(cube),
  };
}

function mapMovesBack(raw: Int8Array, len: number, axis: number, isInv: boolean): number[] {
  const out = new Array<number>(len);
  for (let i = 0; i < len; i++) {
    const srcIdx = isInv ? len - 1 - i : i;
    let m = raw[srcIdx];
    let face = (m / 3) | 0;
    let pow = m % 3;
    if (isInv) pow = 2 - pow;
    for (let a = 0; a < axis; a++) face = ROT_FACE_INV[face];
    out[i] = face * 3 + pow;
  }
  return out;
}

const MOVE_FACE = Int8Array.from({ length: 18 }, (_, m) => (m / 3) | 0);

function solveCube(facelets: string, nodeBudget: number): number[] {
  const s0 = facelets;
  const s1 = rotateFaceletsURF(s0);
  const s2 = rotateFaceletsURF(s1);
  const c0 = Cube.fromFacelets(s0);
  const c1 = Cube.fromFacelets(s1);
  const c2 = Cube.fromFacelets(s2);

  const orientations: OrientationState[] = [
    makeOrientation(c0, 0, false),
    makeOrientation(c1, 1, false),
    makeOrientation(c2, 2, false),
    makeOrientation(invertCube(c0), 0, true),
    makeOrientation(invertCube(c1), 1, true),
    makeOrientation(invertCube(c2), 2, true),
  ];

  const path = new Int8Array(64);
  let best: number[] = [];
  let bestLen = 31;
  let spent = 0;
  let limit = nodeBudget;
  let stop = false;
  let phase2Stop = false;
  let phase2Limit = 0;
  let curOri!: OrientationState;

  const dist2 = (urtodf: number, urftodlf: number, frtobr: number, parity: number): number => {
    const a = sliceURtoDFParityPrune[(N_SLICE2 * urtodf + frtobr) * 2 + parity];
    const b = sliceURFtoDLFParityPrune[(N_SLICE2 * urftodlf + frtobr) * 2 + parity];
    return a > b ? a : b;
  };

  function phase2(depth: number, togo: number, urtodf: number, urftodlf: number, frtobr: number, parity: number, last: number): boolean {
    if (++spent > limit && best.length > 0) {
      stop = true;
      return false;
    }
    if (spent > phase2Limit && best.length > 0) {
      phase2Stop = true;
      return false;
    }
    if (togo === 0) return urtodf === 0 && urftodlf === 0 && frtobr === 0 && parity === 0;
    if (sliceURtoDFParityPrune[(N_SLICE2 * urtodf + frtobr) * 2 + parity] > togo) return false;
    if (sliceURFtoDLFParityPrune[(N_SLICE2 * urftodlf + frtobr) * 2 + parity] > togo) return false;
    const next = NEXT2[last];
    const urtodfBase = urtodf * 18;
    const urftodlfBase = urftodlf * 18;
    const frtobrBase = frtobr * 18;
    const pRow = PARITY_MOVE[parity];
    const nextTogo = togo - 1;
    const nextDepth = depth + 1;
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(nextDepth, nextTogo, urtodfMove[urtodfBase + m], urftodlfMove[urftodlfBase + m], frtobrMove[frtobrBase + m], pRow[m], MOVE_FACE[m])) {
        return true;
      }
      if (stop || phase2Stop) return false;
    }
    return false;
  }

  function startPhase2(d1: number): void {
    let urftodlf = curOri.urftodlf0;
    let frtobr = curOri.frtobr0;
    let parity = curOri.parity0;
    let urtoul = curOri.urtoul0;
    let ubtodf = curOri.ubtodf0;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      urftodlf = urftodlfMove[urftodlf * 18 + m];
      frtobr = frtobrMove[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = urtoulMove[urtoul * 18 + m];
      ubtodf = ubtodfMove[ubtodf * 18 + m];
    }
    const urtodf = mergeTable[urtoul * 336 + ubtodf];
    const last = d1 === 0 ? 6 : MOVE_FACE[path[d1 - 1]];
    const d2min = dist2(urtodf, urftodlf, frtobr, parity);
    phase2Stop = false;
    phase2Limit = spent + 3000;
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr, parity, last)) {
        best = mapMovesBack(path, d1 + d2, curOri.axis, curOri.isInv);
        bestLen = d1 + d2;
        return;
      }
      if (stop || phase2Stop) return;
    }
  }

  function phase1(depth: number, togo: number, flip: number, twist: number, slice: number, last: number): void {
    if (++spent > limit && best.length > 0) {
      stop = true;
      return;
    }
    if (togo === 0) {
      if (twist === 0 && flip === 0 && slice === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) {
        startPhase2(depth);
      }
      return;
    }
    if (sliceTwistPrune[N_SLICE1 * twist + slice] > togo) return;
    if (sliceFlipPrune[N_SLICE1 * flip + slice] > togo) return;
    if (twistFlipPrune[(twist << 11) | flip] > togo) return;
    const next = NEXT1[last];
    const flipBase = flip * 18;
    const twistBase = twist * 18;
    const sliceBase = slice * 18;
    const nextTogo = togo - 1;
    const nextDepth = depth + 1;
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(nextDepth, nextTogo, flipMove[flipBase + m], twistMove[twistBase + m], slice1Move[sliceBase + m], MOVE_FACE[m]);
      if (stop) return;
    }
  }

  // Shared shallow pass (d1 <= 8) across all 6 orientations
  for (let d1 = 0; d1 <= 8 && d1 < bestLen && !stop; d1++) {
    for (let oi = 0; oi < 6 && !stop && d1 < bestLen; oi++) {
      curOri = orientations[oi];
      phase1(0, d1, curOri.flip0, curOri.twist0, curOri.slice0, 6);
    }
  }

  // Fair per-orientation budget for deeper phase-1 searches (d1 >= 9)
  const remaining = Math.max(0, nodeBudget - spent);
  const perOri = Math.floor(remaining / 6);
  for (let oi = 0; oi < 6; oi++) {
    curOri = orientations[oi];
    stop = false;
    limit = spent + perOri;
    for (let d1 = 9; d1 < bestLen && !stop; d1++) {
      phase1(0, d1, curOri.flip0, curOri.twist0, curOri.slice0, 6);
    }
  }
  return best;
}

const moveName = (m: number): string => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets, 8_000_000);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
