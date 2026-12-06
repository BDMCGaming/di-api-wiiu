import mongoose from 'mongoose';

import { LOG_ERROR } from './logger';
import { config } from '@/config_manager';
import { HydratedTickerEntryDocument } from '@/types/mongoose/ticker-entry';
import { mTickerEntry } from '@/models/ticker-entry';
import { tickerEntry } from '@/types/common/ticker-entry';
import { HydratedAccountDocument } from '@/types/mongoose/account';
import { Account } from '@/models/account';
import { token as Token, HydratedTokenDocument } from '@/models/token';
import { HydratedUGCDocument } from '@/types/mongoose/ugc';
import { UGC } from '@/models/ugc';
import { userInfinity1Toybox } from '@/types/common/infinity-1-toybox';
import { HydratedInfinity1ProfileDocument, Infinity1Profile } from '@/models/infinity-1-profile';
import { userUGC } from '@/types/common/ugc';
import { FriendEntry, HydratedFriendEntryDocument } from '@/models/friend-entry';
import { HydratedLeaderboardEntryDocument } from '@/types/mongoose/leaderboard-entry';
import { LeaderboardEntry } from '@/models/leaderboard-entry';
import { HydratedServerMessageDocument } from '@/types/mongoose/server-message';
import { userMessageRecord } from '@/types/common/message-record';
import { ServerMessage } from '@/models/server-message';
import { backendUGCSearchQuery } from '@/types/mongoose/ugc-search-query';

const connection_string: string = config.mongoose.connection_string;

let _connection: mongoose.Connection;

export async function connect(): Promise<void> {
    await mongoose.connect(connection_string);

    _connection = mongoose.connection;
    _connection.on('error', console.error.bind(console, 'connection error:'));
}

export function connection(): mongoose.Connection {
    return _connection;
}

export function verifyConnected(): void {
    if (!connection()) {
        throw new Error('Cannot make database requests without being connected');
    }
}

export async function getAccountByUsername(username: string): Promise<HydratedAccountDocument | null> {
    verifyConnected();

    return await Account.findOne<HydratedAccountDocument>({
        username: username,
    });
}

export async function getAccountBySWID(swid: string): Promise<HydratedAccountDocument | null> {
    verifyConnected();

    return await Account.findOne<HydratedAccountDocument>({
        swid: swid,
    });
}

export async function getAccountByEmail(email: string): Promise<HydratedAccountDocument | null> {
    verifyConnected();

    return await Account.findOne<HydratedAccountDocument>({
        'email.user_email': email,
    });
}
// TODO: These two functions will need to be changed if we implement other platforms.
export async function getAccountByAssertionID(assertionID: string): Promise<HydratedAccountDocument | null> {
    verifyConnected();

    return await Account.findOne<HydratedAccountDocument>({
        'connections.nintendo.id': assertionID,
    });
}

export async function getAccountByAssertionPlatformName(assertionName: string): Promise<HydratedAccountDocument | null> {
    verifyConnected();

    return await Account.findOne<HydratedAccountDocument>({
        'connections.nintendo.display_name': assertionName,
    });
}

export async function getAccountByToken(token: string): Promise<HydratedAccountDocument | null> {
    verifyConnected();

    const tokenDoc = await Token.findOne<HydratedTokenDocument>({
        token: token,
    });

    if (tokenDoc === null) {
        return null;
    }

    return await getAccountBySWID(tokenDoc.swid);
}

export async function doesUsernameExist(username: string): Promise<boolean> {
    verifyConnected();

    const account = await Account.findOne<HydratedAccountDocument>({
        username: username,
    });

    if (account) {
        return true;
    } else {
        return false;
    }
}

export async function doesEmailExist(username: string): Promise<boolean> {
    verifyConnected();

    const account = await Account.findOne<HydratedAccountDocument>({
        'emails.user_email': username,
    });

    if (account) {
        return true;
    } else {
        return false;
    }
}

export async function getFriends(swid: string): Promise<HydratedFriendEntryDocument[]> {
    verifyConnected();

    const friends: HydratedFriendEntryDocument[] = await FriendEntry.find({ swid1: swid }).exec();

    return friends;
}

export async function getFriendSwids(swid: string): Promise<string[]> {
    verifyConnected();

    const friends: HydratedFriendEntryDocument[] = await FriendEntry.find({ swid2: swid }).exec();

    let friendArray: string[] = [];

    for (const friend of friends) {
        friendArray.push(friend.swid1);
    }

    return friendArray;
}

