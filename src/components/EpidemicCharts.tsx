import React, { useMemo, useState } from 'react';
import {
  computeHerdImmunityThreshold,
  SimulationState,
} from '../simulation/engine';
import {
  SimulationParams,
  TOTAL_POPULATION,
} from '../simulation/types';

interface EpidemicChartsProps {
  simState: SimulationState;
  params: SimulationParams;
  effectiveRt: number;
}

type ChartMode = 'composition' | 'waves';

function formatResidents(people: number): string {
  if (people >= 1_000_000) return `${(people / 1_000_000).toFixed(2)}M`;
  if (people >= 1_000) return `${Math.round(people / 1_000).toLocaleString()}k`;
  return people.toLocaleString();
}

export const EpidemicCharts: React.FC<EpidemicChartsProps> = ({
  simState,
  params,
  effectiveRt,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('waves');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const { history, peakActive, peakDay, counts } = simState;
  const hitPct = computeHerdImmunityThreshold(params.r0);
  const currentImmunityPct = (counts.immuneTotal / TOTAL_POPULATION) * 100;
  const vaccinatedPct = (counts.vaccinated / TOTAL_POPULATION) * 100;
  const recoveredPct = (counts.recovered / TOTAL_POPULATION) * 100;

  const svgWidth = 760;
  const svgHeight = 230;
  const padL = 54;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = svgWidth - padL - padR;
  const plotH = svgHeight - padT - padB;

  const chartData = useMemo(() => {
    const n = history.length;
    const maxDay = Math.max(1, n - 1);
    const xFor = (i: number) => padL + (n <= 1 ? 0 : (i / maxDay) * plotW);

    if (chartMode === 'composition') {
      const yForPct = (pct: number) => padT + plotH - (pct / 100) * plotH;

      const makeAreaPath = (
        getLower: (idx: number) => number,
        getUpper: (idx: number) => number
      ) => {
        if (n === 0) return '';
        const topPts: string[] = [];
        const botPts: string[] = [];
        for (let i = 0; i < n; i++) {
          const x = xFor(i).toFixed(1);
          topPts.push(`${x},${yForPct(getUpper(i)).toFixed(1)}`);
          botPts.unshift(`${x},${yForPct(getLower(i)).toFixed(1)}`);
        }
        return `M${topPts.join(' L')} L${botPts.join(' L')} Z`;
      };

      const pctOf = (val: number) => (val / TOTAL_POPULATION) * 100;

      return {
        mode: 'composition' as const,
        maxYLabel: '100%',
        midYLabel: '50%',
        paths: {
          deceased: makeAreaPath(
            () => 0,
            (i) => pctOf(history[i].counts.deceased)
          ),
          active: makeAreaPath(
            (i) => pctOf(history[i].counts.deceased),
            (i) => pctOf(history[i].counts.deceased + history[i].counts.activeInfected)
          ),
          recovered: makeAreaPath(
            (i) => pctOf(history[i].counts.deceased + history[i].counts.activeInfected),
            (i) =>
              pctOf(
                history[i].counts.deceased +
                  history[i].counts.activeInfected +
                  history[i].counts.recovered
              )
          ),
          vaccinated: makeAreaPath(
            (i) =>
              pctOf(
                history[i].counts.deceased +
                  history[i].counts.activeInfected +
                  history[i].counts.recovered
              ),
            (i) =>
              pctOf(
                history[i].counts.deceased +
                  history[i].counts.activeInfected +
                  history[i].counts.recovered +
                  history[i].counts.vaccinated
              )
          ),
          susceptible: makeAreaPath(
            (i) =>
              pctOf(
                history[i].counts.deceased +
                  history[i].counts.activeInfected +
                  history[i].counts.recovered +
                  history[i].counts.vaccinated
              ),
            () => 100
          ),
        },
        xFor,
      };
    } else {
      let maxVal = 5_000_000;
      for (let i = 0; i < n; i++) {
        const c = history[i].counts;
        maxVal = Math.max(maxVal, c.activeInfected, c.deceased, c.recovered);
      }
      const scaleMax = Math.min(TOTAL_POPULATION, Math.ceil(maxVal * 1.1));
      const yForVal = (val: number) => padT + plotH - (val / scaleMax) * plotH;

      const makeLine = (getter: (idx: number) => number) => {
        if (n === 0) return '';
        if (n === 1) {
          const y = yForVal(getter(0)).toFixed(1);
          return `M${padL},${y} L${padL + 2},${y}`;
        }
        return history
          .map(
            (_, i) =>
              `${i === 0 ? 'M' : 'L'}${xFor(i).toFixed(1)},${yForVal(getter(i)).toFixed(1)}`
          )
          .join(' ');
      };

      const makeFill = (getter: (idx: number) => number) => {
        if (n <= 1) return '';
        const baseY = (padT + plotH).toFixed(1);
        const linePts = history
          .map((__, i) => `${xFor(i).toFixed(1)},${yForVal(getter(i)).toFixed(1)}`)
          .join(' L');
        return `M${xFor(0).toFixed(1)},${baseY} L${linePts} L${xFor(n - 1).toFixed(1)},${baseY} Z`;
      };

      return {
        mode: 'waves' as const,
        maxYLabel: formatResidents(scaleMax),
        midYLabel: formatResidents(Math.round(scaleMax / 2)),
        activeLine: makeLine((i) => history[i].counts.activeInfected),
        activeFill: makeFill((i) => history[i].counts.activeInfected),
        recoveredLine: makeLine((i) => history[i].counts.recovered),
        deceasedLine: makeLine((i) => history[i].counts.deceased),
        xFor,
      };
    }
  }, [history, chartMode, plotW, plotH]);

  const inspectedSnapshot =
    hoverIdx !== null && history[hoverIdx]
      ? history[hoverIdx]
      : history[history.length - 1];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (history.length <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgWidth - padL;
    const clamped = Math.max(0, Math.min(plotW, relX));
    const idx = Math.round((clamped / plotW) * (history.length - 1));
    setHoverIdx(idx);
  };

  const rtStatus =
    effectiveRt > 1.05
      ? { label: '▲ Expanding', cls: 'text-red-700' }
      : effectiveRt < 0.95
        ? { label: '● Contracting', cls: 'text-emerald-700' }
        : { label: '◐ Near Threshold', cls: 'text-amber-700' };

  return (
    <div id="epidemic-curve" className="grid grid-cols-1 xl:grid-cols-3 gap-4 scroll-mt-20">
      {/* Epidemic Curve Panel (2 cols on xl) */}
      <section className="xl:col-span-2 bg-white border border-slate-200 rounded-lg p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Epidemic Time-Series</h2>
            <p className="text-xs text-slate-500">
              Peak active infections:{' '}
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {formatResidents(peakActive)}
              </span>{' '}
              on Day{' '}
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {peakDay}
              </span>
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md"
            role="group"
            aria-label="Chart display mode"
          >
            <button
              type="button"
              onClick={() => setChartMode('waves')}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                chartMode === 'waves'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Outbreak Curves
            </button>
            <button
              type="button"
              onClick={() => setChartMode('composition')}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                chartMode === 'composition'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Population Share
            </button>
          </div>
        </div>

        {/* SVG Chart */}
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto overflow-visible select-none cursor-crosshair"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label="Epidemic trajectory chart over simulation days"
          >
            {[0, 0.5, 1].map((frac, idx) => {
              const y = padT + plotH * (1 - frac);
              const label =
                frac === 1 ? chartData.maxYLabel : frac === 0.5 ? chartData.midYLabel : '0';
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    x2={svgWidth - padR}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={frac === 0 ? undefined : '3 3'}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {chartData.mode === 'composition' ? (
              <g>
                <path d={chartData.paths.susceptible} fill="#CBD5E1" />
                <path d={chartData.paths.vaccinated} fill="#0284C7" fillOpacity={0.85} />
                <path d={chartData.paths.recovered} fill="#10B981" fillOpacity={0.85} />
                <path d={chartData.paths.active} fill="#EF4444" fillOpacity={0.9} />
                <path d={chartData.paths.deceased} fill="#1E293B" />
              </g>
            ) : (
              <g>
                {chartData.activeFill && (
                  <path d={chartData.activeFill} fill="#EF4444" fillOpacity={0.12} />
                )}
                <path
                  d={chartData.recoveredLine}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth={2}
                />
                <path
                  d={chartData.activeLine}
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth={2.25}
                />
                <path
                  d={chartData.deceasedLine}
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth={1.75}
                  strokeDasharray="4 3"
                />
              </g>
            )}

            <text
              x={padL}
              y={svgHeight - 6}
              textAnchor="start"
              className="fill-slate-400 text-[10px] font-mono"
            >
              Day 0
            </text>
            {history.length > 2 && (
              <text
                x={padL + plotW / 2}
                y={svgHeight - 6}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                Day {Math.floor((history.length - 1) / 2)}
              </text>
            )}
            <text
              x={svgWidth - padR}
              y={svgHeight - 6}
              textAnchor="end"
              className="fill-slate-400 text-[10px] font-mono"
            >
              Day {Math.max(0, history.length - 1)}
            </text>

            {hoverIdx !== null && history[hoverIdx] && (
              <line
                x1={chartData.xFor(hoverIdx)}
                x2={chartData.xFor(hoverIdx)}
                y1={padT}
                y2={padT + plotH}
                stroke="#0F172A"
                strokeWidth={1}
                strokeDasharray="2 2"
              />
            )}
          </svg>
        </div>

        {inspectedSnapshot && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] font-mono tabular-nums text-slate-600">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-slate-900">Day {inspectedSnapshot.day}</span>
              <span className="text-red-700">
                ▲ Active: {formatResidents(inspectedSnapshot.counts.activeInfected)}
              </span>
              <span className="text-emerald-700">
                ● Recovered: {formatResidents(inspectedSnapshot.counts.recovered)}
              </span>
              <span className="text-slate-900">
                ✕ Deceased: {formatResidents(inspectedSnapshot.counts.deceased)}
              </span>
              <span className="text-amber-700">
                +{formatResidents(inspectedSnapshot.newCases)} new/day
              </span>
            </div>
            <span className="text-slate-500">
              {hoverIdx !== null ? 'Pinned to cursor' : 'Latest day · Hover chart to scrub'}
            </span>
          </div>
        )}
      </section>

      {/* Herd Immunity & R_e Analytical Card */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Herd Immunity Gauge</h2>
            <span className={`text-xs font-semibold ${rtStatus.cls}`}>{rtStatus.label}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-md p-2.5">
              <div className="text-[11px] text-slate-500">Effective Rₑ</div>
              <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                {effectiveRt.toFixed(2)}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Base R₀ {params.r0.toFixed(1)}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-md p-2.5">
              <div className="text-[11px] text-slate-500">Immunity Threshold</div>
              <div className="text-xl font-mono font-bold tabular-nums text-slate-900 mt-0.5">
                {hitPct.toFixed(1)}%
              </div>
              <div className="text-[11px] font-mono text-slate-500">1 − 1/R₀ target</div>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-xs mb-1.5">
              <span className="text-slate-700 font-medium">Current U.S. Immunity</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {currentImmunityPct.toFixed(1)}%
              </span>
            </div>
            <div className="relative h-3 bg-slate-100 rounded-sm overflow-visible border border-slate-200">
              <div
                className="absolute inset-y-0 left-0 bg-sky-600 transition-all duration-150"
                style={{ width: `${Math.min(100, vaccinatedPct)}%` }}
                title={`Vaccinated: ${vaccinatedPct.toFixed(1)}%`}
              />
              <div
                className="absolute inset-y-0 bg-emerald-500 transition-all duration-150"
                style={{
                  left: `${Math.min(100, vaccinatedPct)}%`,
                  width: `${Math.min(100 - Math.min(100, vaccinatedPct), recoveredPct)}%`,
                }}
                title={`Recovered: ${recoveredPct.toFixed(1)}%`}
              />
              {hitPct > 0 && hitPct <= 100 && (
                <div
                  className="absolute -top-1 -bottom-1 w-0.5 bg-slate-900 z-10"
                  style={{ left: `${hitPct}%` }}
                  title={`Herd Immunity Threshold: ${hitPct.toFixed(1)}%`}
                />
              )}
            </div>
            <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500 font-mono tabular-nums">
              <span>◆ {vaccinatedPct.toFixed(1)}% vacc</span>
              <span>● {recoveredPct.toFixed(1)}% recov</span>
              <span>| {hitPct.toFixed(0)}% target</span>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-slate-600 border-t border-slate-100 pt-3">
          {currentImmunityPct >= hitPct && hitPct > 0
            ? 'Combined vaccinated and recovered immunity exceeds the theoretical herd threshold. New introductions will typically self-extinguish.'
            : effectiveRt < 1
              ? 'Current distancing and quarantine keep effective reproduction below 1.0, shrinking active cases even before full herd immunity.'
              : 'Susceptible density remains above threshold. Without stronger countermeasures, each case generates more than one secondary infection.'}
        </p>
      </section>
    </div>
  );
};
