import { baseLevel, decayLevel, formProgress, navigateDelay, peakFor, typingIntensity } from './auth-visual.logic';

describe('auth visual logic', () => {
  it('computes form progress from valid flags', () => {
    expect(formProgress([])).toBe(0);
    expect(formProgress([true, false])).toBe(50);
    expect(formProgress([true, true, true, true])).toBe(100);
  });

  it('intensity grows with length and progress and stays within 0-1', () => {
    expect(typingIntensity(0, 0)).toBeLessThan(typingIntensity(20, 50));
    expect(typingIntensity(1000, 100)).toBe(1);
    expect(typingIntensity(-5, -5)).toBeCloseTo(0.3);
  });

  it('decays monotonically', () => {
    expect(decayLevel(1, 0)).toBe(1);
    expect(decayLevel(1, 100)).toBeLessThan(1);
    expect(decayLevel(1, 1000)).toBeLessThan(decayLevel(1, 100));
  });

  it('peaks are bounded by intensity', () => {
    for (let i = 0; i < 28; i++) expect(peakFor(i, 3, 0.8)).toBeLessThanOrEqual(0.8);
  });

  it('stronger passwords raise more bars', () => {
    const raised = (s: number) => Array.from({ length: 28 }, (_, i) => baseLevel(i, 28, 0, s)).filter((v) => v > 0.4).length;
    expect(raised(4)).toBeGreaterThan(raised(1));
    expect(raised(0)).toBe(0);
  });

  it('shortens navigation delay for reduced motion', () => {
    expect(navigateDelay(true)).toBeLessThan(navigateDelay(false));
  });
});
