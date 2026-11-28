import React, { useMemo, useRef, useState } from 'react';
import {
  BOARD_FLIPFLOPS,
  BOARD_GATES,
  BOARD_HEIGHT,
  BOARD_PIN_MAP,
  BOARD_PINS,
  BOARD_WIDTH,
  type GateVisual,
} from '../board/layout.ts';
import { decodeSevenSegment } from '../engine/gates.ts';
import type { BoardInputs, LogicLevel, Wire } from '../engine/types.ts';

interface TrainerBoardProps {
  inputs: BoardInputs;
  pinLevels: Record<string, LogicLevel>;
  wires: Wire[];
  shortedPins: Set<string>;
  shortedWires: Set<string>;
  selectedWireColor: string;
  clockHz: number;
  onAddWire: (from: string, to: string) => void;
  onRemoveWire: (wireId: string) => void;
  onToggleSwitch: (index: number) => void;
  onTogglePower: () => void;
  onPulserChange: (pressed: boolean) => void;
  onClockHzChange: (hz: number) => void;
}

function wirePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const sag = Math.min(95, Math.max(24, dist * 0.22));
  const mx = (x1 + x2) / 2;
  const my = Math.max(y1, y2) + sag;
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

function GateSymbol({ gate }: { gate: GateVisual }) {
  const { cx, cy, kind } = gate;
  const x = cx - 22;
  const y = cy - 16;

  return (
    <g stroke="#1f2937" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Input stubs */}
      {kind === 'NOT' ? (
        <line x1={cx - 52} y1={cy} x2={cx - 18} y2={cy} />
      ) : (
        <>
          <line x1={cx - 52} y1={cy - 12} x2={kind === 'OR' || kind === 'NOR' ? cx - 16 : x} y2={cy - 12} />
          <line x1={cx - 52} y1={cy + 12} x2={kind === 'OR' || kind === 'NOR' ? cx - 16 : x} y2={cy + 12} />
        </>
      )}

      {/* Gate body */}
      {(kind === 'AND' || kind === 'NAND') && (
        <path d={`M ${x} ${y} L ${x + 22} ${y} A 16 16 0 0 1 ${x + 22} ${y + 32} L ${x} ${y + 32} Z`} fill="#f8fafc" />
      )}
      {(kind === 'OR' || kind === 'NOR') && (
        <path
          d={`M ${x - 2} ${y} Q ${x + 10} ${cy} ${x - 2} ${y + 32} L ${x + 14} ${y + 32} Q ${x + 34} ${y + 30} ${x + 40} ${cy} Q ${x + 34} ${y + 2} ${x + 14} ${y} Z`}
          fill="#f8fafc"
        />
      )}
      {kind === 'NOT' && (
        <polygon points={`${cx - 18},${cy - 13} ${cx - 18},${cy + 13} ${cx + 12},${cy}`} fill="#f8fafc" />
      )}

      {/* Inversion bubble */}
      {(kind === 'NAND' || kind === 'NOR') && (
        <circle cx={x + 44} cy={cy} r={4} fill="#f8fafc" />
      )}
      {kind === 'NOT' && (
        <circle cx={cx + 16} cy={cy} r={4} fill="#f8fafc" />
      )}

      {/* Output stub */}
      <line
        x1={kind === 'AND' || kind === 'OR' ? x + 39 : kind === 'NOT' ? cx + 20 : x + 48}
        y1={cy}
        x2={cx + 50}
        y2={cy}
      />
    </g>
  );
}

function SevenSegmentDisplay({
  x,
  y,
  segments,
  powered,
}: {
  x: number;
  y: number;
  segments: boolean[];
  powered: boolean;
}) {
  const on = '#ef4444';
  const off = '#2a2222';
  const lit = (idx: number) => (powered && segments[idx] ? on : off);

  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect x={0} y={0} width={38} height={54} rx={3} fill="#18181b" stroke="#52525b" strokeWidth={1.5} />
      {/* a */}
      <polygon points="8,6 30,6 27,10 11,10" fill={lit(0)} />
      {/* b */}
      <polygon points="31,7 31,25 27,23 27,11" fill={lit(1)} />
      {/* c */}
      <polygon points="31,29 31,47 27,43 27,31" fill={lit(2)} />
      {/* d */}
      <polygon points="8,48 30,48 27,44 11,44" fill={lit(3)} />
      {/* e */}
      <polygon points="7,29 7,47 11,43 11,31" fill={lit(4)} />
      {/* f */}
      <polygon points="7,7 7,25 11,23 11,11" fill={lit(5)} />
      {/* g */}
      <polygon points="9,27 12,24 26,24 29,27 26,30 12,30" fill={lit(6)} />
    </g>
  );
}

