import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { EpidemicCharts } from './components/EpidemicCharts';
import { Header } from './components/Header';
import { PathogenReference } from './components/PathogenReference';
import { PopulationGrid } from './components/PopulationGrid';
import { StateBreakdownTable } from './components/StateBreakdownTable';
import {
  applyVaccinationTarget,
  computeEffectiveRt,
  createInitialSimulation,
  paintGridBrush,
  seedOutbreakClusters,
  seedStateOutbreak,
  SimulationState,
  stepSimulationDay,
  vaccinateStateCells,
} from './simulation/engine';
import { DEFAULT_INTERVENTIONS, getPresetById, PATHOGEN_PRESETS } from './simulation/presets';
import {
  CanvasTool,
  InterventionParameters,
  PresetId,
  SimulationParams,
  TOTAL_LAND_CELLS,
  TOTAL_POPULATION,
  ViralParameters,
} from './simulation/types';

const INITIAL_PRESET = PATHOGEN_PRESETS[0];

const INITIAL_PARAMS: SimulationParams = {
  ...INITIAL_PRESET.params,
  ...DEFAULT_INTERVENTIONS,
};

export default function App() {
  const [presetId, setPresetId] = useState<PresetId>(INITIAL_PRESET.id);
  const [params, setParams] = useState<SimulationParams>(INITIAL_PARAMS);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(2);
  const [tool, setTool] = useState<CanvasTool>('infect');
  const [renderTick, setRenderTick] = useState<number>(0);
  const [highlightedStateIdx, setHighlightedStateIdx] = useState<number | null>(null);

  const simRef = useRef<SimulationState | null>(null);
  if (!simRef.current) {
    simRef.current = createInitialSimulation(INITIAL_PARAMS, 4);
  }
  const paramsRef = useRef<SimulationParams>(params);
  paramsRef.current = params;

  const forceRender = useCallback(() => {
    setRenderTick((t) => t + 1);
  }, []);

  const handleReset = useCallback(() => {
    setIsRunning(false);
    simRef.current = createInitialSimulation(paramsRef.current, 4);
    forceRender();
  }, [forceRender]);

  const handleSelectPreset = useCallback(
    (id: Exclude<PresetId, 'custom'>) => {
      const preset = getPresetById(id);
      if (!preset) return;
      const nextParams: SimulationParams = {
        ...paramsRef.current,
        ...preset.params,
      };
      setPresetId(id);
      setParams(nextParams);
      paramsRef.current = nextParams;
      setIsRunning(false);
      simRef.current = createInitialSimulation(nextParams, 4);
      forceRender();
    },
    [forceRender]
  );

  const handleChangeViral = useCallback(
    (key: keyof ViralParameters, value: number) => {
      setPresetId('custom');
      setParams((prev) => {
        const next = { ...prev, [key]: value };
        paramsRef.current = next;
        return next;
      });
    },
    []
  );

  const handleChangeIntervention = useCallback(
    (key: keyof InterventionParameters, value: number) => {
      setParams((prev) => {
        const next = { ...prev, [key]: value };
        paramsRef.current = next;
        if (key === 'vaccinationRate' && simRef.current) {
          applyVaccinationTarget(simRef.current, value, next);
          forceRender();
        }
        return next;
      });
    },
    [forceRender]
  );

  const handleResetInterventions = useCallback(() => {
    setParams((prev) => {
      const next = { ...prev, ...DEFAULT_INTERVENTIONS };
      paramsRef.current = next;
      if (simRef.current) {
        applyVaccinationTarget(simRef.current, next.vaccinationRate, next);
        forceRender();
      }
      return next;
    });
  }, [forceRender]);

  const handleStepDay = useCallback(() => {
    if (!simRef.current) return;
    stepSimulationDay(simRef.current, paramsRef.current);
    forceRender();
  }, [forceRender]);

  const handleSeedClusters = useCallback(() => {
    if (!simRef.current) return;
    seedOutbreakClusters(simRef.current, paramsRef.current, 5);
    forceRender();
  }, [forceRender]);

  const handleSeedState = useCallback(
    (stateIdx: number) => {
      if (!simRef.current) return;
      seedStateOutbreak(simRef.current, stateIdx, paramsRef.current);
      forceRender();
    },
    [forceRender]
  );

  const handleVaccinateState = useCallback(
    (stateIdx: number) => {
      if (!simRef.current) return;
      vaccinateStateCells(simRef.current, stateIdx, paramsRef.current);
      forceRender();
    },
    [forceRender]
  );

  const handleCanvasInteract = useCallback(
    (col: number, row: number) => {
      if (!simRef.current || tool === 'inspect') return;
      const changed = paintGridBrush(
        simRef.current,
        col,
        row,
        tool,
        paramsRef.current,
        tool === 'vaccinate' ? 1 : 0
      );
      if (changed) {
        forceRender();
      }
    },
    [tool, forceRender]
  );

  useEffect(() => {
    if (!isRunning) return;
    const intervalMs = Math.max(45, Math.round(280 / speed));
    const id = window.setInterval(() => {
      if (!simRef.current) return;
      stepSimulationDay(simRef.current, paramsRef.current);
      setRenderTick((t) => t + 1);
      if (simRef.current.counts.activeCells === 0) {
        setIsRunning(false);
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [isRunning, speed]);

  const simState = simRef.current;
  const effectiveRt = computeEffectiveRt(params, simState.counts);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header onReset={handleReset} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div id="simulator" className="mb-5 scroll-mt-20">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 text-balance">
            U.S. Viral Outbreak &amp; Herd Immunity Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Model epidemic spread across a realistic map of all 50 U.S. states (including Alaska and
            Hawaii) and D.C., totaling {TOTAL_POPULATION.toLocaleString()} residents where each
            state&apos;s squares represent its distinct population density.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-start gap-5">
          <ControlPanel
            presetId={presetId}
            params={params}
            onSelectPreset={handleSelectPreset}
            onChangeViral={handleChangeViral}
            onChangeIntervention={handleChangeIntervention}
            onResetInterventions={handleResetInterventions}
          />

          <div className="flex-1 w-full min-w-0 flex flex-col gap-4">
            <PopulationGrid
              simState={simState}
              renderTick={renderTick}
              isRunning={isRunning}
              speed={speed}
              tool={tool}
              effectiveRt={effectiveRt}
              highlightedStateIdx={highlightedStateIdx}
              onToggleRun={() => setIsRunning((r) => !r)}
              onStepDay={handleStepDay}
              onReset={handleReset}
              onSeedClusters={handleSeedClusters}
              onChangeSpeed={setSpeed}
              onChangeTool={setTool}
              onCanvasInteract={handleCanvasInteract}
            />

            <EpidemicCharts simState={simState} params={params} effectiveRt={effectiveRt} />
          </div>
        </div>

        <StateBreakdownTable
          simState={simState}
          renderTick={renderTick}
          highlightedStateIdx={highlightedStateIdx}
          onHoverState={setHighlightedStateIdx}
          onSeedState={handleSeedState}
          onVaccinateState={handleVaccinateState}
        />

        <PathogenReference activePresetId={presetId} onSelectPreset={handleSelectPreset} />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            VirusBreak · U.S. Albers Equal-Area geographic epidemic model (CDC &amp; U.S. Census
            Vintage 2024 baselines)
          </span>
          <span className="font-mono tabular-nums">
            {TOTAL_LAND_CELLS.toLocaleString()} U.S. squares · State-weighted population density
          </span>
        </div>
      </footer>
    </div>
  );
}
