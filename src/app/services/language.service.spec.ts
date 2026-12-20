import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { LanguageService, Language, TranslationKeys } from './language.service';

describe('LanguageService', () => {
  let service: LanguageService;
  let httpMock: HttpTestingController;

  const mockPtBR: TranslationKeys = {
    common: { hello: 'Olá' },
    navigation: { about: 'Sobre' }
  };

  const mockEnUS: TranslationKeys = {
    common: { hello: 'Hello' },
    navigation: { about: 'About' }
  };

  beforeEach(async () => {
    localStorage.clear();
    Object.defineProperty(navigator, 'language', { value: 'zz', configurable: true, writable: true });
    Object.defineProperty(navigator, 'languages', { value: [], configurable: true, writable: true });

    TestBed.configureTestingModule({
      providers: [LanguageService, provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
    });

    service = TestBed.inject(LanguageService);
    httpMock = TestBed.inject(HttpTestingController);

    // Helper to flush both translation requests
    const flushTranslations = async () => {
      TestBed.tick();
      const initialReqs = httpMock.match(req => req.url.includes('/assets/i18n/'));
      expect(initialReqs.length).toBe(2);
      for (const req of initialReqs) {
        if (req.request.url.endsWith('pt-BR.json')) {
          req.flush(mockPtBR);
        } else if (req.request.url.endsWith('en-US.json')) {
          req.flush(mockEnUS);
        }
      }
      await TestBed.inject(ApplicationRef).whenStable();
    };

    await flushTranslations();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should default to PT-BR language', () => {
    expect(service.currentLanguage()).toBe('pt-BR');
  });

  it('should load translations on init', () => {
    // Translations should be loaded (already verified in beforeEach)
    expect(service.translate('common.hello')).toBe('Olá');
  });

  it('should change language to EN-US', () => {
    service.setLanguage('en-US');
    expect(service.currentLanguage()).toBe('en-US');
    expect(service.translate('common.hello')).toBe('Hello');
  });

  it('should toggle language from PT-BR to EN-US', () => {
    expect(service.currentLanguage()).toBe('pt-BR');
    service.toggleLanguage();
    expect(service.currentLanguage()).toBe('en-US');
  });

  it('should toggle language from EN-US to PT-BR', () => {
    service.setLanguage('en-US');
    service.toggleLanguage();
    expect(service.currentLanguage()).toBe('pt-BR');
  });

  it('should persist language to localStorage', () => {
    service.setLanguage('en-US');
    expect(localStorage.getItem('app-language')).toBe('en-US');
  });

  it('should update document lang attribute', () => {
    service.setLanguage('en-US');
    expect(document.documentElement.lang).toBe('en-US');
  });

  it('should return key when translation is missing', () => {
    const result = service.translate('non.existent.key');
    expect(result).toBe('non.existent.key');
  });

  it('should handle nested translation keys', () => {
    const result = service.translate('navigation.about');
    expect(result).toBe('Sobre');
  });

  it('should interpolate parameters', async () => {
    // Reset and create a fresh testing module for this scenario
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [LanguageService, provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    const freshService = TestBed.inject(LanguageService);
    const freshHttpMock = TestBed.inject(HttpTestingController);
    TestBed.tick();
    const reqs = freshHttpMock.match(req => req.url.includes('/assets/i18n/'));
    expect(reqs.length).toBe(2);
    for (const req of reqs) {
      if (req.request.url.endsWith('pt-BR.json')) {
        req.flush({ greeting: 'Olá, {{name}}!' });
      } else if (req.request.url.endsWith('en-US.json')) {
        req.flush({});
      }
    }
    await TestBed.inject(ApplicationRef).whenStable();
    const result = freshService.translate('greeting', { name: 'Robson' });
    expect(result).toBe('Olá, Robson!');
  });

  it('should not change language for invalid language code', () => {
    const initialLang = service.currentLanguage();
    service.setLanguage('invalid' as Language);
    expect(service.currentLanguage()).toBe(initialLang);
  });

  it('should load language from localStorage on init', async () => {
    localStorage.setItem('app-language', 'en-US');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [LanguageService, provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    const svc = TestBed.inject(LanguageService);
    const freshHttp = TestBed.inject(HttpTestingController);
    TestBed.tick();
    const initReqs = freshHttp.match(req => req.url.includes('/assets/i18n/'));
    expect(initReqs.length).toBe(2);
    for (const req of initReqs) {
      if (req.request.url.endsWith('pt-BR.json')) {
        req.flush(mockPtBR);
      } else if (req.request.url.endsWith('en-US.json')) {
        req.flush(mockEnUS);
      }
    }
    await TestBed.inject(ApplicationRef).whenStable();
    expect(svc.currentLanguage()).toBe('en-US');
  });

  it('should handle HTTP errors gracefully', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [LanguageService, provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()]
    });
    const errSvc = TestBed.inject(LanguageService);
    const freshHttp = TestBed.inject(HttpTestingController);
    TestBed.tick();
    const errReqs = freshHttp.match(req => req.url.includes('/assets/i18n/'));
    expect(errReqs.length).toBe(2);
    for (const req of errReqs) {
      req.error(new ErrorEvent('Network error'));
    }
    expect(errSvc).toBeTruthy();
  });

  describe('browser language detection', () => {
    beforeEach(() => localStorage.clear());

    async function createFreshService(browserLang: string, browserLangs: string[] = []): Promise<LanguageService> {
      Object.defineProperty(navigator, 'language', { value: browserLang, configurable: true, writable: true });
      Object.defineProperty(navigator, 'languages', { value: browserLangs, configurable: true, writable: true });
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [LanguageService, provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
      });
      const svc = TestBed.inject(LanguageService);
      const freshHttp = TestBed.inject(HttpTestingController);
      TestBed.tick();
      const reqs = freshHttp.match(req => req.url.includes('/assets/i18n/'));
      for (const req of reqs) {
        req.flush(req.request.url.endsWith('pt-BR.json') ? mockPtBR : mockEnUS);
      }
      await TestBed.inject(ApplicationRef).whenStable();
      return svc;
    }

    it('should detect pt-BR browser language', async () => {
      expect((await createFreshService('pt-BR')).currentLanguage()).toBe('pt-BR');
    });

    it('should detect pt base code as pt-BR', async () => {
      expect((await createFreshService('pt')).currentLanguage()).toBe('pt-BR');
    });

    it('should detect en-US browser language', async () => {
      expect((await createFreshService('en-US')).currentLanguage()).toBe('en-US');
    });

    it('should detect en base code as en-US', async () => {
      expect((await createFreshService('en')).currentLanguage()).toBe('en-US');
    });

    it('should fall back to pt-BR for unsupported browser language', async () => {
      expect((await createFreshService('fr-FR')).currentLanguage()).toBe('pt-BR');
    });

    it('should use first match from navigator.languages list', async () => {
      expect((await createFreshService('', ['en-US', 'pt-BR'])).currentLanguage()).toBe('en-US');
    });

    it('should prioritize localStorage over browser language', async () => {
      localStorage.setItem('app-language', 'en-US');
      expect((await createFreshService('pt-BR')).currentLanguage()).toBe('en-US');
    });
  });

  describe('storage resilience', () => {
    it('should not throw and should fall back to browser language when localStorage.getItem fails', async () => {
      const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('Storage disabled');
      });

      Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true, writable: true });
      Object.defineProperty(navigator, 'languages', { value: [], configurable: true, writable: true });

      localStorage.clear();
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [LanguageService, provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()]
      });

      let svc!: LanguageService;
      expect(() => {
        svc = TestBed.inject(LanguageService);
      }).not.toThrow();

      const freshHttp = TestBed.inject(HttpTestingController);
      TestBed.tick();
      const reqs = freshHttp.match(req => req.url.includes('/assets/i18n/'));
      for (const req of reqs) {
        req.flush(req.request.url.endsWith('pt-BR.json') ? mockPtBR : mockEnUS);
      }
      await TestBed.inject(ApplicationRef).whenStable();

      expect(svc.currentLanguage()).toBe('en-US');

      getItemSpy.mockRestore();
    });

    it('should not throw and should still update document.lang when localStorage.setItem fails in the persistence effect', () => {
      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Storage disabled');
      });

      document.documentElement.lang = '';

      expect(() => {
        // Bypasses setLanguage()'s own try/catch to exercise the effect's guard directly
        service.currentLanguage.set('en-US');
        TestBed.tick();
      }).not.toThrow();

      expect(document.documentElement.lang).toBe('en-US');

      setItemSpy.mockRestore();
    });
  });
});
