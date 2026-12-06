import express from 'express';
import { parse, stringify } from 'lossless-json';
import { Infinity2Profile } from '@/models/infinity-2-profile';
import { Infinity3Profile } from '@/models/infinity-3-profile';
import infinity3AccountMiddleware from '@/middleware/infinity3_account';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/profile/v2/wiiu/platforms
 * Description: Checks for
 */

router.get('/v3/profile/wiiu/platforms', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const profile = await Infinity2Profile.findOne({ swid: request.account?.swid });

    if (!profile) {
        return response.status(204).send();
    }

    return response.status(200).send();
});

/**
 * [PUT]
 * Replacement for: https://api.disney.com/infinity/profile/v2/wiiu/unlocks
 * Description: Unknown use case. Potentially used for Disney to show unlocked figures on their website?
 */

router.put('/v3/profile/wiiu/unlocks', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const unlocks = request.body as Buffer;

    await Infinity3Profile.findOneAndUpdate({ swid: request.account!.swid }, { swid: request.account!.swid, unlocks: unlocks }, { upsert: true });

    return response.send({});
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/profiles/v2/wiiu/stats
 * Description: Store the users stats
 */

router.put('/v3/profile/wiiu/stats', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    if (request.header('Content-Encoding') != 'gzip') {
        return response.status(400).send();
    }

    if (!request.rawBody) {
        return response.status(400).send();
    }

    const stats = parse(request.rawBody.toString());

    await Infinity3Profile.findOneAndUpdate(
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
