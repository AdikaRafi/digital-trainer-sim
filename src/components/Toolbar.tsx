import React, { useRef } from 'react';
import { WIRE_COLORS } from '../board/layout.ts';
import { CIRCUIT_PRESETS } from '../board/presets.ts';

export interface SavedCircuitSlot {
  id: string;
  name: string;
  savedAt: string;
  wireCount: number;
}

interface ToolbarProps {
  selectedWireColor: string;
  onSelectWireColor: (hex: string) => void;
  clockHz: number;
  onClockHzChange: (hz: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClearWires: () => void;
  onLoadPreset: (presetId: string) => void;
  savedSlots: SavedCircuitSlot[];
  onSaveLocalSlot: () => void;
  onLoadLocalSlot: (slotId: string) => void;
  onDeleteLocalSlot: (slotId: string) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  wireCount: number;
  hasShortCircuit: boolean;
  powerOn: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  selectedWireColor,
  onSelectWireColor,
  clockHz,
  onClockHzChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClearWires,
  onLoadPreset,
  savedSlots,
  onSaveLocalSlot,
  onLoadLocalSlot,
  onDeleteLocalSlot,
  onExportJson,
  onImportJson,
  wireCount,
  hasShortCircuit,
  powerOn,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="toolbar">
      <div className="toolbar-group">
        <span className="brand-badge">EDTRONICS SIM</span>
        <span className={`status-pill ${!powerOn ? 'off' : hasShortCircuit ? 'short' : 'ok'}`}>
          {!powerOn ? 'POWER OFF' : hasShortCircuit ? 'SHORT CIRCUIT!' : `READY • ${wireCount} kabel`}
        </span>
      </div>

      <div className="toolbar-group">
        <span className="toolbar-label">Kabel:</span>
        <div className="color-swatches">
          {WIRE_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              title={c.name}
              className={`swatch ${selectedWireColor === c.hex ? 'active' : ''}`}
              style={{ backgroundColor: c.hex }}
              onClick={() => onSelectWireColor(c.hex)}
            />
          ))}
        </div>
      </div>

      <div className="toolbar-group">
        <label className="toolbar-label" htmlFor="clock-hz">
          Clock ({clockHz} Hz):
        </label>
        <input
          id="clock-hz"
          type="range"
          min={0.5}
          max={10}
          step={0.5}
          value={clockHz}
          onChange={(e) => onClockHzChange(Number(e.target.value))}
        />
      </div>

      <div className="toolbar-group">
        <select
          className="preset-select"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              onLoadPreset(e.target.value);
              e.target.value = '';
            }
          }}
        >
          <option value="" disabled>
            Muat Preset Praktikum...
          </option>
          {CIRCUIT_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <button type="button" className="btn" disabled={!canUndo} onClick={onUndo}>
          Undo
        </button>
        <button type="button" className="btn" disabled={!canRedo} onClick={onRedo}>
          Redo
        </button>
        <button type="button" className="btn btn-danger" onClick={onClearWires}>
          Clear
        </button>
        <button type="button" className="btn" onClick={onSaveLocalSlot}>
          Simpan Lokal
        </button>
        {savedSlots.length > 0 && (
          <select
            className="preset-select"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value;
              if (val.startsWith('del:')) {
                onDeleteLocalSlot(val.slice(4));
              } else if (val) {
                onLoadLocalSlot(val);
              }
              e.target.value = '';
            }}
          >
            <option value="" disabled>
              Rangkaian Tersimpan ({savedSlots.length})...
            </option>
            {savedSlots.map((s) => (
              <option key={s.id} value={s.id}>
                Muat: {s.name} ({s.wireCount} kabel)
              </option>
            ))}
            {savedSlots.map((s) => (
              <option key={`del-${s.id}`} value={`del:${s.id}`}>
                Hapus: {s.name}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="btn" onClick={onExportJson}>
          Export JSON
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => fileInputRef.current?.click()}
        >
          Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') onImportJson(reader.result);
            };
            reader.readAsText(file);
            e.target.value = '';
          }}
        />
      </div>
    </header>
  );
};
