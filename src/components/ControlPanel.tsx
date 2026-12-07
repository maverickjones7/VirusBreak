import React from 'react';
import { PATHOGEN_PRESETS, getPresetById } from '../simulation/presets';
import {
  InterventionParameters,
  PresetId,
  SimulationParams,
  ViralParameters,
} from '../simulation/types';

interface ControlPanelProps {
  presetId: PresetId;
  params: SimulationParams;
  onSelectPreset: (id: Exclude<PresetId, 'custom'>) => void;
  onChangeViral: (key: keyof ViralParameters, value: number) => void;
  onChangeIntervention: (key: keyof InterventionParameters, value: number) => void;
  onResetInterventions: () => void;
}

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
  formatValue?: (val: number) => string;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  hint,
  formatValue,
  onChange,
}) => {
  const display = formatValue ? formatValue(value) : String(value);

  return (
    <div className="py-2.5 border-b border-slate-100 last:border-b-0">
      <div className="flex items-baseline justify-between gap-2 mb-1.5">
        <label htmlFor={id} className="text-[13px] font-medium text-slate-800">
          {label}
        </label>
        <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 shrink-0">
          {display}
          {unit ? <span className="text-slate-500 font-normal ml-0.5">{unit}</span> : null}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full lab-slider"
      />
      <p className="mt-1 text-[11px] leading-snug text-slate-500">{hint}</p>
    </div>
  );
};

export const ControlPanel: React.FC<ControlPanelProps> = ({
  presetId,
  params,
  onSelectPreset,
  onChangeViral,
  onChangeIntervention,
  onResetInterventions,
}) => {
  const activePreset = presetId !== 'custom' ? getPresetById(presetId) : undefined;

  return (
    <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4">
      {/* Pathogen Presets */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">Pathogen Profile</h2>
          <span className="text-xs text-slate-500 font-mono">
            {presetId === 'custom' ? 'Custom parameters' : activePreset?.shortName}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Pathogen presets">
          {PATHOGEN_PRESETS.map((preset) => {
            const selected = presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`px-3 py-2 text-left text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  selected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {preset.shortName}
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          {activePreset
            ? activePreset.summary
            : 'Custom pathogen active. Drag any slider below to explore hypothetical transmission and lethality dynamics.'}
        </p>
      </section>

      {/* Viral Characteristics */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <h2 className="text-sm font-semibold text-slate-900">Viral Properties</h2>
          <span className="text-[11px] font-mono text-slate-500">Pathogen traits</span>
        </div>

        <SliderRow
          id="slider-r0"
          label="Virulence (Base R₀)"
          value={params.r0}
          min={0.5}
          max={16.0}
          step={0.5}
          unit="R₀"
          formatValue={(v) => v.toFixed(1)}
          hint="Average secondary infections from one case in a fully susceptible population."
          onChange={(v) => onChangeViral('r0', v)}
        />

        <SliderRow
          id="slider-lethality"
          label="Lethality (Fatality Rate)"
          value={params.lethality}
          min={0}
          max={80}
          step={0.5}
          unit="%"
          formatValue={(v) => v.toFixed(1)}
          hint="Percentage of infected cases resulting in death rather than recovery."
          onChange={(v) => onChangeViral('lethality', v)}
        />

        <SliderRow
          id="slider-incubation"
          label="Incubation Period"
          value={params.incubationDays}
          min={0}
          max={21}
          step={1}
          unit="days"
          hint="Days spent infected before visible symptoms trigger quarantine."
          onChange={(v) => onChangeViral('incubationDays', v)}
        />

        <SliderRow
          id="slider-symptomatic"
          label="Symptomatic Period"
          value={params.symptomaticDays}
          min={1}
          max={28}
          step={1}
          unit="days"
          hint="Duration of active illness prior to recovery or fatality."
          onChange={(v) => onChangeViral('symptomaticDays', v)}
        />

        <SliderRow
          id="slider-presymptomatic"
          label="Pre-Symptomatic Spread"
          value={params.preSymptomaticSpread}
          min={0}
          max={100}
          step={5}
          unit="%"
          hint="Relative infectiousness during incubation (0% for Ebola, ~45% for COVID-19)."
          onChange={(v) => onChangeViral('preSymptomaticSpread', v)}
        />
      </section>

      {/* Public Health Countermeasures */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <h2 className="text-sm font-semibold text-slate-900">Countermeasures</h2>
          <div className="flex items-center gap-3">
            {activePreset && (
              <button
                type="button"
                onClick={() =>
                  onChangeIntervention('vaccinationRate', activePreset.usVaccinationPct)
                }
                className="text-xs font-medium text-sky-700 hover:text-sky-900 hover:underline cursor-pointer whitespace-nowrap"
                title={activePreset.usDataNote}
              >
                Use U.S. rate ({activePreset.usVaccinationPct}%)
              </button>
            )}
            <button
              type="button"
              onClick={onResetInterventions}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline cursor-pointer whitespace-nowrap"
            >
              Clear all
            </button>
          </div>
        </div>

        <SliderRow
          id="slider-vaccination"
          label="Vaccination Coverage"
          value={params.vaccinationRate}
          min={0}
          max={100}
          step={1}
          unit="%"
          hint={
            activePreset
              ? activePreset.usDataNote
              : 'Share of U.S. population immunized, blocking transmission chains.'
          }
          onChange={(v) => onChangeIntervention('vaccinationRate', v)}
        />

        <SliderRow
          id="slider-quarantine"
          label="Quarantine Compliance"
          value={params.quarantineRate}
          min={0}
          max={100}
          step={5}
          unit="%"
          hint="Probability symptomatic cases isolate and cease spreading to neighbors."
          onChange={(v) => onChangeIntervention('quarantineRate', v)}
        />

        <SliderRow
          id="slider-distancing"
          label="Social Distancing"
          value={params.socialDistancing}
          min={0}
          max={95}
          step={5}
          unit="%"
          hint="Reduction in daily interpersonal contact frequency across the grid."
          onChange={(v) => onChangeIntervention('socialDistancing', v)}
        />

        <SliderRow
          id="slider-travel"
          label="Long-Range Travel"
          value={params.travelRate}
          min={0}
          max={25}
          step={1}
          unit="%"
          hint="Chance a transmission jumps across the country rather than staying local."
          onChange={(v) => onChangeIntervention('travelRate', v)}
        />
      </section>
    </aside>
  );
};
