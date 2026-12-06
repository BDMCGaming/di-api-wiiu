import express from 'express';
import crypto from 'crypto';
import { getUGCByID } from '@/database';
import { UGCReport } from '@/models/ugc-report';
import infinity3AccountMiddleware from '@/middleware/infinity3_account';

const router: express.Router = express.Router();

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/moderation/v1/filtertext
 * Description: Sends a text string to the server for it to approve, modify, or deny. Response is encrypted with an AES key stored in the executable
 */

router.post('/v3/moderation/filtertext', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const text = request.body.content;

    if (text === undefined) {
        return response.status(400).send();
    }

    const aesKey = Buffer.from('6f2fb2f845ae9fcf091ad3c360701b6a', 'hex');
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv('aes-128-cbc', aesKey, iv);

    const responseBody = JSON.stringify({ contentAction: 'allow' });

    response.send(Buffer.concat([iv, cipher.update(responseBody, 'utf8'), cipher.final()]));
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/infinity/moderation/v1/flag
 * Description: Reports a toybox to the moderators
 */

router.post('/v3/moderation/flag', infinity3AccountMiddleware, async (request: express.Request, response: express.Response) => {
    const toyboxID = request.body.toyboxId;
    const toyboxType = request.body.toyboxType;
    const originalReportReason = request.body.flag.reason;
    const reportDescription = request.body.flag.comment;

    if (toyboxID === undefined || toyboxType === undefined || originalReportReason === undefined) {
        return response.status(400).send();
    }

    const toybox = await getUGCByID(toyboxID);
    if (!toybox) {
        return response.status(400).send();
    }

    let reportReason: string;

    switch (originalReportReason) {
        case 'offense':
            reportReason = 'Inappropriate Content';
            break;
        case 'crash':
            reportReason = 'Game crashes during gameplay';
            break;
        case 'bad performance':
            reportReason = 'Game has poor performance during gameplay';
            break;
        case 'copied':
            reportReason = 'Plagiarized Toybox';
            break;
        default:
            reportReason = 'Other';
            break;
    }

    const report = await UGCReport.create({
        toybox_id: toyboxID,
        toybox_owner: toybox._creatorID,
        reported_by: request.account?.swid,
        // TODO - Change this if we implement other platforms
        platform_reported_on: 'wiiu',
        reason: reportReason,
        description: reportDescription,
        creation_date: Date.now(),
        resolved: false,
    });

    await report.generateID;
    await report.save();

    return response.status(200).send();
});

export default router;
