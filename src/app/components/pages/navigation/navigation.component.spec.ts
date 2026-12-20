import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NavigationComponent } from './navigation.component';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { AnalyticsService } from '@path-services/analytics.service';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { LanguageService } from '@path-services/language.service';

describe('NavigationComponent', () => {
  let component: NavigationComponent;
  let fixture: ComponentFixture<NavigationComponent>;
  let mockAnalyticsService: jasmine.SpyObj<AnalyticsService>;

  beforeEach(async () => {
    mockAnalyticsService = jasmine.createSpyObj('AnalyticsService', [
      'trackMenuToggle',
      'trackMenuClick',
    ]);

    await TestBed.configureTestingModule({
  imports: [NavigationComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: AnalyticsService, useValue: mockAnalyticsService },
      ],
    }).compileComponents();

  fixture = TestBed.createComponent(NavigationComponent);
    component = fixture.componentInstance;
    // Flush i18n translation requests to enable TranslatePipe with PT-BR labels
    const httpMock = TestBed.inject(HttpTestingController);

    TestBed.tick();
    const ptReq = httpMock.expectOne('/assets/i18n/pt-BR.json');
    ptReq.flush({
      navigation: {
        ariaLabel: 'Navegação principal',
        toggleNavigation: 'Alternar navegação',
        about: 'Sobre',
        skills: 'Skills',
        graduation: '(Pós)Graduação',
        courses: 'Cursos',
        formations: 'Trilhas',
        books: 'Leituras',
        contact: 'Contato',
        skipToContent: 'Ir para o conteúdo'
      }
    });

    const enReq = httpMock.expectOne('/assets/i18n/en-US.json');
    enReq.flush({
      navigation: {
        ariaLabel: 'Main navigation',
        toggleNavigation: 'Toggle navigation',
        about: 'About',
        skills: 'Skills',
        graduation: 'Graduation',
        courses: 'Courses',
        formations: 'Tracks',
        books: 'Books',
        contact: 'Contact',
        skipToContent: 'Skip to content'
      }
    });
    await TestBed.inject(ApplicationRef).whenStable();

  // Ensure PT-BR language for assertions
  const lang = TestBed.inject(LanguageService);
  lang.setLanguage('pt-BR');
  fixture.detectChanges();
  });

  it('should create the NavigationComponent', () => {
    expect(component).toBeTruthy();
  });

  it('should render navigation titles', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('Sobre');
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('Skills');
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('(Pós)Graduação');
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('Cursos');
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('Trilhas');
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('Leituras');
    expect(compiled.querySelector('#navbarResponsive')?.textContent).toContain('Contato');
  });

  it('should not duplicate the visible link text in aria-label or add redundant roles', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const links = compiled.querySelectorAll('#navbarResponsive a.nav-link');
    expect(links.length).toBeGreaterThan(0);
    links.forEach(link => expect(link.hasAttribute('aria-label')).toBe(false));
    expect(compiled.querySelector('nav')?.hasAttribute('role')).toBe(false);
    expect(compiled.querySelector('nav')?.getAttribute('aria-label')).toBeTruthy();
  });

  describe('Menu Hamburger Functionality', () => {
    it('should start with menu closed', () => {
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should toggle menu from closed to open', () => {
      component.toggleMenu();
      expect(component.isMenuOpen()).toBe(true);
    });

    it('should toggle menu from open to closed', () => {
      component.isMenuOpen.set(true);
      component.toggleMenu();
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should send analytics event when menu is toggled open', () => {
      component.toggleMenu();
      expect(mockAnalyticsService.trackMenuToggle).toHaveBeenCalledWith('opened');
    });

    it('should send analytics event when menu is toggled closed', () => {
      component.isMenuOpen.set(true);
      component.toggleMenu();
      expect(mockAnalyticsService.trackMenuToggle).toHaveBeenCalledWith('closed');
    });

    it('should close menu when closeMenu is called and menu is open', () => {
      component.isMenuOpen.set(true);
      component.closeMenu();
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should do nothing when closeMenu is called and menu is already closed', () => {
      component.isMenuOpen.set(false);
      component.closeMenu();
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should add "show" class to navbar-collapse when menu is open', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const navbarCollapse = compiled.querySelector('.navbar-collapse');

      component.isMenuOpen.set(true);
      fixture.detectChanges();

      expect(navbarCollapse?.classList.contains('show')).toBe(true);
    });

    it('should remove "show" class from navbar-collapse when menu is closed', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const navbarCollapse = compiled.querySelector('.navbar-collapse');

      component.isMenuOpen.set(false);
      fixture.detectChanges();

      expect(navbarCollapse?.classList.contains('show')).toBe(false);
    });

    it('should toggle menu when hamburger button is clicked', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const toggleButton = compiled.querySelector('.navbar-toggler') as HTMLButtonElement;

      toggleButton.click();
      fixture.detectChanges();

      expect(component.isMenuOpen()).toBe(true);
    });

    it('should update aria-expanded attribute when menu is toggled', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const toggleButton = compiled.querySelector('.navbar-toggler') as HTMLButtonElement;

      component.isMenuOpen.set(true);
      fixture.detectChanges();
      expect(toggleButton.getAttribute('aria-expanded')).toBe('true');

      component.isMenuOpen.set(false);
      fixture.detectChanges();
      expect(toggleButton.getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('Navigation Link Clicks', () => {
    it('should close menu when "Sobre" link is clicked', async () => {
      component.isMenuOpen.set(true);
      const event = new Event('click');
      component.sobreAnalitics(event);

      await new Promise(resolve => setTimeout(resolve, 0));
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should close menu when "Graduação" link is clicked', async () => {
      component.isMenuOpen.set(true);
      const event = new Event('click');
      component.graduationAnalitics(event);

      await new Promise(resolve => setTimeout(resolve, 0));
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should close menu when "Cursos" link is clicked', async () => {
      component.isMenuOpen.set(true);
      const event = new Event('click');
      component.coursesAnalitics(event);

      await new Promise(resolve => setTimeout(resolve, 0));
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should close menu when "Trilhas" link is clicked', async () => {
      component.isMenuOpen.set(true);
      const event = new Event('click');
      component.trilhasAnalitics(event);

      await new Promise(resolve => setTimeout(resolve, 0));
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should close menu when "Leituras" link is clicked', async () => {
      component.isMenuOpen.set(true);
      const event = new Event('click');
      component.booksAnalitics(event);

      await new Promise(resolve => setTimeout(resolve, 0));
      expect(component.isMenuOpen()).toBe(false);
    });

    it('should close menu when "Contato" link is clicked', async () => {
      component.isMenuOpen.set(true);
      const event = new Event('click');
      component.contactAnalitics(event);

      await new Promise(resolve => setTimeout(resolve, 0));
      expect(component.isMenuOpen()).toBe(false);
    });
  });

  describe('Cleanup', () => {
    it('should cleanup resources on destroy', () => {
      spyOn(component['analyticsBatcher'], 'destroy');
      fixture.destroy();
      expect(component['analyticsBatcher'].destroy).toHaveBeenCalled();
    });
  });

  it('should offset anchor scrolling by the navbar height declared in CSS', () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));
    document.documentElement.style.setProperty('--navbar-height-normal', '200px');
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    const section = document.createElement('section');
    section.id = 'about';
    const nav = document.createElement('nav');
    nav.id = 'mainNav';
    document.body.append(section, nav);
    vi.spyOn(section, 'getBoundingClientRect').mockReturnValue({ top: 1000 } as DOMRect);
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    try {
      component.sobreAnalitics();
      vi.advanceTimersByTime(100);

      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo.mock.calls[0][0]).toMatchObject({ top: 1000 + window.scrollY - 200 });
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      document.documentElement.style.removeProperty('--navbar-height-normal');
      section.remove();
      nav.remove();
    }
  });
});
