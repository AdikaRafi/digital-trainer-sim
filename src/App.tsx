import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BOARD_PIN_IDS, WIRE_COLORS } from './board/layout.ts';
import { CIRCUIT_PRESETS } from './board/presets.ts';
import { Toolbar, type SavedCircuitSlot } from './components/Toolbar.tsx';
import { TrainerBoard } from './components/TrainerBoard.tsx';
import {
  createInitialInputs,
  createInitialSequentialState,
  simulateBoard,
} from './engine/simulator.ts';
import type { BoardInputs, SimulationResult, Wire } from './engine/types.ts';

const STORAGE_KEY = 'edtronics_saved_circuits_v1';

interface StoredCircuit extends SavedCircuitSlot {
  wires: Wire[];
}

function readStoredCircuits(): StoredCircuit[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const [wires, setWires] = useState<Wire[]>(() => CIRCUIT_PRESETS[0].wires);
  const [savedCircuits, setSavedCircuits] = useState<StoredCircuit[]>(() => readStoredCircuits());
  const [undoStack, setUndoStack] = useState<Wire[][]>([]);
  const [redoStack, setRedoStack] = useState<Wire[][]>([]);
  const [selectedWireColor, setSelectedWireColor] = useState<string>(WIRE_COLORS[0].hex);
  const [clockHz, setClockHz] = useState<number>(2);
  const [inputs, setInputs] = useState<BoardInputs>(() => createInitialInputs());

  const seqRef = useRef(createInitialSequentialState());
  const [sim, setSim] = useState<SimulationResult>(() =>
    simulateBoard(BOARD_PIN_IDS, CIRCUIT_PRESETS[0].wires, createInitialInputs(), seqRef.current),
  );

  // Re-run simulation whenever wires or inputs change
  useEffect(() => {
    const next = simulateBoard(BOARD_PIN_IDS, wires, inputs, seqRef.current);
    seqRef.current = next.seqState;
    setSim(next);
  }, [wires, inputs]);

  // Continuous square-wave clock generator
  useEffect(() => {
    if (!inputs.power || clockHz <= 0) return;
    const halfPeriodMs = Math.max(40, Math.round(500 / clockHz));
    const timer = window.setInterval(() => {
      setInputs((prev) => ({ ...prev, clockLevel: prev.clockLevel === 1 ? 0 : 1 }));
    }, halfPeriodMs);
    return () => window.clearInterval(timer);
  }, [inputs.power, clockHz]);

  const commitWires = useCallback((nextWires: Wire[]) => {
    setWires((prev) => {
      setUndoStack((u) => [...u.slice(-30), prev]);
      setRedoStack([]);
      return nextWires;
    });
  }, []);

  const handleAddWire = useCallback(
    (from: string, to: string) => {
      const exists = wires.some(
        (w) => (w.from === from && w.to === to) || (w.from === to && w.to === from),
      );
      if (exists) return;
      const newWire: Wire = {
        id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        from,
        to,
        color: selectedWireColor,
      };
      commitWires([...wires, newWire]);
    },
    [wires, selectedWireColor, commitWires],
  );

  const handleRemoveWire = useCallback(
    (wireId: string) => {
      commitWires(wires.filter((w) => w.id !== wireId));
    },
    [wires, commitWires],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, wires]);
    setWires(previous);
  }, [undoStack, wires]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, wires]);
    setWires(next);
  }, [redoStack, wires]);

  const handleLoadPreset = useCallback(
    (presetId: string) => {
      const preset = CIRCUIT_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      seqRef.current = createInitialSequentialState();
      commitWires(preset.wires.map((w) => ({ ...w })));
    },
    [commitWires],
  );

  const handleSaveLocalSlot = useCallback(() => {
    const defaultName = `Rangkaian ${savedCircuits.length + 1}`;
    const name = window.prompt('Nama rangkaian yang akan disimpan:', defaultName)?.trim();
    if (!name) return;
    const entry: StoredCircuit = {
      id: `slot_${Date.now()}`,
      name,
      savedAt: new Date().toISOString(),
      wireCount: wires.length,
      wires: wires.map((w) => ({ ...w })),
    };
    const next = [entry, ...savedCircuits.filter((c) => c.name !== name)];
    setSavedCircuits(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, [savedCircuits, wires]);

  const handleLoadLocalSlot = useCallback(
    (slotId: string) => {
      const found = savedCircuits.find((c) => c.id === slotId);
      if (!found) return;
      seqRef.current = createInitialSequentialState();
      commitWires(found.wires.map((w) => ({ ...w })));
    },
    [savedCircuits, commitWires],
  );

  const handleDeleteLocalSlot = useCallback(
    (slotId: string) => {
      const next = savedCircuits.filter((c) => c.id !== slotId);
      setSavedCircuits(next);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    },
    [savedCircuits],
  );

  const handleExportJson = useCallback(() => {
    const payload = JSON.stringify({ board: 'edtronics-trainer-digital', version: 1, wires }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trainer-circuit.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [wires]);

  const handleImportJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!Array.isArray(parsed?.wires)) return;
        const valid: Wire[] = parsed.wires.filter(
          (w: unknown): w is Wire =>
            typeof w === 'object' &&
            w !== null &&
            typeof (w as Wire).from === 'string' &&
            typeof (w as Wire).to === 'string',
        );
        seqRef.current = createInitialSequentialState();
        commitWires(valid);
      } catch {
        window.alert('File JSON rangkaian tidak valid.');
      }
    },
    [commitWires],
  );

  return (
    <div className="app-shell">
      <Toolbar
        selectedWireColor={selectedWireColor}
        onSelectWireColor={setSelectedWireColor}
        clockHz={clockHz}
        onClockHzChange={setClockHz}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClearWires={() => commitWires([])}
        onLoadPreset={handleLoadPreset}
        savedSlots={savedCircuits}
        onSaveLocalSlot={handleSaveLocalSlot}
        onLoadLocalSlot={handleLoadLocalSlot}
        onDeleteLocalSlot={handleDeleteLocalSlot}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        wireCount={wires.length}
        hasShortCircuit={sim.shortedWires.size > 0}
        powerOn={inputs.power}
      />

      <main className="bench-main">
        <TrainerBoard
          inputs={inputs}
          pinLevels={sim.pinLevels}
          wires={wires}
          shortedPins={sim.shortedPins}
          shortedWires={sim.shortedWires}
          selectedWireColor={selectedWireColor}
          clockHz={clockHz}
          onAddWire={handleAddWire}
          onRemoveWire={handleRemoveWire}
          onToggleSwitch={(idx) =>
            setInputs((prev) => {
              const nextSw = [...prev.switches] as BoardInputs['switches'];
              nextSw[idx] = !nextSw[idx];
              return { ...prev, switches: nextSw };
            })
          }
          onTogglePower={() => setInputs((prev) => ({ ...prev, power: !prev.power }))}
          onPulserChange={(pressed) => setInputs((prev) => ({ ...prev, pulserPressed: pressed }))}
          onClockHzChange={setClockHz}
        />
      </main>

      <footer className="bench-hint">
        Tips: Klik 2 soket untuk memasang kabel • Klik kabel untuk mencabut • Klik sakelar S0–S7 / tombol merah PULSER / sakelar POWER untuk simulasi langsung.
      </footer>
    </div>
  );
};
