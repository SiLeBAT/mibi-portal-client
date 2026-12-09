import { AfterViewInit, Component, EventEmitter, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort, Sort, SortDirection } from '@angular/material/sort';
import { MatTable, MatTableDataSource } from '@angular/material/table';
import { Subscription, fromEvent } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { UserLinkProviderService } from '../../../user/link-provider.service';
import { OrderRow } from '../../model/order-row.model';
import { SampleSheetRequest } from '../../model/sample-sheet.model';
import {
    FilterableColumn,
    OrderListFilter,
    ResultsFilterValue,
    emptyOrderListFilter,
    filterableColumns
} from '../../model/order-list-filter.model';

type ResultsCategory = 'partial' | 'complete' | 'none';

@Component({
    standalone: false,
    selector: 'mibi-order-list-view',
    templateUrl: './order-list-view.component.html',
    styleUrls: ['./order-list-view.component.scss']
})
export class OrderListViewComponent implements AfterViewInit, OnDestroy {
    @Input() set rows(value: OrderRow[] | null) {
        const rows = value ?? [];
        // A freshly queried list (different orders) resets to the default sort;
        // merely attaching samples to an order must not clobber the user's sort.
        const orderIds = rows.map(row => row.id).join(',');
        const isNewList = orderIds !== this.knownOrderIds;
        this.knownOrderIds = orderIds;

        this.dataSource.data = rows;
        if (isNewList) {
            this.applyDefaultSort();
        }
        this.emitSequence();
    }
    // The filter the table applies. It is owned by the container so that it
    // outlives this component, which is destroyed whenever the user leaves the
    // list. Treated as immutable here: a change always replaces the whole object.
    @Input() set filter(value: OrderListFilter | null) {
        const next = value ?? emptyOrderListFilter();
        if (next === this.activeFilter) {
            // The container merely echoes back what filterChange emitted.
            return;
        }
        this.activeFilter = next;
        this.applyFilter();
    }
    // Whether the user agreed to storing their data. Without that consent no
    // order will ever appear in the list, which the hint below the table explains.
    @Input() dataSaveAgreed: boolean | null = null;
    @Output() filterChange = new EventEmitter<OrderListFilter>();
    // Orders whose Probenbegleitschein is being generated right now: their PDF
    // icon is replaced by a spinner until the file has arrived.
    @Input() loadingSampleSheetIds: ReadonlySet<string> | null = null;
    @Output() openOrderResults = new EventEmitter<string>();
    @Output() openSampleSheet = new EventEmitter<SampleSheetRequest>();
    /** The order ids in the sequence the table currently displays. */
    @Output() sequenceChange = new EventEmitter<string[]>();
    @ViewChild(MatSort) sort?: MatSort;
    @ViewChild(MatPaginator) paginator!: MatPaginator;
    @ViewChild(MatTable) table?: MatTable<OrderRow>;

    private static readonly DATE_FORMAT = 'dd.MM.yyyy HH:mm';
    private static readonly RESULTS_DATE_FORMAT = 'dd.MM.yyyy';
    // The column the list is sorted by when it is (re)loaded.
    private static readonly DEFAULT_SORT_COLUMN = 'lastResultsReceived';
    // The formats are purely numeric, so the built-in locale formats them the
    // same as German would. 'de-DE' is not registered in this app: a DatePipe
    // for it throws, which silently broke the date column searches.
    private readonly datePipe = new DatePipe('en-US');

    readonly displayedColumns: ReadonlyArray<keyof OrderRow | 'sampleSheet' | 'actions'> = [
        'createdAt',
        'fileName',
        'sampleIds',
        'sampleIdsAVV',
        'pathogens',
        'nrls',
        'sampleCount',
        'sampleSheet',
        'results',
        'lastResultsReceived',
        'actions'
    ];

    activeFilter: OrderListFilter = emptyOrderListFilter();

    // Orders whose results the user has already opened (clicked the arrow in
    // "Auftrag ansehen"). Their results number is shown in normal weight; orders
    // with results that have not been opened yet are shown in bold.
    private readonly seenOrderIds = new Set<string>();

    // Order ids of the list last received, to detect a freshly queried list.
    private knownOrderIds = '';
    private sortSubscription?: Subscription;
    private resizeSubscription?: Subscription;

    dataSource = new MatTableDataSource<OrderRow>([]);

