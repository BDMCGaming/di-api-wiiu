import express from 'express';

const router: express.Router = express.Router();

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/bi/v2/batch
 * Description: Sends telemetry to the server
 */

router.post('/coregames/bi/v2/batch', async (request: express.Request, response: express.Response) => {
    response.status(200).send();
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/disneynetwork/activitystream/v1/publish
 * Description: Unknown purpose
 */

router.post('/v2/social/activitystream/publish', async (request: express.Request, response: express.Response) => {
    response.status(200).send();
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/sessions/v1/track
 * Description: Tracking for game sessions
 */

router.post('/coregames/sessions/v1/track', async (request: express.Request, response: express.Response) => {
    response.status(200).send();
});

export default router;
