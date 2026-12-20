import { AnalyticsService } from '@path-services/analytics.service';
import { CommonModule } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PublishNameEnum } from '@path-app/models/PublishNameEnum';
import { BookTagEnum } from '@path-app/models/BookTagEnum';
import { FilterPipe } from '@path-pipes/filter.pipe';
import { ImgcursoPipe } from '@path-pipes/imgcurso.pipe';
import { MessageDateConclusionPipe } from '@path-pipes/message-date-conclusion.pipe';
import { PrintTagsPipe } from '@path-pipes/print-tags.pipe';
import { SortbyPipe } from '@path-pipes/sortby.pipe';
import { DataService } from '@path-services/data-service';
import { NgxPaginationModule } from 'ngx-pagination';
import { BookComponent } from './book.component';
import { ApplicationRef, provideZonelessChangeDetection } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { LanguageService } from '@path-services/language.service';

describe('BookComponent', () => {
  let component: BookComponent;
  let fixture: ComponentFixture<BookComponent>;
  let dataServiceStub: Partial<DataService>;

  beforeEach(async () => {
    dataServiceStub = {
      getBooks: () => [
        {
          id: 'livro-inteligencia-artificial-chatgpt-1-altabooks-2023',
          title: 'Inteligência Artificial e ChatGPT 1',
          subtitle:
            'Da revolução dos modelos de IA generativa à Engenharia de Prompt',
          author: ['Fabrício Carraro'],
          publishName: PublishNameEnum.AltaBooks,
          publishYear: 2023,
          tags: [BookTagEnum.SoftwareDevelopment, BookTagEnum.CSharp],
          bookUrl:
            'https://www.casadocodigo.com.br/pages/sumario-inteligencia-artificial-chatgpt',
          pages: 223,
          progress: 100,
          favorite: false,
        },
        {
          id: 'livro-inteligencia-artificial-chatgpt-2-casadocodigo-2023',
          title: 'Inteligência Artificial e ChatGPT 2',
          subtitle:
            'Da revolução dos modelos de IA generativa à Engenharia de Prompt',
          author: ['Fabrício Carraro'],
          publishName: PublishNameEnum.CasaDoCodigo,
          publishYear: 2023,
          tags: [BookTagEnum.DotNet, BookTagEnum.JavaScript],
          bookUrl:
            'https://www.casadocodigo.com.br/pages/sumario-inteligencia-artificial-chatgpt',
          pages: 223,
          progress: 100,
          favorite: false,
        },
      ],
    };

    await TestBed.configureTestingModule({
      imports: [
        CommonModule,
        FilterPipe,
        ImgcursoPipe,
        MessageDateConclusionPipe,
        PrintTagsPipe,
        NgxPaginationModule,
        SortbyPipe,
        RouterOutlet,
        RouterLink,
        RouterLinkActive,
        BookComponent, // Moved from declarations to imports
      ],
      // Removed BookComponent from declarations
      providers: [
        { provide: DataService, useValue: dataServiceStub },
        provideZonelessChangeDetection(),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BookComponent);
    component = fixture.componentInstance;
    // Flush i18n translation requests minimally so TranslatePipe renders
    const httpMock = TestBed.inject(HttpTestingController);
    TestBed.tick();
    httpMock.expectOne('/assets/i18n/pt-BR.json').flush({
      books: {
        title: 'Leituras', subtitle: 'Subtítulo', quantity: '{{count}} livros',
        ariaClearFilters: 'Limpar filtros', clearFilters: 'Limpar filtros',
        filterPublisher: 'Editora', filterTag: 'Tag', favorite: 'Favorito',
        logoAlt: 'Logo {{name}}', publishedIn: 'publicado em', subtitle_label: 'Subtítulo',
        publisher: 'Editora', author: 'Autor', tags: 'Tags', moreDetails: 'Mais detalhes',
        itemLabel: 'Não lidas'
      }
    });
    httpMock.expectOne('/assets/i18n/en-US.json').flush({ books: { title: 'Books' } });
    await TestBed.inject(ApplicationRef).whenStable();
    const lang = TestBed.inject(LanguageService);
    lang.setLanguage('pt-BR');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should return sorted tags', () => {
    const sortedTags = component.availableTags();
    expect(sortedTags).toEqual(['csharp', 'dotnet', 'javascript', 'software-development']);
  });

  it('should calculate absolute index correctly', () => {
    component.config().currentPage = 2;
    const index = component.absoluteIndex(2);
    expect(index).toBe(component.config().itemsPerPage + 2 + 1);
  });

  it('should change page on onPageChange', () => {
    component.onPageChange(3);
    expect(component.config().currentPage).toBe(3);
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
      expect(track).toHaveBeenCalledWith('asp', 'books', expect.any(Number));

      // com o debounce pendente, o termo anterior não pode ser rastreado de novo
      component.searchQuery.set('aspnet');
      TestBed.tick();
      await vi.advanceTimersByTimeAsync(100);
      TestBed.tick();
      expect(track).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(600);
      TestBed.tick();
      expect(track).toHaveBeenCalledTimes(2);
      expect(track).toHaveBeenLastCalledWith('aspnet', 'books', expect.any(Number));
    } finally {
      vi.useRealTimers();
    }
  });

  it('should clear filters', () => {
    const currentPublishers = new Set(component.publishNameFilter());
    currentPublishers.add(PublishNameEnum.AltaBooks);
    component.publishNameFilter.set(currentPublishers);

    const currentTags = new Set(component.tagsFilter());
    currentTags.add('Tag1');
    component.tagsFilter.set(currentTags);

    component.clearFilters();
    expect(component.publishNameFilter().size).toBe(0);
    expect(component.tagsFilter().size).toBe(0);
  });

  it('should handle institution click event', () => {
    const event = {
      target: { id: 'input_book_institution_AltaBooks' },
    } as unknown as MouseEvent;
    component.onClickIntitutionEvent(event);
    expect(
      component.publishNameFilter().has(PublishNameEnum.AltaBooks)
    ).toBeTrue();
  });

  it('should handle tag click event', () => {
    const event = {
      target: { id: 'input_book_tag_Tag1' },
    } as unknown as MouseEvent;
    component.onClickTagEvent(event);
    expect(component.tagsFilter().has('Tag1')).toBeTrue();
  });

  it('should delete id from publishNameFilter on onClickIntitutionEvent', () => {
    const id = 'AltaBooks';
    const publishName = PublishNameEnum[id as keyof typeof PublishNameEnum];

    const currentFilters = new Set(component.publishNameFilter());
    currentFilters.add(publishName);
    component.publishNameFilter.set(currentFilters);

    const event = new MouseEvent('click');
    const inputElement = document.createElement('input');
    inputElement.id = `input_book_institution_${id}`;
    Object.defineProperty(event, 'target', { value: inputElement });

    component.onClickIntitutionEvent(event);

    expect(component.publishNameFilter().has(publishName)).toBeFalse();
  });

  it('should delete id from tagsFilter on onClickTagEvent', () => {
    const id = 'Test Tag';

    const currentTags = new Set(component.tagsFilter());
    currentTags.add(id);
    component.tagsFilter.set(currentTags);

    const event = new MouseEvent('click');
    const inputElement = document.createElement('input');
    inputElement.id = `input_book_tag_${id}`;
    Object.defineProperty(event, 'target', { value: inputElement });

    component.onClickTagEvent(event);

    expect(component.tagsFilter().has(id)).toBeFalse();
  });

  describe('filter options', () => {
    const renderedTags = () =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('#book-tag-chips label')
      ).map(label => label.id);

    it('should list every tag even after selecting a publisher', () => {
      const before = renderedTags();
      expect(before.length).toBeGreaterThan(2);

      component.publishNameFilter.set(new Set([PublishNameEnum.AltaBooks]));
      fixture.detectChanges();

      expect(component.availableTags()).toEqual(['csharp', 'dotnet', 'javascript', 'software-development']);
      expect(renderedTags()).toEqual(before);
    });
  });

  describe('card grid', () => {
    const cards = () =>
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.card-grid > [data-testid="book-card"]'
      );

    it('should render one book-card per book with the publisher logo', () => {
      expect(cards()).toHaveLength(2);
      for (const card of Array.from(cards())) {
        expect(card.querySelector('img.publisher-logo')).toBeTruthy();
      }
    });

    it('should place the sequential number in the top-right index of each card', () => {
      const first = (fixture.nativeElement as HTMLElement).querySelector(
        '.card-grid > [data-testid="book-card"]'
      );
      const index = first?.querySelector(':scope > .item-index');
      expect(index?.textContent?.trim()).toMatch(/\b1$/);
      expect(first?.querySelector('.item-body .item-eyebrow')).toBeNull();
    });

    it('should not render the favorite badge for books that are not favorites', () => {
      for (const card of Array.from(cards())) {
        expect(card.querySelector('.item-logo-wrap')).toBeTruthy();
        expect(card.querySelector('.item-favorite')).toBeNull();
        expect(card.querySelector('.item-title i.icon-favorite')).toBeNull();
      }
    });

    it('should render no cards and keep working when the search matches nothing', () => {
      component.searchQuery.set('zzz-sem-resultado');
      fixture.detectChanges();

      expect(cards()).toHaveLength(0);
      expect((fixture.nativeElement as HTMLElement).querySelector('#books')).toBeTruthy();
    });
  });

  it('should paginate two full rows of the 4-column card grid per page', () => {
    expect(component.config().itemsPerPage).toBe(8);
  });

  describe('chip accordions', () => {
    for (const listId of ['book-tag-chips', 'book-institution-chips']) {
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

  describe('sortBooks', () => {
    const sort = (books: unknown[]) =>
      (component as unknown as { sortBooks(b: unknown[]): { id: string }[] })
        .sortBooks(books)
        .map((b) => b.id);

    it('puts favorites first, then newest publishYear first', () => {
      const ids = sort([
        { id: 'old', favorite: false, publishYear: 2010 },
        { id: 'fav-old', favorite: true, publishYear: 2005 },
        { id: 'new', favorite: false, publishYear: 2022 },
        { id: 'fav-new', favorite: true, publishYear: 2020 },
      ]);
      expect(ids).toEqual(['fav-new', 'fav-old', 'new', 'old']);
    });

    it('treats a missing publishYear as oldest and does not mutate the input', () => {
      const input = [
        { id: 'none', favorite: false },
        { id: 'y', favorite: false, publishYear: 1999 },
      ];
      expect(sort(input)).toEqual(['y', 'none']);
      expect(input.map((b) => b.id)).toEqual(['none', 'y']);
    });
  });
});
