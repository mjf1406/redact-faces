import { describe, expect, it } from 'vitest';
import { estimateRemainingMs, formatEta } from './eta';

describe('scan time left', () => {
  it('averages finished photos and multiplies by photos still waiting', () => {
    expect(estimateRemainingMs([1000, 2000, 3000], 4)).toBe(8000);
  });

  it('waits for a finished photo and hides a finished scan', () => {
    expect(estimateRemainingMs([], 4)).toBeNull();
    expect(estimateRemainingMs([1000], 0)).toBeNull();
  });

  it('rounds the label up', () => {
    expect(formatEta(8000)).toBe('About 8 seconds left');
    expect(formatEta(61000)).toBe('About 2 minutes left');
  });
});
