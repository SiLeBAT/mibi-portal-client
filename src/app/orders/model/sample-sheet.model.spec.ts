import { toSampleSheetFileName } from './sample-sheet.model';

describe('toSampleSheetFileName', () => {
    it.each([
        ['Einsendung.xlsx', 'Einsendung.pdf'],
        ['Proben Labor V18.xlsx', 'Proben Labor V18.pdf'],
        ['Einsendung.XLSX', 'Einsendung.pdf'],
        ['Version 1.2', 'Version 1.2.pdf'],
        ['', 'Probenbegleitschein.pdf'],
        [undefined, 'Probenbegleitschein.pdf']
    ])('names the PDF for %p %p', (orderFileName, expected) => {
        expect(toSampleSheetFileName(orderFileName)).toBe(expected);
    });
});
