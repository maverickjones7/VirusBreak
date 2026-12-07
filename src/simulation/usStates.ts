import * as topojson from 'topojson-client';
import usAtlas from 'us-atlas/states-albers-10m.json';

export const GRID_COLS = 160;
export const GRID_ROWS = 94;
export const TOTAL_GRID_CELLS = GRID_COLS * GRID_ROWS; // 15,040 bounding cells

// Albers USA bounding box covering contiguous 48 states, Alaska (incl. Aleutians), and Hawaii
const MAP_MIN_X = -62;
const MAP_MAX_X = 964;
const MAP_MIN_Y = 10;
const MAP_MAX_Y = 610;
const MAP_SPAN_X = MAP_MAX_X - MAP_MIN_X;
const MAP_SPAN_Y = MAP_MAX_Y - MAP_MIN_Y;

export interface StateCensusRecord {
  fips: string;
  abbr: string;
  name: string;
  /** U.S. Census Bureau Vintage 2024 population estimate */
  population: number;
}

export interface StateMapEntry extends StateCensusRecord {
  index: number;
  cellCount: number;
  peoplePerCell: number;
  centroidCol: number;
  centroidRow: number;
  cellIndices: number[];
}

// U.S. Census Bureau Vintage 2024 Population Estimates (July 1, 2024)
const STATE_CENSUS_DATA: StateCensusRecord[] = [
  { fips: '01', abbr: 'AL', name: 'Alabama', population: 5157699 },
  { fips: '02', abbr: 'AK', name: 'Alaska', population: 740133 },
  { fips: '04', abbr: 'AZ', name: 'Arizona', population: 7582384 },
  { fips: '05', abbr: 'AR', name: 'Arkansas', population: 3088354 },
  { fips: '06', abbr: 'CA', name: 'California', population: 39431263 },
  { fips: '08', abbr: 'CO', name: 'Colorado', population: 5957493 },
  { fips: '09', abbr: 'CT', name: 'Connecticut', population: 3675069 },
  { fips: '10', abbr: 'DE', name: 'Delaware', population: 1051917 },
  { fips: '11', abbr: 'DC', name: 'District of Columbia', population: 702250 },
  { fips: '12', abbr: 'FL', name: 'Florida', population: 23372215 },
  { fips: '13', abbr: 'GA', name: 'Georgia', population: 11180878 },
  { fips: '15', abbr: 'HI', name: 'Hawaii', population: 1446146 },
  { fips: '16', abbr: 'ID', name: 'Idaho', population: 2001619 },
  { fips: '17', abbr: 'IL', name: 'Illinois', population: 12710158 },
  { fips: '18', abbr: 'IN', name: 'Indiana', population: 6924275 },
  { fips: '19', abbr: 'IA', name: 'Iowa', population: 3241488 },
  { fips: '20', abbr: 'KS', name: 'Kansas', population: 2970606 },
  { fips: '21', abbr: 'KY', name: 'Kentucky', population: 4588372 },
  { fips: '22', abbr: 'LA', name: 'Louisiana', population: 4597740 },
  { fips: '23', abbr: 'ME', name: 'Maine', population: 1405012 },
  { fips: '24', abbr: 'MD', name: 'Maryland', population: 6263220 },
  { fips: '25', abbr: 'MA', name: 'Massachusetts', population: 7136171 },
  { fips: '26', abbr: 'MI', name: 'Michigan', population: 10140459 },
  { fips: '27', abbr: 'MN', name: 'Minnesota', population: 5793151 },
  { fips: '28', abbr: 'MS', name: 'Mississippi', population: 2943045 },
  { fips: '29', abbr: 'MO', name: 'Missouri', population: 6245466 },
  { fips: '30', abbr: 'MT', name: 'Montana', population: 1137233 },
  { fips: '31', abbr: 'NE', name: 'Nebraska', population: 2005465 },
  { fips: '32', abbr: 'NV', name: 'Nevada', population: 3267467 },
  { fips: '33', abbr: 'NH', name: 'New Hampshire', population: 1409032 },
  { fips: '34', abbr: 'NJ', name: 'New Jersey', population: 9500851 },
  { fips: '35', abbr: 'NM', name: 'New Mexico', population: 2130256 },
  { fips: '36', abbr: 'NY', name: 'New York', population: 19867248 },
  { fips: '37', abbr: 'NC', name: 'North Carolina', population: 11046024 },
  { fips: '38', abbr: 'ND', name: 'North Dakota', population: 796568 },
  { fips: '39', abbr: 'OH', name: 'Ohio', population: 11883304 },
  { fips: '40', abbr: 'OK', name: 'Oklahoma', population: 4095393 },
  { fips: '41', abbr: 'OR', name: 'Oregon', population: 4272371 },
  { fips: '42', abbr: 'PA', name: 'Pennsylvania', population: 13078751 },
  { fips: '44', abbr: 'RI', name: 'Rhode Island', population: 1112308 },
  { fips: '45', abbr: 'SC', name: 'South Carolina', population: 5478831 },
  { fips: '46', abbr: 'SD', name: 'South Dakota', population: 924669 },
  { fips: '47', abbr: 'TN', name: 'Tennessee', population: 7227750 },
  { fips: '48', abbr: 'TX', name: 'Texas', population: 31290831 },
  { fips: '49', abbr: 'UT', name: 'Utah', population: 3503613 },
  { fips: '50', abbr: 'VT', name: 'Vermont', population: 648493 },
  { fips: '51', abbr: 'VA', name: 'Virginia', population: 8811195 },
  { fips: '53', abbr: 'WA', name: 'Washington', population: 7958180 },
  { fips: '54', abbr: 'WV', name: 'West Virginia', population: 1769979 },
  { fips: '55', abbr: 'WI', name: 'Wisconsin', population: 5960975 },
  { fips: '56', abbr: 'WY', name: 'Wyoming', population: 587618 },
];

