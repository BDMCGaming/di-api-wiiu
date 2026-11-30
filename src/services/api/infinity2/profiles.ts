import { getInfinity1ProfileBySWID } from '@/database';
import accountMiddleware from '@/middleware/account';
import { HydratedInfinity1ProfileDocument } from '@/models/infinity-1-profile';
import express from 'express';
import moment from 'moment';
import { parse, stringify } from 'lossless-json';
import pako from 'pako';
import { Infinity2Profile } from '@/models/infinity-2-profile';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/profile/v1/wiiu
 * Description: Gets the user's saved profile from the cloud
 */

router.get('/v2/profile/wiiu/platforms', accountMiddleware, async (request: express.Request, response: express.Response) => {
    if (request.query.version === '1') {
        const profile: HydratedInfinity1ProfileDocument | null = await getInfinity1ProfileBySWID(request.account!.swid);

        if (!profile) {
            return response.status(204).send();
        }

        const profileResponse = {
            global: {},
            _0_: parse(profile._0_),
        };

        const compressedData = pako.gzip(stringify(profileResponse)!);

        response.setHeader('Content-Encoding', 'gzip');
        response.setHeader('Content-Type', 'application/json');
        return response.send(Buffer.from(compressedData));
    }

    return response.status(400).send();
});

/**
 * [PUT]
 * Replacement for: https://api.disney.com/infinity/profilew/v2/wiiu/unlocks
 * Description: Unknown use case. Potentially used for Disney to show unlocked figures on their website?
 */

router.put('/v2/profile/wiiu/unlocks', accountMiddleware, async (request: express.Request, response: express.Response) => {
    const unlocks = request.body as Buffer;

    await Infinity2Profile.findOneAndUpdate({ swid: request.account!.swid }, { swid: request.account!.swid, unlocks: unlocks }, { upsert: true });

    return response.send({});
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/profiles/v2/wiiu/stats
 * Description: Store the user's stats
 */

router.put('/v2/profile/wiiu/stats', accountMiddleware, async (request: express.Request, response: express.Response) => {
    if (request.header('Content-Encoding') != 'gzip') {
        return response.status(400).send();
    }

    if (!request.rawBody) {
        return response.status(400).send();
    }

    const stats = parse(request.rawBody.toString());

    await Infinity2Profile.findOneAndUpdate(
        { swid: request.account!.swid },
        {
            swid: request.account!.swid,
            stats: stringify(stats),
        },
        { upsert: true }
    );

    return response.json({});
});

export default router;
