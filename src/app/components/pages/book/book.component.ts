import { LowerCasePipe, NgOptimizedImage } from '@angular/common';
import {
  Component,
  inject,
  computed,
  signal,
  effect,
  debounced,
  untracked,
  WritableSignal,
} from '@angular/core';
import { ChipsAccordionDirective } from '@path-app/directives/chips-accordion.directive';
import { PublishNameEnum } from '@path-app/models/PublishNameEnum';
import { BasePageComponent } from '@path-components/base-page/base-page.component';
import { PrintTagsPipe } from '@path-pipes/print-tags.pipe';
import { TagLabelPipe } from '@path-pipes/tag-label.pipe';
import { SortbyPipe } from '@path-pipes/sortby.pipe';
import { TranslatePipe } from '@path-pipes/translate.pipe';
import { DataService } from '@path-services/data-service';
import { PaginationService } from '@path-services/pagination.service';
import { AnalyticsService } from '@path-services/analytics.service';
import { CatalogFilterService } from '@path-services/catalog-filter.service';
import { NgxPaginationModule } from 'ngx-pagination';
import { EnumToArrayPipe } from '@path-pipes/enum-to-array.pipe';
import { IBook } from '@path-interfaces/IBook';
import { getPublisherLogo } from '@path-data/PublisherLogo';
import { absoluteItemIndex, toggleInSet } from '@path-utils/catalog.utils';

@Component({
  selector: 'app-book',
  imports: [
    ChipsAccordionDirective,
    LowerCasePipe,
    PrintTagsPipe,
    SortbyPipe,
    TranslatePipe,
    NgxPaginationModule,
    NgOptimizedImage,
    EnumToArrayPipe,
    TagLabelPipe,
  ],
  templateUrl: './book.component.html',
})
export class BookComponent extends BasePageComponent {
  private readonly dataService = inject(DataService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly paginationService = inject(PaginationService);
  private readonly catalogFilterService = inject(CatalogFilterService);

  private readonly allBooks = signal(this.dataService.getBooks());
  publishNameList = PublishNameEnum;
  PublishNameEnum = PublishNameEnum;

  publishNameFilter: WritableSignal<Set<PublishNameEnum>> = signal<Set<PublishNameEnum>>(new Set<PublishNameEnum>());
  tagsFilter: WritableSignal<Set<string>> = signal<Set<string>>(new Set<string>());
  searchQuery = signal<string>('');

  config = this.paginationService.createPaginationConfig('booksPag', 8);

  constructor() {
    super();
    const search = debounced(
      () => ({ term: this.searchQuery().trim(), count: this.filteredAndSortedBooks().length }),
      600
    );
    effect(() => {
      const { term, count } = search.value();
      if (term.length >= 2) {
        untracked(() => this.analyticsService.trackSearch(term, 'books', count));
      }
    });
  }

  // Sempre todas as tags: os filtros não dependem da página nem de outros filtros selecionados.
  availableTags = computed(() =>
    this.catalogFilterService.collectUniqueTags(this.allBooks(), (book) => book.tags)
  );

  filteredAndSortedBooks = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();

    const result = this.catalogFilterService.filterByCategoryAndTags(
      this.allBooks(),
      this.publishNameFilter(),
      (book) => book.publishName as PublishNameEnum,
      this.tagsFilter(),
      (book) => book.tags,
      (book) =>
        !query ||
        book.title.toLowerCase().includes(query) ||
        book.author.some((a) => a.toLowerCase().includes(query))
    );

    return this.sortBooks(result);
  });

  private sortBooks(books: readonly IBook[]): IBook[] {
    return [...books].sort((a, b) => {
      if (a.favorite !== b.favorite) {
        return b.favorite ? 1 : -1;
      }
      const yearA = a.publishYear || 0;
      const yearB = b.publishYear || 0;
      return yearB - yearA;
    });
  }

  private goToPage(currentPage: number): void {
    this.config.update((config) => ({ ...config, currentPage }));
  }

  absoluteIndex(indexOnPage: number): number {
    return absoluteItemIndex(this.config(), indexOnPage);
  }

  onPageChange(number: number) {
    this.goToPage(number);
    const totalPages = Math.ceil(this.filteredAndSortedBooks().length / this.config().itemsPerPage);
    this.analyticsService.trackPagination('books', number, totalPages);
  }

  clearFilters() {
    this.analyticsService.trackClearFilters('books');

    this.publishNameFilter.set(new Set<PublishNameEnum>());
    this.tagsFilter.set(new Set<string>());
    this.searchQuery.set('');
    this.goToPage(1);
  }

  removeTag(tag: string): void {
    const current = new Set(this.tagsFilter());
    current.delete(tag);
    this.tagsFilter.set(current);
    this.goToPage(1);
  }

  removePublisher(publisherKey: string): void {
    const publisher = PublishNameEnum[publisherKey as keyof typeof PublishNameEnum];
    if (!publisher) return;
    const current = new Set(this.publishNameFilter());
    current.delete(publisher);
    this.publishNameFilter.set(current);
    this.goToPage(1);
  }

  onClickIntitutionEvent(e: Event) {
    const input = e.target as HTMLInputElement;
    if (!input || !input.id) return;

    const id = input.id.replace('input_book_institution_', '');
    const publishName = PublishNameEnum[id as keyof typeof PublishNameEnum];

    if (!publishName) return;

    const action = this.publishNameFilter().has(publishName) ? 'remove' : 'add';
    this.analyticsService.trackFilterPublisher(publishName, action);

    this.publishNameFilter.set(toggleInSet(this.publishNameFilter(), publishName));


    this.goToPage(1);
  }

  onClickTagEvent(e: Event) {
    const input = e.target as HTMLInputElement;
    if (!input || !input.id) return;

    const id = input.id.replace('input_book_tag_', '');

    const action = this.tagsFilter().has(id) ? 'remove' : 'add';
    this.analyticsService.trackFilterTag(id, action, 'books');

    this.tagsFilter.set(toggleInSet(this.tagsFilter(), id));
    this.goToPage(1);
  }

  onBookUrlClick(bookTitle: string, publishName: string) {
    this.analyticsService.trackBookUrlClick(bookTitle, publishName);
  }

  isPublisherSelected(publisherKey: string): boolean {
    const publisher = PublishNameEnum[publisherKey as keyof typeof PublishNameEnum];
    return this.publishNameFilter().has(publisher);
  }

  readonly getPublisherLogo = getPublisherLogo;
}
