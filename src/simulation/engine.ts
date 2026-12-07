import {
  CellState,
  DaySnapshot,
  GRID_COLS,
  GRID_ROWS,
  PopulationCounts,
  SimulationParams,
  TOTAL_GRID_CELLS,
  TOTAL_LAND_CELLS,
  TOTAL_POPULATION,
} from './types';
import { US_MAP_DATA } from './usStates';

export interface SimulationState {
  day: number;
  cells: Uint8Array;
  timers: Uint8Array;
  counts: PopulationCounts;
  history: DaySnapshot[];
  peakActive: number;
  peakDay: number;
}

export interface StateLiveStats {
  index: number;
  fips: string;
  abbr: string;
  name: string;
  population: number;
  cellCount: number;
  peoplePerCell: number;
  susceptible: number;
  activeInfected: number;
  recovered: number;
  vaccinated: number;
  deceased: number;
  cumulativeCases: number;
}

function samplePoisson(lambda: number): number {
  if (lambda <= 0) return 0;
  if (lambda < 30) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= Math.random();
    } while (p > L);
    return k - 1;
  }
  const u1 = Math.random() || 1e-9;
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
}

function jitterDuration(baseDays: number): number {
  if (baseDays <= 0) return 0;
  if (baseDays <= 2) return baseDays;
  const delta = Math.random() < 0.25 ? -1 : Math.random() < 0.25 ? 1 : 0;
  return Math.max(1, baseDays + delta);
}

export function computeHerdImmunityThreshold(r0: number): number {
  if (r0 <= 1) return 0;
  return (1 - 1 / r0) * 100;
}

export function computeEffectiveRt(
  params: SimulationParams,
  counts: PopulationCounts
): number {
  const susceptibleFraction = counts.susceptible / TOTAL_POPULATION;
  const distancingFactor = 1 - params.socialDistancing / 100;
  const preFactor = params.preSymptomaticSpread / 100;
  const quarantineFactor = 1 - params.quarantineRate / 100;

  const unmitigatedDuration =
    params.incubationDays * preFactor + params.symptomaticDays;
  if (unmitigatedDuration <= 0) return 0;

  const mitigatedDuration =
    params.incubationDays * preFactor + params.symptomaticDays * quarantineFactor;

  const interventionRatio = mitigatedDuration / unmitigatedDuration;
  return Math.max(
    0,
    params.r0 * susceptibleFraction * distancingFactor * interventionRatio
  );
}

export function countCells(cells: Uint8Array): PopulationCounts {
  const { landCellIndices, cellPopWeight } = US_MAP_DATA;
  let susceptible = 0;
  let incubating = 0;
  let symptomatic = 0;
  let quarantined = 0;
  let recovered = 0;
  let vaccinated = 0;
  let deceased = 0;
  let activeCells = 0;

  for (let i = 0; i < landCellIndices.length; i++) {
    const idx = landCellIndices[i];
    const pop = cellPopWeight[idx];
    switch (cells[idx]) {
      case CellState.Susceptible:
        susceptible += pop;
        break;
      case CellState.Incubating:
        incubating += pop;
        activeCells++;
        break;
      case CellState.Symptomatic:
        symptomatic += pop;
        activeCells++;
        break;
      case CellState.Quarantined:
        quarantined += pop;
        activeCells++;
        break;
      case CellState.Recovered:
        recovered += pop;
        break;
      case CellState.Vaccinated:
        vaccinated += pop;
        break;
      case CellState.Deceased:
        deceased += pop;
        break;
    }
  }

  const activeInfected = incubating + symptomatic + quarantined;
  const immuneTotal = recovered + vaccinated;
  const cumulativeCases = activeInfected + recovered + deceased;

  return {
    susceptible,
    incubating,
    symptomatic,
    quarantined,
    recovered,
    vaccinated,
    deceased,
    activeInfected,
    immuneTotal,
    cumulativeCases,
    activeCells,
  };
}

function infectCell(
  cells: Uint8Array,
  timers: Uint8Array,
  idx: number,
  params: SimulationParams
): boolean {
  if (cells[idx] !== CellState.Susceptible) return false;
  if (params.incubationDays > 0) {
    cells[idx] = CellState.Incubating;
    timers[idx] = jitterDuration(params.incubationDays);
  } else {
    const quarantined = Math.random() * 100 < params.quarantineRate;
    cells[idx] = quarantined ? CellState.Quarantined : CellState.Symptomatic;
    timers[idx] = jitterDuration(params.symptomaticDays);
  }
  return true;
}

