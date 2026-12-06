import { getFriendsLeaderboardEntriesByLeaderboardID, getLeaderboardEntriesByLeaderboardID, getUGCByLeaderboardID } from '@/database';
import { HydratedLeaderboardEntryDocument } from '@/types/mongoose/leaderboard-entry';
import { LeaderboardEntry } from '@/models/leaderboard-entry';
import express from 'express';
import moment from 'moment';
import { userInfinity2LeaderboardEntry } from '@/types/common/infinity-2-leaderboard-entry';

const router: express.Router = express.Router();

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/leaderboard/v1/:id
 * Description: Gets the leaderboards for a specified leaderboard ID
 */

router.post('/v3/leaderboards/:id', async (request: express.Request, response: express.Response) => {
    const leaderboardID = request.params.id;
    const timeRange = request.query.roll;
    const friendsOnly = request.query.friends;
    const limit = request.query.limit;
    const playerDisplayName = request.body.id;

    let leaderboardEntryDocuments: HydratedLeaderboardEntryDocument[] | null = null;

    if (!leaderboardID || !timeRange || friendsOnly === null || limit === null) {
        return response.status(400).send();
    }

    // TODO - Overrides per built-in leaderboards as we find them.

    // * Override for Toybox Speedway leaderboards
    if (String(leaderboardID).startsWith('KRT_')) {
        if (friendsOnly === 'true') {
            leaderboardEntryDocuments = await getFriendsLeaderboardEntriesByLeaderboardID(String(leaderboardID), playerDisplayName);
        } else {
            leaderboardEntryDocuments = await getLeaderboardEntriesByLeaderboardID(String(leaderboardID));
        }

        if (!leaderboardEntryDocuments) {
            return response.json({
                name: 'Leaderboard',
                locid: 'en-US',
                sort: 'asc',
                type: 'time',
                views: [
                    {
                        _id: 'Leaderboard',
                        items: [],
                    },
                ],
            });
        }

        leaderboardEntryDocuments.sort((a, b) => a.value - b.value);

        const items: userInfinity2LeaderboardEntry[] = [];

        for (let i = 0; i < leaderboardEntryDocuments.length; i++) {
            const document = leaderboardEntryDocuments[i];

            let isPlayer: boolean = false;
            if (document.displayName === playerDisplayName) {
                isPlayer = true;
            }

            const leaderboardEntry: userInfinity2LeaderboardEntry = {
                _id: document.displayName,
                rank: i + 1,
                value: document.value,
                isPlayer: isPlayer,
            };

            items.push(leaderboardEntry);
        }

        items.splice(Number(limit));

        return response.json({
            _id: leaderboardID,
            name: 'Leaderboard',
            locid: 'en-US',
            sort: 'asc',
            type: 'time',
            views: [
                {
                    _id: 'Leaderboards',
                    items,
                },
            ],
        });
    } else if (String(leaderboardID).includes('_')) {
        if (friendsOnly === 'true') {
            leaderboardEntryDocuments = await getFriendsLeaderboardEntriesByLeaderboardID(String(leaderboardID), playerDisplayName);
        } else {
            leaderboardEntryDocuments = await getLeaderboardEntriesByLeaderboardID(String(leaderboardID));
        }

        if (!leaderboardEntryDocuments) {
            return response.json({
                name: 'Leaderboard',
                locid: 'en-US',
                sort: 'asc',
                type: 'time',
                views: [
                    {
                        _id: 'Leaderboard',
                        items: [],
                    },
                ],
            });
        }

        leaderboardEntryDocuments.sort((a, b) => a.value - b.value);

        const items: userInfinity2LeaderboardEntry[] = [];

        for (let i = 0; i < leaderboardEntryDocuments.length; i++) {
            const document = leaderboardEntryDocuments[i];

            let isPlayer: boolean = false;
            if (document.displayName === playerDisplayName) {
                isPlayer = true;
            }

            const leaderboardEntry: userInfinity2LeaderboardEntry = {
                _id: document.displayName,
                rank: i + 1,
                value: document.value,
                isPlayer: isPlayer,
            };

            items.push(leaderboardEntry);
        }

        items.splice(Number(limit));

        return response.json({
            _id: leaderboardID,
            name: 'Leaderboard',
            locid: 'en-US',
            sort: 'desc',
            type: 'score',
            views: [
                {
                    _id: leaderboardID,
                    items,
                },
            ],
        });
    }

    const toybox = await getUGCByLeaderboardID(String(leaderboardID));

    if (toybox === null) {
        return response.status(400).send();
    }

    if (friendsOnly === 'true') {
        leaderboardEntryDocuments = await getFriendsLeaderboardEntriesByLeaderboardID(String(leaderboardID), playerDisplayName);
    } else {
        leaderboardEntryDocuments = await getLeaderboardEntriesByLeaderboardID(String(leaderboardID));
    }

    console.log();

    if (!leaderboardEntryDocuments) {
        return response.json({
            name: 'Leaderboard',
            locid: 'en-US',
            sort: toybox.leaderboard_info.leaderboard_sort,
            type: toybox.leaderboard_info.leaderboard_score_unit,
            views: [
                {
                    _id: 'Leaderboard',
                    items: [],
                },
            ],
        });
    }

    if (toybox.leaderboard_info.leaderboard_sort === 'desc') {
        leaderboardEntryDocuments.sort((a, b) => b.value - a.value);
    } else {
        leaderboardEntryDocuments.sort((a, b) => a.value - b.value);
    }

    const items: userInfinity2LeaderboardEntry[] = [];

    for (let i = 0; i < leaderboardEntryDocuments.length; i++) {
        const document = leaderboardEntryDocuments[i];

        let isPlayer: boolean = false;
        if (document.displayName === playerDisplayName) {
            isPlayer = true;
        }

        const leaderboardEntry: userInfinity2LeaderboardEntry = {
            _id: document.displayName,
            rank: i + 1,
            value: document.value,
            isPlayer: isPlayer,
        };

        items.push(leaderboardEntry);
    }

    items.splice(Number(limit));

    return response.json({
        _id: leaderboardID,
        name: 'Leaderboard',
        locid: 'en-US', // * Unsure what this value is, but seems to go unused.
        sort: toybox.leaderboard_info.leaderboard_sort,
        type: toybox.leaderboard_info.leaderboard_score_unit,
        views: [
            {
                _id: 'Leaderboards',
                items,
            },
        ],
    });
});

/**
 * [PUT]
 * Replacement for: https://api.disney.com/infinity/leaderboard/v1/:id
 * Description: Places a user's score with a leaderboard
 */

router.put('/v3/leaderboards/updatescore/:id', async (request: express.Request, response: express.Response) => {
    const leaderboardID = request.params.id;
    const displayName = request.body.id;
    const swid = request.body.swid;
    const value = Number(request.body.score);

    if (!leaderboardID) {
        return response.status(400).send();
    }

    if (!displayName) {
        return response.status(400).send();
    }

    if (!swid) {
        return response.status(400).send();
    }

    if (value === undefined) {
        return response.status(400).send();
    }

    await LeaderboardEntry.findOneAndUpdate(
        { leaderboardID: leaderboardID, swid: swid },
        {
            leaderboardID: leaderboardID,
            swid: swid,
            displayName: displayName,
            value: value,
            updated_time: moment().unix(),
        },
        { upsert: true }
    );

    return response.status(200).send();
});

export default router;
