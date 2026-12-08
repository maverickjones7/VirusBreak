import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Biohazard,
  Crosshair,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { SimulationState } from '../simulation/engine';
import {
  CELL_META,
  CanvasTool,
  CellState,
  GRID_COLS,
  GRID_ROWS,
  MapViewMode,
  TOTAL_LAND_CELLS,
  TOTAL_POPULATION,
} from '../simulation/types';
import { US_MAP_DATA } from '../simulation/usStates';

interface PopulationGridProps {
  simState: SimulationState;
  renderTick: number;
  isRunning: boolean;
  speed: number;
  tool: CanvasTool;
  effectiveRt: number;
  highlightedStateIdx: number | null;
  onToggleRun: () => void;
  onStepDay: () => void;
  onReset: () => void;
  onSeedClusters: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeTool: (tool: CanvasTool) => void;
  onCanvasInteract: (col: number, row: number) => void;
}

interface HoveredCellInfo {
  col: number;
  row: number;
  stateIdx: number;
  cellState: CellState;
}

const ORDERED_STATES: Array<Exclude<CellState, CellState.Outside>> = [
  CellState.Susceptible,
  CellState.Incubating,
  CellState.Symptomatic,
  CellState.Quarantined,
  CellState.Recovered,
  CellState.Vaccinated,
  CellState.Deceased,
];

function formatPop(people: number): string {
  if (people >= 1_000_000) {
    return `${(people / 1_000_000).toFixed(2)}M`;
  }
  if (people >= 1_000) {
    return `${Math.round(people / 1_000).toLocaleString()}k`;
  }
  return people.toLocaleString();
}

/** Log-normalized cobalt-slate ramp for Residents / Square mode */
function densityColorForPeople(peoplePerCell: number): string {
  const minLog = Math.log10(Math.max(1000, US_MAP_DATA.minPeoplePerCell));
  const maxLog = Math.log10(Math.max(10000, US_MAP_DATA.maxPeoplePerCell));
  const valLog = Math.log10(Math.max(1000, peoplePerCell));
  const t = Math.min(1, Math.max(0, (valLog - minLog) / Math.max(0.001, maxLog - minLog)));

  // 5 discrete calibrated clinical steps from light ice slate -> deep cobalt
  if (t < 0.2) return '#E0F2FE';
  if (t < 0.4) return '#BAE6FD';
  if (t < 0.6) return '#38BDF8';
  if (t < 0.8) return '#0284C7';
  return '#1E3A8A';
}

