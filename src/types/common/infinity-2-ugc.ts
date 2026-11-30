// * User-facing type for Infinity 2.0

export interface userInfinity2UGC {
    _id: string;
    name: string;
    desc: string;
    _creatorId: string;
    creator_display_name: string;
    creator_platform_name: string;
    type: string;
    last_update_time: string;
    creation_time: string;
    version: number;
    likes: {
        count: number;
    };
    downloads: {
        count: number;
    };
    shared: boolean;
    user_can_like: boolean;
    hasTextToy: boolean;
    leaderboard_id: string;
    platform_performance: {
        performance: number; // * Perhaps we should attempt to calculate this based off the total object count eventually.
    };
    _status: number;
    genres: number[];
}
