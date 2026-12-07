import { NRLDTO, SampleWithResultsDTO } from '../../../core/model/response.model';
import { NRL } from '../../../samples/model/sample.enums';
import { required } from '../../../shared/model/invariant';
import {
    deriveNrlTabs,
    filterSamplesByNrl,
    getResultColumns
} from './nrl-results-catalog';

const sample = (nrl: string, erreger: string = ''): SampleWithResultsDTO =>
    ({
        sampleData: { pathogen_avv: { value: erreger } },
        sampleMeta: { nrl: nrl },
        results: []
    }) as unknown as SampleWithResultsDTO;

describe('deriveNrlTabs', () => {
    it('labels each tab and names its download file after the NRL (#886)', () => {
        const tabs = deriveNrlTabs([
            sample(NRL.NRL_AR, 'Escherichia coli'),
            sample(NRL.NRL_Salm, 'Salmonella Brandenburg')
        ]);

        expect(tabs).toEqual([
            { id: 'NRL-AR', label: 'NRL-AR', fileToken: 'NRL-AR' },
            { id: 'NRL-Salm', label: 'NRL-Salm', fileToken: 'NRL-Salm' }
        ]);
    });

    // The server assigned the NRL at upload; the Erreger is not evaluated again.
    it('assigns by the NRL stored at upload, whatever the Erreger says', () => {
        const tab = required(deriveNrlTabs([sample(NRL.NRL_VTEC, 'Escherichia coli')])[0], 'tab');

        expect(tab.id).toBe('NRL-VTEC');
    });

    it('accepts the long laboratory name as stored NRL', () => {
        const [tab] = deriveNrlTabs([sample('NRL für Salmonella', 'Salmonella')]);

        expect(tab).toEqual({ id: 'NRL-Salm', label: 'NRL-Salm', fileToken: 'NRL-Salm' });
    });

    it('shows NRL-AR-Kleb samples on the NRL-AR tab instead of a tab of their own', () => {
        expect(deriveNrlTabs([sample(NRL.NRL_AR_Kleb, 'Klebsiella pneumoniae')])).toEqual([
            { id: 'NRL-AR', label: 'NRL-AR', fileToken: 'NRL-AR' }
        ]);
        expect(deriveNrlTabs([
            sample(NRL.NRL_AR_Kleb, 'Klebsiella pneumoniae'),
            sample(NRL.NRL_AR, 'Escherichia coli')
        ]).map(tab => tab.id)).toEqual(['NRL-AR']);
    });

    it('returns one distinct tab per NRL, sorted alphabetically by label', () => {
        const tabs = deriveNrlTabs([
            sample(NRL.KL_Yersinia, 'Yersinia enterocolitica'),
            sample(NRL.NRL_Salm, 'Salmonella'),
            sample(NRL.NRL_VTEC, 'Escherichia coli O157'),
            sample(NRL.NRL_Salm, 'Salmonella'),
            sample(NRL.NRL_AR, 'Escherichia coli')
        ]);

        expect(tabs.map(tab => tab.label)).toEqual(['KL-Yersinia', 'NRL-AR', 'NRL-Salm', 'NRL-VTEC']);
    });

    it('gives a sample without a recognized laboratory a fallback tab from its Erreger value', () => {
        const [tab] = deriveNrlTabs([sample(NRL.UNKNOWN, 'Aeromonas spp.')]);

        expect(tab).toEqual({
            id: 'other:aeromonas spp.',
            label: 'Aeromonas spp.',
            fileToken: 'Aeromonasspp'
        });
    });

    it('falls back to "Unbekannt" when neither laboratory nor Erreger value is known', () => {
        const tab = required(deriveNrlTabs([sample('', '')])[0], 'tab');

        expect(tab.id).toBe('other:unbekannt');
        expect(tab.fileToken).toBe('Unbekannt');
    });

    describe('tooltip info from the NRL store (#885)', () => {
        const nrl = (id: string, fullName?: string, pathogen?: string): NRLDTO =>
            ({ id: id, full_name: fullName, pathogen: pathogen }) as unknown as NRLDTO;

        it('attaches the full name and pathogen texts of the matching NRL', () => {
            const [tab] = deriveNrlTabs(
                [sample(NRL.NRL_AR, 'Escherichia coli')],
                [nrl('NRL-Salm', 'NRL für Salmonellen'), nrl('NRL-AR', ' NRL für Antibiotikaresistenz ', 'Erreger: Enterokokken')]
            );

            expect(tab?.info).toEqual({ fullName: 'NRL für Antibiotikaresistenz', pathogen: 'Erreger: Enterokokken' });
        });

        it('keeps a single text and leaves the missing one empty', () => {
            const [tab] = deriveNrlTabs([sample(NRL.NRL_AR)], [nrl('NRL-AR', 'NRL für Antibiotikaresistenz')]);

            expect(tab?.info).toEqual({ fullName: 'NRL für Antibiotikaresistenz', pathogen: '' });
        });

        it('sets no info when the NRL has no texts or is not in the store', () => {
            const tabs = deriveNrlTabs([sample(NRL.NRL_AR), sample(NRL.NRL_Salm)], [nrl('NRL-AR', ' ', '')]);

            expect(tabs.map(tab => tab.info)).toEqual([undefined, undefined]);
        });

        it('gives an NRL-AR tab with only NRL-AR-Kleb samples the NRL-AR texts', () => {
            const [tab] = deriveNrlTabs(
                [sample(NRL.NRL_AR_Kleb)],
                [nrl('NRL-AR', 'NRL für Antibiotikaresistenz', 'Erreger: Enterokokken')]
            );

            expect(tab?.info).toEqual({ fullName: 'NRL für Antibiotikaresistenz', pathogen: 'Erreger: Enterokokken' });
        });

        it('sets no info on a fallback tab', () => {
            const [tab] = deriveNrlTabs([sample(NRL.UNKNOWN, 'Aeromonas spp.')], [nrl('other:aeromonas spp.', 'x', 'y')]);

            expect(tab?.info).toBeUndefined();
        });
    });
});