export async function getTickerEntries(page: number, pageSize: number): Promise<tickerEntry[] | null> {
    verifyConnected();

    try {
        const queryResults: HydratedTickerEntryDocument[] = await mTickerEntry
            .find()
            .skip(pageSize * (page - 1))
            .limit(pageSize)
            .exec();

        const TickerEntries: tickerEntry[] = [];
        for (let i = 0; i < queryResults.length; i++) {
            const queryResult = queryResults[i];
            const TickerEntry: tickerEntry = {
                body: queryResult.body,
            };

            if (queryResult.title) {
                TickerEntry.title = queryResult.title;
            }

            if (queryResult.image) {
                TickerEntry.image = queryResult.image;
            }

            TickerEntries.push(TickerEntry);
        }

        return TickerEntries;
    } catch (error) {
        LOG_ERROR(`Error while fetching news entries: $(error)`);
        return null;
    }
}

export async function getInfinity1UGCList(page: number, pageSize: number, swid: string | null, scope: string): Promise<{ items: userInfinity1Toybox[] } | null> {
    verifyConnected();
    let queryResults: HydratedUGCDocument[] = [];

    if (scope == 'Private') {
        try {
            queryResults = await UGC.find()
                .skip(pageSize * (page - 1))
                .limit(pageSize)
                .where({ version: 1, creator: swid, scope: 'Private' })
                .exec();

            let toyboxes: userInfinity1Toybox[] = [];

            for (let i = 0; i < queryResults.length; i++) {
                const queryResult = queryResults[i];
                const toybox = {
                    _id: queryResult.id,
                    name: queryResult.name,
                    desc: queryResult.description,
                    creator: queryResult._creatorID,
                    zone: queryResult.zone,
                    last_update_time: queryResult.last_updated,
                };

                toyboxes.push(toybox);
            }
            return { items: toyboxes };
        } catch (error) {
            LOG_ERROR(`Error while fetching private toyboxes of user ${swid}: ${error}`);
            return null;
        }
    } else if (scope === 'Public') {
        try {
            queryResults = await UGC.find()
                .skip(pageSize * (page - 1))
                .limit(pageSize)
                .where({ version: 1, scope: 'Public' })
                .exec();

            let toyboxes: userInfinity1Toybox[] = [];

            for (let i = 0; i < queryResults.length; i++) {
                const queryResult = queryResults[i];
                const toybox = {
                    _id: queryResult.id,
                    orig_size: queryResult.original_size,
                    comp_size: queryResult.compressed_size,
                    name: queryResult.name,
                    desc: queryResult.description,
                    creator: queryResult._creatorID,
                    zone: queryResult.zone,
                    last_update_time: queryResult.last_updated,
                    creation_time: queryResult.creation_date,
                    rating: queryResult.likes.length,
                };

                toyboxes.push(toybox);
            }
            return { items: toyboxes };
        } catch (error) {
            LOG_ERROR(`Error while fetching public toyboxes: ${error}`);
            return null;
        }
    }

    return null;
}

export async function getUGCByID(id: string): Promise<HydratedUGCDocument | null> {
    verifyConnected();

    const toybox = UGC.findOne<HydratedUGCDocument>({ id: id });

    return toybox;
}

export async function getUGCByLeaderboardID(id: string): Promise<HydratedUGCDocument | null> {
    verifyConnected();

    const toybox = UGC.findOne<HydratedUGCDocument>({ 'leaderboard_info.leaderboard_id': id });

    return toybox;
}

export async function getInfinity1ProfileBySWID(swid: string): Promise<HydratedInfinity1ProfileDocument | null> {
    verifyConnected();

    const profile = Infinity1Profile.findOne<HydratedInfinity1ProfileDocument>({ swid: swid });

    return profile;
}

