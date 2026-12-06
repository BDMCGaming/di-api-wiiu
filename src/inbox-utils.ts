import { ServerMessage } from '@/models/server-message';
import { getFriendSwids } from '@/database';
import { Account } from '@/models/account';
import { verifyConnected } from '@/database';

export async function sendToyboxCreationMessageToFriends(toyboxName: string, creatorDisplayName: string, creatorSWID: string, creatorPlatform: string | null, toyboxVisibility: string): Promise<void> {
    verifyConnected();

    let body = '';

    if (toyboxVisibility === 'Friends') {
        body = `Your friend ${creatorDisplayName} uploaded a new toybox for their friends titled "${toyboxName}"! Go check it out inside of the Friends tab!`;
    } else if (toyboxVisibility === 'Public') {
        body = `Your friend ${creatorDisplayName} uploaded a new public toybox titled "${toyboxName}"! Go check it out inside of the Disney's Toy Boxes tab!`;
    }

    const friends = await getFriendSwids(creatorSWID);

    for (const friend of friends) {
        const message = await ServerMessage.create({
            message_id: '1', // * Will be overwritten
            message_subject: `${creatorDisplayName} uploaded a new toybox!`,
            message_recipient: friend,
            date_sent: new Date(),
            read: false,
            body: body,
        });

        if (creatorPlatform) {
            message.platform = creatorPlatform;
        }

        message.generateID();
        message.save();
    }

    return;
}