export function seedOutbreakClusters(
  state: SimulationState,
  params: SimulationParams,
  clusterCount = 4
): number {
  const { landCellIndices } = US_MAP_DATA;
  let seeded = 0;
  let attempts = 0;
  while (seeded < clusterCount && attempts < TOTAL_LAND_CELLS) {
    attempts++;
    const idx = landCellIndices[Math.floor(Math.random() * TOTAL_LAND_CELLS)];
    if (infectCell(state.cells, state.timers, idx, params)) {
      seeded++;
    }
  }
  state.counts = countCells(state.cells);
  if (state.history.length > 0) {
    const last = state.history[state.history.length - 1];
    last.counts = { ...state.counts };
    last.effectiveRt = computeEffectiveRt(params, state.counts);
  }
  if (state.counts.activeInfected > state.peakActive) {
    state.peakActive = state.counts.activeInfected;
    state.peakDay = state.day;
  }
  return seeded;
}

export function seedStateOutbreak(
  state: SimulationState,
  stateIdx: number,
  params: SimulationParams
): boolean {
  const st = US_MAP_DATA.states[stateIdx];
  if (!st || st.cellIndices.length === 0) return false;
  const candidates = st.cellIndices.filter(
    (idx) => state.cells[idx] === CellState.Susceptible
  );
  if (candidates.length === 0) return false;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const ok = infectCell(state.cells, state.timers, chosen, params);
  if (ok) {
    state.counts = countCells(state.cells);
    if (state.counts.activeInfected > state.peakActive) {
      state.peakActive = state.counts.activeInfected;
      state.peakDay = state.day;
    }
    if (state.history.length > 0) {
      const last = state.history[state.history.length - 1];
      last.counts = { ...state.counts };
      last.effectiveRt = computeEffectiveRt(params, state.counts);
    }
  }
  return ok;
}

export function vaccinateStateCells(
  state: SimulationState,
  stateIdx: number,
  params: SimulationParams
): number {
  const st = US_MAP_DATA.states[stateIdx];
  if (!st) return 0;
  let changed = 0;
  for (const idx of st.cellIndices) {
    if (state.cells[idx] === CellState.Susceptible) {
      state.cells[idx] = CellState.Vaccinated;
      state.timers[idx] = 0;
      changed++;
    }
  }
  if (changed > 0) {
    state.counts = countCells(state.cells);
    if (state.history.length > 0) {
      const last = state.history[state.history.length - 1];
      last.counts = { ...state.counts };
      last.effectiveRt = computeEffectiveRt(params, state.counts);
    }
  }
  return changed;
}

export function createInitialSimulation(
  params: SimulationParams,
  initialSeeds = 4
): SimulationState {
  const cells = new Uint8Array(TOTAL_GRID_CELLS);
  cells.fill(CellState.Outside);
  const timers = new Uint8Array(TOTAL_GRID_CELLS);

  const { landCellIndices } = US_MAP_DATA;
  for (let i = 0; i < landCellIndices.length; i++) {
    cells[landCellIndices[i]] = CellState.Susceptible;
  }

  // Apply initial vaccination randomly across U.S. land squares
  const vaccCount = Math.round((params.vaccinationRate / 100) * TOTAL_LAND_CELLS);
  if (vaccCount > 0) {
    const shuffled = new Uint16Array(landCellIndices);
    for (let i = 0; i < vaccCount; i++) {
      const j = i + Math.floor(Math.random() * (TOTAL_LAND_CELLS - i));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
      cells[shuffled[i]] = CellState.Vaccinated;
    }
  }

  const state: SimulationState = {
    day: 0,
    cells,
    timers,
    counts: countCells(cells),
    history: [],
    peakActive: 0,
    peakDay: 0,
  };

  seedOutbreakClusters(state, params, initialSeeds);

  state.counts = countCells(state.cells);
  state.peakActive = state.counts.activeInfected;
  state.peakDay = 0;
  state.history = [
    {
      day: 0,
      counts: { ...state.counts },
      newCases: state.counts.activeInfected,
      newDeaths: 0,
      effectiveRt: computeEffectiveRt(params, state.counts),
    },
  ];

  return state;
}

