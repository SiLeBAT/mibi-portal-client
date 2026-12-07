import { MatSort } from '@angular/material/sort';
import { UserLinkProviderService } from '../../../user/link-provider.service';
import { OrderRow } from '../../model/order-row.model';
import { OrderListFilter, emptyOrderListFilter } from '../../model/order-list-filter.model';
import { joinValues, joinValuesTruncated } from '../../model/order-values';
import { OrderListViewComponent } from './order-list-view.component';
import { required } from '../../../shared/model/invariant';

const row = (id: string, results: string, fileName = `${id}.xlsx`): OrderRow => ({
    id: id,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    fileName: fileName,
    sampleIds: '',
    sampleIdsDisplay: '',
    sampleIdsAVV: '',
    sampleIdsAVVDisplay: '',
    pathogens: '',
    nrls: '',
    sampleCount: 1,
    results: results,
    lastResultsReceived: null
});

const rows = [row('a', '1/1'), row('b', '2/5'), row('c', '0/3')];

const filterFor = (results: OrderListFilter['results']): OrderListFilter => ({
    ...emptyOrderListFilter(),
    results: results
});

const displayedIds = (component: OrderListViewComponent): string[] =>
    component.dataSource.filteredData.map(entry => entry.id);

const createComponent = (): OrderListViewComponent =>
    new OrderListViewComponent(new UserLinkProviderService());

describe('OrderListViewComponent filtering', () => {
    let component: OrderListViewComponent;

    beforeEach(() => {
        component = createComponent();
    });

    it('shows all orders without a filter', () => {
        component.rows = rows;
        expect(displayedIds(component)).toEqual(['a', 'b', 'c']);
    });

    it('applies a filter handed in by the container to the incoming rows', () => {
        component.filter = filterFor('complete');
        component.rows = rows;

        expect(displayedIds(component)).toEqual(['a']);
        expect(component.activeFilter.results).toBe('complete');
    });

    it('applies a filter handed in after the rows arrived', () => {
        component.rows = rows;
        component.filter = filterFor('partial');

        expect(displayedIds(component)).toEqual(['b']);
    });

    it('reports the filtered sequence so the results view follows it', () => {
        const sequences: string[][] = [];
        component.sequenceChange.subscribe(ids => sequences.push(ids));

        component.rows = rows;
        component.filter = filterFor('complete');

        expect(sequences[sequences.length - 1]).toEqual(['a']);
    });

    it('falls back to an unfiltered table when no filter is bound', () => {
        component.filter = null;
        component.rows = rows;

        expect(component.activeFilter).toEqual(emptyOrderListFilter());
        expect(displayedIds(component)).toEqual(['a', 'b', 'c']);
    });

    it('emits the complete filter when the results filter changes', () => {
        const emitted: OrderListFilter[] = [];
        component.filterChange.subscribe(filter => emitted.push(filter));
        component.rows = rows;

        component.onResultsFilterChange('complete');

        expect(emitted).toEqual([filterFor('complete')]);
        expect(displayedIds(component)).toEqual(['a']);
    });

    it('emits the complete filter when a column filter changes', () => {
        const emitted: OrderListFilter[] = [];
        component.filterChange.subscribe(filter => emitted.push(filter));
        component.filter = filterFor('complete');
        component.rows = [row('a', '1/1', 'first.xlsx'), row('d', '2/2', 'second.xlsx')];

        component.onFilterChange('fileName', 'second');

        const emittedFilter = required(emitted[0], 'emitted filter');
        expect(emittedFilter.results).toBe('complete');
        expect(emittedFilter.columns.fileName).toBe('second');
        expect(displayedIds(component)).toEqual(['d']);
    });

    it('filters on a sample number the truncated cell no longer shows', () => {
        const sampleIds = Array.from({ length: 12 }, (_, index) => `S-${index + 1}`);
        component.rows = [{
            ...row('a', '1/1'),
            sampleIds: joinValues(sampleIds),
            sampleIdsDisplay: joinValuesTruncated(sampleIds)
        }];

        component.onFilterChange('sampleIds', 'S-12');

        expect(displayedIds(component)).toEqual(['a']);
    });

    it('does not re-apply the filter the container echoes back', () => {
        const emitted: OrderListFilter[] = [];
        component.filterChange.subscribe(filter => emitted.push(filter));
        component.rows = rows;

        component.onResultsFilterChange('complete');
        // What the container binds back is the very object that was emitted.
        component.filter = required(emitted[0], 'emitted filter');

        expect(emitted.length).toBe(1);
        expect(displayedIds(component)).toEqual(['a']);
    });
});

describe('OrderListViewComponent consent hint', () => {
    let component: OrderListViewComponent;

    beforeEach(() => {
        component = createComponent();
    });

    it('shows the hint for an empty list without data-save consent', () => {
        component.dataSaveAgreed = false;
        component.rows = [];

        expect(component.showConsentHint).toBe(true);
        expect(component.showNoOrdersHint).toBe(false);
    });

    it('shows the hint while the consent state is still unknown', () => {
        component.rows = [];

        expect(component.showConsentHint).toBe(true);
        expect(component.showNoOrdersHint).toBe(false);
    });

    it('hides the hint for an empty list when the user consented', () => {
        component.dataSaveAgreed = true;
        component.rows = [];

        expect(component.showConsentHint).toBe(false);
    });

    it('hides the hint as soon as the list has orders', () => {
        component.dataSaveAgreed = false;
        component.rows = rows;

        expect(component.showConsentHint).toBe(false);
        expect(component.showNoOrdersHint).toBe(false);
    });

    it('hides the hint when only the filter empties the table', () => {
        component.dataSaveAgreed = false;
        component.rows = rows;
        component.onFilterChange('fileName', 'no-such-file');

        expect(displayedIds(component)).toEqual([]);
        expect(component.showConsentHint).toBe(false);
    });
});