    constructor(public userLinks: UserLinkProviderService) {
        this.dataSource.filterPredicate = (row, filter) => {
            const parsed = JSON.parse(filter) as Partial<OrderListFilter>;

            const columnsMatch = filterableColumns.every(key => {
                const searchTerm = (parsed.columns?.[key] ?? '').trim().toLowerCase();
                if (!searchTerm) {
                    return true;
                }
                return this.formatCell(row, key).toLowerCase().includes(searchTerm);
            });
            if (!columnsMatch) {
                return false;
            }

            if (parsed.results) {
                return OrderListViewComponent.classifyResults(row.results) === parsed.results;
            }
            return true;
        };

        this.dataSource.sortingDataAccessor = (row, property) => {
            if (property === 'createdAt') {
                return row.createdAt instanceof Date
                    ? row.createdAt.getTime()
                    : new Date(row.createdAt).getTime();
            }
            const value = row[property as keyof OrderRow];
            return typeof value === 'string' ? value.toLowerCase() : (value as number);
        };

        // "Neueste Analyse-Ergebnisse" needs more than a value per row: orders
        // without a date always go to the bottom, whatever the direction.
        const sortByAccessor = this.dataSource.sortData;
        this.dataSource.sortData = (data: OrderRow[], sort: MatSort) =>
            sort.active === 'lastResultsReceived' && sort.direction
                ? this.sortByLatestResults(data, sort.direction)
                : sortByAccessor(data, sort);
    }

    ngAfterViewInit(): void {
        this.dataSource.sort = this.sort;
        this.dataSource.paginator = this.paginator;
        this.applyDefaultSort();
        if (this.sort) {
            this.sortSubscription = this.sort.sortChange.subscribe(() => this.emitSequence());
        }
        // The filter row sticks below the title row, at an offset Material
        // measures from the title row's height. A narrower window re-wraps the
        // titles and changes that height, so the offset has to be measured anew.
        this.resizeSubscription = fromEvent(window, 'resize')
            .pipe(debounceTime(100))
            .subscribe(() => this.table?.updateStickyHeaderRowStyles());
        this.emitSequence();
    }

    ngOnDestroy(): void {
        this.sortSubscription?.unsubscribe();
        this.resizeSubscription?.unsubscribe();
        this.openOrderResults.complete();
        this.sequenceChange.complete();
        this.filterChange.complete();
    }

    onFilterChange(column: FilterableColumn, value: string): void {
        this.updateFilter({
            ...this.activeFilter,
            columns: {
                ...this.activeFilter.columns,
                [column]: value
            }
        });
    }

    onResultsFilterChange(value: ResultsFilterValue): void {
        this.updateFilter({
            ...this.activeFilter,
            results: value
        });
    }

    onOpenResults(row: OrderRow): void {
        this.seenOrderIds.add(row.id);
        this.openOrderResults.emit(row.id);
    }

    onOpenSampleSheet(row: OrderRow): void {
        if (this.isSampleSheetLoading(row)) {
            return;
        }
        this.openSampleSheet.emit({ orderId: row.id, fileName: row.fileName });
    }

    isSampleSheetLoading(row: OrderRow): boolean {
        return this.loadingSampleSheetIds?.has(row.id) ?? false;
    }

    get rowCount(): number {
        return this.dataSource.data.length;
    }

    // Both cases the hint addresses end up here: the user never agreed to storing
    // their data, or withdrew the agreement (which deleted all their orders).
    // Deliberately based on the unfiltered row count - an empty table caused by a
    // filter has nothing to do with the missing consent.
    get showConsentHint(): boolean {
        return this.rowCount === 0 && !this.dataSaveAgreed;
    }

    // The user consented to storing their data but has not sent an order yet.
    // Complement of showConsentHint; requires the consent state to be known
    // (=== true), so while it is still null neither hint flips to this one.
    get showNoOrdersHint(): boolean {
        return this.rowCount === 0 && this.dataSaveAgreed === true;
    }

    /**
     * The date shown in "Neueste Analyse-Ergebnisse". None while the order has
     * no results ("0/n"), even if the backend still carries a date.
     */
    latestResultsDate(row: OrderRow): Date | null {
        if (this.resultsCategory(row) === 'none') {
            return null;
        }
        return OrderListViewComponent.isValidDate(row.lastResultsReceived) ? row.lastResultsReceived : null;
    }

    resultsCategory(row: OrderRow): ResultsCategory {
        return OrderListViewComponent.classifyResults(row.results);
    }

