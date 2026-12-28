import { signal } from '@angular/core';

export type Lang = 'es' | 'en';

const KEY = 'riffo.lang';

function initialLang(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

export const lang = signal<Lang>(initialLang());

export function setLang(value: Lang): void {
  lang.set(value);
  document.documentElement.lang = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Sin almacenamiento (modo privado): el idioma dura lo que dure la pestaña.
  }
}

/** Texto en el idioma activo. Lee una señal, así que plantillas y computed se actualizan solos. */
export function t(es: string, en: string): string {
  return lang() === 'es' ? es : en;
}
