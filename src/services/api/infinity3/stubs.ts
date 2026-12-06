import express from 'express';
import crypto from 'crypto';

const router: express.Router = express.Router();

/**
 * [GET]
 * Stub for: https://api.disney.com/infinity/videolist/v1/lists
 * Description: URL to receive Video Lists for Toybox TV, Character Reveals, etc,.
 */

router.get('/v3/videolist/lists', async (request: express.Request, response: express.Response) => {
    return response.json([]);
});

/**
 * [GET]
 * Stub for: https://api.disney.com/infinity/magicband/v1/gettype/:id
 * Description: Checks the type of Magic Band that is placed on the portal, used to unlock special toyboxes ordinarilly
 */

router.get('/infinity/magicband/v1/gettype/:id', async (request: express.Request, response: express.Response) => {
    return response.json({ magic_band_type: 'INVALID' });
});

/**
 * [GET]
 * Stub for: https://api.disney.com/infinity/entitlement/v1/wiiu/sampleset
 * Description: Unknown purpose
 */

router.get('/v3/entitlements/sampleset', async (request: express.Request, response: express.Response) => {
    const aesKey = Buffer.from('68cc10eca6029dc21e43df4880af7f8c', 'hex');
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv('aes-128-cbc', aesKey, iv);

    const responseBody = JSON.stringify([]);

    response.send(Buffer.concat([iv, cipher.update(responseBody, 'utf8'), cipher.final()]));
});

/**
 * [GET]
 * Stub for: https://api.disney.com/infinity/entitlement/v1/wiiu/unlockigp
 * Description: Unknown purpose
 */

router.get('/v3/entitlements/unlockigp', async (request: express.Request, response: express.Response) => {
    const aesKey = Buffer.from('68cc10eca6029dc21e43df4880af7f8c', 'hex');
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv('aes-128-cbc', aesKey, iv);

    const responseBody = JSON.stringify({ igp_id: 0, items_redeemed: [] });

    response.send(Buffer.concat([iv, cipher.update(responseBody, 'utf8'), cipher.final()]));
});

export default router;
