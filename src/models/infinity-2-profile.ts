import { Schema, model } from 'mongoose';
import type { Model, HydratedDocument } from 'mongoose';

export interface dInfinity2Profile {
    swid: string;
    unlocks: Buffer;
    stats: string;
}

export interface dInfinity2ProfileMethods {}

interface dInfinity2ProfileQueryHelpers {}

export interface dInfinity2ProfileModel extends Model<dInfinity2Profile, dInfinity2ProfileQueryHelpers, dInfinity2ProfileMethods> {}

export type HydratedInfinity2ProfileDocument = HydratedDocument<dInfinity2Profile, dInfinity2ProfileMethods>;

const infinity2ProfileSchema = new Schema<dInfinity2Profile, dInfinity2ProfileModel, dInfinity2ProfileMethods>({
    swid: String,
    unlocks: Buffer,
    stats: String,
});

export const Infinity2Profile = model<dInfinity2Profile, dInfinity2ProfileModel>('infinity-2-profiles', infinity2ProfileSchema);
