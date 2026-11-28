import {
  evalAnd,
  evalNand,
  evalNor,
  evalNot,
  evalOr,
  stepBinaryCounter,
  stepDFlipFlop,
  stepJKFlipFlop,
} from './gates.ts';
import type {
  BoardInputs,
  LogicLevel,
  SequentialState,
  SimulationResult,
  Wire,
} from './types.ts';

const MAX_DELTA_ITERATIONS = 48;

export function createInitialSequentialState(): SequentialState {
  return {
    dff: [
      { q: 0, lastClk: 0 },
      { q: 0, lastClk: 0 },
    ],
    jkff: [
      { q: 0, lastClk: 0 },
      { q: 0, lastClk: 0 },
    ],
    counter: { value: 0, lastClk: 0 },
  };
}

export function createInitialInputs(): BoardInputs {
  return {
    power: true,
    switches: [false, false, false, false, false, false, false, false],
    clockLevel: 0,
    pulserPressed: false,
  };
}

/** Build connected net groups using Union-Find over all wires. */
function buildNets(pinIds: string[], wires: Wire[]): Map<string, string[]> {
  const parent = new Map<string, string>();
  for (const id of pinIds) parent.set(id, id);

  const find = (x: string): string => {
    let cur = x;
    while (parent.get(cur) !== cur) {
      const p = parent.get(cur)!;
      parent.set(cur, parent.get(p)!);
      cur = p;
    }
    return cur;
  };

  for (const w of wires) {
    if (!parent.has(w.from) || !parent.has(w.to)) continue;
    const ra = find(w.from);
    const rb = find(w.to);
    if (ra !== rb) parent.set(ra, rb);
  }

  const nets = new Map<string, string[]>();
  for (const id of pinIds) {
    const root = find(id);
    const list = nets.get(root);
    if (list) list.push(id);
    else nets.set(root, [id]);
  }
  return nets;
}

function resolveNetDrivers(drivers: LogicLevel[]): { level: LogicLevel; shorted: boolean } {
  let has0 = false;
  let has1 = false;
  let hasX = false;

  for (const d of drivers) {
    if (d === 0) has0 = true;
    else if (d === 1) has1 = true;
    else if (d === 'X') hasX = true;
  }

  if (has0 && has1) return { level: 'X', shorted: true };
  if (hasX) return { level: 'X', shorted: false };
  if (has1) return { level: 1, shorted: false };
  if (has0) return { level: 0, shorted: false };
  return { level: 'Z', shorted: false };
}

/**
 * Pure, deterministic 4-state digital simulator for the Edtronics Trainer Digital board.
 * Runs delta-cycle propagation until combinational + sequential feedback stabilizes (or hits cap).
 */
