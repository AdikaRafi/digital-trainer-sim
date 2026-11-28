import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_PIN_IDS } from '../src/board/layout.ts';
import { CIRCUIT_PRESETS } from '../src/board/presets.ts';
import { decodeSevenSegment } from '../src/engine/gates.ts';
import {
  createInitialInputs,
  createInitialSequentialState,
  simulateBoard,
} from '../src/engine/simulator.ts';
import type { Wire } from '../src/engine/types.ts';

const ALL_TEST_PINS = [
  'pwr_5v', 'pwr_0v', 'clk_out', 'pulser_q', 'pulser_qb',
  ...Array.from({ length: 8 }, (_, i) => `sw_${i}`),
  ...Array.from({ length: 8 }, (_, i) => `led_${i}`),
  ...Array.from({ length: 4 }, (_, i) => [`and_${i}_a`, `and_${i}_b`, `and_${i}_y`]).flat(),
  ...Array.from({ length: 4 }, (_, i) => [`nand_${i}_a`, `nand_${i}_b`, `nand_${i}_y`]).flat(),
  ...Array.from({ length: 4 }, (_, i) => [`or_${i}_a`, `or_${i}_b`, `or_${i}_y`]).flat(),
  ...Array.from({ length: 4 }, (_, i) => [`nor_${i}_a`, `nor_${i}_b`, `nor_${i}_y`]).flat(),
  ...Array.from({ length: 6 }, (_, i) => [`not_${i}_a`, `not_${i}_y`]).flat(),
  ...Array.from({ length: 2 }, (_, i) => [`dff_${i}_d`, `dff_${i}_clk`, `dff_${i}_set`, `dff_${i}_clr`, `dff_${i}_q`, `dff_${i}_qb`]).flat(),
  ...Array.from({ length: 2 }, (_, i) => [`jkff_${i}_j`, `jkff_${i}_k`, `jkff_${i}_clk`, `jkff_${i}_set`, `jkff_${i}_clr`, `jkff_${i}_q`, `jkff_${i}_qb`]).flat(),
  'cnt_clk', 'cnt_ud', 'cnt_rst', 'cnt_a', 'cnt_b', 'cnt_c', 'cnt_d',
];

function w(id: string, from: string, to: string): Wire {
  return { id, from, to, color: '#facc15' };
}

test('Combinational gates: AND + NOT wired from switches to LED', () => {
  const wires = [
    w('1', 'sw_0', 'and_0_a'),
    w('2', 'sw_1', 'and_0_b'),
    w('3', 'and_0_y', 'led_0'),
    w('4', 'and_0_y', 'not_0_a'),
    w('5', 'not_0_y', 'led_1'),
  ];
  const inputs = createInitialInputs();
  inputs.switches[0] = true;
  inputs.switches[1] = false;
  let res = simulateBoard(ALL_TEST_PINS, wires, inputs, createInitialSequentialState());
  assert.equal(res.pinLevels['led_0'], 0);
  assert.equal(res.pinLevels['led_1'], 1);

  inputs.switches[1] = true;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  assert.equal(res.pinLevels['led_0'], 1);
  assert.equal(res.pinLevels['led_1'], 0);
});

test('D Flip-Flop (7474): latches D on rising edge and resets on active-LOW CLR', () => {
  const wires = [
    w('1', 'sw_0', 'dff_0_d'),
    w('2', 'pulser_q', 'dff_0_clk'),
    w('3', 'sw_1', 'dff_0_clr'),
    w('4', 'dff_0_q', 'led_0'),
  ];
  const inputs = createInitialInputs();
  inputs.switches[0] = true; // D = 1
  inputs.switches[1] = true; // CLR_bar = 1 (inactive)

  let seq = createInitialSequentialState();
  let res = simulateBoard(ALL_TEST_PINS, wires, inputs, seq);
  assert.equal(res.pinLevels['led_0'], 0);

  // Rising edge on pulser
  inputs.pulserPressed = true;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  assert.equal(res.pinLevels['led_0'], 1);

  // Active-LOW CLR resets Q to 0
  inputs.switches[1] = false;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  assert.equal(res.pinLevels['led_0'], 0);
});

test('JK Flip-Flop (7476): toggles on falling edge when J=1, K=1', () => {
  const wires = [
    w('1', 'pwr_5v', 'jkff_0_j'),
    w('2', 'pwr_5v', 'jkff_0_k'),
    w('3', 'pulser_q', 'jkff_0_clk'),
    w('4', 'jkff_0_q', 'led_0'),
  ];
  const inputs = createInitialInputs();
  let res = simulateBoard(ALL_TEST_PINS, wires, inputs, createInitialSequentialState());
  assert.equal(res.pinLevels['led_0'], 0);

  // Press pulser (0 -> 1): no toggle yet on falling-edge 7476
  inputs.pulserPressed = true;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  assert.equal(res.pinLevels['led_0'], 0);

  // Release pulser (1 -> 0): falling edge toggles Q -> 1
  inputs.pulserPressed = false;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  assert.equal(res.pinLevels['led_0'], 1);

  // Second press + release toggles Q -> 0
  inputs.pulserPressed = true;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  inputs.pulserPressed = false;
  res = simulateBoard(ALL_TEST_PINS, wires, inputs, res.seqState);
  assert.equal(res.pinLevels['led_0'], 0);
});