export function applyVaccinationTarget(
  state: SimulationState,
  targetPct: number,
  params: SimulationParams
): void {
  const { landCellIndices } = US_MAP_DATA;
  const targetCells = Math.round((targetPct / 100) * TOTAL_LAND_CELLS);

  let currentVaccCells = 0;
  for (let i = 0; i < landCellIndices.length; i++) {
    if (state.cells[landCellIndices[i]] === CellState.Vaccinated) {
      currentVaccCells++;
    }
  }

  const delta = targetCells - currentVaccCells;
  if (delta === 0) return;

  if (delta > 0) {
    const susceptibleIndices: number[] = [];
    for (let i = 0; i < landCellIndices.length; i++) {
      const idx = landCellIndices[i];
      if (state.cells[idx] === CellState.Susceptible) {
        susceptibleIndices.push(idx);
      }
    }
    const toVaccinate = Math.min(delta, susceptibleIndices.length);
    for (let i = 0; i < toVaccinate; i++) {
      const j = i + Math.floor(Math.random() * (susceptibleIndices.length - i));
      const tmp = susceptibleIndices[i];
      susceptibleIndices[i] = susceptibleIndices[j];
      susceptibleIndices[j] = tmp;
      state.cells[susceptibleIndices[i]] = CellState.Vaccinated;
      state.timers[susceptibleIndices[i]] = 0;
    }
  } else {
    const vaccinatedIndices: number[] = [];
    for (let i = 0; i < landCellIndices.length; i++) {
      const idx = landCellIndices[i];
      if (state.cells[idx] === CellState.Vaccinated) {
        vaccinatedIndices.push(idx);
      }
    }
    const toUnvaccinate = Math.min(-delta, vaccinatedIndices.length);
    for (let i = 0; i < toUnvaccinate; i++) {
      const j = i + Math.floor(Math.random() * (vaccinatedIndices.length - i));
      const tmp = vaccinatedIndices[i];
      vaccinatedIndices[i] = vaccinatedIndices[j];
      vaccinatedIndices[j] = tmp;
      state.cells[vaccinatedIndices[i]] = CellState.Susceptible;
    }
  }

  state.counts = countCells(state.cells);
  if (state.history.length > 0) {
    const last = state.history[state.history.length - 1];
    last.counts = { ...state.counts };
    last.effectiveRt = computeEffectiveRt(params, state.counts);
  }
}

export function paintGridBrush(
  state: SimulationState,
  col: number,
  row: number,
  tool: 'infect' | 'vaccinate',
  params: SimulationParams,
  radius = 1
): boolean {
  let changed = false;
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) continue;
      const idx = r * GRID_COLS + c;
      if (state.cells[idx] === CellState.Outside) continue;

      if (tool === 'infect') {
        if (dr === 0 && dc === 0) {
          if (infectCell(state.cells, state.timers, idx, params)) changed = true;
        }
      } else if (tool === 'vaccinate') {
        if (state.cells[idx] === CellState.Susceptible) {
          state.cells[idx] = CellState.Vaccinated;
          state.timers[idx] = 0;
          changed = true;
        }
      }
    }
  }

  if (changed) {
    state.counts = countCells(state.cells);
    if (state.counts.activeInfected > state.peakActive) {
      state.peakActive = state.counts.activeInfected;
      state.peakDay = state.day;
    }
    if (state.history.length > 0) {
      const last = state.history[state.history.length - 1];
      last.counts = { ...state.counts };
      last.effectiveRt = computeEffectiveRt(params, state.counts);
    }
  }
  return changed;
}

