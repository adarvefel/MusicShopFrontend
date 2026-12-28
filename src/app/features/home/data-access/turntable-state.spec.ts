import { TestBed } from '@angular/core/testing';
import { TurntableState } from './turntable-state';

describe('TurntableState', () => {
  beforeEach(() => TestBed.configureTestingModule({}));

  it('conserva los valores entre lecturas (singleton)', () => {
    const a = TestBed.inject(TurntableState);
    a.rpm.set(45);
    a.volume.set(30);
    a.discIdx.set(2);
    a.tab.set('pl');
    a.query.set('abc');
    a.selected.set('tr:x');
    a.focusKey.set('tr:y');
    a.saveDemo(0.4);
    const b = TestBed.inject(TurntableState);
    expect(b).toBe(a);
    expect([b.rpm(), b.volume(), b.discIdx(), b.tab(), b.query(), b.selected(), b.focusKey(), b.demoProgress()])
      .toEqual([45, 30, 2, 'pl', 'abc', 'tr:x', 'tr:y', 0.4]);
  });

  it('limita el progreso y reset restaura los valores por defecto', () => {
    const s = TestBed.inject(TurntableState);
    s.saveDemo(5);
    expect(s.demoProgress()).toBe(1);
    s.rpm.set(45);
    s.reset();
    expect(s.rpm()).toBe(33);
    expect(s.demoProgress()).toBe(0);
  });
});
