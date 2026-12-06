import infinity3AccountMiddleware from '@/middleware/infinity3_account';
import express from 'express';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/prestige/v1/
 * Description: Retrieves your prestige points, current titles, and more
 */

router.get('/v3/prestige', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    return response.json({
        status: {
            title: {
                name: 'User',
            },
            level: '1',
            current_tier: '1',
            last_tier: '0',
            next_tier: '100',
        },
    });
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/prestige/v1/objectives
 * Description: Retrieves your current objectives
 */

router.get('/v3/prestige/objectives', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    return response.json([
        {
            nameL10n: 'XP Gain is Disabled',
            titleL10n: 'XP Gain is Disabled',
            descriptionL10n: 'The prestige system along with XP gain is currently disabled due to being stubbed.',
            objectives: [{}],
        },
    ]);
});

/**
 * [GET]
 * Replacment for: https://api.disney.com/infinity/prestige/v1/titles
 * Description: Retrieves the existing titles
 */

router.get('/v3/prestige/titles', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    return response.json({
        titles: {
            1: [
                {
                    token: 'title_1',
                    translation: 'User',
                },
            ],
        },
    });
});

/**
 * [PUT]
 * Replacement for: https://api.disney.com/infinity/prestige/v1/title
 * Description: Sets the title to use on the Disney Infinity
 */

router.put('/v3/prestige/titles', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    return response.status(200).send();
});

export default router;