describe('filterSamplesByNrl', () => {
    it('keeps only the given NRL\'s samples, preserving order', () => {
        const ecoli1 = sample(NRL.NRL_AR, 'Escherichia coli');
        const salm = sample(NRL.NRL_Salm, 'Salmonella');
        const ecoli2 = sample(NRL.NRL_AR, 'Escherichia coli ESBL-bildend');

        expect(filterSamplesByNrl([ecoli1, salm, ecoli2], 'NRL-AR')).toEqual([ecoli1, ecoli2]);
        expect(filterSamplesByNrl([ecoli1, salm, ecoli2], 'NRL-Salm')).toEqual([salm]);
    });

    it('includes the NRL-AR-Kleb samples in the NRL-AR tab, preserving order', () => {
        const ecoli = sample(NRL.NRL_AR, 'Escherichia coli');
        const kleb = sample(NRL.NRL_AR_Kleb, 'Klebsiella pneumoniae');
        const salm = sample(NRL.NRL_Salm, 'Salmonella');

        expect(filterSamplesByNrl([kleb, salm, ecoli], 'NRL-AR')).toEqual([kleb, ecoli]);
        expect(filterSamplesByNrl([kleb, salm, ecoli], 'NRL-AR-Kleb')).toEqual([]);
    });
});

