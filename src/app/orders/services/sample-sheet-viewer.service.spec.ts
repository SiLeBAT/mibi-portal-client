import { Subject } from 'rxjs';
import { SampleSheetViewerService } from './sample-sheet-viewer.service';

describe('SampleSheetViewerService', () => {
    const URL_TO_PDF = 'http://portal/v2/orders/sample-sheets/token/Einsendung.pdf';

    let response: Subject<string>;
    let dataService: { getSampleSheetUrl: jest.Mock };
    let service: SampleSheetViewerService;
    let tab: { closed: boolean; close: jest.Mock; location: { href: string }; document: Document };
    let openSpy: jest.SpyInstance;

    beforeEach(() => {
        response = new Subject<string>();
        dataService = { getSampleSheetUrl: jest.fn(() => response) };
        service = new SampleSheetViewerService(dataService as never);
        tab = {
            closed: false,
            close: jest.fn(),
            location: { href: '' },
            document: document.implementation.createHTMLDocument('')
        };
        openSpy = jest.spyOn(window, 'open').mockReturnValue(tab as never);
    });

    afterEach(() => openSpy.mockRestore());

    it('opens a tab right away, before the link is known', () => {
        service.open('order-1', 'Einsendung.xlsx').subscribe();

        expect(openSpy).toHaveBeenCalledWith('', '_blank');
        expect(tab.document.body.textContent).toContain('Probenbegleitschein wird erstellt');
    });

    it('asks for the link under the PDF name derived from the order file', () => {
        service.open('order-1', 'Einsendung.xlsx').subscribe();

        expect(dataService.getSampleSheetUrl).toHaveBeenCalledWith('order-1', 'Einsendung.pdf');
    });

    it('sends the tab to the PDF and completes', () => {
        const complete = jest.fn();
        service.open('order-1', 'Einsendung.xlsx').subscribe({ complete: complete });

        response.next(URL_TO_PDF);
        response.complete();

        expect(tab.location.href).toBe(URL_TO_PDF);
        expect(complete).toHaveBeenCalled();
    });

    it('downloads the PDF when the browser blocked the tab', () => {
        openSpy.mockReturnValue(null);
        const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(jest.fn());
        service.open('order-1', 'Einsendung.xlsx').subscribe();

        response.next(URL_TO_PDF);

        const link = click.mock.instances[0] as unknown as HTMLAnchorElement;
        expect(link.href).toBe(URL_TO_PDF);
        expect(link.download).toBe('Einsendung.pdf');
        click.mockRestore();
    });

    it('does nothing when the user closed the tab in the meantime', () => {
        service.open('order-1', 'Einsendung.xlsx').subscribe();
        tab.closed = true;

        response.next(URL_TO_PDF);

        expect(tab.location.href).toBe('');
    });

    it('closes the tab and passes the error on when the link cannot be had', () => {
        const error = jest.fn();
        service.open('order-1', 'Einsendung.xlsx').subscribe({ error: error });

        response.error(new Error('server down'));

        expect(tab.close).toHaveBeenCalled();
        expect(error).toHaveBeenCalled();
    });

    describe('address names', () => {
        const linkNameOf = (call: number) => dataService.getSampleSheetUrl.mock.calls[call][1];

        it('gives orders with the same file name different addresses', () => {
            service.open('order-1', 'Einsendung.xlsx').subscribe();
            service.open('order-2', 'Einsendung.xlsx').subscribe();
            service.open('order-3', 'Einsendung.xlsx').subscribe();

            expect([linkNameOf(0), linkNameOf(1), linkNameOf(2)]).toEqual([
                'Einsendung.pdf',
                'Einsendung (2).pdf',
                'Einsendung (3).pdf'
            ]);
        });

        it('keeps the address of an order opened again', () => {
            service.open('order-1', 'Einsendung.xlsx').subscribe();
            service.open('order-2', 'Einsendung.xlsx').subscribe();
            service.open('order-1', 'Einsendung.xlsx').subscribe();

            expect(linkNameOf(2)).toBe('Einsendung.pdf');
        });

        it('leaves orders with different file names alone', () => {
            service.open('order-1', 'Einsendung.xlsx').subscribe();
            service.open('order-2', 'Andere.xlsx').subscribe();

            expect(linkNameOf(1)).toBe('Andere.pdf');
        });
    });
});