describe('OrderListViewComponent no-orders hint', () => {
    let component: OrderListViewComponent;

    beforeEach(() => {
        component = createComponent();
        component.dataSaveAgreed = true;
    });

    it('shows the hint when the consenting user has not sent an order yet', () => {
        component.rows = [];

        expect(component.showNoOrdersHint).toBe(true);
        expect(component.showConsentHint).toBe(false);
    });

    it('hides the hint as soon as the list has orders', () => {
        component.rows = rows;

        expect(component.showNoOrdersHint).toBe(false);
    });

    it('hides the hint when only the filter empties the table', () => {
        component.rows = rows;
        component.onFilterChange('fileName', 'no-such-file');

        expect(displayedIds(component)).toEqual([]);
        expect(component.showNoOrdersHint).toBe(false);
    });
});

describe('OrderListViewComponent "Neueste Analyse-Ergebnisse"', () => {
    let component: OrderListViewComponent;

    const order = (
        id: string,
        createdAt: string,
        results: string,
        lastResultsReceived: string | null
    ): OrderRow => ({
        ...row(id, results),
        createdAt: new Date(createdAt),
        lastResultsReceived: lastResultsReceived ? new Date(lastResultsReceived) : null
    });

    const sortedIds = (direction: 'asc' | 'desc'): string[] => {
        const sort = new MatSort();
        sort.active = 'lastResultsReceived';
        sort.direction = direction;
        return component.dataSource.sortData([...component.dataSource.data], sort).map(entry => entry.id);
    };

    beforeEach(() => {
        component = createComponent();
    });

    it('shows the date of the latest results', () => {
        const withResults = order('a', '2026-11-01T10:00:00Z', '2/5', '2026-11-17T10:00:00Z');

        expect(component.latestResultsDate(withResults)).toEqual(new Date('2026-11-17T10:00:00Z'));
    });

    it('shows no date while the order has no results (0/n)', () => {
        const withoutResults = order('a', '2026-11-01T10:00:00Z', '0/5', '2026-11-17T10:00:00Z');

        expect(component.latestResultsDate(withoutResults)).toBeNull();
    });

    it('filters on the date as displayed (DD.MM.YYYY)', () => {
        component.rows = [
            order('a', '2026-11-01T10:00:00Z', '1/5', '2026-11-17T10:00:00Z'),
            order('b', '2026-11-01T10:00:00Z', '1/5', '2026-11-12T10:00:00Z'),
            order('c', '2026-11-01T10:00:00Z', '0/5', null)
        ];
        component.onFilterChange('lastResultsReceived', '17.11.2026');

        expect(displayedIds(component)).toEqual(['a']);
    });

    it('sorts the latest results on top and orders without results at the bottom by upload date', () => {
        component.rows = [
            order('old-results', '2026-10-01T10:00:00Z', '1/5', '2026-11-02T10:00:00Z'),
            order('no-results-old', '2026-09-01T10:00:00Z', '0/5', null),
            order('new-results', '2026-09-15T10:00:00Z', '5/5', '2026-11-17T10:00:00Z'),
            order('no-results-newer', '2026-10-15T10:00:00Z', '0/3', null)
        ];

        expect(sortedIds('desc')).toEqual(['new-results', 'old-results', 'no-results-newer', 'no-results-old']);
    });

    it('puts an order uploaded after the latest results in the first row', () => {
        component.rows = [
            order('results', '2026-10-01T10:00:00Z', '1/5', '2026-11-17T10:00:00Z'),
            order('just-uploaded', '2026-11-26T10:00:00Z', '0/5', null),
            order('no-results-old', '2026-09-01T10:00:00Z', '0/5', null)
        ];

        expect(sortedIds('desc')).toEqual(['just-uploaded', 'results', 'no-results-old']);
    });

    it('keeps orders without results at the bottom when sorted ascending', () => {
        component.rows = [
            order('newer', '2026-10-01T10:00:00Z', '1/5', '2026-11-17T10:00:00Z'),
            order('none', '2026-11-26T10:00:00Z', '0/5', null),
            order('older', '2026-10-01T10:00:00Z', '1/5', '2026-11-02T10:00:00Z')
        ];

        expect(sortedIds('asc')).toEqual(['older', 'newer', 'none']);
    });

    it('breaks ties of the same import by upload date, newest first', () => {
        component.rows = [
            order('first', '2026-10-01T10:00:00Z', '1/5', '2026-11-17T10:00:00Z'),
            order('second', '2026-10-02T10:00:00Z', '1/5', '2026-11-17T10:00:00Z')
        ];

        expect(sortedIds('desc')).toEqual(['second', 'first']);
    });
});
