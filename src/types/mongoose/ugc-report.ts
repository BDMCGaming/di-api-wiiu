import type { Model, HydratedDocument } from 'mongoose';

export interface dUGCReport {
    report_id: string;
    toybox_id: string;
    toybox_owner: string;
    reported_by: string;
    platform_reported_on: string;
    reason: string;
    description: string | null;
    creation_date: Date;
    resolved: boolean;
    moderation_note: string | null;
    resolved_on: Date | null;
}

export interface dUGCReportMethods {
    generateID(): Promise<void>;
}

interface dUGCReportQueryHelpers {}

export interface dUGCReportModel extends Model<dUGCReport, dUGCReportQueryHelpers, dUGCReportMethods> {}

export type HydratedUGCReportDocument = HydratedDocument<dUGCReport, dUGCReportMethods>;
