import { NRLDTO, SampleWithResultsDTO } from '../../../core/model/response.model';
import { NRL } from '../../../samples/model/sample.enums';
import { toNrl } from '../../../samples/model/nrl';

/** A result column of an NRL: which resultData property it shows, under which header. */
export interface ResultColumnDefinition {
    key: string;
    header: string;
}

/** An NRL tab as shown in the results view secondary bar (ticket #875). */
export interface NrlTab {
    id: string;
    label: string;
    // Filename-safe token used in the CSV download names (ticket #786): the NRL
    // name, e.g. "NRL-AR", "KL-Vibrio" (ticket #886).
    fileToken: string;
    // Mouseover texts from the NRL store entry (ticket #885); only set for a
    // known NRL that has at least one of the texts.
    info?: NrlTabInfo;
}

/** Tooltip texts of an NRL tab; an empty string means the text is missing. */
export interface NrlTabInfo {
    fullName: string;
    pathogen: string;
}

type KnownNrl = Exclude<NRL, NRL.UNKNOWN>;

interface NrlResultsConfig {
    resultColumns: ResultColumnDefinition[];
}

// Header text = the resultData property name for now; pass a second argument
// once a column gets a label of its own.
function column(key: string, header: string = key): ResultColumnDefinition {
    return { key: key, header: header };
}

// Every BfR lab frames its own result columns the same way (ticket #924): the
// matrix BfR set in its test report first, then the lab's results, then the
// remark on the sample and, last, the remark on the order. The matrix may differ
// from the one the user uploaded.
const MATRIX_COLUMN = column('Matrix im BfR-Prüfbericht');
const SAMPLE_REMARK_COLUMN = column('Bemerkung zur Probe');
const ORDER_REMARK_COLUMN = column('Bemerkung zum Auftrag');

function labResultColumns(labColumns: ResultColumnDefinition[]): ResultColumnDefinition[] {
    return [MATRIX_COLUMN, ...labColumns, SAMPLE_REMARK_COLUMN, ORDER_REMARK_COLUMN];
}

// The lab-specific result columns per NRL as specified in tickets #876, #915
// and #924, without the shared frame above. The key is the resultData property
// name the LIMS delivers, which is also the header. One column per line, in
// display order, so adding, removing, reordering or relabelling a column
// touches exactly one line.
const NRL_VTEC_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('ehxA-Gen'),
    column('eae-Gen'),
    column('stx1-Gen'),
    column('stx2-Gen'),
    column('nleB-Gen'),
    column('stx-Subtyp'),
    column('Ergebnis'),
    column('Serotyp')
];

const KL_VIBRIO_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('VptoxR (297bp)'),
    column('tdh (425bp)'),
    column('trh (500bp)'),
    column('737bp, Identifikation als V. alginolyticus like sp.'),
    column('Spezies'),
    column('Befund')
];

// Shared by NRL-AR and NRL-AR-Kleb, which report the same results.
const NRL_AR_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('Wachstum MC+1FOT'),
    column('Wachstum auf ChromID CARBA-Agar'),
    column('Wachstum auf ChromID OXA-48-Agar'),
    column('MALDI Biotyper')
];

const NRL_STAPH_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('CHROMagar MRSA Koloniemorphologie'),
    column('Hämolyse'),
    column('spa-Typ'),
    column('SCCmec-Typ'),
    column('nuc/mecA/PVL/seb'),
    column('Diagnose'),
    column('MHK CHL'),
    column('MHK CIP'),
    column('MHK CLI'),
    column('MHK GEN'),
    column('MHK ERY'),
    column('MHK FOX'),
    column('MHK FUS'),
    column('MHK KAN'),
    column('MHK LZD'),
    column('MHK MUP'),
    column('MHK PEN'),
    column('MHK RIF'),
    column('MHK STR'),
    column('MHK SMX'),
    column('MHK SYN'),
    column('MHK TET'),
    column('MHK TIA'),
    column('MHK VAN'),
    column('MHK TMP'),
    column('Resistenztyp'),
    column('Resistenzprofil'),
    column('Messwert (VIDAS)'),
    column('Nachweis von SEA-SEE in der Probe (VIDAS)'),
    column('Messwert (Ridascreen)'),
    column('Nachweis von SEA-SEE in der Probe (Ridascreen)'),
    column('sea'),
    column('seb'),
    column('sec'),
    column('sed'),
    column('see'),
    column('seg'),
    column('seh'),
    column('sei'),
    column('sep'),
    column('ser'),
    column('Serotyp')
];

const L_BACILLUS_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('Phänotypie'),
    column('Diagnose'),
    column('cya-Gen (pXO1)'),
    column('capB-Gen (pXO2)'),
    column('nheA/B/C-Gene'),
    column('hblC/D/A-Gene'),
    column('cytK-1-Gen'),
    column('cytK-2-Gen'),
    column('ces-Gen'),
    column('Parasporale Kristalle'),
    column('Cereulid-Gehalt')
];

const L_CLOSTRIDIUM_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('Phänotypie'),
    column('Diagnose'),
    column('tcdA-Gen'),
    column('tcdB-Gen'),
    column('cdtA-Gen (binäres Toxin)'),
    column('Ribotyp'),
    column('cpa-Gen'),
    column('cpe-Gen'),
    column('cpb-Gen'),
    column('cpb2-Gen'),
    column('etx-Gen'),
    column('iap-Gen')
];

const KL_YERSINIA_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('Gattung'),
    column('Spezies'),
    column('Biotyp'),
    column('Serotyp'),
    column('O-Antigen'),
    column('ail (454bp)'),
    column('virF (700bp)'),
    column('O:3 (450bp)'),
    column('O:9 (837bp)')
];

