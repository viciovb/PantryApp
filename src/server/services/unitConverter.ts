/**
 * Unit normalization and quantity calculation engine for pantry items.
 * Handles automatic conversions between compatible units (g <-> kg, ml <-> l)
 * and floating-point safe arithmetic.
 */

export const UNIT_ALIASES: Record<string, string> = {
  // Mass
  g: 'g',
  gr: 'g',
  gram: 'g',
  grams: 'g',
  grammo: 'g',
  grammi: 'g',
  kg: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kili: 'kg',
  chilo: 'kg',
  chili: 'kg',
  chilogrammo: 'kg',
  chilogrammi: 'kg',

  // Volume
  ml: 'ml',
  millilitro: 'ml',
  millilitri: 'ml',
  l: 'l',
  lt: 'l',
  liter: 'l',
  liters: 'l',
  litro: 'l',
  litri: 'l',

  // Discrete
  pz: 'pcs',
  pezzo: 'pcs',
  pezzi: 'pcs',
  pcs: 'pcs',
  piece: 'pcs',
  pieces: 'pcs',
  pack: 'pack',
  pacco: 'pack',
  pacchi: 'pack',
  confezione: 'pack',
  confezioni: 'pack',
  scatola: 'pack',
  scatole: 'pack',
  lattina: 'pcs',
  lattine: 'pcs',
  bottiglia: 'pcs',
  bottiglie: 'pcs',
  barattolo: 'pcs',
  barattoli: 'pcs',
  uovo: 'pcs',
  uova: 'pcs'
};

export function normalizeUnit(rawUnit?: string): string {
  if (!rawUnit) return 'pcs';
  const clean = rawUnit.trim().toLowerCase().replace(/[.,]/g, '');
  return UNIT_ALIASES[clean] || clean;
}

export interface QuantityChangeResult {
  newQuantity: number;
  newUnit: string;
  isZeroOrNegative: boolean;
}

export function calculateQuantityChange(
  currentQty: number,
  currentUnit: string,
  deltaQty: number,
  deltaUnit?: string
): QuantityChangeResult {
  const normCurrent = normalizeUnit(currentUnit);
  const normDelta = deltaUnit ? normalizeUnit(deltaUnit) : normCurrent;

  let deltaInCurrent = deltaQty;

  // Mass conversions: g <-> kg
  if (normCurrent === 'g' && normDelta === 'kg') {
    deltaInCurrent = deltaQty * 1000;
  } else if (normCurrent === 'kg' && normDelta === 'g') {
    deltaInCurrent = deltaQty / 1000;
  }
  // Volume conversions: ml <-> l
  else if (normCurrent === 'ml' && normDelta === 'l') {
    deltaInCurrent = deltaQty * 1000;
  } else if (normCurrent === 'l' && normDelta === 'ml') {
    deltaInCurrent = deltaQty / 1000;
  }

  // Calculate new quantity with floating point rounding to 3 decimal places
  const rawCalculated = currentQty + deltaInCurrent;
  const newQuantity = Math.round(rawCalculated * 1000) / 1000;

  if (newQuantity <= 0) {
    return {
      newQuantity: 0,
      newUnit: normCurrent,
      isZeroOrNegative: true
    };
  }

  return {
    newQuantity,
    newUnit: normCurrent,
    isZeroOrNegative: false
  };
}
