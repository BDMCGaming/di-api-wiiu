import { Schema, model } from 'mongoose';
import type { Model, HydratedDocument } from 'mongoose';

export interface dInfinity3Profile {
    swid: string;
    unlocks: Buffer;
    stats: string;
    prestige_xp: number;
}

export interface dInfinity3ProfileMethods {}

interface dInfinity3ProfileQueryHelpers {}

export interface dInfinity3ProfileModel extends Model<dInfinity3Profile, dInfinity3ProfileQueryHelpers, dInfinity3ProfileMethods> {}

export type HydratedInfinity3ProfileDocument = HydratedDocument<dInfinity3Profile, dInfinity3ProfileMethods>;

const infinity3ProfileSchema = new Schema<dInfinity3Profile, dInfinity3ProfileModel, dInfinity3ProfileMethods>({
    swid: String,
    unlocks: Buffer,
    stats: String,
    prestige_xp: Number,
});

export const Infinity3Profile = model<dInfinity3Profile, dInfinity3ProfileModel>('infinity-3-profiles', infinity3ProfileSchema);
