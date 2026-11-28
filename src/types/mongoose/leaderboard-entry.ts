import { Model, HydratedDocument } from 'mongoose';

export interface dLeaderboardEntry {
    leaderboardID: string;
    swid: string;
    displayName: string;
    value: number;
    updated_time: number;
}

export interface dLeaderboardEntryMethods {}

interface dLeaderboardEntryQueryHelpers {}

export interface LeaderboardEntryModel extends Model<dLeaderboardEntry, dLeaderboardEntryQueryHelpers, dLeaderboardEntryMethods> {}

export type HydratedLeaderboardEntryDocument = HydratedDocument<dLeaderboardEntry, dLeaderboardEntryMethods>;
