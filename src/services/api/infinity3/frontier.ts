import { getServerMessagesRecords } from '@/database';
import infinity3AccountMiddleware from '@/middleware/infinity3_account';
import { ServerMessage } from '@/models/server-message';
import { HydratedServerMessageDocument } from '@/types/mongoose/server-message';
import express from 'express';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.go.com/UMFrontier/guests/:swid/inboxes/1/messages
 * Description: Fetches a user's messages from the server
 */

router.get('/v3/umfrontier/guests/:swid/inboxes/1/messages', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const userSwid = String(request.params.swid);
    const limit = Number(request.query.limit);

    if (!limit) {
        return response.status(400).send();
    }

    if (userSwid !== request.account?.swid) {
        return response.status(403).send();
    }

    const records = await getServerMessagesRecords(userSwid, limit);

    return response.json({ records });
});

/**
 * [GET]
 * Replacement for: https://api.go.com/UMFrontier/guests/:swid/inboxes/1/messages/:id
 * Description: Fetches a message from the server
 */

router.get('/v3/umfrontier/guests/:swid/inboxes/1/messages/:id', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const userSWID = String(request.params.swid);
    const messageID = String(request.params.id);

    const message: HydratedServerMessageDocument | null = await ServerMessage.findOne({ message_id: messageID });

    if (!message) {
        return response.status(404).send();
    }

    if (message.message_recipient !== request.account!.swid) {
        return response.status(403).send();
    }

    let messageDetails = {
        body: message.body,
        image: '',
    };

    if (message.image_url) {
        messageDetails.image = message.image_url;
    }

    message.read = true;
    message.save();

    return response.json({ content: JSON.stringify(messageDetails) });
});

/**
 * [DELETE]
 * Replacement for: https://api.go.com/UMFrontier/guests/:swid/inboxes/1/messages/:id
 * Description: Deletes a message from the server
 */

router.delete('/v3/umfrontier/guests/:swid/inboxes/1/messages/:id', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const userSWID = String(request.params.swid);
    const messageID = String(request.params.id);

    const message: HydratedServerMessageDocument | null = await ServerMessage.findOne({ message_id: messageID });

    if (!message) {
        return response.status(404).send();
    }

    if (message.message_recipient !== request.account!.swid) {
        return response.status(403).send();
    }

    await message.deleteOne({ message_id: messageID });

    return response.status(200).send();
});
export default router;
