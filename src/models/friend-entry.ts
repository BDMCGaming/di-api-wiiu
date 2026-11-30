import { Schema, model } from 'mongoose';
import type { Model, HydratedDocument } from 'mongoose';

export interface dFriendEntry {
    swid1: string;
    swid2: string;
    friend_assertion_id: String;
    friend_display_name: String;
}

export interface dFriendEntryMethods {}

interface dFriendEntryQueryHelpers {}

export interface dFriendEntryModel extends Model<dFriendEntry, dFriendEntryQueryHelpers, dFriendEntryMethods> {}

export type HydratedFriendEntryDocument = HydratedDocument<dFriendEntry, dFriendEntryMethods>;

const friendEntrySchema = new Schema<dFriendEntry, dFriendEntryModel, dFriendEntryMethods>({
    swid1: String,
    swid2: String,
    friend_assertion_id: String,
    friend_display_name: String,
});

export const FriendEntry = model<dFriendEntry, dFriendEntryModel>('friend-entries', friendEntrySchema);