export async function getUGCList(page: number, pageSize: number, swid: string, scope: string, versions: number[], types: string[], genres: number[], character: number[], ability: number[]): Promise<[number, userUGC[]]> {
    verifyConnected();
    let queryResults: HydratedUGCDocument[] = [];

    if (scope == 'Private') {
        const query: backendUGCSearchQuery = { version: { $in: versions }, _creatorID: swid, type: { $in: types }, scope: 'Private' };

        if (genres.length !== 0) {
            query.genres = { $elemMatch: { $in: genres } };
        }

        if (character.length !== 0) {
            query.characters_needed = { $elemMatch: { $in: character } };
        }

        if (ability.length !== 0) {
            query.abilities_needed = { $elemMatch: { $in: ability } };
        }

        try {
            queryResults = await UGC.find()
                .skip(pageSize * (page - 1))
                .limit(pageSize)
                .where(query)
                .exec();

            const totalCount = await UGC.countDocuments(query);

            let toyboxes: userUGC[] = [];

            for (let i = 0; i < queryResults.length; i++) {
                const queryResult = queryResults[i];
                const toybox: userUGC = {
                    _id: queryResult.id,
                    name: queryResult.name,
                    desc: queryResult.description,
                    _creatorId: queryResult._creatorID,
                    creator_display_name: queryResult.creator_display_name,
                    creator_platform_name: queryResult.creator_platform_name,
                    type: queryResult.type,
                    last_update_time: queryResult.last_updated,
                    creation_time: queryResult.creation_date,
                    version: queryResult.version,
                    likes: {
                        count: queryResult.likes.length,
                    },
                    downloads: {
                        count: queryResult.download_count,
                    },
                    shared: queryResult.visible_to_friends,
                    user_can_like: false,
                    hasTextToy: queryResult.has_text_toy,
                    leaderboard_id: queryResult.leaderboard_info.leaderboard_id,
                    platform_performance: {
                        performance: 95,
                    },
                    _status: 3,
                    genres: queryResult.genres,
                };

                toyboxes.push(toybox);
            }
            return [totalCount, toyboxes];
        } catch (error) {
            LOG_ERROR(`Error while fetching private toyboxes of user ${swid}: ${error}`);
            return [0, []];
        }
    } else if (scope === 'Public') {
        const query: backendUGCSearchQuery = { version: { $in: versions }, type: { $in: types }, scope: 'Public' };

        if (genres.length !== 0) {
            query.genres = { $elemMatch: { $in: genres } };
        }

        if (character.length !== 0) {
            query.characters_needed = { $elemMatch: { $in: character } };
        }

        if (ability.length !== 0) {
            query.abilities_needed = { $elemMatch: { $in: ability } };
        }
        try {
            queryResults = await UGC.find()
                .skip(pageSize * (page - 1))
                .limit(pageSize)
                .where(query)
                .exec();

            const totalCount = await UGC.countDocuments(query);

            let toyboxes: userUGC[] = [];

            for (let i = 0; i < queryResults.length; i++) {
                const queryResult = queryResults[i];

                let canUserLike = true;

                if (queryResult.likes.includes(swid) || queryResult._creatorID === swid) {
                    canUserLike = false;
                }

                const toybox: userUGC = {
                    _id: queryResult.id,
                    name: queryResult.name,
                    desc: queryResult.description,
                    _creatorId: queryResult._creatorID,
                    creator_display_name: queryResult.creator_display_name,
                    creator_platform_name: queryResult.creator_platform_name,
                    type: queryResult.type,
                    last_update_time: queryResult.last_updated,
                    creation_time: queryResult.creation_date,
                    version: queryResult.version,
                    likes: {
                        count: queryResult.likes.length,
                    },
                    downloads: {
                        count: queryResult.download_count,
                    },
                    shared: queryResult.visible_to_friends,
                    user_can_like: canUserLike,
                    hasTextToy: queryResult.has_text_toy,
                    leaderboard_id: queryResult.leaderboard_info.leaderboard_id,
                    platform_performance: {
                        performance: 95,
                    },
                    _status: 3,
                    genres: queryResult.genres,
                };

                toyboxes.push(toybox);
            }
            return [totalCount, toyboxes];
        } catch (error) {
            LOG_ERROR(`Error while fetching public toyboxes: ${error}`);
            return [0, []];
        }
    }

    return [0, []];
}

