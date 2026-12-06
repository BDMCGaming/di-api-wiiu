import { Schema, model } from 'mongoose';
import { dUGCReport, dUGCReportModel, dUGCReportMethods } from '@/types/mongoose/ugc-report';

const UGCReportSchema = new Schema<dUGCReport, dUGCReportModel, dUGCReportMethods>({
    report_id: {
        type: String,
        required: true,
    },
    toybox_id: {
        type: String,
        required: true,
    },
    toybox_owner: {
        type: String,
        required: true,
    },
    reported_by: {
        type: String,
        required: true,
    },
    platform_reported_on: {
        type: String,
        required: true,
    },
    reason: {
        type: String,
        required: true,
    },
    description: String,
    creation_date: {
        type: Date,
        required: true,
        default: new Date(),
    },
    resolved: {
        type: Boolean,
        default: false,
    },
    moderation_note: String,
    resolved_on: Date,
});

UGCReportSchema.method('generateID', async function generateID(): Promise<void> {
    // * No idea what the ID originally was, but a GUID will work.
    const id = crypto.randomUUID();
    this.report_id = id;
});

export const UGCReport = model<dUGCReport, dUGCReportModel>('reports', UGCReportSchema);
