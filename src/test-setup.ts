import './vitest-jasmine-shim';
import { getTestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';

// Setup do ambiente de testes Angular (zoneless: sem zone.js, o TestBed já é zoneless por padrão)
getTestBed().initTestEnvironment(
  BrowserTestingModule,
  platformBrowserTesting(),
);

// Neutraliza idioma do navegador no ambiente de testes
// jsdom usa 'en-US' por padrão; sem isso a detecção automática de idioma quebraria
// testes que esperam pt-BR como fallback. Cada spec pode sobrescrever por-teste.
Object.defineProperty(navigator, 'language', { value: 'zz', configurable: true, writable: true });
Object.defineProperty(navigator, 'languages', { value: [], configurable: true, writable: true });

// Garante localStorage funcional após inicialização do ambiente Angular
const _localStore: Record<string, string> = {};
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (key: string): string | null => key in _localStore ? _localStore[key] : null,
    setItem: (key: string, value: string): void => { _localStore[key] = String(value); },
    removeItem: (key: string): void => { delete _localStore[key]; },
    clear: (): void => { Object.keys(_localStore).forEach(k => delete _localStore[k]); },
    key: (index: number): string | null => Object.keys(_localStore)[index] ?? null,
    get length(): number { return Object.keys(_localStore).length; },
  },
  writable: true,
  configurable: true,
});
