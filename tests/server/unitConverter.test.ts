import { describe, it, expect } from 'vitest';
import { calculateQuantityChange, normalizeUnit } from '../../src/server/services/unitConverter.js';

describe('Unit Converter & Quantity Arithmetic', () => {
  it('normalizes units correctly', () => {
    expect(normalizeUnit('g')).toBe('g');
    expect(normalizeUnit('grammi')).toBe('g');
    expect(normalizeUnit('gr')).toBe('g');
    expect(normalizeUnit('kg')).toBe('kg');
    expect(normalizeUnit('chilogrammi')).toBe('kg');
    expect(normalizeUnit('kili')).toBe('kg');
    expect(normalizeUnit('ml')).toBe('ml');
    expect(normalizeUnit('millilitri')).toBe('ml');
    expect(normalizeUnit('l')).toBe('l');
    expect(normalizeUnit('litri')).toBe('l');
    expect(normalizeUnit('lt')).toBe('l');
    expect(normalizeUnit('pz')).toBe('pcs');
    expect(normalizeUnit('pezzi')).toBe('pcs');
    expect(normalizeUnit('confezioni')).toBe('pack');
    expect(normalizeUnit('pacchi')).toBe('pack');
  });

  it('subtracts same unit quantities accurately', () => {
    const result = calculateQuantityChange(500, 'g', -100, 'g');
    expect(result.newQuantity).toBe(400);
    expect(result.newUnit).toBe('g');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('subtracts grams from kilograms correctly', () => {
    const result = calculateQuantityChange(1, 'kg', -250, 'g');
    expect(result.newQuantity).toBe(0.75);
    expect(result.newUnit).toBe('kg');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('subtracts kilograms from grams correctly', () => {
    const result = calculateQuantityChange(800, 'g', -0.5, 'kg');
    expect(result.newQuantity).toBe(300);
    expect(result.newUnit).toBe('g');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('subtracts milliliters from liters correctly', () => {
    const result = calculateQuantityChange(1, 'l', -200, 'ml');
    expect(result.newQuantity).toBe(0.8);
    expect(result.newUnit).toBe('l');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('adds compatible units correctly', () => {
    const result = calculateQuantityChange(500, 'g', 1, 'kg');
    expect(result.newQuantity).toBe(1500);
    expect(result.newUnit).toBe('g');
    expect(result.isZeroOrNegative).toBe(false);
  });

  it('detects when quantity reaches zero or negative', () => {
    const exactZero = calculateQuantityChange(100, 'g', -100, 'g');
    expect(exactZero.newQuantity).toBe(0);
    expect(exactZero.isZeroOrNegative).toBe(true);

    const negative = calculateQuantityChange(100, 'g', -150, 'g');
    expect(negative.newQuantity).toBe(0);
    expect(negative.isZeroOrNegative).toBe(true);
  });

  it('handles discrete count subtraction safely', () => {
    const countResult = calculateQuantityChange(4, 'pcs', -1, 'pcs');
    expect(countResult.newQuantity).toBe(3);
    expect(countResult.newUnit).toBe('pcs');
    expect(countResult.isZeroOrNegative).toBe(false);
  });

  it('falls back gracefully when units are not directly convertible', () => {
    // e.g. item is in 'pack' or unit is undefined, delta is in 'pcs' or plain number
    const fallback = calculateQuantityChange(3, 'pack', -1, 'pcs');
    expect(fallback.newQuantity).toBe(2);
    expect(fallback.newUnit).toBe('pack');
    expect(fallback.isZeroOrNegative).toBe(false);
  });
});
