import { getAccountByToken } from '@/database';
import type express from 'express';

async function infinity3AccountMiddleware(request: express.Request, response: express.Response, next: express.NextFunction): Promise<void> {
    const authHeader = request.headersDistinct.authorization?.at(-1);
    if (!authHeader) {
        response.status(403).send();
        return;
    }

    let parts: string[] = [];
    parts = authHeader.split(', ');

    if (parts.length === 1) {
        // * Likely a header from UMFrontier, only contains Bearer. Check for it here.
        const tokenHeader = authHeader.split(' ');

        if (tokenHeader[0] === 'BEARER' && tokenHeader[1]) {
            const account = await getAccountByToken(tokenHeader[1]);

            if (!account) {
                response.status(401).json({ message: 'Invalid token' });
                return;
            }

            request.account = account;

            return next();
        } else {
            response.status(403).send();
            return;
        }
    }

    for (let i = 0; i < parts.length; i++) {
        if (i === 0) {
            if (!(parts[i] === 'FD A341D250-7AD3-49B1-B02B-5C1845A619A2:39C2411C19A46E6B125FA581F383A81D95E4EA562D719E27')) {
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

export default infinity3AccountMiddleware;