export function simulateBoard(
  pinIds: string[],
  wires: Wire[],
  inputs: BoardInputs,
  prevSeq: SequentialState,
): SimulationResult {
  const pinLevels: Record<string, LogicLevel> = {};
  const shortedPins = new Set<string>();
  const shortedWires = new Set<string>();

  if (!inputs.power) {
    for (const id of pinIds) pinLevels[id] = 'Z';
    return {
      pinLevels,
      shortedPins,
      shortedWires,
      stabilized: true,
      iterations: 0,
      seqState: createInitialSequentialState(),
    };
  }

  const nets = buildNets(pinIds, wires);
  let seq: SequentialState = {
    dff: [{ ...prevSeq.dff[0] }, { ...prevSeq.dff[1] }],
    jkff: [{ ...prevSeq.jkff[0] }, { ...prevSeq.jkff[1] }],
    counter: { ...prevSeq.counter },
  };

  for (const id of pinIds) pinLevels[id] = 'Z';

  // Seed nets with power rails, switches, and previous sequential Q states before edge detection
  // so that J/K/D/SET/CLR inputs wired to +5V or switches are already present on iter 0.
  const seedDriven: Record<string, LogicLevel> = {
    pwr_5v: 1,
    pwr_0v: 0,
    pulser_q: inputs.pulserPressed ? 1 : 0,
    pulser_qb: inputs.pulserPressed ? 0 : 1,
    clk_out: inputs.clockLevel,
  };
  for (let i = 0; i < 8; i++) seedDriven[`sw_${i}`] = inputs.switches[i] ? 1 : 0;
  for (let i = 0; i < 2; i++) {
    seedDriven[`dff_${i}_q`] = seq.dff[i].q;
    seedDriven[`dff_${i}_qb`] = seq.dff[i].q === 1 ? 0 : 1;
    seedDriven[`jkff_${i}_q`] = seq.jkff[i].q;
    seedDriven[`jkff_${i}_qb`] = seq.jkff[i].q === 1 ? 0 : 1;
  }
  seedDriven['cnt_a'] = (seq.counter.value & 1) ? 1 : 0;
  seedDriven['cnt_b'] = (seq.counter.value & 2) ? 1 : 0;
  seedDriven['cnt_c'] = (seq.counter.value & 4) ? 1 : 0;
  seedDriven['cnt_d'] = (seq.counter.value & 8) ? 1 : 0;

  // Pre-settle combinational logic (using previous sequential Q outputs) before edge detection
  // so multi-stage inputs at D/J/K/SET/CLR are ready when a clock edge arrives.
  for (let pre = 0; pre < 8; pre++) {
    const preDriven: Record<string, LogicLevel> = { ...seedDriven };
    for (let i = 0; i < 4; i++) {
      preDriven[`and_${i}_y`] = evalAnd(pinLevels[`and_${i}_a`], pinLevels[`and_${i}_b`]);
      preDriven[`nand_${i}_y`] = evalNand(pinLevels[`nand_${i}_a`], pinLevels[`nand_${i}_b`]);
      preDriven[`or_${i}_y`] = evalOr(pinLevels[`or_${i}_a`], pinLevels[`or_${i}_b`]);
      preDriven[`nor_${i}_y`] = evalNor(pinLevels[`nor_${i}_a`], pinLevels[`nor_${i}_b`]);
    }
    for (let i = 0; i < 6; i++) {
      preDriven[`not_${i}_y`] = evalNot(pinLevels[`not_${i}_a`]);
    }
    let preChanged = false;
    for (const members of nets.values()) {
      const netDrivers: LogicLevel[] = [];
      for (const m of members) {
        if (m in preDriven) netDrivers.push(preDriven[m]);
      }
      const { level } = resolveNetDrivers(netDrivers);
      for (const m of members) {
        if (pinLevels[m] !== level) {
          pinLevels[m] = level;
          preChanged = true;
        }
      }
    }
    if (!preChanged) break;
  }

  let stabilized = false;
  let iterations = 0;

  for (let iter = 0; iter < MAX_DELTA_ITERATIONS; iter++) {
    iterations = iter + 1;
    const driven: Record<string, LogicLevel> = {};

    // 1. Power Supply
    driven['pwr_5v'] = 1;
    driven['pwr_0v'] = 0;

    // 2. Input Logic Switches (S0..S7)
    for (let i = 0; i < 8; i++) {
      driven[`sw_${i}`] = inputs.switches[i] ? 1 : 0;
    }

    // 3. Clock & Pulser
    driven['clk_out'] = inputs.clockLevel;
    driven['pulser_q'] = inputs.pulserPressed ? 1 : 0;
    driven['pulser_qb'] = inputs.pulserPressed ? 0 : 1;

    // 4. Combinational Gates
    for (let i = 0; i < 4; i++) {
      driven[`and_${i}_y`] = evalAnd(pinLevels[`and_${i}_a`], pinLevels[`and_${i}_b`]);
      driven[`nand_${i}_y`] = evalNand(pinLevels[`nand_${i}_a`], pinLevels[`nand_${i}_b`]);
      driven[`or_${i}_y`] = evalOr(pinLevels[`or_${i}_a`], pinLevels[`or_${i}_b`]);
      driven[`nor_${i}_y`] = evalNor(pinLevels[`nor_${i}_a`], pinLevels[`nor_${i}_b`]);
    }
    for (let i = 0; i < 6; i++) {
      driven[`not_${i}_y`] = evalNot(pinLevels[`not_${i}_a`]);
    }

    // 5. D Flip-Flops (7474 x2)
    for (let i = 0; i < 2; i++) {
      const res = stepDFlipFlop(
        seq.dff[i].q,
        seq.dff[i].lastClk,
        pinLevels[`dff_${i}_d`],
        pinLevels[`dff_${i}_clk`],
        pinLevels[`dff_${i}_set`],
        pinLevels[`dff_${i}_clr`],
      );
      seq.dff[i] = { q: res.q, lastClk: res.nextClk };
      driven[`dff_${i}_q`] = res.q;
      driven[`dff_${i}_qb`] = res.qBar;
    }

    // 6. JK Flip-Flops (7476 x2)
    for (let i = 0; i < 2; i++) {
      const res = stepJKFlipFlop(
        seq.jkff[i].q,
        seq.jkff[i].lastClk,
        pinLevels[`jkff_${i}_j`],
        pinLevels[`jkff_${i}_k`],
        pinLevels[`jkff_${i}_clk`],
        pinLevels[`jkff_${i}_set`],
        pinLevels[`jkff_${i}_clr`],
      );
      seq.jkff[i] = { q: res.q, lastClk: res.nextClk };
      driven[`jkff_${i}_q`] = res.q;
      driven[`jkff_${i}_qb`] = res.qBar;
    }

    // 7. 4-Bit Binary Counter (74193)
    const cntRes = stepBinaryCounter(
      seq.counter.value,
      seq.counter.lastClk,
      pinLevels['cnt_clk'],
      pinLevels['cnt_ud'],
      pinLevels['cnt_rst'],
    );
    seq.counter = { value: cntRes.value, lastClk: cntRes.nextClk };
    driven['cnt_a'] = (cntRes.value & 1) ? 1 : 0;
    driven['cnt_b'] = (cntRes.value & 2) ? 1 : 0;
    driven['cnt_c'] = (cntRes.value & 4) ? 1 : 0;
    driven['cnt_d'] = (cntRes.value & 8) ? 1 : 0;

    // 8. Propagate across nets and detect short circuits
    shortedPins.clear();
    let changed = false;

    for (const members of nets.values()) {
      const netDrivers: LogicLevel[] = [];
      for (const m of members) {
        if (m in driven) netDrivers.push(driven[m]);
      }
      const { level, shorted } = resolveNetDrivers(netDrivers);
      for (const m of members) {
        if (shorted) shortedPins.add(m);
        if (pinLevels[m] !== level) {
          pinLevels[m] = level;
          changed = true;
        }
      }
    }

    if (!changed) {
      stabilized = true;
      break;
    }
  }

  for (const w of wires) {
    if (shortedPins.has(w.from) || shortedPins.has(w.to)) {
      shortedWires.add(w.id);
    }
  }

  return {
    pinLevels,
    shortedPins,
    shortedWires,
    stabilized,
    iterations,
    seqState: seq,
  };
}