type Ring = number[][];
type PolygonCoords = Ring[];

function pointInRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(x: number, y: number, poly: PolygonCoords): boolean {
  if (!pointInRing(x, y, poly[0])) return false;
  for (let i = 1; i < poly.length; i++) {
    if (pointInRing(x, y, poly[i])) return false;
  }
  return true;
}

export interface NormalizedPolyline {
  points: Array<[number, number]>; // Normalized [0..1, 0..1]
}

export interface USMapGridData {
  states: StateMapEntry[];
  stateByFips: Map<string, StateMapEntry>;
  /** -1 for ocean/outside, 0..50 for index into `states` */
  cellToStateIdx: Int8Array;
  /** Exact population represented by each individual cell */
  cellPopWeight: Uint32Array;
  /** All grid indices that belong to U.S. land */
  landCellIndices: Uint16Array;
  totalLandCells: number;
  totalUSPopulation: number;
  minPeoplePerCell: number;
  maxPeoplePerCell: number;
  /** Normalized state border polylines [0..1] for crisp vector overlay */
  stateBorders: NormalizedPolyline[];
  /** Normalized outer coastline polylines [0..1] */
  nationBorders: NormalizedPolyline[];
}

function buildUSMapGrid(): USMapGridData {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const topology = usAtlas as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const statesGeo = topojson.feature(topology, topology.objects.states) as any;

  const censusByFips = new Map<string, StateCensusRecord>();
  STATE_CENSUS_DATA.forEach((s) => censusByFips.set(s.fips, s));

  interface FeatureBBox {
    stateIdx: number;
    polys: PolygonCoords[];
    bx0: number;
    by0: number;
    bx1: number;
    by1: number;
  }

  const states: StateMapEntry[] = STATE_CENSUS_DATA.map((rec, index) => ({
    ...rec,
    index,
    cellCount: 0,
    peoplePerCell: 0,
    centroidCol: 0,
    centroidRow: 0,
    cellIndices: [],
  }));

  const stateByFips = new Map<string, StateMapEntry>();
  states.forEach((s) => stateByFips.set(s.fips, s));

  const featureBoxes: FeatureBBox[] = [];

  for (const feature of statesGeo.features) {
    const fips = String(feature.id).padStart(2, '0');
    const st = stateByFips.get(fips);
    if (!st) continue;

    const polys: PolygonCoords[] =
      feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;

    let bx0 = Infinity;
    let by0 = Infinity;
    let bx1 = -Infinity;
    let by1 = -Infinity;

    for (const poly of polys) {
      for (const pt of poly[0]) {
        if (pt[0] < bx0) bx0 = pt[0];
        if (pt[0] > bx1) bx1 = pt[0];
        if (pt[1] < by0) by0 = pt[1];
        if (pt[1] > by1) by1 = pt[1];
      }
    }

    featureBoxes.push({
      stateIdx: st.index,
      polys,
      bx0,
      by0,
      bx1,
      by1,
    });
  }

  const cellToStateIdx = new Int8Array(TOTAL_GRID_CELLS);
  cellToStateIdx.fill(-1);

  for (let row = 0; row < GRID_ROWS; row++) {
    const y = MAP_MIN_Y + ((row + 0.5) / GRID_ROWS) * MAP_SPAN_Y;
    for (let col = 0; col < GRID_COLS; col++) {
      const x = MAP_MIN_X + ((col + 0.5) / GRID_COLS) * MAP_SPAN_X;
      for (let f = 0; f < featureBoxes.length; f++) {
        const fb = featureBoxes[f];
        if (x < fb.bx0 || x > fb.bx1 || y < fb.by0 || y > fb.by1) continue;
        let hit = false;
        for (let p = 0; p < fb.polys.length; p++) {
          if (pointInPolygon(x, y, fb.polys[p])) {
            hit = true;
            break;
          }
        }
        if (hit) {
          const gridIdx = row * GRID_COLS + col;
          cellToStateIdx[gridIdx] = fb.stateIdx;
          states[fb.stateIdx].cellIndices.push(gridIdx);
          break;
        }
      }
    }
  }

  // Ensure even ultra-compact jurisdictions (e.g. District of Columbia) have >= 1 cell
  for (const fb of featureBoxes) {
    const st = states[fb.stateIdx];
    if (st.cellIndices.length === 0) {
      const cx = (fb.bx0 + fb.bx1) / 2;
      const cy = (fb.by0 + fb.by1) / 2;
      const col = Math.min(
        GRID_COLS - 1,
        Math.max(0, Math.floor(((cx - MAP_MIN_X) / MAP_SPAN_X) * GRID_COLS))
      );
      const row = Math.min(
        GRID_ROWS - 1,
        Math.max(0, Math.floor(((cy - MAP_MIN_Y) / MAP_SPAN_Y) * GRID_ROWS))
      );
      const gridIdx = row * GRID_COLS + col;
      const prevOwner = cellToStateIdx[gridIdx];
      if (prevOwner >= 0) {
        const prevArr = states[prevOwner].cellIndices;
        const pos = prevArr.indexOf(gridIdx);
        if (pos >= 0) prevArr.splice(pos, 1);
      }
      cellToStateIdx[gridIdx] = fb.stateIdx;
      st.cellIndices.push(gridIdx);
    }
  }

  const cellPopWeight = new Uint32Array(TOTAL_GRID_CELLS);
  const landList: number[] = [];
  let totalUSPopulation = 0;
  let minPeoplePerCell = Infinity;
  let maxPeoplePerCell = 0;

  for (const st of states) {
    const count = st.cellIndices.length;
    st.cellCount = count;
    st.peoplePerCell = count > 0 ? Math.round(st.population / count) : 0;
    totalUSPopulation += st.population;

    if (st.peoplePerCell > 0) {
      if (st.peoplePerCell < minPeoplePerCell) minPeoplePerCell = st.peoplePerCell;
      if (st.peoplePerCell > maxPeoplePerCell) maxPeoplePerCell = st.peoplePerCell;
    }

    const basePop = count > 0 ? Math.floor(st.population / count) : 0;
    const rem = count > 0 ? st.population % count : 0;

    let sumCol = 0;
    let sumRow = 0;
    for (let i = 0; i < count; i++) {
      const gridIdx = st.cellIndices[i];
      cellPopWeight[gridIdx] = basePop + (i < rem ? 1 : 0);
      landList.push(gridIdx);
      const r = Math.floor(gridIdx / GRID_COLS);
      const c = gridIdx - r * GRID_COLS;
      sumCol += c;
      sumRow += r;
    }
    st.centroidCol = count > 0 ? sumCol / count : 0;
    st.centroidRow = count > 0 ? sumRow / count : 0;
  }

  const landCellIndices = new Uint16Array(landList);

  const normalizeMesh = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    multiLine: any
  ): NormalizedPolyline[] => {
    const lines: NormalizedPolyline[] = [];
    if (!multiLine || !multiLine.coordinates) return lines;
    for (const line of multiLine.coordinates) {
      const points: Array<[number, number]> = [];
      for (const pt of line) {
        points.push([(pt[0] - MAP_MIN_X) / MAP_SPAN_X, (pt[1] - MAP_MIN_Y) / MAP_SPAN_Y]);
      }
      if (points.length >= 2) lines.push({ points });
    }
    return lines;
  };

  const stateBorders = normalizeMesh(
    topojson.mesh(topology, topology.objects.states, (a, b) => a !== b)
  );
  const nationBorders = normalizeMesh(topojson.mesh(topology, topology.objects.nation));

  return {
    states,
    stateByFips,
    cellToStateIdx,
    cellPopWeight,
    landCellIndices,
    totalLandCells: landCellIndices.length,
    totalUSPopulation,
    minPeoplePerCell,
    maxPeoplePerCell,
    stateBorders,
    nationBorders,
  };
}

export const US_MAP_DATA: USMapGridData = buildUSMapGrid();
