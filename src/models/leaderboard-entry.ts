import mongoose from 'mongoose';
import { HydratedLeaderboardEntryDocument, dLeaderboardEntry, dLeaderboardEntryMethods, LeaderboardEntryModel } from '@/types/mongoose/leaderboard-entry';

const LeaderboardEntrySchema = new mongoose.Schema<dLeaderboardEntry, LeaderboardEntryModel, dLeaderboardEntryMethods>({
    leaderboardID: String,
    swid: String,
    displayName: String,
    value: Number,
    updated_time: Number,
});

export const LeaderboardEntry = mongoose.model<dLeaderboardEntry, LeaderboardEntryModel>('leaderboard-entries', LeaderboardEntrySchema);