// The complete result column sets per NRL as specified in
// mpc876_Setup-results-columns_20261126.xlsx (tickets #876, #915, #924), in
// display order. Names with trailing spaces in the specification are trimmed:
// the keys must match the LIMS resultData properties exactly (#915).
const specifiedColumns: Partial<Record<NRL, string[]>> = {
    [NRL.KL_Vibrio]: [
        'Matrix im BfR-Prüfbericht',
        'VptoxR (297bp)',
        'tdh (425bp)',
        'trh (500bp)',
        '737bp, Identifikation als V. alginolyticus like sp.',
        'Spezies',
        'Befund',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.KL_Yersinia]: [
        'Matrix im BfR-Prüfbericht',
        'Gattung',
        'Spezies',
        'Biotyp',
        'Serotyp',
        'O-Antigen',
        'ail (454bp)',
        'virF (700bp)',
        'O:3 (450bp)',
        'O:9 (837bp)',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.L_Bacillus]: [
        'Matrix im BfR-Prüfbericht',
        'Phänotypie',
        'Diagnose',
        'cya-Gen (pXO1)',
        'capB-Gen (pXO2)',
        'nheA/B/C-Gene',
        'hblC/D/A-Gene',
        'cytK-1-Gen',
        'cytK-2-Gen',
        'ces-Gen',
        'Parasporale Kristalle',
        'Cereulid-Gehalt',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.L_Clostridium]: [
        'Matrix im BfR-Prüfbericht',
        'Phänotypie',
        'Diagnose',
        'tcdA-Gen',
        'tcdB-Gen',
        'cdtA-Gen (binäres Toxin)',
        'Ribotyp',
        'cpa-Gen',
        'cpe-Gen',
        'cpb-Gen',
        'cpb2-Gen',
        'etx-Gen',
        'iap-Gen',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.NRL_AR]: [
        'Matrix im BfR-Prüfbericht',
        'Wachstum MC+1FOT',
        'Wachstum auf ChromID CARBA-Agar',
        'Wachstum auf ChromID OXA-48-Agar',
        'MALDI Biotyper',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.NRL_AR_Kleb]: [
        'Matrix im BfR-Prüfbericht',
        'Wachstum MC+1FOT',
        'Wachstum auf ChromID CARBA-Agar',
        'Wachstum auf ChromID OXA-48-Agar',
        'MALDI Biotyper',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.NRL_Campy]: [
        'Matrix im BfR-Prüfbericht',
        'Prüfbericht Spezies',
        'ResTyp_EUCAMP3',
        'ResProfil_EUCAMP3',
        'CIP',
        'ERY',
        'TET',
        'CHL',
        'GEN',
        'ETP',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.NRL_Salm]: [
        'Matrix im BfR-Prüfbericht',
        'Serovar',
        'Seroformel',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.NRL_Staph]: [
        'Matrix im BfR-Prüfbericht',
        'CHROMagar MRSA Koloniemorphologie',
        'Hämolyse',
        'spa-Typ',
        'SCCmec-Typ',
        'nuc/mecA/PVL/seb',
        'Diagnose',
        'MHK CHL',
        'MHK CIP',
        'MHK CLI',
        'MHK GEN',
        'MHK ERY',
        'MHK FOX',
        'MHK FUS',
        'MHK KAN',
        'MHK LZD',
        'MHK MUP',
        'MHK PEN',
        'MHK RIF',
        'MHK STR',
        'MHK SMX',
        'MHK SYN',
        'MHK TET',
        'MHK TIA',
        'MHK VAN',
        'MHK TMP',
        'Resistenztyp',
        'Resistenzprofil',
        'Messwert (VIDAS)',
        'Nachweis von SEA-SEE in der Probe (VIDAS)',
        'Messwert (Ridascreen)',
        'Nachweis von SEA-SEE in der Probe (Ridascreen)',
        'sea',
        'seb',
        'sec',
        'sed',
        'see',
        'seg',
        'seh',
        'sei',
        'sep',
        'ser',
        'Serotyp',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ],
    [NRL.NRL_VTEC]: [
        'Matrix im BfR-Prüfbericht',
        'ehxA-Gen',
        'eae-Gen',
        'stx1-Gen',
        'stx2-Gen',
        'nleB-Gen',
        'stx-Subtyp',
        'Ergebnis',
        'Serotyp',
        'Bemerkung zur Probe',
        'Bemerkung zum Auftrag'
    ]
};

describe('getResultColumns', () => {
    const specifiedSets = Object.entries(specifiedColumns) as [NRL, string[]][];

    it.each(specifiedSets)('returns the %s result columns as specified, in display order', (nrl, keys) => {
        expect(getResultColumns(nrl).map(column => column.key)).toEqual(keys);
    });

    // Ticket #924: the same frame around every lab's own results.
    it.each(specifiedSets)('frames the %s results with matrix first and the remarks last', nrl => {
        const keys = getResultColumns(nrl).map(column => column.key);

        expect(keys[0]).toBe('Matrix im BfR-Prüfbericht');
        expect(keys.slice(-2)).toEqual(['Bemerkung zur Probe', 'Bemerkung zum Auftrag']);
        expect(keys).not.toContain('Bemerkung');
    });

    // A resultData property exists only once per result, so a repeated key
    // would show the same value in two columns.
    it.each(specifiedSets)('uses every key only once for %s', nrl => {
        const keys = getResultColumns(nrl).map(column => column.key);

        expect(new Set(keys).size).toBe(keys.length);
    });

    it('heads each column with its resultData key', () => {
        expect(getResultColumns('NRL-Salm')).toEqual([
            { key: 'Matrix im BfR-Prüfbericht', header: 'Matrix im BfR-Prüfbericht' },
            { key: 'Serovar', header: 'Serovar' },
            { key: 'Seroformel', header: 'Seroformel' },
            { key: 'Bemerkung zur Probe', header: 'Bemerkung zur Probe' },
            { key: 'Bemerkung zum Auftrag', header: 'Bemerkung zum Auftrag' }
        ]);
        expect(getResultColumns('KL-Vibrio')).toContainEqual({ key: 'tdh (425bp)', header: 'tdh (425bp)' });
    });

    it('gives NRL-AR-Kleb the same columns as NRL-AR', () => {
        expect(getResultColumns('NRL-AR-Kleb')).toEqual(getResultColumns('NRL-AR'));
    });

    // This column set is not specified yet.
    it('returns no columns for an NRL without a known result set', () => {
        expect(getResultColumns('NRL-Listeria')).toEqual([]);
    });

    it('returns no columns for a fallback tab', () => {
        expect(getResultColumns('other:aeromonas spp.')).toEqual([]);
        expect(getResultColumns(NRL.UNKNOWN)).toEqual([]);
    });
});