function BreadboardVisual() {
  const rows = 34;
  return (
    <g transform="translate(944, 88)">
      <rect x={0} y={0} width={196} height={468} rx={4} fill="#f4f4f5" stroke="#a1a1aa" strokeWidth={1.5} />
      {/* Left power rail */}
      <line x1={12} y1={14} x2={12} y2={454} stroke="#ef4444" strokeWidth={1.4} opacity={0.75} />
      <line x1={28} y1={14} x2={28} y2={454} stroke="#3b82f6" strokeWidth={1.4} opacity={0.75} />
      {/* Right power rail */}
      <line x1={168} y1={14} x2={168} y2={454} stroke="#ef4444" strokeWidth={1.4} opacity={0.75} />
      <line x1={184} y1={14} x2={184} y2={454} stroke="#3b82f6" strokeWidth={1.4} opacity={0.75} />
      {/* Center DIP channel */}
      <rect x={95} y={10} width={6} height={448} rx={2} fill="#d4d4d8" />
      {/* Holes */}
      {Array.from({ length: rows }, (_, r) => {
        const y = 20 + r * 13;
        return (
          <g key={r} fill="#52525b">
            {r % 6 !== 5 && (
              <>
                <rect x={16} y={y} width={3.2} height={3.2} rx={0.6} />
                <rect x={22} y={y} width={3.2} height={3.2} rx={0.6} />
                <rect x={172} y={y} width={3.2} height={3.2} rx={0.6} />
                <rect x={178} y={y} width={3.2} height={3.2} rx={0.6} />
              </>
            )}
            {[42, 52, 62, 72, 82, 112, 122, 132, 142, 152].map((hx) => (
              <rect key={hx} x={hx} y={y} width={3.4} height={3.4} rx={0.6} />
            ))}
          </g>
        );
      })}
      {/* Mounting screws */}
      <circle cx={42} cy={456} r={4.5} fill="#cbd5e1" stroke="#64748b" strokeWidth={1} />
      <circle cx={154} cy={456} r={4.5} fill="#cbd5e1" stroke="#64748b" strokeWidth={1} />
    </g>
  );
}

