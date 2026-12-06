import { Schema, model } from 'mongoose';
import { dServerMessage, dServerMessageModel, dServerMessageMethods } from '@/types/mongoose/server-message';

const serverMessageSchema = new Schema<dServerMessage, dServerMessageModel, dServerMessageMethods>({
    message_id: {
        type: String,
        required: true,
    },
    message_subject: {
        type: String,
        required: true,
    },
    message_recipient: {
        type: String,
        required: true,
    },
    platform: {
        type: String,
        default: null,
    },
    date_sent: {
        type: Date,
        default: new Date(),
    },
    read: {
        type: Boolean,
        default: false,
    },
    body: {
        type: String,
        required: true,
    },
    image_url: String,
});

serverMessageSchema.method('generateID', async function generateID(): Promise<void> {
    const id = crypto.randomUUID();
    this.message_id = id;
});

export const ServerMessage = model<dServerMessage, dServerMessageModel>('messages', serverMessageSchema);