    // Highlight (bold) the results number when the order has new BfR results
    // (at least one result) that the user has not opened yet.
    resultsUnseen(row: OrderRow): boolean {
        return this.resultsCategory(row) !== 'none' && !this.seenOrderIds.has(row.id);
    }

    // Default ordering: latest BfR results on top. Re-applied whenever the order
    // list is queried anew from the backend.
    private applyDefaultSort(): void {
        if (!this.sort) {
            return;
        }
        const defaultSort: Sort = { active: OrderListViewComponent.DEFAULT_SORT_COLUMN, direction: 'desc' };
        this.sort.active = defaultSort.active;
        this.sort.direction = defaultSort.direction;
        this.sort.sortChange.emit(defaultSort);
    }

    /**
     * Sorts by "Neueste Analyse-Ergebnisse":
     * - orders with a date by that date (in the chosen direction), ties broken
     *   by "Datum / Zeit", newest first;
     * - orders without a date at the bottom, by "Datum / Zeit", newest first.
     *
     * Descending (the default) additionally puts an order uploaded after the
     * latest results arrived on top: it is the newest thing that happened, and
     * the user expects a freshly uploaded order in the first row.
     */
    private sortByLatestResults(data: OrderRow[], direction: SortDirection): OrderRow[] {
        const resultsTime = (row: OrderRow): number | null => this.latestResultsDate(row)?.getTime() ?? null;
        const createdTime = (row: OrderRow): number => {
            const time = OrderListViewComponent.toTime(row.createdAt);
            return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
        };

        let newestResults = Number.NEGATIVE_INFINITY;
        for (const row of data) {
            newestResults = Math.max(newestResults, resultsTime(row) ?? Number.NEGATIVE_INFINITY);
        }

        const sortTime = (row: OrderRow): number | null => {
            const time = resultsTime(row);
            if (time !== null) {
                return time;
            }
            if (direction === 'desc' && createdTime(row) > newestResults) {
                return createdTime(row);
            }
            return null;
        };

        const factor = direction === 'asc' ? 1 : -1;
        return data.sort((a, b) => {
            const timeA = sortTime(a);
            const timeB = sortTime(b);
            if (timeA !== null && timeB !== null && timeA !== timeB) {
                return (timeA - timeB) * factor;
            }
            if (timeA === null && timeB !== null) {
                return 1;
            }
            if (timeA !== null && timeB === null) {
                return -1;
            }
            return createdTime(b) - createdTime(a);
        });
    }

    // Publishes the sequence the table displays (current sorting + filtering,
    // across all pages) so other views can step through the orders in that order.
    private emitSequence(): void {
        const filtered = this.dataSource.filteredData;
        const displayed = this.sort
            ? this.dataSource.sortData([...filtered], this.sort)
            : filtered;
        this.sequenceChange.emit(displayed.map(row => row.id));
    }

    private updateFilter(next: OrderListFilter): void {
        this.activeFilter = next;
        this.applyFilter();
        this.filterChange.emit(next);
    }

    private applyFilter(): void {
        this.dataSource.filter = JSON.stringify(this.activeFilter);
        if (this.dataSource.paginator) {
            this.dataSource.paginator.firstPage();
        }
        this.emitSequence();
    }

    private formatCell(row: OrderRow, column: FilterableColumn): string {
        if (column === 'createdAt') {
            return this.datePipe.transform(row.createdAt, OrderListViewComponent.DATE_FORMAT) ?? '';
        }
        if (column === 'lastResultsReceived') {
            return this.datePipe.transform(this.latestResultsDate(row), OrderListViewComponent.RESULTS_DATE_FORMAT) ?? '';
        }
        return row[column];
    }

    private static toTime(date: Date | string): number {
        return date instanceof Date ? date.getTime() : new Date(date).getTime();
    }

    private static isValidDate(date: Date | null): date is Date {
        return date instanceof Date && !Number.isNaN(date.getTime());
    }

    // The order's "results" field is a "done/total" fraction (e.g. "3/5").
    // Map it to the categories used for cell colouring and the dropdown filter:
    // some (but not all) results -> partial (yellow), all results -> complete (green).
    private static classifyResults(results: string): ResultsCategory {
        const match = /^(\d+)\s*\/\s*(\d+)$/.exec(results.trim());
        if (!match) {
            return 'none';
        }
        const done = Number(match[1]);
        const total = Number(match[2]);
        if (total <= 0 || done <= 0) {
            return 'none';
        }
        return done >= total ? 'complete' : 'partial';
    }
}