export async function getUGCListBySwid(page: number, pageSize: number, creatorSwid: string, senderSwid: string, scope: string, versions: number[], types: string[], genres: number[], character: number[], ability: number[]): Promise<[number, userUGC[]]> {
    verifyConnected();
    let queryResults: HydratedUGCDocument[] = [];

    if (scope === 'Friends') {
        const query: backendUGCSearchQuery = { version: { $in: versions }, _creatorID: creatorSwid, type: { $in: types }, scope: 'Private', visible_to_friends: true };

        if (genres.length !== 0) {
            query.genres = { $elemMatch: { $in: genres } };
        }

        if (character.length !== 0) {
            query.characters_needed = { $elemMatch: { $in: character } };
        }

        if (ability.length !== 0) {
            query.abilities_needed = { $elemMatch: { $in: ability } };
        }

        try {
            queryResults = await UGC.find()
                .skip(pageSize * (page - 1))
                .limit(pageSize)
                .where(query)
                .exec();

            const totalCount = await UGC.countDocuments(query);

            let toyboxes: userUGC[] = [];

            for (let i = 0; i < queryResults.length; i++) {
                const queryResult = queryResults[i];

                let canUserLike = true;

                if (queryResult.likes.includes(senderSwid) || queryResult._creatorID === senderSwid) {
                    canUserLike = false;
                }

                const toybox: userUGC = {
                    _id: queryResult.id,
                    name: queryResult.name,
                    desc: queryResult.description,
                    _creatorId: queryResult._creatorID,
                    creator_display_name: queryResult.creator_display_name,
                    creator_platform_name: queryResult.creator_platform_name,
                    type: queryResult.type,
                    last_update_time: queryResult.last_updated,
                    creation_time: queryResult.creation_date,
                    version: queryResult.version,
                    likes: {
                        count: queryResult.likes.length,
                    },
                    downloads: {
                        count: queryResult.download_count,
                    },
                    shared: queryResult.visible_to_friends,
                    user_can_like: false,
                    hasTextToy: queryResult.has_text_toy,
                    leaderboard_id: queryResult.leaderboard_info.leaderboard_id,
                    platform_performance: {
                        performance: 95,
                    },
                    _status: 3,
                    genres: queryResult.genres,
                };

                toyboxes.push(toybox);
            }
            return [totalCount, toyboxes];
        } catch (error) {
            LOG_ERROR(`Error while fetching private toyboxes of user ${creatorSwid}: ${error}`);
            return [0, []];
        }
    } else {
        const query: backendUGCSearchQuery = { version: { $in: versions }, _creatorID: creatorSwid, type: { $in: types }, scope: 'Public' };

        if (genres.length !== 0) {
            query.genres = { $elemMatch: { $in: genres } };
        }

        if (character.length !== 0) {
            query.characters_needed = { $elemMatch: { $in: character } };
        }

        if (ability.length !== 0) {
            query.abilities_needed = { $elemMatch: { $in: ability } };
        }

        try {
            queryResults = await UGC.find()
                .skip(pageSize * (page - 1))
                .limit(pageSize)
                .where(query)
                .exec();

            const totalCount = await UGC.countDocuments(query);

            let toyboxes: userUGC[] = [];

            for (let i = 0; i < queryResults.length; i++) {
                const queryResult = queryResults[i];

                let canUserLike = true;

                if (queryResult.likes.includes(senderSwid) || queryResult._creatorID === senderSwid) {
                    canUserLike = false;
                }

                const toybox: userUGC = {
                    _id: queryResult.id,
                    name: queryResult.name,
                    desc: queryResult.description,
                    _creatorId: queryResult._creatorID,
                    creator_display_name: queryResult.creator_display_name,
                    creator_platform_name: queryResult.creator_platform_name,
                    type: queryResult.type,
                    last_update_time: queryResult.last_updated,
                    creation_time: queryResult.creation_date,
                    version: queryResult.version,
                    likes: {
                        count: queryResult.likes.length,
                    },
                    downloads: {
                        count: queryResult.download_count,
                    },
                    shared: queryResult.visible_to_friends,
                    user_can_like: canUserLike,
                    hasTextToy: queryResult.has_text_toy,
                    leaderboard_id: queryResult.leaderboard_info.leaderboard_id,
                    platform_performance: {
                        performance: 95,
                    },
                    _status: 3,
                    genres: queryResult.genres,
                };

                toyboxes.push(toybox);
            }
            return [totalCount, toyboxes];
        } catch (error) {
            LOG_ERROR(`Error while fetching private toyboxes of user ${creatorSwid}: ${error}`);
            return [0, []];
        }
    }
}

