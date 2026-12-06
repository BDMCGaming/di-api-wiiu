import express from 'express';
import { HydratedUGCDocument } from '@/types/mongoose/ugc';
import { UGC } from '@/models/ugc';
import { getCDNFileStream, uploadCDNAsset } from '@/util';
import { connection as databaseConnection, getFriendSwids, getUGCList, getUGCByID, getUGCListByTextQuery, getUGCListBySwid } from '@/database';
import moment from 'moment';
import multipartV2Middleware from '@/middleware/multipartv2';
import { Readable } from 'stream';
import { ReadStream } from 'fs';
import { LOG_ERROR } from '@/logger';
import pako from 'pako';
import { stringify } from 'lossless-json';
import infinity3AccountMiddleware from '@/middleware/infinity3_account';
import { sendToyboxCreationMessageToFriends } from '@/inbox-utils';
import { userUGC } from '@/types/common/ugc';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/private/toybox?page=%s&page_size=%s&sort_field=%s&sort_direction=%s&versions=%s&types=%s
 * Description: Gets all personal toyboxes from the user's collection
 */

router.get('/v3/ugc/wiiu/private/toybox', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const page = Number(request.query.page);
    const pageSize = Number(request.query.page_size);
    const sortField = request.query.sort_field;
    const sortDirection = request.query.sort_direction;
    const versions = String(request.query.versions);
    const types = String(request.query.types);

    if (!page) {
        return response.status(400).send();
    }

    if (!pageSize) {
        return response.status(400).send();
    }

    if (!sortField) {
        return response.status(400).send();
    }

    if (!sortDirection) {
        return response.status(400).send();
    }

    if (!versions) {
        return response.status(400).send();
    }

    if (!types) {
        return response.status(400).send();
    }

    const versionArray = versions.split(',').map((version) => Number(version));
    const typeArray = types.split(',');

    if (request.query.creators) {
        const friends = await getFriendSwids(String(request.query.creators));

        const user = (await friends).find((id) => id === request.account!.swid);

        if (user !== request.account!.swid) {
            return response.status(403).send();
        }

        const [totalCount, items] = await getUGCListBySwid(page, pageSize, String(request.query.creators), request.account!.swid, 'Friends', versionArray, typeArray, [], [], []);

        items.sort((a, b) => a.name.localeCompare(b.name));

        return response.json({ page_size: pageSize, page_count: 1, total_items: totalCount, items });
    }

    const [totalCount, items] = await getUGCList(page, pageSize, request.account!.swid, 'Private', versionArray, typeArray, [], [], []);

    items.sort((a, b) => a.name.localeCompare(b.name));

    return response.json({ page_size: pageSize, page_count: 1, total_items: totalCount, items });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/private/toybox
 * Description: Uploads a toybox to the user's personal toybox collection
 */

router.post('/v3/ugc/wiiu/private/toybox', infinity3AccountMiddleware, multipartV2Middleware, async (request: express.Request, response: express.Response) => {
    const losslessToybox = request.body.losslessArgs.levels;
    const toybox = request.body.args.levels;
    const name = request.body.losslessArgs.name;
    const desc = request.body.losslessArgs.desc;
    const sharedToFriends = request.body.losslessArgs.shared;
    const type = request.body.losslessArgs.type;
    let supportsLeaderboard: boolean = request.body.losslessArgs.supports_leaderboard;
    const hasTextToy = request.body.losslessArgs.hasTextToy;

    const width = request.screenshotArgs.width as number;
    const height = request.screenshotArgs.height as number;
    const size = request.screenshotArgs.size as number;
    const format = request.screenshotArgs.format as number;
    const platform = request.screenshotArgs.platform as number;

    if (name === undefined) {
        return response.status(400).send();
    }

    if (desc === undefined) {
        return response.status(400).send();
    }

    if (sharedToFriends === undefined) {
        return response.status(400).send();
    }

    if (type === undefined) {
        return response.status(400).send();
    }

    if (supportsLeaderboard === undefined) {
        return response.status(400).send();
    }

    if (hasTextToy === undefined) {
        return response.status(400).send();
    }

    if (width === undefined) {
        return response.status(400).send();
    }

    if (height === undefined) {
        return response.status(400).send();
    }

    if (size === undefined) {
        return response.status(400).send();
    }

    if (format === undefined) {
        return response.status(400).send();
    }

    if (platform === undefined) {
        return response.status(400).send();
    }

    if (toybox.setheader === undefined || toybox.setbody === undefined || !toybox.slot0 === undefined || !toybox.slotheader === undefined) {
        return response.status(400).send();
    }

    const objectCount: Record<string, number> = {};

    let leaderboardScoreUnitsValue = -1;
    let leaderboardSortValue = -1;

    // * Parse portions of the toybox for info that we need

    const leaderboardEligibility = toybox.setHeader.RumpusSaveGame.LEADERBOARD_ELIGIBLE;

    if (leaderboardEligibility === undefined) {
        supportsLeaderboard = false;
    } else {
        supportsLeaderboard = leaderboardEligibility;
    }

    for (const zoneName in toybox.slot0.slot.zone) {
        const zone = toybox.slot0.slot.zone[zoneName];

        const createIDs = zone.rumpus.RumpusSaveGame.CreateId as string[];

        if (createIDs.length === 0) {
            // * Empty toybox. While it is clutter in the UGC list, it is allowed. Break here so that we don't error later with the property IDs.
            break;
        }

        for (const ID of createIDs) {
            objectCount[String(ID)] = (objectCount[ID] || 0) + 1;
        }

        const propertyIDs = zone.rumpus.RumpusSaveGame.PropertyID as number[];
        const propertyTypes = zone.rumpus.RumpusSaveGame.PropertyType as number[];
        const propertyIntValues = zone.rumpus.RumpusSaveGame.PropertyIntValue as number[];

        // * Hacky loop to remove non-ints from the properties. (Remove property types 3 and 4)
        for (let i = propertyTypes.length - 1; i >= 0; i--) {
            if (propertyTypes[i] === 3 || propertyTypes[i] === 4) {
                propertyIDs.splice(i, 1);
            }
        }

        // * Hacky loop and check to find the index of the leaderboard type and order
        let index: number = -1;
        for (let i = propertyIDs.length - 1; i >= 0; i--) {
            if (propertyIDs[i] === 6 && propertyIDs[i + 1] === 7 && propertyIDs[i + 2] === 14) {
                index = i;
                break;
            }
        }

        if (index != -1) {
            leaderboardScoreUnitsValue = propertyIntValues[index];
            leaderboardSortValue = propertyIntValues[index + 1];
        }
    }

    let leaderboardScoreUnits: string = '';
    let leaderboardSort: string = '';

    if (leaderboardScoreUnitsValue !== -1 && leaderboardSortValue !== -1) {
        if (leaderboardScoreUnitsValue === 1) {
            leaderboardScoreUnits = 'Time';
        } else {
            leaderboardScoreUnits = 'Score';
        }

        if (leaderboardSortValue === 0) {
            leaderboardSort = 'desc';
        } else {
            leaderboardSort = 'asc';
        }
    }

    let ugc: HydratedUGCDocument;

    const session = await databaseConnection().startSession();
    await session.startTransaction();
    try {
        ugc = await UGC.create({
            version: 2,
            name: name,
            description: desc,
            _creatorID: request.account!.swid,
            creator_display_name: request.account?.displayName,
            creator_platform_name: request.account?.connections.nintendo.display_name,
            type: type,
            last_updated: moment().unix().toString(),
            creation_date: moment().unix().toString(),
            has_text_toy: hasTextToy,
            leaderboard_info: {
                leaderboard_score_unit: leaderboardScoreUnits,
                leaderboard_sort: leaderboardSort,
            },
            visible_to_friends: sharedToFriends,
            object_counts: objectCount,
            screenshot: request.screenshotArgs,
            scope: 'Private',
        });

        await ugc.generateID();
        if (supportsLeaderboard) {
            await ugc.generateLeaderboardID();
        }

        const compressedToybox = pako.gzip(JSON.stringify(losslessToybox));

        await uploadCDNAsset(`ugc/${toybox._creatorID}/${toybox.id}.bin`, Buffer.from(compressedToybox));
        await uploadCDNAsset(`ugc/screenshots/${toybox.id}/screenshot.bin`, request.screenshot);

        await ugc.save({ session });
        await session.commitTransaction();
    } catch (error) {
        LOG_ERROR('[POST] /v3/ugc/wiiu/private/toybox: ' + error);

        await session.abortTransaction();

        return response.status(503).send();
    }

    await sendToyboxCreationMessageToFriends(ugc.name, ugc.creator_platform_name, request.account!.swid, 'wiiu', 'Friends');

    return response.json({ _id: ugc.id, _creatorID: ugc._creatorID, name: ugc.name, desc: ugc.description, shared: ugc.visible_to_friends, creation_time: ugc.creation_date, object_counts: ugc.object_counts });
});

/**
 * [PUT]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/private/toybox
 * Description: Modifies a toybox that belongs to the user's personal collection
 */

router.put('/v3/ugc/wiiu/private/toybox/:id', infinity3AccountMiddleware, multipartV2Middleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = request.body.losslessArgs.levels;
    const name = request.body.losslessArgs.name;
    const desc = request.body.losslessArgs.desc;
    const sharedToFriends = request.body.losslessArgs.shared;
    const type = request.body.losslessArgs.type;
    const supportsLeaderboard = request.body.losslessArgs.supports_leaderboard;
    const hasTextToy = request.body.losslessArgs.hasTextToy;

    const width = request.screenshotArgs.width as number;
    const height = request.screenshotArgs.height as number;
    const size = request.screenshotArgs.size as number;
    const format = request.screenshotArgs.format as number;
    const platform = request.screenshotArgs.platform as number;

    if (name === undefined) {
        return response.status(400).send();
    }

    if (desc === undefined) {
        return response.status(400).send();
    }

    if (sharedToFriends === undefined) {
        return response.status(400).send();
    }

    if (type === undefined) {
        return response.status(400).send();
    }

    if (supportsLeaderboard === undefined) {
        return response.status(400).send();
    }

    if (hasTextToy === undefined) {
        return response.status(400).send();
    }

    if (width === undefined) {
        return response.status(400).send();
    }

    if (height === undefined) {
        return response.status(400).send();
    }

    if (size === undefined) {
        return response.status(400).send();
    }

    if (format === undefined) {
        return response.status(400).send();
    }

    if (platform === undefined) {
        return response.status(400).send();
    }

    if (toybox.setheader === undefined || toybox.setbody === undefined || !toybox.slot0 === undefined || !toybox.slotheader === undefined) {
        return response.status(400).send();
    }

    const oldToybox = await getUGCByID(id);

    if (!oldToybox) {
        return response.status(204).send();
    }

    if (oldToybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    const objectCount: Record<string, number> = {};

    let leaderboardScoreUnitsValue = -1;
    let leaderboardSortValue = -1;

    // * Parse portions of the toybox for info that we need
    for (const zoneName in toybox.slot0.slot.zone) {
        const zone = toybox.slot0.slot.zone[zoneName];

        const createIDs = zone.rumpus.RumpusSaveGame.CreateId as string[];

        if (createIDs.length === 0) {
            // * Empty toybox. While it is clutter in the UGC list, it is allowed. Break here so that we don't error later with the property IDs.
            break;
        }

        for (const ID of createIDs) {
            objectCount[String(ID)] = (objectCount[ID] || 0) + 1;
        }

        const propertyIDs = zone.rumpus.RumpusSaveGame.PropertyID as number[];
        const propertyTypes = zone.rumpus.RumpusSaveGame.PropertyType as number[];
        const propertyIntValues = zone.rumpus.RumpusSaveGame.PropertyIntValue as number[];

        // * Hacky loop to remove non-ints from the properties. (Remove property types 3 and 4)
        for (let i = propertyTypes.length - 1; i >= 0; i--) {
            if (propertyTypes[i] === 3 || propertyTypes[i] === 4) {
                propertyIDs.splice(i, 1);
            }
        }

        // * Hacky loop and check to find the index of the leaderboard type and order
        let index: number = -1;
        for (let i = propertyIDs.length - 1; i >= 0; i--) {
            if (propertyIDs[i] === 6 && propertyIDs[i + 1] === 7 && propertyIDs[i + 2] === 14) {
                index = i;
                break;
            }
        }

        if (index != -1) {
            leaderboardScoreUnitsValue = propertyIntValues[index];
            leaderboardSortValue = propertyIntValues[index + 1];
        }
    }

    let leaderboardScoreUnits: string = '';
    let leaderboardSort: string = '';

    if (leaderboardScoreUnitsValue !== -1 && leaderboardSortValue !== -1) {
        if (leaderboardScoreUnitsValue === 1) {
            leaderboardScoreUnits = 'Time';
        } else {
            leaderboardScoreUnits = 'Score';
        }

        if (leaderboardSortValue === 0) {
            leaderboardSort = 'desc';
        } else {
            leaderboardSort = 'asc';
        }
    }

    const session = await databaseConnection().startSession();
    await session.startTransaction();
    try {
        oldToybox.updateOne({
            version: 2,
            name: name,
            description: desc,
            _creatorID: request.account!.swid,
            creator_display_name: request.account?.displayName,
            creator_platform_name: request.account?.connections.nintendo.display_name,
            type: type,
            last_updated: moment().unix().toString(),
            has_text_toy: hasTextToy,
            leaderboard_info: {
                leaderboard_score_unit: leaderboardScoreUnits,
                leaderboard_sort: leaderboardSort,
            },
            visible_to_friends: sharedToFriends,
            object_counts: objectCount,
            screenshot: request.screenshotArgs,
            scope: 'Private',
        });

        if (supportsLeaderboard) {
            await oldToybox.generateLeaderboardID();
        }

        const compressedToybox = pako.gzip(JSON.stringify(toybox));
        await uploadCDNAsset(`ugc/${toybox._creatorID}/${toybox.id}.bin`, Buffer.from(compressedToybox));
        await uploadCDNAsset(`ugc/screenshots/${toybox.id}/screenshot.bin`, request.screenshot);

        await oldToybox.save({ session });
        await session.commitTransaction();
    } catch (error) {
        LOG_ERROR('[PUT] /v3/ugc/wiiu/private/toybox: ' + error);

        await session.abortTransaction();

        return response.status(503).send();
    }

    return response.json({ _id: oldToybox.id, _creatorID: oldToybox._creatorID, name: oldToybox.name, desc: oldToybox.description, shared: oldToybox.visible_to_friends, creation_time: oldToybox.creation_date, object_counts: oldToybox.object_counts });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/private/toybox/%s/object_counts
 * Description: Gets the object counts associated with a toybox
 */

router.get('/v3/ugc/wiiu/private/toybox/:id/object_counts', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox.visible_to_friends === true) {
        const friends = await getFriendSwids(toybox._creatorID);

        const user = friends.find((id) => id === request.account!.swid);

        if (user !== request.account!.swid) {
            return response.status(403).send();
        }

        return response.json(toybox.object_counts);
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    return response.json(toybox.object_counts);
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/private/toybox/%s/screenshot
 * Description: Gets the screenshot associated with a private toybox
 */

router.get('/v3/ugc/wiiu/private/toybox/:id/screenshot', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    const screenshotStream: Readable | ReadStream | null = await getCDNFileStream(`ugc/screenshots/${id}/screenshot.bin`);

    if (!screenshotStream) {
        return response.status(204).send();
    }

    if (toybox.visible_to_friends === true) {
        const friends = await getFriendSwids(toybox._creatorID);

        const user = friends.find((id) => id === request.account!.swid);

        if (user !== request.account!.swid) {
            return response.status(403).send();
        }

        response.setHeader('x-binary-metadata', JSON.stringify(toybox.screenshot));
        response.setHeader('Content-Type', 'application/octet-stream');

        return screenshotStream.pipe(response);
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    response.setHeader('x-binary-metadata', JSON.stringify(toybox.screenshot));
    response.setHeader('Content-Type', 'application/octet-stream');

    return screenshotStream.pipe(response);
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox/%s
 * Description: Gets the toybox data for a specified ID
 */

router.get('/v3/ugc/wiiu/private/toybox/:id', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    const toyboxStream: Readable | ReadStream | null = await getCDNFileStream(`ugc/${toybox._creatorID}/${id}.bin`);

    if (!toyboxStream) {
        return response.status(204).send();
    }

    if (toybox.visible_to_friends === true) {
        const friends = await getFriendSwids(toybox._creatorID);

        const user = friends.find((id) => id === request.account!.swid);

        if (user !== request.account!.swid) {
            return response.status(403).send();
        }

        response.setHeader('Content-Type', 'application/octet-stream');
        response.setHeader('Content-Encoding', 'gzip');

        toyboxStream.pipe(response);
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    toybox.download_count += 1;
    await toybox.save();

    response.setHeader('Content-Type', 'application/octet-stream');
    response.setHeader('Content-Encoding', 'gzip');

    toyboxStream.pipe(response);
});

/**
 * [DELETE]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox/%s
 * Description: Deletes a toybox that you own
 */

router.delete('/v3/ugc/wiiu/private/toybox/:id', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    toybox.deleteOne();
    toybox.save();

    return response.status(204).send();
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox?page=%s&page_size=%s&sort_field=%s&sort_direction=%s&versions=%s&types=%s&genres=%s&igps=%s&abilities=%s
 * Description: Gets all public toyboxes with the specified filter
 */

router.get('/v3/ugc/wiiu/public/toybox', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const page = request.query.page;
    const pageSize = request.query.page_size;
    const sortField = request.query.sort_field;
    const sortDirection = request.query.sort_direction;
    let versions = request.query.versions;
    const types = request.query.types;

    const genres = request.query.genres;
    const characters = request.query.igps;
    const abilities = request.query.abilities;

    if (!page) {
        return response.status(400).send();
    }

    if (!pageSize) {
        return response.status(400).send();
    }

    if (!sortField) {
        return response.status(400).send();
    }

    if (!sortDirection) {
        return response.status(400).send();
    }

    if (!types) {
        return response.status(400).send();
    }

    let versionArray = String(versions)
        .split(',')
        .map((version) => Number(version));
    let typeArray = String(types).split(',');

    let genresArray: number[] = [];
    let characterArray: number[] = [];
    let abilitiesArray: number[] = [];

    if (genres) {
        genresArray = String(genres)
            .split(',')
            .map((genre) => Number(genre));
    }

    if (characters) {
        characterArray = String(characters)
            .split(',')
            .map((character) => Number(character));
    }

    if (abilities) {
        abilitiesArray = String(abilities)
            .split(',')
            .map((ability) => Number(ability));
    }

    let [totalCount, items]: [number, userUGC[]] = [0, []];

    if (request.query.creators !== undefined) {
        [totalCount, items] = await getUGCListBySwid(Number(page), Number(pageSize), String(request.query.creators), request.account!.swid, 'Public', versionArray, typeArray, genresArray, characterArray, abilitiesArray);
    } else {
        [totalCount, items] = await getUGCList(Number(page), Number(pageSize), request.account!.swid, 'Public', versionArray, typeArray, genresArray, characterArray, abilitiesArray);
    }

    switch (sortField) {
        case 'name':
            items.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'likes.count':
            items.sort((a, b) => b.likes.count - a.likes.count);
            break;
        case 'downloads.count':
            items.sort((a, b) => b.downloads.count - a.downloads.count);
            break;
        case 'creation_time':
            items.sort((a, b) => Number(b.creation_time) - Number(a.creation_time));
    }

    return response.json({ page_size: pageSize, page_count: 1, total_items: totalCount, items });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox/trending?page=%s&page_size=%s&sort_field=%s&sort_direction=%s&versions=%s&types=%s&genres=%s&igps=%s&abilities=%s
 * Description: Gets all public toyboxes with the specified filter
 */

router.get('/v3/ugc/wiiu/public/toybox/trending', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const page = Number(request.query.page);
    const pageSize = Number(request.query.page_size);
    const sortField = request.query.sort_field;
    const sortDirection = request.query.sort_direction;
    const versions = String(request.query.versions);
    const types = String(request.query.types);

    const genres = String(request.query.genres);
    const characters = String(request.query.igps);
    const abilities = String(request.query.abilities);

    if (!page) {
        return response.status(400).send();
    }

    if (!pageSize) {
        return response.status(400).send();
    }

    if (!sortField) {
        return response.status(400).send();
    }

    if (!sortDirection) {
        return response.status(400).send();
    }

    if (!types) {
        return response.status(400).send();
    }

    let versionArray = versions.split(',').map((version) => Number(version));
    let typeArray = types.split(',');

    let genresArray: number[] = [];
    let characterArray: number[] = [];
    let abilitiesArray: number[] = [];

    if (genres) {
        genresArray = String(genres)
            .split(',')
            .map((genre) => Number(genre));
    }

    if (characters) {
        characterArray = String(characters)
            .split(',')
            .map((character) => Number(character));
    }

    if (abilities) {
        abilitiesArray = String(abilities)
            .split(',')
            .map((ability) => Number(ability));
    }

    let [totalCount, items] = await getUGCList(page, pageSize, request.account!.swid, 'Public', versionArray, typeArray, genresArray, characterArray, abilitiesArray);

    switch (sortField) {
        case 'name':
            items.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'likes.count':
            items.sort((a, b) => b.likes.count - a.likes.count);
            break;
        case 'downloads.count':
            items.sort((a, b) => b.downloads.count - a.downloads.count);
            break;
        case 'creation_time':
            items.sort((a, b) => Number(b.creation_time) - Number(a.creation_time));
    }

    return response.json({ page_size: pageSize, page_count: 1, total_items: totalCount, items });
});

/** [GET]
 *  Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox/search
 *  Description: Searches for matching toyboxes with a string
 */

router.get('/v3/ugc/wiiu/public/toybox/search', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const page = Number(request.query.page);
    const pageSize = Number(request.query.page_size);
    const query = String(request.query.term);
    const supports = request.query.supports;

    const genres = request.query.genres;
    const characters = request.query.igps;
    const abilities = request.query.abilities;

    if (!page || !pageSize || !query || !supports) {
        return response.status(400).send();
    }

    let genresArray: number[] = [];
    let characterArray: number[] = [];
    let abilitiesArray: number[] = [];

    if (genres) {
        genresArray = String(genres)
            .split(',')
            .map((genre) => Number(genre));
    }

    if (characters) {
        characterArray = String(characters)
            .split(',')
            .map((character) => Number(character));
    }

    if (abilities) {
        abilitiesArray = String(abilities)
            .split(',')
            .map((ability) => Number(ability));
    }

    let [totalCount, items] = await getUGCListByTextQuery(page, pageSize, query, request.account!.swid, genresArray, characterArray, abilitiesArray);

    return response.json({ page_size: pageSize, page_count: 1, total_items: totalCount, items });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox
 * Description: Uploads a toybox to the public toybox
 */

router.post('/v3/ugc/wiiu/public/toybox', infinity3AccountMiddleware, multipartV2Middleware, async (request: express.Request, response: express.Response) => {
    const losslessToybox = request.body.losslessArgs.levels;
    const toybox = request.body.args.levels;
    const name = request.body.losslessArgs.name;
    const desc = request.body.losslessArgs.desc;
    const sharedToFriends = request.body.losslessArgs.shared;
    const type = request.body.losslessArgs.type;
    let supportsLeaderboard: boolean = request.body.losslessArgs.supports_leaderboard;
    const hasTextToy = request.body.losslessArgs.hasTextToy;

    const width = request.screenshotArgs.width as number;
    const height = request.screenshotArgs.height as number;
    const size = request.screenshotArgs.size as number;
    const format = request.screenshotArgs.format as number;
    const platform = request.screenshotArgs.platform as number;

    if (name === undefined) {
        return response.status(400).send();
    }

    if (desc === undefined) {
        return response.status(400).send();
    }

    if (sharedToFriends === undefined) {
        return response.status(400).send();
    }

    if (type === undefined) {
        return response.status(400).send();
    }

    if (supportsLeaderboard === undefined) {
        return response.status(400).send();
    }

    if (hasTextToy === undefined) {
        return response.status(400).send();
    }

    if (width === undefined) {
        return response.status(400).send();
    }

    if (height === undefined) {
        return response.status(400).send();
    }

    if (size === undefined) {
        return response.status(400).send();
    }

    if (format === undefined) {
        return response.status(400).send();
    }

    if (platform === undefined) {
        return response.status(400).send();
    }

    if (toybox.setheader === undefined || toybox.setbody === undefined || !toybox.slot0 === undefined || !toybox.slotheader === undefined) {
        return response.status(400).send();
    }

    const objectCount: Record<string, number> = {};

    let leaderboardScoreUnitsValue = -1;
    let leaderboardSortValue = -1;

    // * Parse portions of the toybox for info that we need
    const leaderboardEligibility = toybox.setHeader.RumpusSaveGame.LEADERBOARD_ELIGIBLE;

    if (leaderboardEligibility === undefined) {
        supportsLeaderboard = false;
    } else {
        supportsLeaderboard = leaderboardEligibility;
    }

    for (const zoneName in toybox.slot0.slot.zone) {
        const zone = toybox.slot0.slot.zone[zoneName];

        const createIDs = zone.rumpus.RumpusSaveGame.CreateId as string[];

        if (createIDs.length === 0) {
            // * Empty toybox. While it is clutter in the UGC list, it is allowed. Break here so that we don't error later with the property IDs.
            break;
        }

        for (const ID of createIDs) {
            objectCount[String(ID)] = (objectCount[ID] || 0) + 1;
        }

        const propertyIDs = zone.rumpus.RumpusSaveGame.PropertyID as number[];
        const propertyTypes = zone.rumpus.RumpusSaveGame.PropertyType as number[];
        const propertyIntValues = zone.rumpus.RumpusSaveGame.PropertyIntValue as number[];

        // * Hacky loop to remove non-ints from the properties. (Remove property types 3 and 4)
        for (let i = propertyTypes.length - 1; i >= 0; i--) {
            if (propertyTypes[i] === 3 || propertyTypes[i] === 4) {
                propertyIDs.splice(i, 1);
            }
        }

        // * Hacky loop and check to find the index of the leaderboard type and order
        let index: number = -1;
        for (let i = propertyIDs.length - 1; i >= 0; i--) {
            if (propertyIDs[i] === 6 && propertyIDs[i + 1] === 7 && propertyIDs[i + 2] === 14) {
                index = i;
                break;
            }
        }

        if (index != -1) {
            leaderboardScoreUnitsValue = propertyIntValues[index];
            leaderboardSortValue = propertyIntValues[index + 1];
        }
    }

    let leaderboardScoreUnits: string = '';
    let leaderboardSort: string = '';

    if (leaderboardScoreUnitsValue !== -1 && leaderboardSortValue !== -1) {
        if (leaderboardScoreUnitsValue === 1) {
            leaderboardScoreUnits = 'Time';
        } else {
            leaderboardScoreUnits = 'Score';
        }

        if (leaderboardSortValue === 0) {
            leaderboardSort = 'desc';
        } else {
            leaderboardSort = 'asc';
        }
    }

    let ugc: HydratedUGCDocument;

    const session = await databaseConnection().startSession();
    await session.startTransaction();
    try {
        ugc = await UGC.create({
            version: 2,
            name: name,
            description: desc,
            _creatorID: request.account!.swid,
            creator_display_name: request.account?.displayName,
            creator_platform_name: request.account?.connections.nintendo.display_name,
            type: type,
            last_updated: moment().unix().toString(),
            creation_date: moment().unix().toString(),
            has_text_toy: hasTextToy,
            leaderboard_info: {
                leaderboard_score_unit: leaderboardScoreUnits,
                leaderboard_sort: leaderboardSort,
            },
            visible_to_friends: false,
            object_counts: objectCount,
            screenshot: request.screenshotArgs,
            scope: 'Public',
        });

        await ugc.generateID();
        if (supportsLeaderboard) {
            await ugc.generateLeaderboardID();
        }
        const compressedToybox = pako.gzip(stringify({ levels: losslessToybox })!);

        await uploadCDNAsset(`ugc/${ugc._creatorID}/${ugc.id}.bin`, Buffer.from(compressedToybox));
        await uploadCDNAsset(`ugc/screenshots/${ugc.id}/screenshot.bin`, request.screenshot);

        await ugc.save({ session });
        await session.commitTransaction();
    } catch (error) {
        LOG_ERROR('[POST] /v3/ugc/wiiu/public/toybox: ' + error);

        await session.abortTransaction();

        return response.status(503).send();
    }

    await sendToyboxCreationMessageToFriends(ugc.name, ugc.creator_platform_name, request.account!.swid, null, 'Public');

    return response.json({ _id: ugc.id, _creatorID: ugc._creatorID, name: ugc.name, desc: ugc.description, shared: ugc.visible_to_friends, creation_time: ugc.creation_date, object_counts: ugc.object_counts });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox/%s/object_counts
 * Description: Gets the object counts associated with a toybox
 */

router.get('/v3/ugc/wiiu/public/toybox/:id/object_counts', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    return response.json(toybox.object_counts);
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox/%s/screenshot
 * Description: Gets the screenshot associated with a public toybox
 */

router.get('/v3/ugc/wiiu/public/toybox/:id/screenshot', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    const screenshotStream: Readable | ReadStream | null = await getCDNFileStream(`ugc/screenshots/${id}/screenshot.bin`);

    if (!screenshotStream) {
        return response.status(204).send();
    }

    response.setHeader('x-binary-metadata', JSON.stringify(toybox.screenshot));
    response.setHeader('Content-Type', 'application/octet-stream');

    return screenshotStream.pipe(response);
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox/%s
 * Description: Gets the data for a public toybox
 */

router.get('/v3/ugc/wiiu/public/toybox/:id', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    toybox.download_count += 1;
    await toybox.save();

    const toyboxStream: Readable | ReadStream | null = await getCDNFileStream(`ugc/${toybox._creatorID}/${id}.bin`);

    if (!toyboxStream) {
        return response.status(204).send();
    }

    response.setHeader('Content-Type', 'application/octet-stream');
    response.setHeader('Content-Encoding', 'gzip');

    toyboxStream.pipe(response);
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/public/toybox/%s/like
 * Description: Likes a toybox
 */

router.post('/v3/ugc/wiiu/public/toybox/:id/like', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox.likes.includes(request.account!.swid)) {
        return response.status(403).send();
    }

    toybox.likes.push(request.account!.swid);
    await toybox.save();

    return response.json({ count: toybox.likes.length });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/rooms/arcade/toyboxes
 * Description: Fetches a random assortment of toyboxes
 */

// TODO - Actually implement when we have toyboxes we can actually curate and put inside of the arcade machines.
router.get('/v3/ugc/wiiu/rooms/arcade/toyboxes', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    return response.json({
        items: [
            //{ enclosure: 'ARCADE_1' },
            //{ enclosure: 'ARCADE_2' },
            //{ enclosure: 'ARCADE_3' },
            //{ enclosure: 'ARCADE_4' },
            //{ enclosure: 'ARCADE_5' },
            //{ enclosure: 'ARCADE_6' },
            //{ enclosure: 'ARCADE_7' },
            //{ enclosure: 'ARCADE_8' },
            //{ enclosure: 'ARCADE_9' },
            //{ enclosure: 'ARCADE_10' },
            //{ enclosure: 'ARCADE_11' },
            //{ enclosure: 'ARCADE_12' },
            //{ enclosure: 'ARCADE_13' },
            //{ enclosure: 'ARCADE_14' },
            //{ enclosure: 'ARCADE_15' },
            //{ enclosure: 'ARCADE_16' },
            //{ enclosure: 'ARCADE_17' },
            //{ enclosure: 'ARCADE_18' },
            //{ enclosure: 'ARCADE_19' },
            //{ enclosure: 'ARCADE_20' },
            //{ enclosure: 'ARCADE_21' },
            //{ enclosure: 'ARCADE_22' },
            //{ enclosure: 'ARCADE_23' },
            //{ enclosure: 'ARCADE_24' },
            //{ enclosure: 'ARCADE_25' },
            //{ enclosure: 'ARCADE_26' },
            //{ enclosure: 'ARCADE_28' },
        ],
    });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v2/wiiu/special/scopes
 * Description: Gets a list of categories for special toyboxes such as ones from Magic Band unlocks. (Stubbed)
 */

router.get('/v3/ugc/wiiu/special/scopes', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    return response.json([]);
});

export default router;
