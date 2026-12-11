import express from 'express';
import { HydratedUGCDocument } from '@/types/mongoose/ugc';
import { UGC } from '@/models/ugc';
import { uploadCDNAsset, getCDNFileStream } from '@/util';
import { connection as databaseConnection, getUGCByID, getInfinity1UGCList } from '@/database';
import moment from 'moment';
import infinity1AccountMiddleware from '@/middleware/infinity1_account';
import multipartMiddleware from '@/middleware/multipartv1';
import { Readable } from 'node:stream';
import { ReadStream } from 'node:fs';
import { LOG_ERROR } from '@/logger';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox?page=%s&page_size=%s&sort_field=%s&sort_direction=%s
 * Description: Gets all personal toyboxes from the user's collection
 */

router.get('/v1/ugc/wiiu/private/toybox', infinity1AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const page = Number(request.query.page);
    const pageSize = Number(request.query.page_size);
    const sortField = request.query.sort_field as string;
    const sortDirection = request.query.sort_direction as string;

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

    let toyboxes = await getInfinity1UGCList(page, pageSize, request.account!.swid, 'Private');

    if (!toyboxes) {
        toyboxes = { items: [] };
    }

    return response.json({ toyboxes });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox
 * Description: Uploads a toybox to the user's personal toybox collection
 */

router.post('/v1/ugc/wiiu/private/toybox', infinity1AccountMiddleware, multipartMiddleware, async (request: express.Request, response: express.Response) => {
    const name = request.body.args.name as string;
    const desc = request.body.args.desc as string;
    const creator = request.body.args.creator as string;
    const originalSize = request.body.args.orig_size as number;
    const compressedSize = request.body.args.comp_size as number;
    const type = request.body.args.type as string;
    const zone = request.body.args.zone as string;
    const locale = request.body.args.locale as string;
    const objectCounts = request.body.args.object_counts as Record<string, number>;

    const width = request.screenshotArgs.width as number;
    const height = request.screenshotArgs.height as number;
    const size = request.screenshotArgs.size as number;
    const format = request.screenshotArgs.format as number;
    const platform = request.screenshotArgs.platform as number;

    // * There is no proper error handling like DID has. Just send an error code
    if (name === undefined) {
        return response.status(400).send();
    }
    if (desc === undefined) {
        return response.status(400).send();
    }
    if (creator === undefined) {
        return response.status(400).send();
    }
    if (originalSize === undefined) {
        return response.status(400).send();
    }
    if (compressedSize === undefined) {
        return response.status(400).send();
    }
    if (type === undefined) {
        return response.status(400).send();
    }
    if (zone === undefined) {
        return response.status(400).send();
    }
    if (locale === undefined) {
        return response.status(400).send();
    }
    if (objectCounts === undefined) {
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

    // * At some point, we should try to validate the size with "orig_size". It doesn't seem to match up at all though.

    let toybox: HydratedUGCDocument;

    const session = await databaseConnection().startSession();
    await session.startTransaction();
    try {
        toybox = await UGC.create({
            version: 1,
            original_size: originalSize,
            compressed_size: compressedSize,
            name: name,
            description: desc,
            _creatorID: request.account?.swid,
            creator_display_name: request.account?.displayName,
            creator_platform_name: request.account?.connections.nintendo.display_name,
            zone: zone,
            last_updated: moment().unix().toString(),
            creation_date: moment().unix().toString(),
            has_text_toy: false,
            visible_to_friends: false,
            object_counts: objectCounts,
            screenshot: request.screenshotArgs,
            scope: 'Private',
        });

        await toybox.generateID();

        await uploadCDNAsset(`ugc/${toybox._creatorID}/${toybox.id}.bin`, request.file);

        await uploadCDNAsset(`ugc/screenshots/${toybox.id}/screenshot.bin`, request.screenshot);

        await toybox.save({ session });
        await session.commitTransaction();
    } catch (error) {
        LOG_ERROR('[POST] /v1/ugc/wiiu/private/toybox: ' + error);

        await session.abortTransaction();

        return response.status(503).send();
    }

    return response.json({ _id: `${toybox.id}`, name: name });
});

/**
 * [PUT]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox
 * Description: Updates a toybox in a user's personal collection
 */

router.put('/v1/ugc/wiiu/private/toybox/:id', infinity1AccountMiddleware, multipartMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const name = request.body.args.name as string;
    const desc = request.body.args.desc as string;
    const creator = request.body.args.creator as string;
    const originalSize = request.body.args.orig_size as number;
    const compressedSize = request.body.args.comp_size as number;
    const type = request.body.args.type as string;
    const zone = request.body.args.zone as string;
    const locale = request.body.args.locale as string;
    const objectCounts = request.body.args.object_counts as Record<string, number>;

    const width = request.screenshotArgs.width as number;
    const height = request.screenshotArgs.height as number;
    const size = request.screenshotArgs.size as number;
    const format = request.screenshotArgs.format as number;
    const platform = request.screenshotArgs.platform as number;

    // * There is no proper error handling like DID has. Just send an error code
    if (name === undefined) {
        return response.status(400).send();
    }
    if (desc === undefined) {
        return response.status(400).send();
    }
    if (creator === undefined) {
        return response.status(400).send();
    }
    if (originalSize === undefined) {
        return response.status(400).send();
    }
    if (compressedSize === undefined) {
        return response.status(400).send();
    }
    if (type === undefined) {
        return response.status(400).send();
    }
    if (zone === undefined) {
        return response.status(400).send();
    }
    if (locale === undefined) {
        return response.status(400).send();
    }
    if (objectCounts === undefined) {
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

    // * At some point, we should try to validate the size with "orig_size". It doesn't seem to match up at all though.

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    const session = await databaseConnection().startSession();
    await session.startTransaction();

    try {
        toybox.updateOne({
            version: 1,
            original_size: originalSize,
            compressed_size: compressedSize,
            name: name,
            description: desc,
            _creatorID: request.account?.swid,
            creator_display_name: request.account?.displayName,
            creator_platform_name: request.account?.connections.nintendo.display_name,
            zone: zone,
            last_updated: moment().unix().toString(),
            has_text_toy: false,
            visible_to_friends: false,
            object_counts: objectCounts,
            screenshot: request.screenshotArgs,
            scope: 'Private',
        });

        await uploadCDNAsset(`ugc/${toybox._creatorID}/${toybox.id}.bin`, request.file);

        await uploadCDNAsset(`ugc/screenshots/${toybox.id}/screenshot.bin`, request.screenshot);

        await toybox.save({ session });
        await session.commitTransaction();
    } catch (error) {
        LOG_ERROR(`[PUT] /v1/ugc/wiiu/private/toybox/${toybox.id}:` + error);

        await session.abortTransaction();

        return response.status(503).send();
    }

    return response.json({ _id: `${toybox.id}`, name: name });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox/%s/screenshot
 * Description: Gets the screenshot associated with a private toybox
 */

router.get('/v1/ugc/wiiu/private/toybox/:id/screenshot', infinity1AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    const screenshotStream: Readable | ReadStream | null = await getCDNFileStream(`ugc/screenshots/${id}/screenshot.bin`);

    if (!screenshotStream) {
        return response.status(204).send();
    }

    response.setHeader('x-binary-metadata', JSON.stringify(toybox.screenshot));
    response.setHeader('Content-Type', 'application/octet-stream');

    screenshotStream.pipe(response);
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox/%s/object_counts
 * Description: Gets the object counts associated with a toybox
 */

router.get('/v1/ugc/wiiu/private/toybox/:id/object_counts', infinity1AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    return response.json(toybox.object_counts);
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox/%s
 * Description: Gets the screenshot associated with a private toybox
 */

router.get('/v1/ugc/wiiu/private/toybox/:id', infinity1AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const id = request.params.id as string;

    const toybox = await getUGCByID(id);

    if (!toybox) {
        return response.status(204).send();
    }

    if (toybox._creatorID != request.account!.swid) {
        return response.status(403).send();
    }

    const toyboxStream: Readable | ReadStream | null = await getCDNFileStream(`ugc/${toybox._creatorID}/${id}.bin`);

    if (!toyboxStream) {
        return response.status(204).send();
    }

    response.setHeader('Content-Type', 'application/octet-stream');

    toyboxStream.pipe(response);
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/ugc/v1/wiiu/private/toybox/%s
 * Description: Deletes a toybox (public or private)
 */

router.delete('/v1/ugc/wiiu/private/toybox/:id', infinity1AccountMiddleware, async (request: express.Request, response: express.Response) => {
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

export default router;
