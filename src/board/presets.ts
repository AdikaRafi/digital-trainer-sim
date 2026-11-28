import type { Wire } from '../engine/types.ts';

export interface CircuitPreset {
  id: string;
  name: string;
  description: string;
  wires: Wire[];
}

export const CIRCUIT_PRESETS: CircuitPreset[] = [
  {
    id: 'priority-encoder-katup',
    name: 'Priority Encoder + FF Latch + Decoder Katup (S0–S3 → K1–K4 & Alarm)',
    description:
      'Rangkaian lengkap 4-to-2 Priority Encoder (OR/AND/NOT) → D-FF1/2 (7474) & JK-FF (7476) dipicu PULSER → Decoder 4x NAND + 4x NOR → LED L0–L3 (K1–K4), L4 (Alarm), dan Numeric 7-Segment (0–3).',
    wires: [
      // Stage 1: 4-to-2 Priority Encoder (S3..S0 -> Y1, Y0, V, V')
      { id: 'pe_1', from: 'sw_3', to: 'or_0_a', color: '#f97316' },      // S3 -> OR-1 A
      { id: 'pe_2', from: 'sw_2', to: 'or_0_b', color: '#a855f7' },      // S2 -> OR-1 B (Y1 = or_0_y)
      { id: 'pe_3', from: 'sw_1', to: 'or_2_a', color: '#06b6d4' },      // S1 -> OR-3 A
      { id: 'pe_4', from: 'sw_0', to: 'or_2_b', color: '#22c55e' },      // S0 -> OR-3 B (L = or_2_y)
      { id: 'pe_5', from: 'or_0_y', to: 'or_3_a', color: '#3b82f6' },    // Y1 -> OR-4 A
      { id: 'pe_6', from: 'or_2_y', to: 'or_3_b', color: '#22c55e' },    // L  -> OR-4 B (V = or_3_y)
      { id: 'pe_7', from: 'or_3_y', to: 'not_1_a', color: '#f97316' },   // V  -> NOT-2 A (V' = not_1_y)
      { id: 'pe_8', from: 'sw_2', to: 'not_0_a', color: '#a855f7' },     // S2 -> NOT-1 A (S2' = not_0_y)
      { id: 'pe_9', from: 'not_0_y', to: 'and_0_a', color: '#a855f7' },  // S2' -> AND-1 A
      { id: 'pe_10', from: 'sw_1', to: 'and_0_b', color: '#06b6d4' },    // S1  -> AND-1 B (P = and_0_y)
      { id: 'pe_11', from: 'and_0_y', to: 'or_1_a', color: '#06b6d4' },  // P  -> OR-2 A
      { id: 'pe_12', from: 'sw_3', to: 'or_1_b', color: '#f97316' },     // S3 -> OR-2 B (Y0 = or_1_y)

      // Stage 2: Flip-Flop Latch (D-FF1=Y1, D-FF2=Y0, JK-FF=V/V', Clock=PULSER Q)
      { id: 'pe_13', from: 'or_0_y', to: 'dff_0_d', color: '#3b82f6' },   // Y1 -> D-FF1 D
      { id: 'pe_14', from: 'or_1_y', to: 'dff_1_d', color: '#06b6d4' },   // Y0 -> D-FF2 D
      { id: 'pe_15', from: 'or_3_y', to: 'jkff_0_j', color: '#f97316' },  // V  -> JK-FF J
      { id: 'pe_16', from: 'not_1_y', to: 'jkff_0_k', color: '#facc15' }, // V' -> JK-FF K
      { id: 'pe_17', from: 'pulser_q', to: 'dff_0_clk', color: '#facc15' },
      { id: 'pe_18', from: 'pulser_q', to: 'dff_1_clk', color: '#facc15' },
      { id: 'pe_19', from: 'pulser_q', to: 'jkff_0_clk', color: '#facc15' },

      // Stage 3: 2-to-4 Decoder (4x NAND + 4x NOR -> Katup 0..3 / K1..K4 + Alarm)
      // NAND-1: Q1' & Q0' -> NOR-1 with E' -> Katup 0 (K1 = LED L0)
      { id: 'pe_20', from: 'dff_0_qb', to: 'nand_0_a', color: '#06b6d4' },
      { id: 'pe_21', from: 'dff_1_qb', to: 'nand_0_b', color: '#f97316' },
      { id: 'pe_22', from: 'nand_0_y', to: 'nor_0_a', color: '#22c55e' },
      { id: 'pe_23', from: 'jkff_0_qb', to: 'nor_0_b', color: '#1e293b' },
      { id: 'pe_24', from: 'nor_0_y', to: 'led_0', color: '#22c55e' },

      // NAND-2: Q1' & Q0 -> NOR-2 with E' -> Katup 1 (K2 = LED L1)
      { id: 'pe_25', from: 'dff_0_qb', to: 'nand_1_a', color: '#06b6d4' },
      { id: 'pe_26', from: 'dff_1_q', to: 'nand_1_b', color: '#22c55e' },
      { id: 'pe_27', from: 'nand_1_y', to: 'nor_1_a', color: '#06b6d4' },
      { id: 'pe_28', from: 'jkff_0_qb', to: 'nor_1_b', color: '#1e293b' },
      { id: 'pe_29', from: 'nor_1_y', to: 'led_1', color: '#06b6d4' },

      // NAND-3: Q1 & Q0' -> NOR-3 with E' -> Katup 2 (K3 = LED L2)
      { id: 'pe_30', from: 'dff_0_q', to: 'nand_2_a', color: '#3b82f6' },
      { id: 'pe_31', from: 'dff_1_qb', to: 'nand_2_b', color: '#f97316' },
      { id: 'pe_32', from: 'nand_2_y', to: 'nor_2_a', color: '#3b82f6' },
      { id: 'pe_33', from: 'jkff_0_qb', to: 'nor_2_b', color: '#1e293b' },
      { id: 'pe_34', from: 'nor_2_y', to: 'led_2', color: '#3b82f6' },

      // NAND-4: Q1 & Q0 -> NOR-4 with E' -> Katup 3 (K4 = LED L3)
      { id: 'pe_35', from: 'dff_0_q', to: 'nand_3_a', color: '#3b82f6' },
      { id: 'pe_36', from: 'dff_1_q', to: 'nand_3_b', color: '#22c55e' },
      { id: 'pe_37', from: 'nand_3_y', to: 'nor_3_a', color: '#a855f7' },
      { id: 'pe_38', from: 'jkff_0_qb', to: 'nor_3_b', color: '#1e293b' },
      { id: 'pe_39', from: 'nor_3_y', to: 'led_3', color: '#a855f7' },

      // Alarm: E (JK-FF Q) -> LED L4
      { id: 'pe_40', from: 'jkff_0_q', to: 'led_4', color: '#ef4444' },

      // Stage 4: Numeric 7-Segment (A <- Q0, B <- Q1, C = D = GND)
      { id: 'pe_41', from: 'dff_1_q', to: 'num_0_a', color: '#22c55e' },
      { id: 'pe_42', from: 'dff_0_q', to: 'num_0_b', color: '#3b82f6' },
      { id: 'pe_43', from: 'pwr_0v', to: 'num_0_c', color: '#1e293b' },
      { id: 'pe_44', from: 'pwr_0v', to: 'num_0_d', color: '#1e293b' },
    ],
  },
  {
    id: 'counter-7seg',
    name: '4-Bit Counter → LED & 7-Segment',
    description: 'Menghubungkan CLOCK ke 4-Bit Binary Counter (74193) lalu ke 4 LED Indicator dan Display Numeric 7-Segment.',
    wires: [
      { id: 'p1_1', from: 'clk_out', to: 'cnt_clk', color: '#facc15' },
      { id: 'p1_2', from: 'sw_0', to: 'cnt_rst', color: '#ef4444' },
      { id: 'p1_3', from: 'cnt_a', to: 'num_0_a', color: '#22c55e' },
      { id: 'p1_4', from: 'cnt_b', to: 'num_0_b', color: '#3b82f6' },
      { id: 'p1_5', from: 'cnt_c', to: 'num_0_c', color: '#a855f7' },
      { id: 'p1_6', from: 'cnt_d', to: 'num_0_d', color: '#f97316' },
      { id: 'p1_7', from: 'cnt_a', to: 'led_0', color: '#22c55e' },
      { id: 'p1_8', from: 'cnt_b', to: 'led_1', color: '#3b82f6' },
      { id: 'p1_9', from: 'cnt_c', to: 'led_2', color: '#a855f7' },
      { id: 'p1_10', from: 'cnt_d', to: 'led_3', color: '#f97316' },
    ],
  },
  {
    id: 'half-adder',
    name: 'Half Adder (Switch S0 + S1 → Sum & Carry)',
    description: 'Penjumlah 1-bit memakai gerbang OR, NAND, dan AND. LED L0 = Sum (XOR), LED L1 = Carry (AND).',
    wires: [
      // Carry = S0 AND S1 -> LED L1
      { id: 'ha_1', from: 'sw_0', to: 'and_0_a', color: '#facc15' },
      { id: 'ha_2', from: 'sw_1', to: 'and_0_b', color: '#3b82f6' },
      { id: 'ha_3', from: 'and_0_y', to: 'led_1', color: '#ef4444' },
      // Sum = (S0 OR S1) AND (S0 NAND S1) -> LED L0
      { id: 'ha_4', from: 'sw_0', to: 'or_0_a', color: '#facc15' },
      { id: 'ha_5', from: 'sw_1', to: 'or_0_b', color: '#3b82f6' },
      { id: 'ha_6', from: 'sw_0', to: 'nand_0_a', color: '#facc15' },
      { id: 'ha_7', from: 'sw_1', to: 'nand_0_b', color: '#3b82f6' },
      { id: 'ha_8', from: 'or_0_y', to: 'and_1_a', color: '#22c55e' },
      { id: 'ha_9', from: 'nand_0_y', to: 'and_1_b', color: '#a855f7' },
      { id: 'ha_10', from: 'and_1_y', to: 'led_0', color: '#22c55e' },
    ],
  },
  {
    id: 'jk-divider',
    name: '2-Bit Ripple Counter (2x JK Flip-Flop)',
    description: 'Menghubungkan PULSER ke 2x JK Flip-Flop (J=K=+5V) membentuk pencacah biner 2-bit di LED L0 & L1.',
    wires: [
      { id: 'jk_1', from: 'pwr_5v', to: 'jkff_0_j', color: '#ef4444' },
      { id: 'jk_2', from: 'pwr_5v', to: 'jkff_0_k', color: '#ef4444' },
      { id: 'jk_3', from: 'pwr_5v', to: 'jkff_1_j', color: '#ef4444' },
      { id: 'jk_4', from: 'pwr_5v', to: 'jkff_1_k', color: '#ef4444' },
      { id: 'jk_5', from: 'pulser_q', to: 'jkff_0_clk', color: '#facc15' },
      { id: 'jk_6', from: 'jkff_0_q', to: 'jkff_1_clk', color: '#06b6d4' },
      { id: 'jk_7', from: 'jkff_0_q', to: 'led_0', color: '#22c55e' },
      { id: 'jk_8', from: 'jkff_1_q', to: 'led_1', color: '#3b82f6' },
    ],
  },
];
