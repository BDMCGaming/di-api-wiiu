// * Mongoose Search Query for UGC
export interface backendUGCSearchQuery {
    version?: {
        $in: number[];
    };
    _creatorID?: string;
    type?: {
        $in: string[];
    };
    characters_needed?: {
        $elemMatch: {
            $in: number[];
        };
    };
    abilities_needed?: {
        $elemMatch: {
            $in: number[];
        };
    };
    genres?: {
        $elemMatch: {
            $in: number[];
        };
    };
    visible_to_friends?: boolean;
    scope: string;
    $or?: [
        {
            name: {
                $regex: string;
            };
        },
        {
            description: {
                $regex: string;
            };
        },
    ];
}
