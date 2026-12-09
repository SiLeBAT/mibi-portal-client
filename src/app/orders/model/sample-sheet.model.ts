// MPC-926: the Probenbegleitschein is named like the order in the "Dateiname"
// column: Einsendung.xlsx -> Einsendung.pdf. The server applies the same rule
// to the name the PDF is saved under; this one only makes the address of the
// opened tab readable.
export function toSampleSheetFileName(orderFileName: string | undefined): string {
    const baseName = (orderFileName ?? '').trim().replace(/\.(xlsx|xlsm|xls|json)$/i, '');
    return (baseName || 'Probenbegleitschein') + '.pdf';
}

/** The order list asks for the Probenbegleitschein of this order. */
export interface SampleSheetRequest {
    orderId: string;
    fileName: string;
}
