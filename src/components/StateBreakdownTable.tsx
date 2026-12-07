import React, { useMemo, useState } from 'react';
import { Biohazard, Search, Shield } from 'lucide-react';
import { computeStateBreakdown, SimulationState } from '../simulation/engine';

interface StateBreakdownTableProps {
  simState: SimulationState;
  renderTick: number;
  highlightedStateIdx: number | null;
  onHoverState: (stateIdx: number | null) => void;
  onSeedState: (stateIdx: number) => void;
  onVaccinateState: (stateIdx: number) => void;
}

type SortKey =
  | 'name'
  | 'population'
  | 'cellCount'
  | 'peoplePerCell'
  | 'activeInfected'
  | 'vaccinated'
  | 'deceased';

export const StateBreakdownTable: React.FC<StateBreakdownTableProps> = ({
  simState,
  renderTick,
  highlightedStateIdx,
  onHoverState,
  onSeedState,
  onVaccinateState,
}) => {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('population');
  const [sortAsc, setSortAsc] = useState(false);

  const rows = useMemo(() => {
    void renderTick;
    return computeStateBreakdown(simState);
  }, [simState, renderTick]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (r) =>
            r.name.toLowerCase().includes(q) || r.abbr.toLowerCase().includes(q)
        )
      : [...rows];

    list.sort((a, b) => {
      if (sortKey === 'name') {
        return sortAsc
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name);
      }
      const diff = a[sortKey] - b[sortKey];
      return sortAsc ? diff : -diff;
    });
    return list;
  }, [rows, query, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  };

  const sortIndicator = (key: SortKey) => {
    if (sortKey !== key) return '';
    return sortAsc ? ' ↑' : ' ↓';
  };

  return (
    <section
      id="state-breakdown"
      className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 mt-8 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            U.S. State Population &amp; Square Density
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Each state is divided into geographic map squares, so every state has its own
            residents-per-square weight. Hover a row to highlight that state on the map.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter state (e.g. Alaska, HI, TX)"
            aria-label="Filter states"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-sky-600"
          />
        </div>
      </div>

      <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-200 rounded-md">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10 text-xs font-medium text-slate-600">
            <tr>
              <th className="py-2.5 pl-3 pr-2">
                <button
                  type="button"
                  onClick={() => handleSort('name')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  State{sortIndicator('name')}
                </button>
              </th>
              <th className="py-2.5 px-2.5 font-mono text-right">
                <button
                  type="button"
                  onClick={() => handleSort('population')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  2024 Pop.{sortIndicator('population')}
                </button>
              </th>
              <th className="py-2.5 px-2.5 font-mono text-right">
                <button
                  type="button"
                  onClick={() => handleSort('cellCount')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  Map Squares{sortIndicator('cellCount')}
                </button>
              </th>
              <th className="py-2.5 px-2.5 font-mono text-right">
                <button
                  type="button"
                  onClick={() => handleSort('peoplePerCell')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  People / Sq{sortIndicator('peoplePerCell')}
                </button>
              </th>
              <th className="py-2.5 px-2.5 font-mono text-right">
                <button
                  type="button"
                  onClick={() => handleSort('activeInfected')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  Active Cases{sortIndicator('activeInfected')}
                </button>
              </th>
              <th className="py-2.5 px-2.5 font-mono text-right">
                <button
                  type="button"
                  onClick={() => handleSort('vaccinated')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  Vaccinated{sortIndicator('vaccinated')}
                </button>
              </th>
              <th className="py-2.5 px-2.5 font-mono text-right">
                <button
                  type="button"
                  onClick={() => handleSort('deceased')}
                  className="hover:text-slate-900 cursor-pointer whitespace-nowrap font-medium"
                >
                  Deceased{sortIndicator('deceased')}
                </button>
              </th>
              <th className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">State Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAndSorted.map((st) => {
              const isHighlighted = highlightedStateIdx === st.index;
              const vaccPct = ((st.vaccinated / st.population) * 100).toFixed(0);
              return (
                <tr
                  key={st.fips}
                  onMouseEnter={() => onHoverState(st.index)}
                  onMouseLeave={() => onHoverState(null)}
                  className={`transition-colors ${
                    isHighlighted ? 'bg-sky-50' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-2 pl-3 pr-2 font-medium text-slate-900 whitespace-nowrap">
                    {st.name}{' '}
                    <span className="font-mono text-xs text-slate-400">{st.abbr}</span>
                  </td>
                  <td className="py-2 px-2.5 font-mono tabular-nums text-right text-slate-700">
                    {st.population.toLocaleString()}
                  </td>
                  <td className="py-2 px-2.5 font-mono tabular-nums text-right text-slate-600">
                    {st.cellCount}
                  </td>
                  <td className="py-2 px-2.5 font-mono tabular-nums text-right font-semibold text-sky-800">
                    {st.peoplePerCell.toLocaleString()}
                  </td>
                  <td className="py-2 px-2.5 font-mono tabular-nums text-right text-red-700 font-medium">
                    {st.activeInfected > 0 ? st.activeInfected.toLocaleString() : '0'}
                  </td>
                  <td className="py-2 px-2.5 font-mono tabular-nums text-right text-sky-700">
                    {vaccPct}%
                  </td>
                  <td className="py-2 px-2.5 font-mono tabular-nums text-right text-slate-800">
                    {st.deceased > 0 ? st.deceased.toLocaleString() : '0'}
                  </td>
                  <td className="py-2 pl-2 pr-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSeedState(st.index)}
                        title={`Seed infection in ${st.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-sm transition-colors cursor-pointer"
                      >
                        <Biohazard className="w-3 h-3" />
                        Seed
                      </button>
                      <button
                        type="button"
                        onClick={() => onVaccinateState(st.index)}
                        title={`Vaccinate uninfected squares in ${st.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-sm transition-colors cursor-pointer"
                      >
                        <Shield className="w-3 h-3" />
                        Vaccinate
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredAndSorted.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-xs text-slate-500">
                  No states match "{query}".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
