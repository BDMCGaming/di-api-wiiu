import type { Model, HydratedDocument } from 'mongoose';

export interface dServerMessage {
    message_id: string;
    message_subject: string;
    message_recipient: string;
    platform: string | null;
    date_sent: Date;
    read: Boolean;
    body: string;
    image_url: string | null;
}

export interface dServerMessageMethods {
    generateID(): Promise<void>;
}

interface dServerMessageQueryHelpers {}

export interface dServerMessageModel extends Model<dServerMessage, dServerMessageQueryHelpers, dServerMessageMethods> {}

export type HydratedServerMessageDocument = HydratedDocument<dServerMessage, dServerMessageMethods>;
