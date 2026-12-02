export const METHOD_IDS = [
  'UmmAlQura',
  'MuslimWorldLeague',
  'Egyptian',
  'Karachi',
  'Dubai',
  'Qatar',
  'Kuwait',
  'MoonsightingCommittee',
  'NorthAmerica',
  'Singapore',
  'Turkey',
  'Tehran',
] as const;

export type MethodId = (typeof METHOD_IDS)[number];
export type MethodChoice = MethodId | 'auto';

const BY_COUNTRY: Record<string, MethodId> = {
  SA: 'UmmAlQura',
  BH: 'UmmAlQura',
  OM: 'UmmAlQura',
  YE: 'UmmAlQura',
  AE: 'Dubai',
  QA: 'Qatar',
  KW: 'Kuwait',
  EG: 'Egyptian',
  SD: 'Egyptian',
  LY: 'Egyptian',
  SY: 'Egyptian',
  PK: 'Karachi',
  IN: 'Karachi',
  BD: 'Karachi',
  AF: 'Karachi',
  US: 'NorthAmerica',
  CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee',
  IE: 'MoonsightingCommittee',
  SG: 'Singapore',
  MY: 'Singapore',
  ID: 'Singapore',
  BN: 'Singapore',
  TR: 'Turkey',
  IR: 'Tehran',
};

export function methodForCountry(countryCode?: string | null): MethodId {
  return (countryCode && BY_COUNTRY[countryCode.toUpperCase()]) || 'MuslimWorldLeague';
}

export function resolveMethod(choice: MethodChoice, countryCode?: string | null): MethodId {
  return choice === 'auto' ? methodForCountry(countryCode) : choice;
}
