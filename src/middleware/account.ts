import { getAccountByToken } from '@/database';
import type express from 'express';
import type { HydratedAccountDocument } from '@/types/mongoose/account';

async function accountMiddleware(request: express.Request, response: express.Response, next: express.NextFunction): Promise<void> {
    const authHeader = request.headersDistinct.authorization?.at(-1);
    if (!authHeader) {
        response.status(403).send();
        return next();
    }

    if (!authHeader || !authHeader.includes('AuthZ')) {
        response.status(403).send();
        return next();
    }

    const parts = authHeader.split(', ');
    if (!parts[1]) {
        response.status(403).send();
        return next();
    }

    const authZTokenHeader = parts[1].split(' ');
    if (!authZTokenHeader[1]) {
        response.status(403).send();
        return next();
    }

    const authZToken = authZTokenHeader[1];
    let account: HydratedAccountDocument | null = null;

    account = await getAccountByToken(authZToken);

    // * Disney Infinity 2.0 sometimes will only put the token inside of BEARER while leaving AuthZ as the default prod string
    if (!account) {
        if (!parts[2]) {
            response.status(403).send();
            return next();
        }

        const bearerTokenHeader = parts[2].split(' ');
        if (!bearerTokenHeader[1]) {
            response.status(403).send();
            return next();
        }

        const bearerToken = bearerTokenHeader[1];
        account = await getAccountByToken(bearerToken);

        if (!account) {
            response.status(401).json({ message: 'Invalid token' });
            return next();
        }

        request.account = account;
        return next();
    }

    request.account = account;

    return next();
}

export default accountMiddleware;
