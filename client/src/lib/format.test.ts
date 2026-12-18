import { describe, expect, it } from 'vitest';
import {
  centsToDollarInput,
  formatCurrency,
  formatEventDate,
  formatEventTime,
  isValidIsoDate,
  parseDollarInput,
} from './format';

describe('format helpers', () => {
  it('parses dollar input into integer cents', () => {
    expect(parseDollarInput('4000')).toBe(400_000);
    expect(parseDollarInput('$1,250.50')).toBe(125_050);
    expect(parseDollarInput('12.5')).toBe(1_250);
    expect(parseDollarInput('0')).toBe(0);
  });

  it('rejects malformed, negative or over-precise dollar input', () => {
    expect(parseDollarInput('')).toBeNull();
    expect(parseDollarInput('   ')).toBeNull();
    expect(parseDollarInput('-100')).toBeNull();
    expect(parseDollarInput('12.345')).toBeNull();
    expect(parseDollarInput('abc')).toBeNull();
  });

  it('converts cents back to a controlled input string', () => {
    expect(centsToDollarInput(400_000)).toBe('4000');
    expect(centsToDollarInput(123_456)).toBe('1234.56');
    expect(centsToDollarInput(0)).toBe('0');
  });

  it('formats whole-dollar and cent amounts for display', () => {
    expect(formatCurrency(400_000)).toBe('$4,000');
    expect(formatCurrency(123_456)).toBe('$1,234.56');
    expect(formatCurrency(1_000, true)).toBe('$10.00');
    expect(formatCurrency(Number.NaN)).toBe('—');
  });

  it('formats event dates in UTC without shifting the day', () => {
    expect(formatEventDate('2027-02-18')).toBe('Thu, Feb 18, 2027');
    expect(formatEventDate('2027-02-18', { weekday: false })).toBe('Feb 18, 2027');
  });

  it('formats 24-hour event times as 12-hour labels', () => {
    expect(formatEventTime('18:00')).toBe('6:00 PM');
    expect(formatEventTime('00:05')).toBe('12:05 AM');
    expect(formatEventTime('12:00')).toBe('12:00 PM');
  });

  it('validates real calendar dates including leap years', () => {
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2027-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('18-02-2027')).toBe(false);
  });
});
