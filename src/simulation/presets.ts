import { InterventionParameters, PathogenPreset } from './types';

export const PATHOGEN_PRESETS: PathogenPreset[] = [
  {
    id: 'coronavirus',
    name: 'Coronavirus (SARS-CoV-2)',
    shortName: 'Coronavirus',
    pathogenFamily: 'Coronaviridae · Respiratory droplets & aerosols',
    summary:
      'U.S. observed case fatality averaged ~1.1% across pandemic waves, with a 5-day incubation window where silent pre-symptomatic spread undermines symptom-only quarantine.',
    containmentNote:
      'Requires ~67% population immunity or combined distancing and isolation to push effective R below 1.0.',
    usVaccinationPct: 23,
    usDataNote: 'CDC U.S. updated seasonal COVID-19 vaccine uptake (~23% of adults).',
    params: {
      r0: 3.0,
      lethality: 1.1,
      incubationDays: 5,
      symptomaticDays: 10,
      preSymptomaticSpread: 45,
    },
  },
  {
    id: 'influenza',
    name: 'Influenza (U.S. Seasonal Flu)',
    shortName: 'Influenza',
    pathogenFamily: 'Orthomyxoviridae · Respiratory droplets',
    summary:
      'Short 2-day incubation and ~0.1% U.S. symptomatic fatality rate, driving annual winter surges across roughly 30–40 million Americans.',
    containmentNote:
      'Herd immunity threshold sits near 33%; U.S. seasonal uptake (~44% overall) substantially blunts winter peaks.',
    usVaccinationPct: 44,
    usDataNote: 'CDC FluVaxView U.S. coverage: ~42% adults, ~50% children (~44% overall).',
    params: {
      r0: 1.5,
      lethality: 0.1,
      incubationDays: 2,
      symptomaticDays: 5,
      preSymptomaticSpread: 20,
    },
  },
  {
    id: 'measles',
    name: 'Measles (Morbillivirus)',
    shortName: 'Measles',
    pathogenFamily: 'Paramyxoviridae · Airborne aerosol',
    summary:
      'One of the most contagious human pathogens (R₀ ≈ 15, ~0.2% U.S. mortality). Recent U.S. kindergarten MMR declines to ~92.5% leave communities right on the herd immunity edge.',
    containmentNote:
      'Demands ~93.3% immunity to maintain herd protection and prevent localized U.S. school and community outbreaks.',
    usVaccinationPct: 92,
    usDataNote: 'CDC SchoolVaxView U.S. kindergarten MMR coverage (~92.5%).',
    params: {
      r0: 15.0,
      lethality: 0.2,
      incubationDays: 11,
      symptomaticDays: 8,
      preSymptomaticSpread: 40,
    },
  },
  {
    id: 'ebola',
    name: 'Ebola (Zaire Ebolavirus)',
    shortName: 'Ebola',
    pathogenFamily: 'Filoviridae · Direct bodily fluid contact',
    summary:
      'Extreme case fatality rate (50%) but zero pre-symptomatic transmission: individuals only become infectious once symptoms emerge.',
    containmentNote:
      'No routine U.S. population vaccination (0%); CDC contact tracing and strict isolation rapidly halt transmission.',
    usVaccinationPct: 0,
    usDataNote: 'No routine U.S. population vaccination; containment relies on isolation.',
    params: {
      r0: 2.0,
      lethality: 50.0,
      incubationDays: 8,
      symptomaticDays: 9,
      preSymptomaticSpread: 0,
    },
  },
];

export const DEFAULT_INTERVENTIONS: InterventionParameters = {
  vaccinationRate: 0,
  quarantineRate: 0,
  socialDistancing: 0,
  travelRate: 4,
};

export function getPresetById(id: string): PathogenPreset | undefined {
  return PATHOGEN_PRESETS.find((p) => p.id === id);
}