export const PopulationGrid: React.FC<PopulationGridProps> = ({
  simState,
  renderTick,
  isRunning,
  speed,
  tool,
  effectiveRt,
  highlightedStateIdx,
  onToggleRun,
  onStepDay,
  onReset,
  onSeedClusters,
  onChangeSpeed,
  onChangeTool,
  onCanvasInteract,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isPointerDownRef = useRef(false);
  const [hovered, setHovered] = useState<HoveredCellInfo | null>(null);
  const [viewMode, setViewMode] = useState<MapViewMode>('status');

  const activeHighlightState = hovered ? hovered.stateIdx : highlightedStateIdx;

  const drawGrid = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const displayW = canvas.clientWidth;
    const displayH = canvas.clientHeight;
    if (displayW === 0 || displayH === 0) return;

    const targetW = Math.round(displayW * dpr);
    const targetH = Math.round(displayH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clean ocean/backdrop canvas
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, displayW, displayH);

    const cellW = displayW / GRID_COLS;
    const cellH = displayH / GRID_ROWS;
    const gap = Math.min(0.9, cellW * 0.14);
    const drawW = Math.max(1, cellW - gap);
    const drawH = Math.max(1, cellH - gap);

    const { cells } = simState;
    const {
      cellToStateIdx,
      states,
      landCellIndices,
      stateBorders,
      nationBorders,
    } = US_MAP_DATA;

    if (viewMode === 'status') {
      // Group squares by clinical status to minimize fillStyle switches
      for (let stateVal = 0; stateVal <= 6; stateVal++) {
        ctx.fillStyle =
          CELL_META[stateVal as Exclude<CellState, CellState.Outside>].color;
        for (let i = 0; i < landCellIndices.length; i++) {
          const idx = landCellIndices[i];
          if (cells[idx] === stateVal) {
            const r = Math.floor(idx / GRID_COLS);
            const c = idx - r * GRID_COLS;
            ctx.fillRect(
              c * cellW + gap * 0.5,
              r * cellH + gap * 0.5,
              drawW,
              drawH
            );
          }
        }
      }
    } else {
      // Residents per square density mode
      const stateColorCache = states.map((s) => densityColorForPeople(s.peoplePerCell));
      for (let sIdx = 0; sIdx < states.length; sIdx++) {
        ctx.fillStyle = stateColorCache[sIdx];
        const indices = states[sIdx].cellIndices;
        for (let j = 0; j < indices.length; j++) {
          const idx = indices[j];
          const r = Math.floor(idx / GRID_COLS);
          const c = idx - r * GRID_COLS;
          ctx.fillRect(
            c * cellW + gap * 0.5,
            r * cellH + gap * 0.5,
            drawW,
            drawH
          );
        }
      }
    }

    // Highlight hovered or selected state's squares subtly
    if (activeHighlightState !== null && activeHighlightState >= 0) {
      const st = states[activeHighlightState];
      if (st) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 1;
        for (let j = 0; j < st.cellIndices.length; j++) {
          const idx = st.cellIndices[j];
          const r = Math.floor(idx / GRID_COLS);
          const c = idx - r * GRID_COLS;
          ctx.strokeRect(
            c * cellW + gap * 0.5,
            r * cellH + gap * 0.5,
            drawW,
            drawH
          );
        }
      }
    }

    // Crisp vector state boundaries & coastline overlay
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeStyle =
      viewMode === 'density' ? 'rgba(15, 23, 42, 0.45)' : 'rgba(15, 23, 42, 0.34)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let i = 0; i < stateBorders.length; i++) {
      const pts = stateBorders[i].points;
      ctx.moveTo(pts[0][0] * displayW, pts[0][1] * displayH);
      for (let k = 1; k < pts.length; k++) {
        ctx.lineTo(pts[k][0] * displayW, pts[k][1] * displayH);
      }
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    for (let i = 0; i < nationBorders.length; i++) {
      const pts = nationBorders[i].points;
      ctx.moveTo(pts[0][0] * displayW, pts[0][1] * displayH);
      for (let k = 1; k < pts.length; k++) {
        ctx.lineTo(pts[k][0] * displayW, pts[k][1] * displayH);
      }
    }
    ctx.stroke();

    // Subtle Albers USA inset guides & labels for Alaska and Hawaii
    const ak = US_MAP_DATA.stateByFips.get('02');
    const hi = US_MAP_DATA.stateByFips.get('15');
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#475569';
    if (ak) {
      ctx.fillText(
        `AK · ${formatPop(ak.peoplePerCell)}/sq`,
        Math.max(8, (ak.centroidCol - 7) * cellW),
        Math.min(displayH - 8, (ak.centroidRow + 15) * cellH)
      );
    }
    if (hi) {
      ctx.fillText(
        `HI · ${formatPop(hi.peoplePerCell)}/sq`,
        Math.max(8, (hi.centroidCol - 3) * cellW),
        Math.min(displayH - 8, (hi.centroidRow + 7) * cellH)
      );
    }

    // Active cursor square outline
    if (hovered && cellToStateIdx[hovered.row * GRID_COLS + hovered.col] >= 0) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(
        hovered.col * cellW + 0.5,
        hovered.row * cellH + 0.5,
        Math.max(2, cellW - 1),
        Math.max(2, cellH - 1)
      );
    }

    ctx.restore();
  }, [simState, hovered, viewMode, activeHighlightState]);

  useEffect(() => {
    drawGrid();
  }, [drawGrid, renderTick]);

  useEffect(() => {
    const handleResize = () => drawGrid();
    window.addEventListener('resize', handleResize);
    const el = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => drawGrid());
      observer.observe(el);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [drawGrid]);

  const getCellCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const col = Math.min(GRID_COLS - 1, Math.max(0, Math.floor((x / rect.width) * GRID_COLS)));
    const row = Math.min(GRID_ROWS - 1, Math.max(0, Math.floor((y / rect.height) * GRID_ROWS)));
    return { col, row };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isPointerDownRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const coords = getCellCoords(e.clientX, e.clientY);
    if (!coords) return;
    const idx = coords.row * GRID_COLS + coords.col;
    const stateIdx = US_MAP_DATA.cellToStateIdx[idx];
    if (stateIdx >= 0) {
      setHovered({
        col: coords.col,
        row: coords.row,
        stateIdx,
        cellState: simState.cells[idx] as CellState,
      });
      if (tool !== 'inspect') {
        onCanvasInteract(coords.col, coords.row);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = getCellCoords(e.clientX, e.clientY);
    if (!coords) return;
    const idx = coords.row * GRID_COLS + coords.col;
    const stateIdx = US_MAP_DATA.cellToStateIdx[idx];
    if (stateIdx >= 0) {
      setHovered({
        col: coords.col,
        row: coords.row,
        stateIdx,
        cellState: simState.cells[idx] as CellState,
      });
      if (isPointerDownRef.current && tool !== 'inspect') {
        onCanvasInteract(coords.col, coords.row);
      }
    } else {
      setHovered(null);
    }
  };

  const handlePointerUp = () => {
    isPointerDownRef.current = false;
  };

  const { counts } = simState;
  const outbreakResolved = simState.day > 0 && counts.activeCells === 0;

  const statItems: Array<{
    state: Exclude<CellState, CellState.Outside>;
    count: number;
  }> = [
    { state: CellState.Susceptible, count: counts.susceptible },
    { state: CellState.Incubating, count: counts.incubating },
    { state: CellState.Symptomatic, count: counts.symptomatic },
    { state: CellState.Quarantined, count: counts.quarantined },
    { state: CellState.Recovered, count: counts.recovered },
    { state: CellState.Vaccinated, count: counts.vaccinated },
    { state: CellState.Deceased, count: counts.deceased },
  ];

  const hoveredStateObj = hovered ? US_MAP_DATA.states[hovered.stateIdx] : null;
  const hoveredCellMeta =
    hovered && hovered.cellState !== CellState.Outside
      ? CELL_META[hovered.cellState]
      : null;

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 flex flex-col gap-4">
      {/* Stage Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleRun}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
              isRunning
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-sky-600 text-white hover:bg-sky-700'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause' : simState.day === 0 ? 'Start Simulation' : 'Resume'}
          </button>

          <button
            type="button"
            onClick={onStepDay}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Step +1 Day
          </button>

          <button
            type="button"
            onClick={onSeedClusters}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Introduce 5 new index cases across random U.S. states"
          >
            <Sparkles className="w-3.5 h-3.5 text-red-600" />
            Seed +5 Cases
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        {/* Speed & Telemetry Readout */}
        <div className="flex flex-wrap items-center gap-4">
          <div
            className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md"
            role="group"
            aria-label="Simulation speed"
          >
            {[1, 2, 5, 10].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeSpeed(s)}
                className={`px-2 py-1 text-[11px] font-mono font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  speed === s
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 mr-1">Day</span>
              <span className="font-semibold text-slate-900">{simState.day}</span>
            </div>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <div>
              <span className="text-slate-500 mr-1">Effective Rₑ</span>
              <span
                className={`font-semibold ${
                  effectiveRt > 1.05
                    ? 'text-red-600'
                    : effectiveRt < 0.95
                      ? 'text-emerald-600'
                      : 'text-amber-600'
                }`}
              >
                {effectiveRt.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Brush & Map View Mode */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-medium text-slate-800">Map Brush:</span>
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => onChangeTool('infect')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                tool === 'infect'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Biohazard className="w-3.5 h-3.5" />
              Infect
            </button>
            <button
              type="button"
              onClick={() => onChangeTool('vaccinate')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                tool === 'vaccinate'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Vaccinate
            </button>
            <button
              type="button"
              onClick={() => onChangeTool('inspect')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                tool === 'inspect'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              Inspect
            </button>
          </div>
        </div>

        {/* Map Display Mode Toggle: Outbreak Status vs Residents / Square */}
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Layers className="w-3.5 h-3.5" />
            Layer:
          </span>
          <div
            className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md"
            role="group"
            aria-label="Map layer mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('status')}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'status'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Outbreak Status
            </button>
            <button
              type="button"
              onClick={() => setViewMode('density')}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'density'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              People / Square
            </button>
          </div>
        </div>
      </div>

      {/* Live Hovered State & Square Weight Readout Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-md px-3 py-2 text-xs font-mono tabular-nums">
        {hoveredStateObj && hoveredCellMeta ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-900">
              {hoveredStateObj.name} ({hoveredStateObj.abbr})
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-sky-800 font-medium">
              1 square = {hoveredStateObj.peoplePerCell.toLocaleString()} residents
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-600">
              State pop: {hoveredStateObj.population.toLocaleString()} ({hoveredStateObj.cellCount}{' '}
              sq)
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className={`font-semibold ${hoveredCellMeta.badgeClass}`}>
              {hoveredCellMeta.glyph} {hoveredCellMeta.label}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between w-full gap-2 text-slate-500">
            <span>
              Hover any state (incl. Alaska &amp; Hawaii) to see residents per square · Click or
              drag to {tool}
            </span>
            <span>
              {TOTAL_LAND_CELLS.toLocaleString()} U.S. squares ·{' '}
              {TOTAL_POPULATION.toLocaleString()} population
            </span>
          </div>
        )}
      </div>

      {/* Realistic U.S. Map Square Grid Canvas */}
      <div
        ref={containerRef}
        className="relative w-full bg-slate-50 border border-slate-200 rounded-md overflow-hidden"
        style={{ aspectRatio: `${GRID_COLS} / ${GRID_ROWS}` }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            isPointerDownRef.current = false;
            setHovered(null);
          }}
          className={`w-full h-full block touch-none ${
            tool === 'inspect' ? 'cursor-crosshair' : 'cursor-pointer'
          }`}
          aria-label="Realistic United States population map including Alaska and Hawaii represented in grid squares"
        />

        {outbreakResolved && (
          <div className="absolute bottom-3 right-3 bg-white/95 border border-slate-200 rounded-md px-3 py-1.5 text-xs text-slate-800 shadow-xs">
            <span className="font-semibold text-emerald-700">● Transmission Halted</span>
            <span className="text-slate-400 mx-1.5">·</span>
            <span className="font-mono tabular-nums">
              0 active cases on Day {simState.day}
            </span>
          </div>
        )}
      </div>

      {/* Density Legend when in People / Square mode */}
      {viewMode === 'density' && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-md px-3 py-2 text-[11px] font-mono text-slate-600">
          <span className="font-medium text-slate-800">
            State Square Scale (Residents represented per map square):
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#E0F2FE] border border-slate-300" />
              <span>~4k–12k (WY, AK, MT)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#BAE6FD] border border-slate-300" />
              <span>12k–40k</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#38BDF8] border border-slate-300" />
              <span>40k–100k (TX, HI)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#0284C7] border border-slate-300" />
              <span>100k–250k (CA, FL, NY)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#1E3A8A] border border-slate-300" />
              <span>250k–702k (NJ, RI, DC)</span>
            </span>
          </div>
        </div>
      )}

      {/* Dual-Coded Population Breakdown Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2 pt-1">
        {statItems.map(({ state, count }) => {
          const meta = CELL_META[state];
          const pct = ((count / TOTAL_POPULATION) * 100).toFixed(1);
          return (
            <div
              key={state}
              className="bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-2 flex flex-col justify-between"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 whitespace-nowrap truncate">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0 border border-black/10"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{meta.label}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1 font-mono tabular-nums">
                <span className="text-sm font-semibold text-slate-900">{formatPop(count)}</span>
                <span className="text-[11px] text-slate-500">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend note for dual coding */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {ORDERED_STATES.map((st) => (
            <span key={st} className="inline-flex items-center gap-1">
              <span className={`font-mono ${CELL_META[st].badgeClass}`}>
                {CELL_META[st].glyph}
              </span>
              <span>{CELL_META[st].shortLabel}</span>
            </span>
          ))}
        </div>
        <span className="font-mono tabular-nums">
          Total infected to date: {formatPop(counts.cumulativeCases)} (
          {((counts.cumulativeCases / TOTAL_POPULATION) * 100).toFixed(1)}%)
        </span>
      </div>
    </section>
  );
};
