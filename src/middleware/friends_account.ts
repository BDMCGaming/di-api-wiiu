// * There's probably a better way to use this, but this middleware is used exclusively by the Friends endpoint, as it is shared between Infinity 2 and Infinity 3.

import { getAccountByToken } from '@/database';
import type express from 'express';

async function friendsAccountMiddleware(request: express.Request, response: express.Response, next: express.NextFunction): Promise<void> {
    const authHeader = request.headersDistinct.authorization?.at(-1);
    if (!authHeader) {
        response.status(403).send();
        return;
    }

    const parts = authHeader.split(', ');

    for (let i = 1; i < parts.length; i++) {
        const header = parts[i];

        if (header.includes('BEARER') || header.includes('AuthZ')) {
            const tokenHeader = header.split(' ');

            if (tokenHeader[1]) {
                const account = await getAccountByToken(tokenHeader[1]);

                if (!account) {
                    response.status(401).json({ message: 'Invalid token' });
                    return;
                }

                request.account = account;

                return next();
            }

            response.status(403).send();
            return;
        }
    }

    response.status(403).send();
    return;
}

export default friendsAccountMiddleware;