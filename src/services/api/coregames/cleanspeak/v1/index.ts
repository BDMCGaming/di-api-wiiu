import express from 'express';

const router: express.Router = express.Router();

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/cleanspeak/v1/content/item.js
 * Description: Sends a text string to the server for it to approve, modify, or deny.
 */

router.post('/coregames/cleanspeak/v1/content/item.js', async (request: express.Request, response: express.Response) => {
    const text = request.body['contentItem.content'];

    return response.json({ contentAction: 'allow', filter: { replacement: text } });
});

export default router;
