import { Model, HydratedDocument } from 'mongoose';

export interface dUGC {
    id: string;
    name: string;
    version: number;
    original_size: number;
    compressed_size: number;
    description: string;
    _creatorID: string;
    creator_display_name: string;
    creator_platform_name: string;
    zone: string;
    type: string;
    last_updated: string;
    creation_date: string;
    download_count: number;
    likes: string[];
    characters_needed: number[];
    abilities_needed: number[];
    genres: number[];
    has_text_toy: boolean;
    leaderboard_info: {
        leaderboard_id: string;
        leaderboard_score_unit: string;
        leaderboard_sort: string;
    };
    visible_to_friends: boolean;
    toybox_data: string;
    object_counts: {
        [key: string]: number;
    };
    screenshot: {
        width: number;
        height: number;
        size: number;
        format: number;
        platform: number;
    };
    scope: string;
}

export interface dUGCMethods {
    generateID(): Promise<void>;
    generateLeaderboardID(): Promise<void>;
}

interface dUGCQueryHelpers {}

export interface UGCModel extends Model<dUGC, dUGCQueryHelpers, dUGCMethods> {}

export type HydratedUGCDocument = HydratedDocument<dUGC, dUGCMethods>;
