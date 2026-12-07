import React from 'react';
import { computeHerdImmunityThreshold } from '../simulation/engine';
import { PATHOGEN_PRESETS } from '../simulation/presets';
import { PresetId } from '../simulation/types';

interface PathogenReferenceProps {
  activePresetId: PresetId;
  onSelectPreset: (id: Exclude<PresetId, 'custom'>) => void;
}

export const PathogenReference: React.FC<PathogenReferenceProps> = ({
  activePresetId,
  onSelectPreset,
}) => {
  return (
    <div className="flex flex-col gap-8 mt-8">
      {/* Disease Profiles Comparison Table */}
      <section
        id="pathogens"
        className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 scroll-mt-20"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              U.S. Disease Reference Profiles
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Calibrated with CDC epidemiological figures and U.S. immunization benchmarks. Click any
              row to load into the simulator.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">CDC baseline data</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Pathogen</th>
                <th className="py-2.5 px-3 font-mono">Base R₀</th>
                <th className="py-2.5 px-3 font-mono">U.S. CFR</th>
                <th className="py-2.5 px-3 font-mono">Incubation</th>
                <th className="py-2.5 px-3 font-mono">Symptomatic</th>
                <th className="py-2.5 px-3 font-mono">Pre-Symp.</th>
                <th className="py-2.5 px-3 font-mono">Herd Target</th>
                <th className="py-2.5 px-3 font-mono">U.S. Vax Rate</th>
                <th className="py-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PATHOGEN_PRESETS.map((p) => {
                const hit = computeHerdImmunityThreshold(p.params.r0);
                const isSelected = activePresetId === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => {
                      onSelectPreset(p.id);
                      document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.pathogenFamily}</div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-900 font-medium">
                      {p.params.r0.toFixed(1)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                      {p.params.lethality.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                      {p.params.incubationDays} d
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                      {p.params.symptomaticDays} d
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-700">
                      {p.params.preSymptomaticSpread}%
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-900 font-medium">
                      {hit.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-sky-700 font-medium">
                      {p.usVaccinationPct}%
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPreset(p.id);
                          document
                            .getElementById('simulator')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isSelected ? 'Active' : 'Load Preset'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Epidemiological Concepts */}
      <section
        id="concepts"
        className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-8 scroll-mt-20"
      >
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-2">
            01. Silent Incubation vs. Quarantine
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Symptom-based quarantine only isolates cases once illness becomes visible. Pathogens
            with high pre-symptomatic transmission like SARS-CoV-2 spread quietly during incubation,
            whereas Ebola only transmits after symptoms emerge, making isolation far more decisive.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-2">
            02. Flattening the Epidemic Curve
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Increasing social distancing reduces daily contact frequency across all 50 states plus
            D.C., including Alaska and Hawaii. Lowering peak concurrent infections keeps acute
            hospitalizations within national capacity over a longer timeframe.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-2">
            03. U.S. Herd Immunity Margins
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Immune citizens act as physical firebreaks across the grid. Measles (R₀ = 15) requires
            ~93.3% immunity to prevent chain reactions—explaining why recent U.S. kindergarten MMR
            dips near 92.5% leave communities vulnerable to outbreaks.
          </p>
        </div>
      </section>
    </div>
  );
};