export function stepSimulationDay(
  state: SimulationState,
  params: SimulationParams
): void {
  const { cells, timers } = state;
  const { landCellIndices, cellPopWeight } = US_MAP_DATA;
  const preFactor = params.preSymptomaticSpread / 100;
  const distancingFactor = 1 - params.socialDistancing / 100;
  const travelProb = params.travelRate / 100;

  const effectiveDuration = Math.max(
    1,
    params.incubationDays * preFactor + params.symptomaticDays
  );
  const baseDailyRate = (params.r0 / effectiveDuration) * distancingFactor;

  const newlyInfected: number[] = [];
  const newlyInfectedSet = new Uint8Array(TOTAL_GRID_CELLS);

  let newCasesPop = 0;
  let newDeathsPop = 0;

  const localRadius = params.r0 >= 8 ? 3 : 2;
  const span = localRadius * 2 + 1;

  for (let i = 0; i < landCellIndices.length; i++) {
    const idx = landCellIndices[i];
    const cell = cells[idx];

    if (cell === CellState.Incubating || cell === CellState.Symptomatic) {
      const infectivity = cell === CellState.Incubating ? preFactor : 1.0;
      const lambda = baseDailyRate * infectivity;
      const attempts = samplePoisson(lambda);

      if (attempts > 0) {
        const row = Math.floor(idx / GRID_COLS);
        const col = idx - row * GRID_COLS;

        for (let a = 0; a < attempts; a++) {
          let targetIdx = -1;
          if (Math.random() < travelProb) {
            targetIdx = landCellIndices[Math.floor(Math.random() * TOTAL_LAND_CELLS)];
          } else {
            const dc = Math.floor(Math.random() * span) - localRadius;
            const dr = Math.floor(Math.random() * span) - localRadius;
            if (dc === 0 && dr === 0) continue;
            const nc = col + dc;
            const nr = row + dr;
            if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS) {
              targetIdx = nr * GRID_COLS + nc;
            }
          }

          if (
            targetIdx >= 0 &&
            cells[targetIdx] === CellState.Susceptible &&
            newlyInfectedSet[targetIdx] === 0
          ) {
            newlyInfectedSet[targetIdx] = 1;
            newlyInfected.push(targetIdx);
            newCasesPop += cellPopWeight[targetIdx];
          }
        }
      }
    }

    if (
      cell === CellState.Incubating ||
      cell === CellState.Symptomatic ||
      cell === CellState.Quarantined
    ) {
      if (timers[idx] > 1) {
        timers[idx]--;
      } else {
        if (cell === CellState.Incubating) {
          const entersQuarantine = Math.random() * 100 < params.quarantineRate;
          cells[idx] = entersQuarantine
            ? CellState.Quarantined
            : CellState.Symptomatic;
          timers[idx] = jitterDuration(params.symptomaticDays);
        } else {
          if (Math.random() * 100 < params.lethality) {
            cells[idx] = CellState.Deceased;
            newDeathsPop += cellPopWeight[idx];
          } else {
            cells[idx] = CellState.Recovered;
          }
          timers[idx] = 0;
        }
      }
    }
  }

  for (let i = 0; i < newlyInfected.length; i++) {
    infectCell(cells, timers, newlyInfected[i], params);
  }

  state.day += 1;
  state.counts = countCells(cells);

  if (state.counts.activeInfected > state.peakActive) {
    state.peakActive = state.counts.activeInfected;
    state.peakDay = state.day;
  }

  state.history.push({
    day: state.day,
    counts: { ...state.counts },
    newCases: newCasesPop,
    newDeaths: newDeathsPop,
    effectiveRt: computeEffectiveRt(params, state.counts),
  });
}

export function computeStateBreakdown(state: SimulationState): StateLiveStats[] {
  const { states, cellPopWeight } = US_MAP_DATA;
  const { cells } = state;

  return states.map((st) => {
    let susceptible = 0;
    let activeInfected = 0;
    let recovered = 0;
    let vaccinated = 0;
    let deceased = 0;

    for (let i = 0; i < st.cellIndices.length; i++) {
      const idx = st.cellIndices[i];
      const pop = cellPopWeight[idx];
      switch (cells[idx]) {
        case CellState.Susceptible:
          susceptible += pop;
          break;
        case CellState.Incubating:
        case CellState.Symptomatic:
        case CellState.Quarantined:
          activeInfected += pop;
          break;
        case CellState.Recovered:
          recovered += pop;
          break;
        case CellState.Vaccinated:
          vaccinated += pop;
          break;
        case CellState.Deceased:
          deceased += pop;
          break;
      }
    }

    return {
      index: st.index,
      fips: st.fips,
      abbr: st.abbr,
      name: st.name,
      population: st.population,
      cellCount: st.cellCount,
      peoplePerCell: st.peoplePerCell,
      susceptible,
      activeInfected,
      recovered,
      vaccinated,
      deceased,
      cumulativeCases: activeInfected + recovered + deceased,
    };
  });
}
