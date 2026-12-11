import { getAccountByToken } from '@/database';
import type express from 'express';

async function infinity2AccountMiddleware(request: express.Request, response: express.Response, next: express.NextFunction): Promise<void> {
    const authHeader = request.headersDistinct.authorization?.at(-1);
    if (!authHeader) {
        response.status(403).send();
        return;
    }

    const parts = authHeader.split(', ');

    for (let i = 0; i < parts.length; i++) {
        if (i === 0) {
            if (!(parts[i] === 'FD BA2056C8-8CDA-4438-A675-86B443CE8A6A:9D825A9F49F24AA87896180F99048598BF75922A429A50F7')) {
                response.status(403).send();
                return;
            }
        }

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

export default infinity2AccountMiddleware;