test('4-Bit Binary Counter (74193): counts up on rising CLK and resets on RST=1', () => {
  const wires = [
    w('1', 'clk_out', 'cnt_clk'),
    w('2', 'sw_0', 'cnt_rst'),
  ];
  const inputs = createInitialInputs();
  let seq = createInitialSequentialState();

  for (let pulse = 1; pulse <= 5; pulse++) {
    inputs.clockLevel = 1;
    let res = simulateBoard(ALL_TEST_PINS, wires, inputs, seq);
    seq = res.seqState;
    inputs.clockLevel = 0;
    res = simulateBoard(ALL_TEST_PINS, wires, inputs, seq);
    seq = res.seqState;
  }
  assert.equal(seq.counter.value, 5);

  inputs.switches[0] = true; // RST = 1
  const resetRes = simulateBoard(ALL_TEST_PINS, wires, inputs, seq);
  assert.equal(resetRes.seqState.counter.value, 0);
  assert.equal(resetRes.pinLevels['cnt_a'], 0);
});

test('Short-circuit detection flags +5V connected to 0V GND', () => {
  const wires = [w('short1', 'pwr_5v', 'pwr_0v')];
  const res = simulateBoard(ALL_TEST_PINS, wires, createInitialInputs(), createInitialSequentialState());
  assert.equal(res.pinLevels['pwr_5v'], 'X');
  assert.ok(res.shortedWires.has('short1'));
});

test('Power OFF cuts all outputs to Z and resets sequential state', () => {
  const wires = [w('1', 'pwr_5v', 'led_0')];
  const inputs = createInitialInputs();
  inputs.power = false;
  const res = simulateBoard(ALL_TEST_PINS, wires, inputs, createInitialSequentialState());
  assert.equal(res.pinLevels['led_0'], 'Z');
});

test('7-Segment BCD decoder renders digits 0 and 5 accurately', () => {
  assert.deepEqual(decodeSevenSegment(0, 0, 0, 0), [true, true, true, true, true, true, false]);
  assert.deepEqual(decodeSevenSegment(1, 0, 1, 0), [true, false, true, true, false, true, true]);
});

test('Priority Encoder + FF Latch + Decoder Katup matches all 16 rows of the Truth Table', () => {
  const preset = CIRCUIT_PRESETS.find((p) => p.id === 'priority-encoder-katup');
  assert.ok(preset, 'priority-encoder-katup preset must exist');

  // Expected truth table from user schematic: [S3, S2, S1, S0, K1, K2, K3, K4, Alarm]
  const expectedTable: ReadonlyArray<[number, number, number, number, number, number, number, number, number]> = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 1, 0, 0, 0, 1],
    [0, 0, 1, 0, 0, 1, 0, 0, 1],
    [0, 0, 1, 1, 0, 1, 0, 0, 1],
    [0, 1, 0, 0, 0, 0, 1, 0, 1],
    [0, 1, 0, 1, 0, 0, 1, 0, 1],
    [0, 1, 1, 0, 0, 0, 1, 0, 1],
    [0, 1, 1, 1, 0, 0, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 1, 1],
    [1, 0, 0, 1, 0, 0, 0, 1, 1],
    [1, 0, 1, 0, 0, 0, 0, 1, 1],
    [1, 0, 1, 1, 0, 0, 0, 1, 1],
    [1, 1, 0, 0, 0, 0, 0, 1, 1],
    [1, 1, 0, 1, 0, 0, 0, 1, 1],
    [1, 1, 1, 0, 0, 0, 0, 1, 1],
    [1, 1, 1, 1, 0, 0, 0, 1, 1],
  ];

  let seq = createInitialSequentialState();
  for (const [s3, s2, s1, s0, expK1, expK2, expK3, expK4, expAlarm] of expectedTable) {
    const inputs = createInitialInputs();
    inputs.switches[0] = s0 === 1;
    inputs.switches[1] = s1 === 1;
    inputs.switches[2] = s2 === 1;
    inputs.switches[3] = s3 === 1;

    // 1. Set switches with Pulser released (0)
    let res = simulateBoard(BOARD_PIN_IDS, preset.wires, inputs, seq);
    seq = res.seqState;
    // 2. Press Pulser (0 -> 1 rising edge latches D-FF1 & D-FF2)
    inputs.pulserPressed = true;
    res = simulateBoard(BOARD_PIN_IDS, preset.wires, inputs, seq);
    seq = res.seqState;
    // 3. Release Pulser (1 -> 0 falling edge latches JK-FF)
    inputs.pulserPressed = false;
    res = simulateBoard(BOARD_PIN_IDS, preset.wires, inputs, seq);
    seq = res.seqState;

    const rowTag = `S3S2S1S0=${s3}${s2}${s1}${s0}`;
    assert.equal(res.shortedWires.size, 0, `${rowTag}: no short circuits`);
    assert.equal(res.pinLevels['led_0'], expK1, `${rowTag}: K1 (Katup 0)`);
    assert.equal(res.pinLevels['led_1'], expK2, `${rowTag}: K2 (Katup 1)`);
    assert.equal(res.pinLevels['led_2'], expK3, `${rowTag}: K3 (Katup 2)`);
    assert.equal(res.pinLevels['led_3'], expK4, `${rowTag}: K4 (Katup 3)`);
    assert.equal(res.pinLevels['led_4'], expAlarm, `${rowTag}: Alarm`);
  }
});

