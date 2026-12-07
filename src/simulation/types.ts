import { GRID_COLS, GRID_ROWS, TOTAL_GRID_CELLS, US_MAP_DATA } from './usStates';

export { GRID_COLS, GRID_ROWS, TOTAL_GRID_CELLS };
export const TOTAL_LAND_CELLS = US_MAP_DATA.totalLandCells;
export const TOTAL_POPULATION = US_MAP_DATA.totalUSPopulation;

export enum CellState {
  Susceptible = 0,
  Incubating = 1,
  Symptomatic = 2,
  Quarantined = 3,
  Recovered = 4,
  Vaccinated = 5,
  Deceased = 6,
  Outside = 255,
}

export type PresetId = 'coronavirus' | 'influenza' | 'measles' | 'ebola' | 'custom';

export interface ViralParameters {
  /** Target basic reproduction number R0 (0.5 - 16.0) */
  r0: number;
  /** Case fatality rate percentage (0 - 80%) */
  lethality: number;
  /** Incubation duration in days (0 - 21) */
  incubationDays: number;
  /** Symptomatic illness duration in days (1 - 28) */
  symptomaticDays: number;
  /** Relative infectiousness during incubation (0 - 100%) */
  preSymptomaticSpread: number;
}

export interface InterventionParameters {
  /** Target population vaccination coverage percentage (0 - 100%) */
  vaccinationRate: number;
  /** Probability a symptomatic individual enters strict isolation (0 - 100%) */
  quarantineRate: number;
  /** Reduction in daily interpersonal contacts (0 - 95%) */
  socialDistancing: number;
  /** Probability of long-range travel contact across the map (0 - 25%) */
  travelRate: number;
}

export interface SimulationParams extends ViralParameters, InterventionParameters {}

export interface PathogenPreset {
  id: Exclude<PresetId, 'custom'>;
  name: string;
  shortName: string;
  pathogenFamily: string;
  summary: string;
  containmentNote: string;
  usVaccinationPct: number;
  usDataNote: string;
  params: ViralParameters;
}

/** Counts are in actual U.S. residents, weighted by each state's people-per-square */
export interface PopulationCounts {
  susceptible: number;
  incubating: number;
  symptomatic: number;
  quarantined: number;
  recovered: number;
  vaccinated: number;
  deceased: number;
  activeInfected: number;
  immuneTotal: number;
  cumulativeCases: number;
  activeCells: number;
}

export interface DaySnapshot {
  day: number;
  counts: PopulationCounts;
  newCases: number;
  newDeaths: number;
  effectiveRt: number;
}

export type CanvasTool = 'infect' | 'vaccinate' | 'inspect';
export type MapViewMode = 'status' | 'density';

export interface CellMeta {
  key: CellState;
  label: string;
  shortLabel: string;
  glyph: string;
  color: string;
  badgeClass: string;
  description: string;
}

export const CELL_META: Record<Exclude<CellState, CellState.Outside>, CellMeta> = {
  [CellState.Susceptible]: {
    key: CellState.Susceptible,
    label: 'Uninfected',
    shortLabel: 'Susceptible',
    glyph: '□',
    color: '#CBD5E1',
    badgeClass: 'text-slate-600',
    description: 'Healthy residents with no immunity to the pathogen.',
  },
  [CellState.Incubating]: {
    key: CellState.Incubating,
    label: 'Incubating',
    shortLabel: 'Incubating',
    glyph: '◐',
    color: '#F59E0B',
    badgeClass: 'text-amber-600',
    description: 'Infected without symptoms; may transmit silently before detection.',
  },
  [CellState.Symptomatic]: {
    key: CellState.Symptomatic,
    label: 'Infected',
    shortLabel: 'Symptomatic',
    glyph: '▲',
    color: '#EF4444',
    badgeClass: 'text-red-600',
    description: 'Actively symptomatic and transmitting to nearby contacts.',
  },
  [CellState.Quarantined]: {
    key: CellState.Quarantined,
    label: 'Quarantined',
    shortLabel: 'Quarantined',
    glyph: '■',
    color: '#7C3AED',
    badgeClass: 'text-violet-600',
    description: 'Symptomatic cluster isolated from the population; zero onward spread.',
  },
  [CellState.Recovered]: {
    key: CellState.Recovered,
    label: 'Recovered',
    shortLabel: 'Recovered',
    glyph: '●',
    color: '#10B981',
    badgeClass: 'text-emerald-600',
    description: 'Cleared the infection and acquired post-infection immunity.',
  },
  [CellState.Vaccinated]: {
    key: CellState.Vaccinated,
    label: 'Vaccinated',
    shortLabel: 'Vaccinated',
    glyph: '◆',
    color: '#0284C7',
    badgeClass: 'text-sky-600',
    description: 'Protected via immunization, blocking transmission chains.',
  },
  [CellState.Deceased]: {
    key: CellState.Deceased,
    label: 'Deceased',
    shortLabel: 'Deceased',
    glyph: '✕',
    color: '#1E293B',
    badgeClass: 'text-slate-900',
    description: 'Fatal outcome resulting from severe infection.',
  },
};
