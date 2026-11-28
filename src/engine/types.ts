export type LogicLevel = 0 | 1 | 'Z' | 'X';

export type PinDirection = 'in' | 'out';

export interface PinDef {
  id: string;
  label: string;
  direction: PinDirection;
  x: number;
  y: number;
  jackColor: 'red' | 'black';
  /** TTL default when unconnected (floating); active-low control pins default to 1 */
  floatingLevel?: 0 | 1;
}

export interface Wire {
  id: string;
  from: string;
  to: string;
  color: string;
}

export interface BoardInputs {
  power: boolean;
  switches: [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean];
  clockLevel: 0 | 1;
  pulserPressed: boolean;
}

export interface FlipFlopState {
  q: 0 | 1;
  lastClk: 0 | 1;
}

export interface CounterState {
  value: number; // 0..15
  lastClk: 0 | 1;
}

export interface SequentialState {
  dff: [FlipFlopState, FlipFlopState];
  jkff: [FlipFlopState, FlipFlopState];
  counter: CounterState;
}

export interface SimulationResult {
  pinLevels: Record<string, LogicLevel>;
  shortedPins: Set<string>;
  shortedWires: Set<string>;
  stabilized: boolean;
  iterations: number;
  seqState: SequentialState;
}
