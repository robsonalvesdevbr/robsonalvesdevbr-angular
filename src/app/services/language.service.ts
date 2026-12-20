import { Service, Signal, signal, computed, effect } from '@angular/core';
import { httpResource } from '@angular/common/http';

export type Language = 'pt-BR' | 'en-US';
export type NestedTranslations = { [key: string]: string | NestedTranslations };
export type TranslationKeys = NestedTranslations;

@Service()
export class LanguageService {
  private readonly STORAGE_KEY = 'app-language';
  private readonly DEFAULT_LANGUAGE: Language = 'pt-BR';

  // Signal para idioma atual
  currentLanguage = signal<Language>(this.getInitialLanguage());

  private readonly ptBRResource = httpResource<TranslationKeys>(() => '/assets/i18n/pt-BR.json');
  private readonly enUSResource = httpResource<TranslationKeys>(() => '/assets/i18n/en-US.json');

  // value() lança em estado de erro, por isso a guarda com hasValue()
  private readonly ptBRTranslations = computed<TranslationKeys>(() =>
    this.ptBRResource.hasValue() ? this.ptBRResource.value() : {}
  );
  private readonly enUSTranslations = computed<TranslationKeys>(() =>
    this.enUSResource.hasValue() ? this.enUSResource.value() : {}
  );
  private readonly translationsReady = computed(
    () => !this.ptBRResource.isLoading() && !this.enUSResource.isLoading()
  );

  // Computed signal para traduções do idioma atual
  currentTranslations = computed(() => {
    const lang = this.currentLanguage();
    return lang === 'pt-BR'
      ? this.ptBRTranslations()
      : this.enUSTranslations();
  });

  constructor() {
    this.logLoadErrors('PT-BR', this.ptBRResource.error);
    this.logLoadErrors('EN-US', this.enUSResource.error);

    // Effect para persistir mudanças
    effect(() => {
      const lang = this.currentLanguage();
      try {
        localStorage.setItem(this.STORAGE_KEY, lang);
      } catch {
        // ignore storage errors (e.g., storage disabled)
      }
      document.documentElement.lang = lang;
    });
  }

  private getInitialLanguage(): Language {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY) as Language;
      if (stored && this.isValidLanguage(stored)) {
        return stored;
      }
    } catch {
      // ignore storage errors (e.g., storage disabled)
    }

    const candidates = [...(navigator.languages ?? []), navigator.language].filter(Boolean);
    for (const lang of candidates) {
      if (lang.startsWith('pt')) return 'pt-BR';
      if (lang.startsWith('en')) return 'en-US';
    }

    return this.DEFAULT_LANGUAGE;
  }

  private logLoadErrors(label: string, error: Signal<Error | undefined>): void {
    effect(() => {
      const err = error();
      if (err) console.error(`Error loading ${label} translations:`, err);
    });
  }

  setLanguage(lang: Language): void {
    if (this.isValidLanguage(lang)) {
      this.currentLanguage.set(lang);
      // Persist immediately to ensure deterministic behavior (tests and runtime)
      try {
        localStorage.setItem(this.STORAGE_KEY, lang);
      } catch {
        // ignore storage errors (e.g., storage disabled)
      }
      document.documentElement.lang = lang;
    }
  }

  toggleLanguage(): void {
    const current = this.currentLanguage();
    this.setLanguage(current === 'pt-BR' ? 'en-US' : 'pt-BR');
  }

  translate(key: string, params?: Record<string, string>): string {
    const translations = this.currentTranslations();
    let value = this.getNestedValue(translations, key);

    if (!value) {
      if (this.translationsReady()) {
        console.warn(`Translation missing for key: ${key}`);
      }
      return key;
    }

    // Substituição de parâmetros (ex: "Hello {{name}}")
    if (params) {
      Object.keys(params).forEach(param => {
        value = value.replace(new RegExp(`{{${param}}}`, 'g'), params[param]);
      });
    }

    return value;
  }

  private getNestedValue(obj: NestedTranslations, path: string): string {
    const parts = path.split('.');
    let current: string | NestedTranslations | undefined = obj;
    for (const p of parts) {
      if (current && typeof current === 'object' && p in current) {
        current = (current as NestedTranslations)[p];
      } else {
        return '';
      }
    }
    return typeof current === 'string' ? current : '';
  }

  private isValidLanguage(lang: string): lang is Language {
    return lang === 'pt-BR' || lang === 'en-US';
  }
}
