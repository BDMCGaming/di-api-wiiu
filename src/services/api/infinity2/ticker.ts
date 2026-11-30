import express from 'express';

import { getTickerEntries } from '@/database';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/feed/v1/wiiu/ticker/
 * Description: Retrieves the news entries to be used by the ticker feed
 */

router.get('/v2/ticker/:region/:language', async (request: express.Request, response: express.Response) => {
    const pageSize = Number(request.query.count);

    if (pageSize === undefined) {
        return response.status(400).send();
    }

    const TickerEntries = await getTickerEntries(1, pageSize);

    if (TickerEntries === null) {
        response.json({});
    }

    response.json({
        TickerEntries,
    });
});

export default router;
