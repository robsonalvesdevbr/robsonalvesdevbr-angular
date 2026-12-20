import { AnalyticsService } from '@path-services/analytics.service';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { InstitutionEnum } from '@path-app/models/InstitutionEnum';
import { CourseTagEnum } from '@path-app/models/CourseTagEnum';
import { DataService } from '@path-services/data-service';
import { CourseComponent } from './course.component';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';

describe('CourseComponent', () => {
  let component: CourseComponent;
  let fixture: ComponentFixture<CourseComponent>;
  let dataServiceStub: Partial<DataService>;

  beforeEach(async () => {
    dataServiceStub = {
      getCourses: () => [
        {
          id: 'curso-github-copilot-formacao-basica-udemy-2024-08',
          name: 'GitHub Copilot: Formação Básica',
          institution: InstitutionEnum.Udemy,
          certificateUrl:
            'https://www.linkedin.com/learning/certificates/86c236d05e24c26443322a5d07c3026de9e74e8c9a13ae51d9266105b1ddc291?trk=share_certificate',
          tags: [CourseTagEnum.ArtificialIntelligence, CourseTagEnum.GitHub],
          conclusion: new Date('2024-8-22'),
          favorite: true,
        },
        {
          id: 'curso-comunicacao-assertiva-gestores-alto-desempenho-alura-2024-08',
          name: 'Comunicação Assertiva para Gestores de Alto Desempenho',
          institution: InstitutionEnum.Alura,
          certificateUrl:
            'https://www.linkedin.com/learning/certificates/f1cd3d0f28df30ef793720cf64234c5f249822e19e68e8f3fb3f9bd12d56ab7c?trk=share_certificate',
          tags: [CourseTagEnum.GitHub, CourseTagEnum.Copilot],
          conclusion: new Date('2024-8-30'),
          favorite: true,
        },
      ],
    };

    await TestBed.configureTestingModule({
      imports: [CourseComponent],
      providers: [
        { provide: DataService, useValue: dataServiceStub },
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideRouter([]),
        provideZonelessChangeDetection(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CourseComponent);
    component = fixture.componentInstance;
    // Flush i18n translations minimally to avoid warnings
    const httpMock = TestBed.inject(HttpTestingController);
    TestBed.tick();
    httpMock.expectOne('/assets/i18n/pt-BR.json').flush({
      courses: {
        title: 'Cursos',
        subtitle: 'Meus cursos',
        quantity: '{{count}} cursos',
        ariaClearFilters: 'Limpar filtros',
        clearFilters: 'Limpar filtros',
        filterInstitution: 'Instituição',
        filterTag: 'Tag',
        favorite: 'Favorito',
        logoAlt: 'Logo {{name}}',
        institution: 'Instituição',
        tags: 'Tags',
        completedOn: 'Concluído em',
        certificate: 'Certificado',
        itemLabel: 'Não lidas'
      }
    });
    httpMock.expectOne('/assets/i18n/en-US.json').flush({ courses: { title: 'Courses' } });
    await TestBed.inject(ApplicationRef).whenStable();
    // Set language and detect changes
    const { LanguageService } = await import('@path-services/language.service');
    const lang = TestBed.inject(LanguageService);
    lang.setLanguage('pt-BR');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should return sorted tags', () => {
    const tags = component.availableTags();
    expect(tags).toEqual(['artificial-intelligence', 'copilot', 'github']);
  });

  it('should calculate absolute index correctly', () => {
    component.config().itemsPerPage = 5;
    component.config().currentPage = 2;
    const index = component.absoluteIndex(3);
    expect(index).toBe(9);
  });

  it('should change page on onPageChange', () => {
    component.onPageChange(2);
    expect(component.config().currentPage).toBe(2);
  });

  it('should track the search only once, after the typing pauses', async () => {
    const track = vi.spyOn(TestBed.inject(AnalyticsService), 'trackSearch');
    vi.useFakeTimers();
    try {
      for (const term of ['a', 'as', 'asp']) {
        component.searchQuery.set(term);
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(100);
      }
      expect(track).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(600);
      TestBed.tick();
      expect(track).toHaveBeenCalledTimes(1);
      expect(track).toHaveBeenCalledWith('asp', 'courses', expect.any(Number));

      // com o debounce pendente, o termo anterior não pode ser rastreado de novo
      component.searchQuery.set('aspnet');
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(100);
      TestBed.tick();
      expect(track).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(600);
      TestBed.tick();
      expect(track).toHaveBeenCalledTimes(2);
      expect(track).toHaveBeenLastCalledWith('aspnet', 'courses', expect.any(Number));
    } finally {
      vi.useRealTimers();
    }
  });

  it('should clear filters', () => {
    const currentInstitutions = new Set(component.coursesFilter());
    currentInstitutions.add(InstitutionEnum.Udemy);
    component.coursesFilter.set(currentInstitutions);

    const currentTags = new Set(component.tagsFilter());
    currentTags.add('Tag1');
    component.tagsFilter.set(currentTags);

    component.clearFilters();
    expect(component.coursesFilter().size).toBe(0);
    expect(component.tagsFilter().size).toBe(0);
  });

  it('should handle institution click event', () => {
    const event = {
      target: { id: 'input_course_institution_Alura' },
    } as unknown as MouseEvent;
    component.onClickIntitutionEvent(event);
    expect(component.coursesFilter().has(InstitutionEnum.Alura)).toBeTrue();
  });

  it('should handle tag click event', () => {
    const event = {
      target: { id: 'input_course_tag_Tag1' },
    } as unknown as MouseEvent;
    component.onClickTagEvent(event);
    expect(component.tagsFilter().has('Tag1')).toBeTrue();
  });

  it('should delete id from coursesFilter on onClickIntitutionEvent', () => {
    const id = 'Alura';
    const institutionId = InstitutionEnum[id as keyof typeof InstitutionEnum];

    const currentFilters = new Set(component.coursesFilter());
    currentFilters.add(institutionId);
    component.coursesFilter.set(currentFilters);

    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'target', {
      value: { id: `input_course_institution_${id}` },
    });

    component.onClickIntitutionEvent(event);

    expect(component.coursesFilter().has(institutionId)).toBeFalse();
  });

  it('should delete id from tagsFilter on onClickTagEvent', () => {
    const id = 'testTag';

    const currentTags = new Set(component.tagsFilter());
    currentTags.add(id);
    component.tagsFilter.set(currentTags);

    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'target', {
      value: { id: `input_course_tag_${id}` },
    });

    component.onClickTagEvent(event);

    expect(component.tagsFilter().has(id)).toBeFalse();
  });

  describe('filter options', () => {
    const allTags = ['artificial-intelligence', 'copilot', 'github'];
    const renderedTags = () =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('#course-tag-chips label')
      ).map(label => label.id.replace('label_course_tag_', ''));

    it('should list every tag even after selecting an institution', () => {
      expect(renderedTags()).toEqual(allTags);

      // Udemy não tem "copilot": a lista não pode encolher conforme o filtro
      component.coursesFilter.set(new Set([InstitutionEnum.Udemy]));
      fixture.detectChanges();

      expect(component.availableTags()).toEqual(allTags);
      expect(renderedTags()).toEqual(allTags);
    });

    it('should keep a selected tag when the institution selection changes', () => {
      component.tagsFilter.set(new Set(['copilot']));
      component.coursesFilter.set(new Set([InstitutionEnum.Udemy]));
      fixture.detectChanges();

      expect(component.tagsFilter().has('copilot')).toBe(true);
    });
  });

  describe('card grid', () => {
    const cards = () =>
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.card-grid > [data-testid="course-card"]'
      );

    it('should render one course-card per course on the current page', () => {
      expect(cards()).toHaveLength(2);
    });

    it('should show the favorite as a badge on the logo, not inline in the title', () => {
      for (const card of Array.from(cards())) {
        expect(card.querySelector('.item-logo-wrap > .item-favorite i.icon-favorite')).toBeTruthy();
        expect(card.querySelector('.item-title i.icon-favorite')).toBeNull();
      }
    });

    it('should show the favorite star and the certificate link on each card', () => {
      expect(cards().length).toBeGreaterThan(0);
      for (const card of Array.from(cards())) {
        const star = card.querySelector<HTMLElement>('i.icon-favorite');
        expect(star).toBeTruthy();
        expect(star?.hasAttribute('hidden')).toBe(false);
        expect(card.querySelector('a[href*="linkedin.com/learning/certificates"]')).toBeTruthy();
      }
    });

    it('should place the sequential number in the top-right index of each card', () => {
      const first = (fixture.nativeElement as HTMLElement).querySelector(
        '.card-grid > [data-testid="course-card"]'
      );
      const index = first?.querySelector(':scope > .item-index');
      expect(index?.textContent?.trim()).toMatch(/\b1$/);
      expect(first?.querySelector('.item-body .item-eyebrow')).toBeNull();
    });

    it('should not render a focusable control for the empty institution value', () => {
      const root = fixture.nativeElement as HTMLElement;
      expect(root.querySelector('#input_course_institution_Alura')).toBeTruthy();
      expect(root.querySelector('#input_course_institution_All')).toBeNull();
      expect(root.querySelector('#label_course_institution_All')).toBeNull();
    });

    it('should render no cards and keep working when the search matches nothing', () => {
      component.searchQuery.set('zzz-sem-resultado');
      fixture.detectChanges();

      expect(cards()).toHaveLength(0);
      expect((fixture.nativeElement as HTMLElement).querySelector('#courses')).toBeTruthy();
    });
  });

  it('should paginate two full rows of the 4-column card grid per page', () => {
    expect(component.config().itemsPerPage).toBe(8);
  });

  describe('chip accordions', () => {
    for (const listId of ['course-tag-chips', 'course-institution-chips']) {
      const query = () => {
        const root = fixture.nativeElement as HTMLElement;
        return {
          toggle: root.querySelector<HTMLButtonElement>(
            `button.catalog-toggle[aria-controls="${listId}"]`
          ),
          list: root.querySelector<HTMLElement>(`#${listId}`),
        };
      };

      it(`${listId} should start collapsed to a single row`, () => {
        const { toggle, list } = query();
        expect(toggle?.getAttribute('aria-expanded')).toBe('false');
        expect(list?.classList.contains('is-collapsed')).toBe(true);
      });

      it(`${listId} should expand and collapse from the arrow button`, () => {
        query().toggle?.click();
        fixture.detectChanges();
        expect(query().toggle?.getAttribute('aria-expanded')).toBe('true');
        expect(query().list?.classList.contains('is-collapsed')).toBe(false);

        query().toggle?.click();
        fixture.detectChanges();
        expect(query().toggle?.getAttribute('aria-expanded')).toBe('false');
        expect(query().list?.classList.contains('is-collapsed')).toBe(true);
      });
    }
  });
});
