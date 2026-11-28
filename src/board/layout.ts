import type { PinDef } from '../engine/types.ts';

export const BOARD_WIDTH = 1200;
export const BOARD_HEIGHT = 830;

export const WIRE_COLORS = [
  { name: 'Kuning', hex: '#facc15' },
  { name: 'Merah', hex: '#ef4444' },
  { name: 'Biru', hex: '#3b82f6' },
  { name: 'Hijau', hex: '#22c55e' },
  { name: 'Oranye', hex: '#f97316' },
  { name: 'Ungu', hex: '#a855f7' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Hitam', hex: '#1e293b' },
] as const;

export interface GateVisual {
  kind: 'AND' | 'NAND' | 'OR' | 'NOR' | 'NOT';
  index: number;
  cx: number;
  cy: number;
  inPins: string[];
  outPin: string;
}

export interface FlipFlopVisual {
  kind: 'DFF' | 'JKFF';
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

function buildBoardPins(): {
  pins: PinDef[];
  gates: GateVisual[];
  flipFlops: FlipFlopVisual[];
} {
  const pins: PinDef[] = [];
  const gates: GateVisual[] = [];
  const flipFlops: FlipFlopVisual[] = [];

  // 1. Top Row Combinational Gates: AND, NAND, OR, NOR (4 each)
  const gatePanels: Array<{ kind: 'AND' | 'NAND' | 'OR' | 'NOR'; prefix: string; x0: number }> = [
    { kind: 'AND', prefix: 'and', x0: 56 },
    { kind: 'NAND', prefix: 'nand', x0: 230 },
    { kind: 'OR', prefix: 'or', x0: 404 },
    { kind: 'NOR', prefix: 'nor', x0: 578 },
  ];

  const gateYs = [132, 198, 264, 330];
  for (const panel of gatePanels) {
    for (let i = 0; i < 4; i++) {
      const cy = gateYs[i];
      const pinA = `${panel.prefix}_${i}_a`;
      const pinB = `${panel.prefix}_${i}_b`;
      const pinY = `${panel.prefix}_${i}_y`;
      pins.push(
        { id: pinA, label: `${panel.kind}${i + 1} A`, direction: 'in', x: panel.x0 + 26, y: cy - 12, jackColor: 'red' },
        { id: pinB, label: `${panel.kind}${i + 1} B`, direction: 'in', x: panel.x0 + 26, y: cy + 12, jackColor: 'red' },
        { id: pinY, label: `${panel.kind}${i + 1} Y`, direction: 'out', x: panel.x0 + 148, y: cy, jackColor: 'black' },
      );
      gates.push({
        kind: panel.kind,
        index: i,
        cx: panel.x0 + 88,
        cy,
        inPins: [pinA, pinB],
        outPin: pinY,
      });
    }
  }

  // 2. NOT (7404) — 6 inverters
  const notX0 = 752;
  const notYs = [118, 162, 206, 250, 294, 338];
  for (let i = 0; i < 6; i++) {
    const cy = notYs[i];
    const pinA = `not_${i}_a`;
    const pinY = `not_${i}_y`;
    pins.push(
      { id: pinA, label: `NOT${i + 1} A`, direction: 'in', x: notX0 + 28, y: cy, jackColor: 'red' },
      { id: pinY, label: `NOT${i + 1} Y`, direction: 'out', x: notX0 + 146, y: cy, jackColor: 'black' },
    );
    gates.push({
      kind: 'NOT',
      index: i,
      cx: notX0 + 88,
      cy,
      inPins: [pinA],
      outPin: pinY,
    });
  }

  // 3. D FLIP-FLOP (7474) — 2 units stacked vertically on left (x: 56..250, y: 376..776)
  const dffCentersY = [476, 668];
  for (let i = 0; i < 2; i++) {
    const cy = dffCentersY[i];
    const bx = 114;
    const by = cy - 36;
    const bw = 72;
    const bh = 72;
    flipFlops.push({ kind: 'DFF', index: i, x: bx, y: by, w: bw, h: bh });
    pins.push(
      { id: `dff_${i}_d`, label: `D-FF${i + 1} D`, direction: 'in', x: 80, y: cy - 16, jackColor: 'red' },
      { id: `dff_${i}_clk`, label: `D-FF${i + 1} CLK`, direction: 'in', x: 80, y: cy + 16, jackColor: 'red' },
      { id: `dff_${i}_set`, label: `D-FF${i + 1} SET̄`, direction: 'in', x: bx + bw / 2, y: by - 26, jackColor: 'red', floatingLevel: 1 },
      { id: `dff_${i}_clr`, label: `D-FF${i + 1} CLR̄`, direction: 'in', x: bx + bw / 2, y: by + bh + 26, jackColor: 'red', floatingLevel: 1 },
      { id: `dff_${i}_q`, label: `D-FF${i + 1} Q`, direction: 'out', x: 222, y: cy - 16, jackColor: 'black' },
      { id: `dff_${i}_qb`, label: `D-FF${i + 1} Q̄`, direction: 'out', x: 222, y: cy + 16, jackColor: 'black' },
    );
  }

  // 4. JK FLIP-FLOP (7476) — 2 units side-by-side (x: 250..692, y: 376..564)
  const jkCentersX = [360, 582];
  const jkCy = 472;
  for (let i = 0; i < 2; i++) {
    const cx = jkCentersX[i];
    const bw = 76;
    const bh = 78;
    const bx = cx - bw / 2;
    const by = jkCy - bh / 2;
    flipFlops.push({ kind: 'JKFF', index: i, x: bx, y: by, w: bw, h: bh });
    pins.push(
      { id: `jkff_${i}_j`, label: `JK-FF${i + 1} J`, direction: 'in', x: bx - 38, y: jkCy - 26, jackColor: 'red' },
      { id: `jkff_${i}_clk`, label: `JK-FF${i + 1} CLK`, direction: 'in', x: bx - 38, y: jkCy, jackColor: 'red' },
      { id: `jkff_${i}_k`, label: `JK-FF${i + 1} K`, direction: 'in', x: bx - 38, y: jkCy + 26, jackColor: 'red' },
      { id: `jkff_${i}_set`, label: `JK-FF${i + 1} SET̄`, direction: 'in', x: cx, y: by - 24, jackColor: 'red', floatingLevel: 1 },
      { id: `jkff_${i}_clr`, label: `JK-FF${i + 1} CLR̄`, direction: 'in', x: cx, y: by + bh + 24, jackColor: 'red', floatingLevel: 1 },
      { id: `jkff_${i}_q`, label: `JK-FF${i + 1} Q`, direction: 'out', x: bx + bw + 38, y: jkCy - 20, jackColor: 'black' },
      { id: `jkff_${i}_qb`, label: `JK-FF${i + 1} Q̄`, direction: 'out', x: bx + bw + 38, y: jkCy + 20, jackColor: 'black' },
    );
  }

  // 5. 4-BIT BINARY COUNTER (74193) — x: 692..926, y: 376..564
  pins.push(
    { id: 'cnt_clk', label: 'Counter CLK', direction: 'in', x: 734, y: 428, jackColor: 'red' },
    { id: 'cnt_ud', label: 'Counter U/D', direction: 'in', x: 734, y: 472, jackColor: 'red', floatingLevel: 1 },
    { id: 'cnt_rst', label: 'Counter RST', direction: 'in', x: 734, y: 516, jackColor: 'red' },
    { id: 'cnt_a', label: 'Counter A (LSB)', direction: 'out', x: 888, y: 418, jackColor: 'black' },
    { id: 'cnt_b', label: 'Counter B', direction: 'out', x: 888, y: 454, jackColor: 'black' },
    { id: 'cnt_c', label: 'Counter C', direction: 'out', x: 888, y: 490, jackColor: 'black' },
    { id: 'cnt_d', label: 'Counter D (MSB)', direction: 'out', x: 888, y: 526, jackColor: 'black' },
  );

  // 6. LOGIC INDICATOR (8 Red LEDs) — x: 250..692, y: 564..668
  for (let i = 0; i < 8; i++) {
    const x = 282 + i * 54;
    pins.push({
      id: `led_${i}`,
      label: `LED L${i}`,
      direction: 'in',
      x,
      y: 638,
      jackColor: 'black',
    });
  }

  // 7. INPUT LOGIC (8 Toggle Switches) — x: 250..692, y: 668..776
  for (let i = 0; i < 8; i++) {
    const x = 282 + i * 54;
    pins.push({
      id: `sw_${i}`,
      label: `Switch S${i}`,
      direction: 'out',
      x,
      y: 704,
      jackColor: 'red',
    });
  }

  // 8. NUMERIC 7-Segment Displays (2 units) — x: 692..918 and x: 918..1144, y: 564..668
  const numOffsets = [736, 962];
  const bitLabels = ['A', 'B', 'C', 'D'];
  for (let d = 0; d < 2; d++) {
    for (let b = 0; b < 4; b++) {
      pins.push({
        id: `num_${d}_${bitLabels[b].toLowerCase()}`,
        label: `Numeric ${d + 1} ${bitLabels[b]}`,
        direction: 'in',
        x: numOffsets[d] + b * 46,
        y: 644,
        jackColor: 'black',
      });
    }
  }

  // 9. CLOCK & PULSER — x: 692..944, y: 668..776
  pins.push(
    { id: 'clk_out', label: 'CLOCK Out', direction: 'out', x: 822, y: 734, jackColor: 'red' },
    { id: 'pulser_q', label: 'PULSER Q', direction: 'out', x: 912, y: 710, jackColor: 'red' },
    { id: 'pulser_qb', label: 'PULSER Q̄', direction: 'out', x: 912, y: 750, jackColor: 'red' },
  );

  // 10. POWER SUPPLY — x: 944..1144, y: 668..776
  pins.push(
    { id: 'pwr_5v', label: '+5 VDC', direction: 'out', x: 980, y: 732, jackColor: 'red' },
    { id: 'pwr_0v', label: '0 VDC (GND)', direction: 'out', x: 1030, y: 732, jackColor: 'black' },
  );

  return { pins, gates, flipFlops };
}

const BUILT = buildBoardPins();

export const BOARD_PINS: PinDef[] = BUILT.pins;
export const BOARD_PIN_IDS: string[] = BUILT.pins.map((p) => p.id);
export const BOARD_PIN_MAP: Record<string, PinDef> = Object.fromEntries(
  BUILT.pins.map((p) => [p.id, p]),
);
export const BOARD_GATES: GateVisual[] = BUILT.gates;
export const BOARD_FLIPFLOPS: FlipFlopVisual[] = BUILT.flipFlops;