const NRL_SALM_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('Serovar'),
    column('Seroformel')
];

// Specified in ticket #915. The specification listed some names with trailing
// spaces; they are trimmed here like every other key. Its remark columns used to
// be listed here in reverse order; the shared frame now puts them in the
// specified order (#924).
const NRL_CAMPY_RESULT_COLUMNS: ResultColumnDefinition[] = [
    column('Prüfbericht Spezies'),
    column('ResTyp_EUCAMP3'),
    column('ResProfil_EUCAMP3'),
    column('CIP'),
    column('ERY'),
    column('TET'),
    column('CHL'),
    column('GEN'),
    column('ETP')
];

// The single place that maps an NRL to its result columns. The Record type makes
// the compiler demand an entry for every NRL. The result set of NRL-Listeria is
// not specified yet, so it carries no result columns - not even the shared frame.
const nrlResultsConfig: Record<KnownNrl, NrlResultsConfig> = {
    [NRL.KL_Vibrio]: { resultColumns: labResultColumns(KL_VIBRIO_RESULT_COLUMNS) },
    [NRL.NRL_VTEC]: { resultColumns: labResultColumns(NRL_VTEC_RESULT_COLUMNS) },
    [NRL.L_Bacillus]: { resultColumns: labResultColumns(L_BACILLUS_RESULT_COLUMNS) },
    [NRL.NRL_AR]: { resultColumns: labResultColumns(NRL_AR_RESULT_COLUMNS) },
    [NRL.NRL_AR_Kleb]: { resultColumns: labResultColumns(NRL_AR_RESULT_COLUMNS) },
    [NRL.NRL_Campy]: { resultColumns: labResultColumns(NRL_CAMPY_RESULT_COLUMNS) },
    [NRL.NRL_Staph]: { resultColumns: labResultColumns(NRL_STAPH_RESULT_COLUMNS) },
    [NRL.NRL_Listeria]: { resultColumns: [] },
    [NRL.NRL_Salm]: { resultColumns: labResultColumns(NRL_SALM_RESULT_COLUMNS) },
    [NRL.L_Clostridium]: { resultColumns: labResultColumns(L_CLOSTRIDIUM_RESULT_COLUMNS) },
    [NRL.KL_Yersinia]: { resultColumns: labResultColumns(KL_YERSINIA_RESULT_COLUMNS) }
};

function isKnownNrl(value: string): value is KnownNrl {
    return Object.prototype.hasOwnProperty.call(nrlResultsConfig, value);
}

// NRL-AR-Kleb has no tab (and no tooltip texts) of its own: its samples are
// shown on, and downloaded with, the NRL-AR tab.
function tabNrlOf(nrl: NRL): NRL {
    return nrl === NRL.NRL_AR_Kleb ? NRL.NRL_AR : nrl;
}

function normalize(value: string): string {
    return value.trim().toLowerCase();
}

function erregerOf(sample: SampleWithResultsDTO): string {
    return sample.sampleData.pathogen_avv?.value ?? '';
}

// Resolves the NRL tab for a sample from the NRL the server assigned to it at
// upload (sampleMeta.nrl). Samples whose laboratory could not be determined
// ("Labor nicht erkannt") get a tab labelled with their raw Erreger value so no
// data is hidden; they carry no result columns.
function resolveNrlTab(sample: SampleWithResultsDTO): NrlTab {
    const nrl = tabNrlOf(toNrl(sample.sampleMeta?.nrl ?? ''));
    if (isKnownNrl(nrl)) {
        return { id: nrl, label: nrl, fileToken: nrl };
    }
    const label = erregerOf(sample) || 'Unbekannt';
    return {
        id: 'other:' + normalize(label),
        label: label,
        // Filename-safe fallback token: drop spaces and dots (e.g. "E. coli").
        fileToken: label.replace(/[\s.]+/g, '') || 'Unbekannt'
    };
}

/** Distinct NRLs present in the order, sorted alphabetically by label. */
export function deriveNrlTabs(samples: SampleWithResultsDTO[], nrls: NRLDTO[] = []): NrlTab[] {
    const byId = new Map<string, NrlTab>();
    samples.forEach(sample => {
        const tab = resolveNrlTab(sample);
        if (!byId.has(tab.id)) {
            byId.set(tab.id, tab);
        }
    });
    return [...byId.values()]
        .map(tab => withNrlInfo(tab, nrls))
        .sort((a, b) => a.label.localeCompare(b.label));
}

// The NRL store entries are keyed by the NRL name (NRLDTO.id), which is also the
// id of a known-NRL tab; fallback tabs never match.
function withNrlInfo(tab: NrlTab, nrls: NRLDTO[]): NrlTab {
    const nrl = nrls.find(entry => entry.id === tab.id);
    const fullName = nrl?.full_name?.trim() ?? '';
    const pathogen = nrl?.pathogen?.trim() ?? '';
    if (!isKnownNrl(tab.id) || (!fullName && !pathogen)) {
        return tab;
    }
    return { ...tab, info: { fullName: fullName, pathogen: pathogen } };
}

/** Samples belonging to the given NRL tab, preserving order. */
export function filterSamplesByNrl(samples: SampleWithResultsDTO[], nrlId: string): SampleWithResultsDTO[] {
    return samples.filter(sample => resolveNrlTab(sample).id === nrlId);
}

/** The result columns for the given NRL tab; none for an unknown/fallback tab. */
export function getResultColumns(nrlId: string): ResultColumnDefinition[] {
    return isKnownNrl(nrlId) ? nrlResultsConfig[nrlId].resultColumns : [];
}
