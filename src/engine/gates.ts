import type { LogicLevel } from './types.ts';

/** Convert a 4-state logic value to boolean for TTL input evaluation. */
export function ttlRead(level: LogicLevel | undefined, floatingDefault: 0 | 1 = 0): 0 | 1 | 'X' {
  if (level === 0 || level === 1) return level;
  if (level === 'X') return 'X';
  return floatingDefault;
}

export function evalAnd(a: LogicLevel, b: LogicLevel): LogicLevel {
  const va = ttlRead(a, 0);
  const vb = ttlRead(b, 0);
  if (va === 0 || vb === 0) return 0;
  if (va === 'X' || vb === 'X') return 'X';
  return 1;
}

export function evalNand(a: LogicLevel, b: LogicLevel): LogicLevel {
  const r = evalAnd(a, b);
  return r === 'X' || r === 'Z' ? r : (r === 1 ? 0 : 1);
}

export function evalOr(a: LogicLevel, b: LogicLevel): LogicLevel {
  const va = ttlRead(a, 0);
  const vb = ttlRead(b, 0);
  if (va === 1 || vb === 1) return 1;
  if (va === 'X' || vb === 'X') return 'X';
  return 0;
}

export function evalNor(a: LogicLevel, b: LogicLevel): LogicLevel {
  const r = evalOr(a, b);
  return r === 'X' || r === 'Z' ? r : (r === 1 ? 0 : 1);
}

export function evalNot(a: LogicLevel): LogicLevel {
  const va = ttlRead(a, 0);
  if (va === 'X') return 'X';
  return va === 1 ? 0 : 1;
}

/** 7474 D Flip-Flop: rising-edge CLK, async active-LOW SET & CLR (floating = HIGH/inactive). */
export function stepDFlipFlop(
  prevQ: 0 | 1,
  prevClk: 0 | 1,
  d: LogicLevel,
  clk: LogicLevel,
  setBar: LogicLevel,
  clrBar: LogicLevel,
): { q: 0 | 1; qBar: 0 | 1; nextClk: 0 | 1 } {
  const s = ttlRead(setBar, 1);
  const c = ttlRead(clrBar, 1);
  const clkVal = ttlRead(clk, 0) === 1 ? 1 : 0;
  const dVal = ttlRead(d, 0) === 1 ? 1 : 0;

  if (s === 0 && c === 0) {
    // 7474 forbidden async state drives both Q and Q_bar HIGH
    return { q: 1, qBar: 1, nextClk: clkVal };
  }
  if (s === 0) return { q: 1, qBar: 0, nextClk: clkVal };
  if (c === 0) return { q: 0, qBar: 1, nextClk: clkVal };

  const risingEdge = prevClk === 0 && clkVal === 1;
  const q: 0 | 1 = risingEdge ? dVal : prevQ;
  return { q, qBar: q === 1 ? 0 : 1, nextClk: clkVal };
}

/** 7476 JK Flip-Flop: falling-edge CLK, async active-LOW SET & CLR (floating = HIGH/inactive). */
export function stepJKFlipFlop(
  prevQ: 0 | 1,
  prevClk: 0 | 1,
  j: LogicLevel,
  k: LogicLevel,
  clk: LogicLevel,
  setBar: LogicLevel,
  clrBar: LogicLevel,
): { q: 0 | 1; qBar: 0 | 1; nextClk: 0 | 1 } {
  const s = ttlRead(setBar, 1);
  const c = ttlRead(clrBar, 1);
  const clkVal = ttlRead(clk, 0) === 1 ? 1 : 0;
  const jVal = ttlRead(j, 0) === 1 ? 1 : 0;
  const kVal = ttlRead(k, 0) === 1 ? 1 : 0;

  if (s === 0 && c === 0) {
    return { q: 1, qBar: 1, nextClk: clkVal };
  }
  if (s === 0) return { q: 1, qBar: 0, nextClk: clkVal };
  if (c === 0) return { q: 0, qBar: 1, nextClk: clkVal };

  const fallingEdge = prevClk === 1 && clkVal === 0;
  let q: 0 | 1 = prevQ;
  if (fallingEdge) {
    if (jVal === 0 && kVal === 1) q = 0;
    else if (jVal === 1 && kVal === 0) q = 1;
    else if (jVal === 1 && kVal === 1) q = prevQ === 1 ? 0 : 1;
  }
  return { q, qBar: q === 1 ? 0 : 1, nextClk: clkVal };
}

/** 4-Bit Binary Up/Down Counter (Edtronics 74193 panel): rising-edge CLK, U/D (1/floating=Up, 0=Down), active-HIGH RST. */
export function stepBinaryCounter(
  prevValue: number,
  prevClk: 0 | 1,
  clk: LogicLevel,
  upDown: LogicLevel,
  rst: LogicLevel,
): { value: number; nextClk: 0 | 1 } {
  const rstVal = ttlRead(rst, 0);
  const clkVal = ttlRead(clk, 0) === 1 ? 1 : 0;
  const isUp = ttlRead(upDown, 1) === 1;

  if (rstVal === 1) {
    return { value: 0, nextClk: clkVal };
  }

  const risingEdge = prevClk === 0 && clkVal === 1;
  if (!risingEdge) {
    return { value: prevValue & 0x0f, nextClk: clkVal };
  }

  const next = isUp ? (prevValue + 1) & 0x0f : (prevValue + 15) & 0x0f;
  return { value: next, nextClk: clkVal };
}

/** BCD/Hex (0..15) to 7-segment bitmask [a, b, c, d, e, f, g]. */
const SEVEN_SEG_TABLE: readonly number[] = [
  0b1111110, // 0
  0b0110000, // 1
  0b1101101, // 2
  0b1111001, // 3
  0b0110011, // 4
  0b1011011, // 5
  0b1011111, // 6
  0b1110000, // 7
  0b1111111, // 8
  0b1111011, // 9
  0b1110111, // A
  0b0011111, // b
  0b1001110, // C
  0b0111101, // d
  0b1001111, // E
  0b1000111, // F
];

export function decodeSevenSegment(a: LogicLevel, b: LogicLevel, c: LogicLevel, d: LogicLevel): boolean[] {
  const b0 = ttlRead(a, 0) === 1 ? 1 : 0;
  const b1 = ttlRead(b, 0) === 1 ? 2 : 0;
  const b2 = ttlRead(c, 0) === 1 ? 4 : 0;
  const b3 = ttlRead(d, 0) === 1 ? 8 : 0;
  const mask = SEVEN_SEG_TABLE[b0 + b1 + b2 + b3] ?? 0;
  return [
    Boolean(mask & 0b1000000), // a
    Boolean(mask & 0b0100000), // b
    Boolean(mask & 0b0010000), // c
    Boolean(mask & 0b0001000), // d
    Boolean(mask & 0b0000100), // e
    Boolean(mask & 0b0000010), // f
    Boolean(mask & 0b0000001), // g
  ];
}