export async function getUGCListByTextQuery(page: number, pageSize: number, textQuery: string, swid: string, genres: number[], character: number[], ability: number[]): Promise<[number, userUGC[]]> {
    verifyConnected();

    const textQueryReplaced = RegExp.escape(textQuery);

    const query: backendUGCSearchQuery = { scope: 'Public', version: { $in: [2, 3] }, $or: [{ name: { $regex: textQueryReplaced } }, { description: { $regex: textQueryReplaced } }] };

    try {
        const queryResults = await UGC.find(query)
            .skip(pageSize * (page - 1))
            .limit(pageSize)
            .exec();

        const totalCount = await UGC.countDocuments(query);

        let toyboxes: userUGC[] = [];

        for (let i = 0; i < queryResults.length; i++) {
            const queryResult = queryResults[i];

            let canUserLike = true;

            if (queryResult.likes.includes(swid)) {
                canUserLike = false;
            }

            const toybox: userUGC = {
                _id: queryResult.id,
                name: queryResult.name,
                desc: queryResult.description,
                _creatorId: queryResult._creatorID,
                creator_display_name: queryResult.creator_display_name,
                creator_platform_name: queryResult.creator_platform_name,
                type: queryResult.type,
                last_update_time: queryResult.last_updated,
                creation_time: queryResult.creation_date,
                version: queryResult.version,
                likes: {
                    count: queryResult.likes.length,
                },
                downloads: {
                    count: queryResult.download_count,
                },
                shared: queryResult.visible_to_friends,
                user_can_like: canUserLike,
                hasTextToy: queryResult.has_text_toy,
                leaderboard_id: queryResult.leaderboard_info.leaderboard_id,
                platform_performance: {
                    performance: 95,
                },
                _status: 3,
                genres: queryResult.genres,
            };

            toyboxes.push(toybox);
        }

        return [totalCount, toyboxes];
    } catch (error) {
        LOG_ERROR(`Error while fetching toyboxes with query '${query}': ${error}`);
        return [0, []];
    }
}

export async function getLeaderboardEntriesByLeaderboardID(leaderboardID: string): Promise<HydratedLeaderboardEntryDocument[] | null> {
    verifyConnected();

    try {
        const queryResults: HydratedLeaderboardEntryDocument[] = await LeaderboardEntry.find({ leaderboardID: leaderboardID }).exec();
        return queryResults;
    } catch (error) {
        LOG_ERROR(`Error while fetching leaderboard entries for leaderboard ${leaderboardID}: ${error}`);
        return null;
    }
}

export async function getFriendsLeaderboardEntriesByLeaderboardID(leaderboardID: string, platformName: string): Promise<HydratedLeaderboardEntryDocument[] | null> {
    verifyConnected();

    const account = await getAccountByAssertionPlatformName(platformName);
    if (!account) {
        return null;
    }

    const friends = await getFriendSwids(account.swid);
    if (!friends) {
        return null;
    }

    friends.push(account.swid);

    try {
        const queryResults: HydratedLeaderboardEntryDocument[] = await LeaderboardEntry.find({ leaderboardID: leaderboardID, swid: friends }).exec();
        return queryResults;
    } catch (error) {
        LOG_ERROR(`Error while fetching friend leaderboard entries for leaderboard ${leaderboardID} and user ${account.swid}: ${error}`);
        return null;
    }
}

export async function getServerMessagesRecords(swid: string, limit: number): Promise<userMessageRecord[] | null> {
    verifyConnected();

    try {
        const queryResults: HydratedServerMessageDocument[] = await ServerMessage.find().limit(limit).where({ message_recipient: swid }).exec();

        let messageRecords: userMessageRecord[] = [];
        for (let i = 0; i < queryResults.length; i++) {
            const message: HydratedServerMessageDocument = queryResults[i];

            let messageSubject = {
                subject: message.message_subject,
                target_platform: '',
            };

            if (message.platform) {
                messageSubject.target_platform = message.platform;
            }

            const messageSubjectJSON = JSON.stringify(messageSubject);

            const messageRecord: userMessageRecord = {
                subject: messageSubjectJSON,
                id: message.message_id,
                flags: {
                    read: message.read,
                },
                dateReceived: String(Number(message.date_sent)),
            };

            messageRecords.push(messageRecord);
        }

        return messageRecords;
    } catch (error) {
        LOG_ERROR(`Error while fetching inbox of user ${swid}: ${error}`);
        return null;
    }
}