export const TrainerBoard: React.FC<TrainerBoardProps> = ({
  inputs,
  pinLevels,
  wires,
  shortedPins,
  shortedWires,
  selectedWireColor,
  clockHz,
  onAddWire,
  onRemoveWire,
  onToggleSwitch,
  onTogglePower,
  onPulserChange,
  onClockHzChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [hoverPinId, setHoverPinId] = useState<string | null>(null);
  const [hoverWireId, setHoverWireId] = useState<string | null>(null);
  const [cursorPt, setCursorPt] = useState<{ x: number; y: number } | null>(null);

  const num0Segs = useMemo(
    () =>
      decodeSevenSegment(
        pinLevels['num_0_a'],
        pinLevels['num_0_b'],
        pinLevels['num_0_c'],
        pinLevels['num_0_d'],
      ),
    [pinLevels],
  );
  const num1Segs = useMemo(
    () =>
      decodeSevenSegment(
        pinLevels['num_1_a'],
        pinLevels['num_1_b'],
        pinLevels['num_1_c'],
        pinLevels['num_1_d'],
      ),
    [pinLevels],
  );

  function toSvgPoint(e: React.MouseEvent<SVGSVGElement>): { x: number; y: number } | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const loc = pt.matrixTransform(ctm.inverse());
    return { x: loc.x, y: loc.y };
  }

  function handlePinClick(pinId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!activePinId) {
      setActivePinId(pinId);
      return;
    }
    if (activePinId === pinId) {
      setActivePinId(null);
      return;
    }
    onAddWire(activePinId, pinId);
    setActivePinId(null);
  }

  const hoverPin = hoverPinId ? BOARD_PIN_MAP[hoverPinId] : null;
  const hoverLevel = hoverPinId ? pinLevels[hoverPinId] : undefined;

  // Map clockHz (0.5..10) to knob angle (-130deg..+130deg)
  const knobAngle = -130 + ((Math.min(10, Math.max(0.5, clockHz)) - 0.5) / 9.5) * 260;

  return (
    <div className="board-stage">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
        className="trainer-svg"
        onMouseMove={(e) => {
          if (activePinId) setCursorPt(toSvgPoint(e));
        }}
        onClick={() => {
          if (activePinId) setActivePinId(null);
        }}
        onContextMenu={(e) => {
          if (activePinId) {
            e.preventDefault();
            setActivePinId(null);
          }
        }}
      >
        <defs>
          <linearGradient id="woodFrame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#855226" />
            <stop offset="50%" stopColor="#6b3e19" />
            <stop offset="100%" stopColor="#4f2c0f" />
          </linearGradient>
          <linearGradient id="faceplate" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#eceef0" />
            <stop offset="100%" stopColor="#dcdfe4" />
          </linearGradient>
          <radialGradient id="ledGlowOn" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff5f5" />
            <stop offset="35%" stopColor="#ff3b3b" />
            <stop offset="70%" stopColor="#dc2626" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
          </radialGradient>
          <filter id="wireShadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.35" />
          </filter>
        </defs>

        {/* Wooden outer case */}
        <rect x={0} y={0} width={BOARD_WIDTH} height={BOARD_HEIGHT} rx={10} fill="url(#woodFrame)" />
        <rect x={14} y={14} width={BOARD_WIDTH - 28} height={BOARD_HEIGHT - 28} rx={6} fill="none" stroke="#3c200a" strokeWidth={3} />

        {/* Brushed aluminum faceplate */}
        <rect x={34} y={32} width={BOARD_WIDTH - 68} height={BOARD_HEIGHT - 64} rx={4} fill="url(#faceplate)" stroke="#94a3b8" strokeWidth={1.5} />

        {/* Corner screws */}
        {[[48, 46], [BOARD_WIDTH - 48, 46], [48, BOARD_HEIGHT - 46], [BOARD_WIDTH - 48, BOARD_HEIGHT - 46]].map(([sx, sy], i) => (
          <g key={i} transform={`translate(${sx}, ${sy})`}>
            <circle r={6.5} fill="#cbd5e1" stroke="#64748b" strokeWidth={1.2} />
            <line x1={-4} y1={-4} x2={4} y2={4} stroke="#475569" strokeWidth={1.4} />
            <line x1={4} y1={-4} x2={-4} y2={4} stroke="#475569" strokeWidth={1.4} />
          </g>
        ))}

        {/* Header Branding */}
        <text x={68} y={66} fontFamily="monospace" fontSize="22" fontWeight="900" letterSpacing="2" fill="#1e293b">
          EDTRONICS
        </text>
        <text x={555} y={66} textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="25" fontWeight="800" letterSpacing="2.5" fill="#0f172a">
          TRAINER DIGITAL
        </text>

        {/* Section Grid Borders */}
        <g stroke="#334155" strokeWidth={1.2} fill="none">
          {/* Top combinational boxes */}
          <rect x={56} y={84} width={174} height={292} />
          <rect x={230} y={84} width={174} height={292} />
          <rect x={404} y={84} width={174} height={292} />
          <rect x={578} y={84} width={174} height={292} />
          <rect x={752} y={84} width={174} height={292} />
          {/* Middle sequential boxes */}
          <rect x={56} y={376} width={194} height={400} />
          <rect x={250} y={376} width={442} height={188} />
          <rect x={692} y={376} width={234} height={188} />
          {/* Lower middle outputs */}
          <rect x={250} y={564} width={442} height={104} />
          <rect x={692} y={564} width={226} height={104} />
          <rect x={918} y={564} width={226} height={104} />
          {/* Bottom inputs, clock & power */}
          <rect x={250} y={668} width={442} height={108} />
          <rect x={692} y={668} width={252} height={108} />
          <rect x={944} y={668} width={200} height={108} />
        </g>

        {/* Section Labels */}
        <g fontFamily="system-ui, sans-serif" fontSize="13" fontWeight="700" fill="#1e293b" textAnchor="middle">
          <text x={143} y={102}>AND</text>
          <text x={317} y={102}>NAND</text>
          <text x={491} y={102}>OR</text>
          <text x={665} y={102}>NOR</text>
          <text x={839} y={102}>NOT</text>
          <text x={153} y={396}>D FLIP-FLOP</text>
          <text x={471} y={396}>JK FLIP-FLOP</text>
          <text x={809} y={396}>4 BIT BINARY COUNTER</text>
          <text x={471} y={582}>LOGIC INDICATOR</text>
          <text x={805} y={582}>NUMERIC</text>
          <text x={1031} y={582}>NUMERIC</text>
          <text x={471} y={686}>INPUT LOGIC</text>
          <text x={818} y={686}>CLOCK &amp; PULSER</text>
          <text x={1004} y={686} fontSize="11">POWER SUPPLY</text>
          <text x={1106} y={686} fontSize="11">POWER</text>
        </g>

        {/* IC part numbers */}
        <g fontFamily="monospace" fontSize="10" fill="#475569" textAnchor="middle">
          <text x={143} y={371}>7408</text>
          <text x={317} y={371}>7400</text>
          <text x={491} y={371}>7432</text>
          <text x={665} y={371}>7402</text>
          <text x={839} y={371}>7404</text>
          <text x={153} y={769}>7474</text>
          <text x={471} y={559}>7476</text>
          <text x={809} y={559}>74193</text>
        </g>

        {/* Combinational Gate Symbols */}
        {BOARD_GATES.map((g) => (
          <GateSymbol key={`${g.kind}-${g.index}`} gate={g} />
        ))}

        {/* Right Breadboard */}
        <BreadboardVisual />

        {/* Flip-Flop Blocks (D-FF x2 & JK-FF x2) */}
        {BOARD_FLIPFLOPS.map((ff) => {
          const midY = ff.y + ff.h / 2;
          const midX = ff.x + ff.w / 2;
          return (
            <g key={`${ff.kind}-${ff.index}`} stroke="#1f2937" strokeWidth={1.6}>
              {/* Pin connector lines */}
              {ff.kind === 'DFF' ? (
                <>
                  <line x1={80} y1={midY - 16} x2={ff.x} y2={midY - 16} />
                  <line x1={80} y1={midY + 16} x2={ff.x} y2={midY + 16} />
                  <line x1={ff.x + ff.w} y1={midY - 16} x2={222} y2={midY - 16} />
                  <line x1={ff.x + ff.w} y1={midY + 16} x2={222} y2={midY + 16} />
                </>
              ) : (
                <>
                  <line x1={ff.x - 38} y1={midY - 26} x2={ff.x} y2={midY - 26} />
                  <line x1={ff.x - 38} y1={midY} x2={ff.x} y2={midY} />
                  <line x1={ff.x - 38} y1={midY + 26} x2={ff.x} y2={midY + 26} />
                  <line x1={ff.x + ff.w} y1={midY - 20} x2={ff.x + ff.w + 38} y2={midY - 20} />
                  <line x1={ff.x + ff.w} y1={midY + 20} x2={ff.x + ff.w + 38} y2={midY + 20} />
                </>
              )}
              {/* Async SET & CLR lines + active-low bubbles */}
              <line x1={midX} y1={ff.y - 24} x2={midX} y2={ff.y - 4} />
              <circle cx={midX} cy={ff.y - 4} r={3.5} fill="#f8fafc" />
              <line x1={midX} y1={ff.y + ff.h + 4} x2={midX} y2={ff.y + ff.h + 24} />
              <circle cx={midX} cy={ff.y + ff.h + 4} r={3.5} fill="#f8fafc" />

              {/* IC Box */}
              <rect x={ff.x} y={ff.y} width={ff.w} height={ff.h} fill="#f8fafc" rx={2} />

              {/* Clock triangle */}
              {ff.kind === 'DFF' ? (
                <polygon points={`${ff.x},${midY + 11} ${ff.x + 8},${midY + 16} ${ff.x},${midY + 21}`} fill="none" />
              ) : (
                <polygon points={`${ff.x},${midY - 5} ${ff.x + 8},${midY} ${ff.x},${midY + 5}`} fill="none" />
              )}

              {/* Internal pin labels */}
              <g stroke="none" fill="#0f172a" fontFamily="monospace" fontSize="10" fontWeight="700">
                <text x={midX} y={ff.y + 12} textAnchor="middle">SET</text>
                <text x={midX} y={ff.y + ff.h - 4} textAnchor="middle">CLR</text>
                {ff.kind === 'DFF' ? (
                  <>
                    <text x={ff.x + 6} y={midY - 12}>D</text>
                    <text x={ff.x + ff.w - 14} y={midY - 12}>Q</text>
                    <text x={ff.x + ff.w - 14} y={midY + 20}>Q̄</text>
                  </>
                ) : (
                  <>
                    <text x={ff.x + 6} y={midY - 22}>J</text>
                    <text x={ff.x + 6} y={midY + 30}>K</text>
                    <text x={ff.x + ff.w - 14} y={midY - 16}>Q</text>
                    <text x={ff.x + ff.w - 14} y={midY + 24}>Q̄</text>
                  </>
                )}
              </g>
            </g>
          );
        })}

        {/* 4-Bit Binary Counter Block */}
        <g stroke="#1f2937" strokeWidth={1.6}>
          <line x1={734} y1={428} x2={784} y2={428} />
          <line x1={734} y1={472} x2={784} y2={472} />
          <line x1={734} y1={516} x2={784} y2={516} />
          <line x1={840} y1={418} x2={888} y2={418} />
          <line x1={840} y1={454} x2={888} y2={454} />
          <line x1={840} y1={490} x2={888} y2={490} />
          <line x1={840} y1={526} x2={888} y2={526} />
          <rect x={784} y={408} width={56} height={132} fill="#f8fafc" rx={2} />
          <g stroke="none" fill="#0f172a" fontFamily="monospace" fontSize="10" fontWeight="700">
            <text x={706} y={432}>CLK</text>
            <text x={706} y={476}>U/D</text>
            <text x={706} y={520}>RST</text>
            <text x={906} y={422}>A</text>
            <text x={906} y={458}>B</text>
            <text x={906} y={494}>C</text>
            <text x={906} y={530}>D</text>
          </g>
        </g>

        {/* LOGIC INDICATOR — 8 Red LEDs */}
        {Array.from({ length: 8 }, (_, i) => {
          const x = 282 + i * 54;
          const y = 606;
          const isLit = inputs.power && pinLevels[`led_${i}`] === 1;
          return (
            <g key={i}>
              {isLit && <circle cx={x} cy={y} r={22} fill="url(#ledGlowOn)" />}
              <circle cx={x} cy={y} r={11} fill="#334155" stroke="#0f172a" strokeWidth={1.5} />
              <circle
                cx={x}
                cy={y}
                r={7.5}
                fill={isLit ? '#ff4d4d' : '#5c1414'}
                stroke={isLit ? '#fecaca' : '#2e0a0a'}
                strokeWidth={1}
              />
              {isLit && <circle cx={x - 2} cy={y - 2} r={2.2} fill="#ffffff" opacity={0.85} />}
              <text x={x} y={662} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fill="#475569">
                L{i}
              </text>
            </g>
          );
        })}

        {/* NUMERIC 7-Segment Displays */}
        <SevenSegmentDisplay x={786} y={586} segments={num0Segs} powered={inputs.power} />
        <SevenSegmentDisplay x={1012} y={586} segments={num1Segs} powered={inputs.power} />
        {[736, 962].map((baseX, d) =>
          ['A', 'B', 'C', 'D'].map((lbl, b) => (
            <text
              key={`${d}-${lbl}`}
              x={baseX + b * 46}
              y={663}
              textAnchor="middle"
              fontFamily="monospace"
              fontSize="9.5"
              fontWeight="700"
              fill="#334155"
            >
              {lbl}
            </text>
          )),
        )}

        {/* INPUT LOGIC — 8 Toggle Switches */}
        {Array.from({ length: 8 }, (_, i) => {
          const x = 282 + i * 54;
          const y = 744;
          const on = inputs.switches[i];
          return (
            <g
              key={i}
              transform={`translate(${x}, ${y})`}
              className="interactive-ctrl"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSwitch(i);
              }}
            >
              <circle r={12} fill="#cbd5e1" stroke="#475569" strokeWidth={1.5} />
              <circle r={7} fill="#64748b" />
              {/* Toggle bat */}
              <line
                x1={0}
                y1={0}
                x2={0}
                y2={on ? -15 : 15}
                stroke={on ? '#dc2626' : '#334155'}
                strokeWidth={5.5}
                strokeLinecap="round"
              />
              <circle cx={0} cy={on ? -15 : 15} r={3.5} fill={on ? '#f87171' : '#94a3b8'} />
              <text x={0} y={27} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fontWeight="700" fill="#334155">
                S{i} {on ? '1' : '0'}
              </text>
            </g>
          );
        })}

        {/* CLOCK & PULSER Controls */}
        <g>
          {/* Rotary Knob */}
          <g
            transform="translate(744, 734)"
            className="interactive-ctrl"
            onClick={(e) => {
              e.stopPropagation();
              const steps = [0.5, 1, 2, 4, 8];
              const idx = steps.findIndex((s) => s > clockHz);
              onClockHzChange(steps[idx === -1 ? 0 : idx]);
            }}
          >
            <circle r={24} fill="#1e293b" stroke="#0f172a" strokeWidth={2} />
            <circle r={18} fill="#334155" />
            <g transform={`rotate(${knobAngle})`}>
              <line x1={0} y1={-4} x2={0} y2={-17} stroke="#f8fafc" strokeWidth={3} strokeLinecap="round" />
            </g>
            <text x={0} y={36} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fontWeight="700" fill="#1e293b">
              {clockHz} Hz
            </text>
          </g>

          {/* Clock LED */}
          <circle
            cx={788}
            cy={734}
            r={6}
            fill={inputs.power && inputs.clockLevel === 1 ? '#ef4444' : '#450a0a'}
            stroke="#1e293b"
            strokeWidth={1.2}
          />
          <text x={822} y={760} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fontWeight="700" fill="#1e293b">
            CLOCK
          </text>

          {/* Manual PULSER push-button */}
          <g
            transform="translate(868, 730)"
            className="interactive-ctrl"
            onPointerDown={(e) => {
              e.stopPropagation();
              onPulserChange(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onPulserChange(false);
            }}
            onPointerLeave={() => {
              if (inputs.pulserPressed) onPulserChange(false);
            }}
          >
            <circle r={16} fill="#334155" stroke="#0f172a" strokeWidth={1.5} />
            <circle
              r={11}
              fill={inputs.pulserPressed ? '#b91c1c' : '#ef4444'}
              stroke="#fca5a5"
              strokeWidth={1.2}
            />
            <text x={0} y={29} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fontWeight="700" fill="#1e293b">
              PULSER
            </text>
          </g>
          <text x={930} y={714} fontFamily="monospace" fontSize="10" fontWeight="700" fill="#1e293b">Q</text>
          <text x={930} y={754} fontFamily="monospace" fontSize="10" fontWeight="700" fill="#1e293b">Q̄</text>
        </g>

        {/* POWER SUPPLY & Rocker Switch */}
        <g>
          <text x={980} y={760} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fontWeight="700" fill="#b91c1c">
            +5 VDC
          </text>
          <text x={1030} y={760} textAnchor="middle" fontFamily="monospace" fontSize="9.5" fontWeight="700" fill="#0f172a">
            0 VDC
          </text>

          {/* Illuminated Red Power Rocker Switch */}
          <g
            transform="translate(1084, 704)"
            className="interactive-ctrl"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePower();
            }}
          >
            <rect x={0} y={0} width={44} height={54} rx={5} fill="#0f172a" stroke="#334155" strokeWidth={2} />
            <rect
              x={6}
              y={6}
              width={32}
              height={42}
              rx={3}
              fill={inputs.power ? '#ef4444' : '#7f1d1d'}
              stroke={inputs.power ? '#fca5a5' : '#450a0a'}
              strokeWidth={1.5}
            />
            <text x={22} y={22} textAnchor="middle" fontFamily="monospace" fontSize="11" fontWeight="900" fill="#fff">
              I
            </text>
            <text x={22} y={42} textAnchor="middle" fontFamily="monospace" fontSize="11" fontWeight="900" fill="#fff">
              O
            </text>
          </g>
        </g>

        {/* Banana-Jack Sockets (All 90+ interactive pins) */}
        {BOARD_PINS.map((pin) => {
          const isSelected = activePinId === pin.id;
          const isHovered = hoverPinId === pin.id;
          const isShorted = shortedPins.has(pin.id);
          const lvl = pinLevels[pin.id];
          const outerFill = pin.jackColor === 'red' ? '#dc2626' : '#18181b';

          return (
            <g
              key={pin.id}
              transform={`translate(${pin.x}, ${pin.y})`}
              className="jack-pin"
              onClick={(e) => handlePinClick(pin.id, e)}
              onMouseEnter={() => setHoverPinId(pin.id)}
              onMouseLeave={() => setHoverPinId((cur) => (cur === pin.id ? null : cur))}
            >
              {/* Selection / Hover / Short ring */}
              {(isSelected || isHovered || isShorted) && (
                <circle
                  r={13}
                  fill="none"
                  stroke={isShorted ? '#ef4444' : isSelected ? '#facc15' : '#38bdf8'}
                  strokeWidth={2.5}
                  strokeDasharray={isShorted ? '3 2' : undefined}
                />
              )}
              {/* Plastic collar */}
              <circle r={9} fill={outerFill} stroke="#ffffff" strokeWidth={1.2} />
              {/* Metal inner socket */}
              <circle r={5.2} fill="#e2e8f0" stroke="#475569" strokeWidth={1} />
              <circle r={3.2} fill={lvl === 1 && inputs.power ? '#22c55e' : '#0f172a'} />
            </g>
          );
        })}

        {/* Rendered Patch Cords (Bezier Catenary) */}
        <g filter="url(#wireShadow)">
          {wires.map((w) => {
            const p1 = BOARD_PIN_MAP[w.from];
            const p2 = BOARD_PIN_MAP[w.to];
            if (!p1 || !p2) return null;
            const d = wirePath(p1.x, p1.y, p2.x, p2.y);
            const isHovered = hoverWireId === w.id;
            const isShort = shortedWires.has(w.id);

            return (
              <g
                key={w.id}
                className="patch-wire"
                onMouseEnter={() => setHoverWireId(w.id)}
                onMouseLeave={() => setHoverWireId((cur) => (cur === w.id ? null : cur))}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveWire(w.id);
                }}
              >
                {/* Invisible wider hit area */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                {/* Wire outline */}
                <path
                  d={d}
                  fill="none"
                  stroke={isShort ? '#ef4444' : isHovered ? '#ffffff' : '#0f172a'}
                  strokeWidth={isHovered || isShort ? 8 : 6.5}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                {/* Main wire insulation */}
                <path
                  d={d}
                  fill="none"
                  stroke={isShort ? '#fca5a5' : w.color}
                  strokeWidth={4.2}
                  strokeLinecap="round"
                  strokeDasharray={isShort ? '8 5' : undefined}
                />
                {/* Banana plug caps */}
                <circle cx={p1.x} cy={p1.y} r={5} fill={w.color} stroke="#0f172a" strokeWidth={1.3} />
                <circle cx={p2.x} cy={p2.y} r={5} fill={w.color} stroke="#0f172a" strokeWidth={1.3} />
              </g>
            );
          })}
        </g>

        {/* Live preview wire while connecting */}
        {activePinId && cursorPt && BOARD_PIN_MAP[activePinId] && (
          <path
            d={wirePath(
              BOARD_PIN_MAP[activePinId].x,
              BOARD_PIN_MAP[activePinId].y,
              cursorPt.x,
              cursorPt.y,
            )}
            fill="none"
            stroke={selectedWireColor}
            strokeWidth={4}
            strokeDasharray="7 5"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}

        {/* Live Pin Tooltip Pill */}
        {hoverPin && (
          <g transform={`translate(${Math.min(BOARD_WIDTH - 190, Math.max(20, hoverPin.x + 14))}, ${Math.max(40, hoverPin.y - 26)})`} pointerEvents="none">
            <rect x={0} y={0} width={172} height={24} rx={5} fill="#0f172a" opacity={0.92} />
            <text x={86} y={16} textAnchor="middle" fontFamily="monospace" fontSize="11" fill="#f8fafc">
              {hoverPin.label} : {inputs.power ? String(hoverLevel ?? 'Z') : 'OFF'}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
