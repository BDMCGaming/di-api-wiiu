// * User-facing type

export interface userMessageRecord {
    subject: string; // * JSON-encoded string: {"subject":"subject (must be present)","target_platform": "platform (or empty)"}
    id: string;
    flags: {
        read: Boolean;
    };
    dateReceived: string;
}
