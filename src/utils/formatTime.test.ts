import { describe, expect, it } from 'vitest';
import { convertDurationToSeconds, formatClock, formatLoopLength, formatLoopRange, formatSecondsToDuration, roundSeconds } from './formatTime';

describe('convertDurationToSeconds', () => {
  it.each([
    ['PT4M13S', 253],
    ['PT1H2M3S', 3723],
    ['PT45S', 45],
    ['PT10M', 600],
  ])('converts %s to %i seconds', (input, expected) => {
    expect(convertDurationToSeconds(input)).toBe(expected);
  });
});

describe('formatSecondsToDuration', () => {
  it('formats under an hour as MM:SS', () => {
    expect(formatSecondsToDuration(253.9)).toBe('04:13');
  });

  it('formats an hour or more as HH:MM:SS', () => {
    expect(formatSecondsToDuration(3723)).toBe('01:02:03');
  });
});

describe('roundSeconds', () => {
  it('rounds to milliseconds', () => {
    expect(roundSeconds(166.61218337538818)).toBe(166.612);
  });

  it('accepts numeric strings', () => {
    expect(roundSeconds('12.3456')).toBe(12.346);
  });
});

describe('formatClock', () => {
  it.each([
    [0, false, '0:00'],
    [65.38, false, '1:05'],
    [65.38, true, '1:05.3'],
    [119.97, true, '1:59.9'],
    [64.9999999, true, '1:05.0'],
    [3661.5, true, '1:01:01.5'],
    [-2, false, '0:00'],
  ])('formats %f (tenths: %s) as %s', (seconds, tenths, expected) => {
    expect(formatClock(seconds, { tenths })).toBe(expected);
  });
});

describe('formatLoopRange', () => {
  it('shows tenths only where a time has them', () => {
    expect(formatLoopRange(62, 74)).toBe('1:02 → 1:14');
    expect(formatLoopRange(62, 74.5)).toBe('1:02 → 1:14.5');
  });

  it('rounds to the tenth', () => {
    expect(formatLoopRange(34.4, 42.37)).toBe('0:34.4 → 0:42.4');
    expect(formatLoopRange(10, 14.96)).toBe('0:10 → 0:15');
  });
});

describe('formatLoopLength', () => {
  it('shows a tenth only where the length has one', () => {
    expect(formatLoopLength(62, 74)).toBe('12 s');
    expect(formatLoopLength(8, 17.5)).toBe('9.5 s');
    expect(formatLoopLength(34.4, 42.37)).toBe('8 s');
  });
});
