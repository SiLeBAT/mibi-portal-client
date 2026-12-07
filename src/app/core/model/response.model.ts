import { EmailNotificationSettings } from './email-notification-settings.model';
import { OrderDTO, AnnotatedOrderDTO, AnnotatedSampleDataDTO, SampleMetaDTO } from './shared-dto.model';

export interface TokenRefreshResponseDTO {
    readonly refresh: boolean;
    readonly token: string;
}
export interface RegistrationRequestResponseDTO {
    readonly registerRequest: boolean;
    readonly email: string;
}

export interface PasswordResetRequestResponseDTO {
    readonly passwordResetRequest: boolean;
    readonly email: string;
}

export interface PasswordResetResponseDTO {
    readonly passwordReset: boolean;
}

export interface ActivationResponseDTO {
    readonly activation: boolean;
    readonly username: string;
}

export interface TokenizedUserDTO {
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly instituteId: string;
    readonly token: string;
    readonly dataSaveAgreed: boolean;
    readonly dataSaveViewed: boolean;
    readonly emailNotificationSettings: EmailNotificationSettings;
}

export interface UserConsentResponseDTO {
    readonly dataSaveAgreed: boolean;
    readonly dataSaveViewed: boolean;
}

export interface OrderDeletionResultDTO {
    readonly deletedOrderCount: number;
}

export type UserEmailNotificationResponseDTO = EmailNotificationSettings;

export interface SystemInformationResponseDTO {
    readonly version: string;
    readonly lastChange: string;
    readonly supportContact: string;
    // Version of the client bundle the server currently serves. Optional: it is
    // empty when no bundle is deployed next to the server (development) and
    // absent when talking to a server from before the field was introduced.
    readonly clientVersion?: string;
}
export interface InstituteDTO {
    readonly id: string;
    readonly short: string;
    readonly name: string;
    readonly addendum: string;
    readonly city: string;
    readonly zip: string;
    readonly phone: string;
    readonly fax: string;
    readonly email: string[];
}

export interface ClientDashboardInfoDTO {
    clientDashboardInfo: ClientDashboardInfo;
}

export interface ClientDashboardInfo {
    readonly name: string;
    readonly isActive: boolean;
}

export interface ZomoPlanFileCollectionDTO {
    zomoPlanFiles: ZomoPlanFileInfo[];
}

export interface ZomoPlanFileInfo {
    readonly year: string;
    readonly id: string;
}

export interface ZomoPlanFileData {
    readonly blob: Blob;
    readonly fileName: string;
}

export interface NRLDTO {
    readonly id: string;
    // Anchored regex patterns matched against a sample's Erreger to find its NRL.
    readonly selector: string[];
    // Display texts for the results-view tab tooltip (ticket #885); editable in
    // the dashboard, optional in the DB.
    readonly full_name?: string;
    readonly pathogen?: string;
    readonly standardProcedures: AnalysisProcedureDTO[];
    readonly optionalProcedures: AnalysisProcedureDTO[];
}

export interface AnalysisProcedureDTO {
    readonly value: string;
    readonly key: number;
}

export interface NRLCollectionDTO {
    readonly nrls: NRLDTO[];
}
export interface InstituteCollectionDTO {
    readonly institutes: InstituteDTO[];
}

export interface OrderCollectionDTO {
    orders: OrderEntryDTO[];
}

export interface OrderEntryDTO {
    id: string;
    createdAt: Date;
    sampleCount: number;
    version: string;
    fileName: string;
    nrls: string[];
    pathogens: string[];
    sampleIds: string[];
    sampleIdsAVV: string[];
    results: string;
    // When BfR results last arrived for a sample of this order; null (or absent,
    // for an older backend) while no results have arrived yet.
    lastResultsReceived?: Date | null;
    samples?: SampleWithResultsDTO[];
}

// The LIMS delivers result values as JSON as they are: text, but also numbers
// (e.g. "Biotyp": 4, "MHK CIP": 0.5) and null for an empty measurement.
export type ResultDataValueDTO = string | number | boolean | null;
export type ResultDataDTO = Record<string, ResultDataValueDTO>;

export interface ResultDTO {
    id: string;
    position: number;
    resultData: ResultDataDTO;
}

export interface SampleWithResultsDTO {
    id: string;
    position: number;
    sampleData: AnnotatedSampleDataDTO;
    sampleMeta?: SampleMetaDTO;
    results: ResultDTO[];
}

export interface SamplesWithResultsCollectionDTO {
    orderId: string;
    samples: SampleWithResultsDTO[];
}

export interface PutSamplesXLSXResponseDTO {
    readonly data: string;
    readonly fileName: string;
    readonly type: string;
}

export interface PutSamplesJSONResponseDTO {
    order: OrderDTO;
}

export interface PutValidatedResponseDTO {
    order: AnnotatedOrderDTO;
}

export interface PostSubmittedResponseDTO {
    order: AnnotatedOrderDTO;
    // False when the BfR received the order but the confirmation copy could not
    // be mailed back to the sender. Absent on responses from an older server.
    customerCopySent?: boolean;
}

export interface FaqEntryDTO {
    q: string;
    a: string;
}

export interface FaqSectionDTO {
    title: string;
    url: string;
    faq: FaqEntryDTO[];
}

export interface FaqResponseDTO {
    topFaq: FaqEntryDTO[];
    sections: FaqSectionDTO[];
}

