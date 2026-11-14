import { Schema, Types, model } from 'mongoose';
import { dUGC, dUGCMethods, UGCModel } from '@/types/mongoose/ugc';

const UGCSchema = new Schema<dUGC, UGCModel, dUGCMethods>({
    id: String,
    version: Number,
    original_size: Number,
    compressed_size: Number,
    name: String,
    description: String,
    _creatorID: String,
    creator_display_name: String,
    creator_platform_name: String,
    zone: String,
    type: String,
    last_updated: String,
    creation_date: String,
    download_count: {
        type: Number,
        default: 0,
    },
    likes: {
        type: [String],
    },
    characters_needed: {
        type: [Number],
    },
    abilities_needed: {
        type: [Number],
    },
    genres: {
        type: [Number],
    },
    has_text_toy: Boolean,
    leaderboard_info: {
        leaderboard_id: String,
        leaderboard_score_unit: Number,
        leaderboard_sort: Number,
    },
    visible_to_friends: Boolean,
    object_counts: {
        type: Map,
        of: Number,
    },
    screenshot: {
        width: Number,
        height: Number,
        size: Number,
        format: Number,
        platform: Number,
    },
    scope: String,
});

UGCSchema.method('generateID', async function generateID(): Promise<void> {
    // * No idea what the ID originally was, but a GUID will work.
    const id = crypto.randomUUID();
    this.id = id;
});

UGCSchema.method('generateLeaderboardID', async function generateID(): Promise<void> {
    const id = crypto.randomUUID();
    this.leaderboard_info.leaderboard_id = id;
});

export const UGC = model<dUGC, UGCModel>('ugc', UGCSchema);
