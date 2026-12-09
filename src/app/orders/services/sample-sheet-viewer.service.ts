import { Injectable } from '@angular/core';
import { Observable, defer } from 'rxjs';
import { ignoreElements, tap } from 'rxjs/operators';
import { DataService } from '../../core/services/data.service';
import { toSampleSheetFileName } from '../model/sample-sheet.model';

/**
 * MPC-926: shows the Probenbegleitschein of an order in a new browser tab,
 * where the user can save or print it.
 *
 * The tab opens a link to the PDF on the server rather than a copy held by the
 * portal, so the browser knows the file's real name: it shows it, and offers
 * it when the PDF is saved. The address holds only that name, so two orders
 * with the same file name get different addresses - "Einsendung.pdf",
 * "Einsendung (2).pdf" - or saving one tab could store the other's PDF.
 *
 * The tab is opened right away, while the click is still being handled:
 * browsers block tabs opened later. It shows a short note until the link is
 * known. Should the browser block the tab anyway, the PDF is downloaded instead.
 */
@Injectable({
    providedIn: 'root'
})
export class SampleSheetViewerService {
    private static readonly PENDING_TEXT = 'Der Probenbegleitschein wird erstellt …';

    // The address name each order's PDF was opened under, in this session.
    private readonly linkNames = new Map<string, string>();

    constructor(private dataService: DataService) {}

    /**
     * Completes once the tab is on its way to the PDF; generating the PDF is
     * then shown by the browser's own loading indicator in that tab. Must be
     * subscribed to synchronously from the user's click.
     */
    open(orderId: string, orderFileName: string): Observable<never> {
        return defer(() => {
            const linkName = this.linkNameFor(orderId, toSampleSheetFileName(orderFileName));
            const tab = this.openPendingTab();
            return this.dataService.getSampleSheetUrl(orderId, linkName).pipe(
                tap({
                    next: url => this.show(url, linkName, tab),
                    error: () => tab?.close()
                }),
                ignoreElements()
            );
        });
    }

    private linkNameFor(orderId: string, fileName: string): string {
        const known = this.linkNames.get(orderId);
        if (known) {
            return known;
        }
        const taken = new Set(this.linkNames.values());
        const baseName = fileName.replace(/\.pdf$/, '');
        let linkName = fileName;
        for (let n = 2; taken.has(linkName); n++) {
            linkName = `${baseName} (${n}).pdf`;
        }
        this.linkNames.set(orderId, linkName);
        return linkName;
    }

    private openPendingTab(): Window | null {
        const tab = window.open('', '_blank');
        if (tab) {
            tab.document.title = 'Probenbegleitschein';
            tab.document.body.textContent = SampleSheetViewerService.PENDING_TEXT;
        }
        return tab;
    }

    private show(url: string, fileName: string, tab: Window | null): void {
        if (!tab) {
            this.download(url, fileName);
            return;
        }
        // A tab the user has already closed means they no longer want the PDF.
        if (!tab.closed) {
            tab.location.href = url;
        }
    }

    private download(url: string, fileName: string): void {
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
    }
}
