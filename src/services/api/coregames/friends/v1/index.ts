import express from 'express';
import { getAccountByAssertionID, getAccountBySWID, getFriends } from '@/database';
import { FriendEntry, HydratedFriendEntryDocument } from '@/models/friend-entry';
import friendsAccountMiddleware from '@/middleware/friends_account';

const router: express.Router = express.Router();

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/friends/v1
 * Description: Sends the user's network friend list to the server
 */

router.post('/coregames/friends/v1', friendsAccountMiddleware, async (request: express.Request, response: express.Response) => {
    const friends: HydratedFriendEntryDocument[] = await getFriends(request.account!.swid);

    if (!friends) {
        return response.json({ total_count: 0, items: [] });
    }

    for (const entry of request.body) {
        const networkID = entry.network_id;
        const networkName = entry.network_name;

        if (!networkName || !networkID) {
            continue;
        }

        if (!friends.find((friend) => friend.friend_assertion_id === networkID)) {
            const account = await getAccountByAssertionID(entry.network_id);

            if (!account) {
                continue;
            }

            await FriendEntry.create({ swid1: request.account!.swid, swid2: account.swid, friend_assertion_id: networkID, friend_display_name: networkName });
        }
    }

    return response.json({});
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/coregames/friends/v1
 * Description: Gets a user's Disney friend list
 */

router.get('/coregames/friends/v1', friendsAccountMiddleware, async (request: express.Request, response: express.Response) => {
    const friends: HydratedFriendEntryDocument[] = await getFriends(request.account!.swid);

    if (!friends) {
        return response.json({ total_count: 0, items: [] });
    }

    const items: { network_id: string; network_name: string; swid: string; disney_name: string }[] = [];

    for (const friend of friends) {
        const account = await getAccountBySWID(friend.swid2);

        if (!account) {
            continue;
        }

        items.push({ network_id: friend.friend_assertion_id, network_name: friend.friend_display_name, swid: friend.swid2, disney_name: account?.displayName });
    }

    return response.json({ total_count: items.length, items });
});

export default router;
