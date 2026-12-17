import { Subject, of } from 'rxjs';
import { showBannerSOA } from '../../../core/state/core.actions';
import { OrderListFilter, emptyOrderListFilter } from '../../model/order-list-filter.model';
import { OrderListContainerComponent } from './order-list-container.component';

const storeStub = () => ({
    pipe: () => of([]),
    dispatch: jest.fn()
});

const filterFor = (results: OrderListFilter['results']): OrderListFilter => ({
    ...emptyOrderListFilter(),
    results: results
});

describe('OrderListContainerComponent', () => {
    it('starts with the filter stored for the current browser session', () => {
        const stored = filterFor('complete');
        const filterStorage = { load: jest.fn(() => stored), save: jest.fn() };

        const component = new OrderListContainerComponent(
            storeStub() as never,
            filterStorage as never,
            {} as never
        );

        expect(component.filter).toBe(stored);
    });

    it('stores every filter change so it survives leaving the list', () => {
        const filterStorage = {
            load: jest.fn(() => emptyOrderListFilter()),
            save: jest.fn()
        };
        const component = new OrderListContainerComponent(
            storeStub() as never,
            filterStorage as never,
            {} as never
        );

        const changed = filterFor('partial');
        component.onFilterChange(changed);

        expect(component.filter).toBe(changed);
        expect(filterStorage.save).toHaveBeenCalledWith(changed);
    });

    describe('Probenbegleitschein', () => {
        const setup = () => {
            const store = storeStub();
            const filterStorage = { load: jest.fn(() => emptyOrderListFilter()), save: jest.fn() };
            const response = new Subject<never>();
            const viewer = { open: jest.fn(() => response) };
            const component = new OrderListContainerComponent(
                store as never,
                filterStorage as never,
                viewer as never
            );
            return { component: component, store: store, viewer: viewer, response: response };
        };

        it('opens the sheet of the clicked order and shows it as loading', () => {
            const { component, viewer } = setup();

            component.onOpenSampleSheet({ orderId: 'order-1', fileName: 'Einsendung.xlsx' });

            expect(viewer.open).toHaveBeenCalledWith('order-1', 'Einsendung.xlsx');
            expect(component.loadingSampleSheetIds().has('order-1')).toBe(true);
        });

        it('ignores further clicks while the sheet is generated', () => {
            const { component, viewer } = setup();

            component.onOpenSampleSheet({ orderId: 'order-1', fileName: 'Einsendung.xlsx' });
            component.onOpenSampleSheet({ orderId: 'order-1', fileName: 'Einsendung.xlsx' });

            expect(viewer.open).toHaveBeenCalledTimes(1);
        });

        it('stops loading once the sheet is shown', () => {
            const { component, response, store } = setup();

            component.onOpenSampleSheet({ orderId: 'order-1', fileName: 'Einsendung.xlsx' });
            response.complete();

            expect(component.loadingSampleSheetIds().has('order-1')).toBe(false);
            expect(store.dispatch).not.toHaveBeenCalled();
        });

        it('stops loading and shows an error banner when it fails', () => {
            const { component, response, store } = setup();

            component.onOpenSampleSheet({ orderId: 'order-1', fileName: 'Einsendung.xlsx' });
            response.error(new Error('server down'));

            expect(component.loadingSampleSheetIds().has('order-1')).toBe(false);
            expect(store.dispatch).toHaveBeenCalledWith(
                showBannerSOA({ predefined: 'sampleSheetFailure' })
            );
        });
    });
});
