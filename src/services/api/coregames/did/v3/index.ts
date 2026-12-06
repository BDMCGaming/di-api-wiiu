import express from 'express';
import { connection as databaseConnection, doesUsernameExist, doesEmailExist, getAccountByAssertionID, getAccountByUsername, getAccountByEmail, getAccountByToken } from '@/database';
import { createTokens, checkUsernameLength, checkUsernameValidCharacters, checkPasswordValid, getAgeFromDate } from '@/util';
import IP2LocationManager from '@/ip2location';
import { Account } from '@/models/account';
import { HydratedAccountDocument } from '@/types/mongoose/account';
import moment from 'moment';
import bcrypt from 'bcrypt';
import { LOG_ERROR } from '@/logger';
import accountMiddleware from '@/middleware/account';

const countryIsoCode = new Map([
    ['AF', 'AFG'],
    ['AL', 'ALB'],
    ['DZ', 'DZA'],
    ['AD', 'AND'],
    ['AO', 'AGO'],
    ['AR', 'ARG'],
    ['AM', 'ARM'],
    ['AU', 'AUS'],
    ['AT', 'AUT'],
    ['AZ', 'AZE'],
    ['BS', 'BHS'],
    ['BH', 'BHR'],
    ['BD', 'BGD'],
    ['BB', 'BRB'],
    ['BY', 'BLR'],
    ['BE', 'BEL'],
    ['BZ', 'BLZ'],
    ['BJ', 'BEN'],
    ['BT', 'BTN'],
    ['BO', 'BOL'],
    ['BA', 'BIH'],
    ['BW', 'BWA'],
    ['BR', 'BRA'],
    ['BN', 'BRN'],
    ['BG', 'BGR'],
    ['BF', 'BFA'],
    ['BI', 'BDI'],
    ['KH', 'KHM'],
    ['CM', 'CMR'],
    ['CA', 'CAN'],
    ['CL', 'CHL'],
    ['CN', 'CHN'],
    ['CO', 'COL'],
    ['CR', 'CRI'],
    ['HR', 'HRV'],
    ['CU', 'CUB'],
    ['CY', 'CYP'],
    ['CZ', 'CZE'],
    ['DK', 'DNK'],
    ['DJ', 'DJI'],
    ['DO', 'DOM'],
    ['EC', 'ECU'],
    ['EG', 'EGY'],
    ['SV', 'SLV'],
    ['EE', 'EST'],
    ['ET', 'ETH'],
    ['FJ', 'FJI'],
    ['FI', 'FIN'],
    ['FR', 'FRA'],
    ['DE', 'DEU'],
    ['GH', 'GHA'],
    ['GR', 'GRC'],
    ['GT', 'GTM'],
    ['HN', 'HND'],
    ['HK', 'HKG'],
    ['HU', 'HUN'],
    ['IS', 'ISL'],
    ['IN', 'IND'],
    ['ID', 'IDN'],
    ['IR', 'IRN'],
    ['IQ', 'IRQ'],
    ['IE', 'IRL'],
    ['IL', 'ISR'],
    ['IT', 'ITA'],
    ['JM', 'JAM'],
    ['JP', 'JPN'],
    ['JO', 'JOR'],
    ['KZ', 'KAZ'],
    ['KE', 'KEN'],
    ['KR', 'KOR'],
    ['KW', 'KWT'],
    ['LV', 'LVA'],
    ['LB', 'LBN'],
    ['LY', 'LBY'],
    ['LT', 'LTU'],
    ['LU', 'LUX'],
    ['MY', 'MYS'],
    ['MX', 'MEX'],
    ['MC', 'MCO'],
    ['MN', 'MNG'],
    ['MA', 'MAR'],
    ['NL', 'NLD'],
    ['NZ', 'NZL'],
    ['NG', 'NGA'],
    ['NO', 'NOR'],
    ['PK', 'PAK'],
    ['PA', 'PAN'],
    ['PY', 'PRY'],
    ['PE', 'PER'],
    ['PH', 'PHL'],
    ['PL', 'POL'],
    ['PT', 'PRT'],
    ['QA', 'QAT'],
    ['RO', 'ROU'],
    ['RU', 'RUS'],
    ['SA', 'SAU'],
    ['SG', 'SGP'],
    ['SK', 'SVK'],
    ['SI', 'SVN'],
    ['ZA', 'ZAF'],
    ['ES', 'ESP'],
    ['LK', 'LKA'],
    ['SE', 'SWE'],
    ['CH', 'CHE'],
    ['TW', 'TWN'],
    ['TH', 'THA'],
    ['TR', 'TUR'],
    ['UA', 'UKR'],
    ['AE', 'ARE'],
    ['GB', 'GBR'],
    ['US', 'USA'],
    ['UY', 'URY'],
    ['VE', 'VEN'],
    ['VN', 'VNM'],
    ['ZW', 'ZWE'],
]);

const router: express.Router = express.Router();

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/did/v3/authenticate
 * Description: Authenticates the user/console with a platform token or a password
 */

router.post('/coregames/did/v3/authenticate', async (request: express.Request, response: express.Response) => {
    
    const grantType = request.body.grant_type;

    if (grantType === 'assertion') {
        const assertionPlatform = request.body.assertion_platform;
        const assertionID = request.body.assertion_id;
        const platformToken = request.body.platform_token;

        if (!assertionPlatform) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_PLATFORM' });
        }

        if (!assertionID) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_ID' });
        }

        if (!platformToken) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.PLATFORM_TOKEN' });
        }

        // * Could we support other platforms? Probably. Are we going to? Probably not.
        if (assertionPlatform !== 'wiiu') {
            return response.status(400).json({ code: '110', name: 'APP.ASSERTION_PLATFORM_UNKNOWN' });
        }

        // * Validate token here (if we had access to gRPC)
        // if (blahblahblah === grpc error) {
        //      return response.json({"code": "100", "name": "SECURITY.FAILED_PLATFORM_AUTHORIZATION"})
        // }

        // * Lookup account by assertion ID

        const account = await getAccountByAssertionID(assertionID);

        if (!account) {
            return response.status(400).json({ code: '110', name: 'APP.ACCOUNT_NOT_LINKED' });
        }

        if (account.banned.is_banned === true) {
            // * Force the user through regular login where they can actually receive the account banned error
            return response.status(400).json({ code: '110', name: 'APP.ACCOUNT_NOT_LINKED' });
        }

        const age = getAgeFromDate(account.date_of_birth);
        let ageBand: string;

        if (age < 18) {
            ageBand = 'TEEN';
        } else {
            ageBand = 'ADULT';
        }

        let location = request.ip ? IP2LocationManager.lookup(request.ip) : undefined;

        if (request.ip) {
            location = IP2LocationManager.lookup(request.ip);
        }

        let countryCode = ''
        if (!location || location.countryLong == '-') {
            countryCode = 'US'
        } else {
            countryCode = countryIsoCode.get(location.countryShort) ?? 'US'
        }

        const [accessToken, expirationDate, refreshToken] = await createTokens(account.swid); 

        return response.json({
            access_token: accessToken,
            refresh_token: refreshToken,
            first_name: account.first_name,
            last_name: '',
            username: account.username,
            displayName: account.connections.nintendo.display_name,
            date_of_birth: account.date_of_birth,
            swid: account.swid,
            age: age,
            email: account.email.user_email,
            login_username: account.connections.nintendo.display_name,
            countryCodeDetected: countryCode,
            gender: account.gender,
            proposedStatus: 'accepted'
        });

    } else if (grantType === 'password') {
        const username = request.body.username as string;
        const password = request.body.password as string;
        const assertionPlatform = request.body.assertion_platform as string;
        const assertionID = request.body.assertion_id as string;
        const platformToken = request.body.platform_token as string;
        const assertionDisplayName = request.body.assertion_externalDisplayName;

        if (!username) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.USERNAME' });
        }

        if (!password) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.PASSWORD' });
        }

        if (!assertionPlatform) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_PLATFORM' });
        }
        if (!assertionID) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_ID' });
        }

        if (!platformToken) {
            return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.PLATFORM_TOKEN' });
        }
        // * Could we support other platforms? Probably. Are we going to? Probably not.
        if (assertionPlatform !== 'wiiu') {
            return response.status(400).json({ code: '110', name: 'APP.ASSERTION_PLATFORM_UNKNOWN' });
        }
        // * Validate token here (if we had access to gRPC)
        // if (blahblahblah === grpc error) {
        //      return response.json({"code": "100", "name": "SECURITY.FAILED_PLATFORM_AUTHORIZATION"})
        // }

        let account;

        // * Scuffed check for an email, as the game can send either a username or an email in the username field for sign-in
        if (username.includes('@') && username.includes('.')) {
            account = await getAccountByEmail(username);
        } else {
            account = await getAccountByUsername(username);
        }

        if (!account) {
            return response.json({ code: '100', name: 'SECURITY.INVALID_USER' });
        }

        if (!(await bcrypt.compare(password, account.password))) {
            return response.json({ code: '100', name: 'SECURITY.INVALID_USER' });
        }

        if (account.banned.is_banned === true) {
            return response.status(403).json({ code: '100', name: 'SECURITY.ACCOUNT_BANNED' });
        }

        const age = getAgeFromDate(account.date_of_birth);
        let ageBand: string;

        if (age < 18) {
            ageBand = 'TEEN';
        } else {
            ageBand = 'ADULT';
        }

        account.connections.nintendo.id = assertionID;
        account.connections.nintendo.display_name = assertionDisplayName;

        account.save();
        
        let location = request.ip ? IP2LocationManager.lookup(request.ip) : undefined;

        if (request.ip) {
            location = IP2LocationManager.lookup(request.ip);
        }

        let countryCode = ''
        if (!location || location.countryLong == '-') {
            countryCode = 'US'
        } else {
            countryCode = countryIsoCode.get(location.countryShort) ?? 'US'
        }

        const [accessToken, expirationDate, refreshToken] = await createTokens(account.swid);

        return response.json({
            access_token: accessToken,
            refresh_token: refreshToken,
            first_name: account.first_name,
            last_name: '',
            username: username,
            displayName: account.connections.nintendo.display_name,
            swid: account.swid,
            age: age,
            email: account.email.user_email,
            login_username: username,
            countryCodeDetected: countryCode,
            gender: account.gender,
            proposedStatus: 'accepted'
        });
    } else {
        return response.status(400).json({ code: '110', name: 'APP.GRANT_TYPE_UNKNOWN' });
    }
});

/**
 * [GET]
 * Replacement for: https://api.disney.com/coregames/did/v3/compliance?country-code={country}&dob={date}
 * Description: Checks the age band for a given user based off of country and DOB
 */

router.get('/coregames/did/v3/compliance', async (request: express.Request, response: express.Response) => {
    const dob = request.query.dob as string;
    const ip = request.ip;

    if (!dob) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.DOB' });
    }

    const age = getAgeFromDate(dob);

    if (age < 13) {
        // * Block so we don't have to deal with child accounts and COPPA
        return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
    }

    if (age < 18) {
        if (ip) {
            const location = IP2LocationManager.lookup(ip);
            if (location?.countryShort === 'US' && location?.region === 'Mississippi') {
                // * Mirroring logic from PretendoNetwork/account. See https://bsky.social/about/blog/08-22-2025-mississippi-hb1126 for details
                return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
            }
        }
    }

    return response.json({ ageBand: 'CHILD' });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/did/v3/create
 * Description: Creates a Disney Account
 */

router.post('/coregames/did/v3/create', async (request: express.Request, response: express.Response) => {
    const firstName = request.body.first_name;
    const username = request.body.username;
    const dateOfBirth = request.body.date_of_birth;
    const email = request.body.parents_email;
    const region = request.body.region;
    const password = request.body.password;
    const gender = request.body.gender;
    const language = request.body.language;
    const assertionPlatform = request.body.assertion_platform;
    const assertionID = request.body.assertion_id;
    const platformToken = request.body.platform_token;
    const assertionDisplayName = request.body.assertion_externalDisplayName;

    if (!firstName) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.FIRST_NAME' });
    }
    if (firstName.length <= 1 || firstName.length >= 32) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_FIRST_NAME_SIZE' });
    }

    if (!username) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.USERNAME' });
    }

    if (!checkUsernameLength(username)) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_USERNAME_SIZE' });
    }

    if (!checkUsernameValidCharacters(username)) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_USERNAME' });
    }

    if (await doesUsernameExist(username)) {
        return response.status(400).json({ code: '2002', name: 'APP.USERNAME_ALREADY_EXISTS' });
    }

    if (!dateOfBirth) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.DOB' });
    }

    const age = getAgeFromDate(dateOfBirth);
    let ageBand: string;
    let location = request.ip ? IP2LocationManager.lookup(request.ip) : undefined;

    if (request.ip) {
        location = IP2LocationManager.lookup(request.ip);
    }
    
    let countryCode = ''

    if (!location || location.countryLong == '-') {
        countryCode = 'US'
    } else {
        countryCode = countryIsoCode.get(location.countryShort) ?? 'US'
    }

    if (age < 13) {
        // * Block so we don't have to deal with child accounts and COPPA
        return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
    }

    if (age < 18) {
        if (location?.countryShort === 'US' && location?.region === 'Mississippi') {
            // * Mirroring logic from PretendoNetwork/account. See https://bsky.social/about/blog/08-22-2025-mississippi-hb1126 for details
            return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
            }
    } else if (age > 13 && age < 18) {
        ageBand = 'TEEN';
    } else {
        ageBand = 'ADULT';
    }

    if (!email) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.EMAIL' });
    }

    if (!email.includes('@') || !email.includes('.')) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_EMAIL_FORMAT' });
    }

    if (email.length <= 1 || email.length >= 32) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_EMAIL_SIZE' });
    }

    if (await doesEmailExist(email)) {
        return response.status(400).json({ code: '2000', name: 'APP.EMAIL_ALREADY_EXISTS' });
    }

    if (!region) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.REGION' });
    }

    if (!password) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.PASSWORD' });
    }

    if (!checkPasswordValid) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_PASSWORD' });
    }

    if (!assertionPlatform) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_PLATFORM' });
    }

    if (!assertionID) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_ID' });
    }

    if (!platformToken) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.PLATFORM_TOKEN' });
    }

    // * Could we support other platforms? Probably. Are we going to? Probably not.
    if (assertionPlatform !== 'wiiu') {
        return response.status(400).json({ code: '110', name: 'APP.ASSERTION_PLATFORM_UNKNOWN' });
    }

    // * Validate token here (if we had access to gRPC)
    // if (blahblahblah === grpc error) {
    //      return response.json({"code": "100", "name": "SECURITY.FAILED_PLATFORM_AUTHORIZATION"})
    // }

    let account: HydratedAccountDocument;
    let swid: string;

    const session = await databaseConnection().startSession();
    await session.startTransaction();

    try {
        const passwordHash = await bcrypt.hash(request.body.password, 10);
        account = new Account({
            swid: '',
            first_name: firstName,
            username: username,
            displayName: username,
            password: passwordHash,
            date_of_birth: dateOfBirth,
            email: {
                user_email: email,
                email_verified: false,
            },
            gender: gender,
            region: region,
            language: language,
            identification: {
                email_code: 1, // * will be overwritten before saving
            },
            connections: {
                nintendo: {
                    id: assertionID, // * Nintendo PID in hexadecimal format
                    display_name: assertionDisplayName,
                },
            },
        });

        await account.generateSWID();
        swid = account.swid;
        await account.save({ session });
        await session.commitTransaction();
    } catch (error) {
        LOG_ERROR('[POST] /coregames/did/v3/create: ' + error);

        await session.abortTransaction();
        // * Likely not the right error code, but it displays an error at least
        return response.status(503).json({ code: '200', name: 'SYSTEM.UNRESPONSIVE.PROFILE' });
    }


    const [accessToken, expirationDate, refreshToken] = await createTokens(account.swid);

    return response.json({
        access_token: accessToken,
        refresh_token: refreshToken,
        first_name: account.first_name,
        last_name: '',
        username: username,
        displayName: account.connections.nintendo.display_name,
        swid: account.swid,
        age: age,
        email: account.email.user_email,
        login_username: username,
        countryCodeDetected: countryCode,
        gender: account.gender,
        proposedStatus: 'accepted'
    });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/did/v3/refresh
 * Description: Grants a new access token with a refresh token
 */

router.post('/coregames/did/v3/refresh', async (request: express.Request, response: express.Response) => {
    const refreshToken = request.body.refresh_token;

    if (!refreshToken) {
        return response.status(400).json({ code: '1', message: 'INPUT.MISSING_DATA.REFRESH_TOKEN' });
    }

    const account: HydratedAccountDocument | null = await getAccountByToken(refreshToken);
    if (!account) {
        return response.json({ code: '100', message: 'SECURITY.INVALID_USER' });
    }

    const [accessToken, expirationDate, newRefreshToken] = await createTokens(account.swid);

    // * Decompiling shows that there are additional fields for gamespy_challenge and gamespy_token. These do not get read on Wii U aside from being cleared

    return response.json({ access_token: accessToken, refresh_token: newRefreshToken });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/did/v3/unlink
 * Description: Requests a platform account to be unlinked
 */

router.post('/coregames/did/v3/unlink', accountMiddleware, async (request: express.Request, response: express.Response) => {
    const assertionPlatform = request.body.assertion_platform;
    const assertionID = request.body.assertion_id;

    if (!assertionPlatform) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_PLATFORM' });
    }

    if (!assertionID) {
        return response.status(400).json({ code: '1', name: 'INPUT.MISSING_DATA.ASSERTION_ID' });
    }

    if (assertionID !== request.account!.connections.nintendo.id) {
        // * Probably the wrong error.
        return response.status(403).json({ code: '100', name: 'SECURITY.FAILED_PLATFORM_AUTHORIZATION' });
    }

    if (!request.account!.connections.nintendo) {
        // * This should be an impossible scenario, but we'll account for it regardless.
        return response.status(400).json({ code: '110', name: 'APP.ACCOUNT_NOT_LINKED' });
    }

    await request.account!.updateOne({ $unset: { 'connections.nintendo': '' } });
    request.account!.save();

    return response.status(200).send();
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/did/v3/check
 * Description: Requests various fields related to account creation
 */

router.post('/coregames/did/v3/check', async (request: express.Request, response: express.Response) => {
    const requestType = request.body.request;
    const birthYear = request.body.birthYear;
    const birthMonth = String(request.body.birthMonth);
    const birthDay = String(request.body.birthDay);

    if (!requestType || requestType !== 'compliance_fields') {
        return response.status(400).send();
    }

    if (!birthYear || !birthMonth || !birthDay) {
        return response.status(400).json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
    }

    const ip = request.ip;

    let location: { countryLong: string; countryShort: string; region: string } | null = null;

    if (ip) {
        location = IP2LocationManager.lookup(ip);
        if (location?.countryShort === 'US' && location?.region === 'Mississippi') {
            // * Mirroring logic from PretendoNetwork/account. See https://bsky.social/about/blog/08-22-2025-mississippi-hb1126 for details
            return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
        }
    }

    let birthDate = `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`;
    console.log(`${birthDate}`);

    const age = getAgeFromDate(birthDate);
    let ageBand: string;
    if (age < 13) {
        // * Block so we don't have to deal with child accounts and COPPA
        return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
    }

    if (age < 18) {
        const ip = request.ip;

        if (ip) {
            const location = IP2LocationManager.lookup(ip);
            if (location?.countryShort === 'US' && location?.region === 'Mississippi') {
                // * Mirroring logic from PretendoNetwork/account. See https://bsky.social/about/blog/08-22-2025-mississippi-hb1126 for details
                return response.json({ code: '1', name: 'APP.INVALID_DATE_OF_BIRTH' });
            }
        }

        ageBand = 'TEEN';
    } else {
        ageBand = 'ADULT';
    }

    return response.json({
        compliance: [
            {
                fields: {
                    profile: {
                        parentEmail: { use: 'REQUIRED' },
                    },
                },
            },
            {
                legalRequirements: {
                    CREATE: {
                        cookiePermissions: {
                            TARGETING_ADVERTISING: { permissionDefault: '' },
                        },
                    },
                },
            },
        ],
        legal: {
            'DISNEY-EU-SHAREINFO-COOKIE-ACCEPT': 'Insert EU notice here',
        },
        child_privacy_policy: 'Insert default privacy policy here',
        text_tags: {
            CLOUD_DID_Form_MoreInfo: 'Insert More Info here',
            CLOUD_DID_Form_MarketingToggle: 'Marketing Toggle Text here',
            CLOUD_DID_Form_ToSToggle: 'Terms of Service Toggle Text here',
            CLOUD_DID_Form_CookiesToggle: 'Cookies Toggle Text here',
            CLOUD_DID_Form_SEAToggle: 'what the hell is a SEA',
            CLOUD_DID_TermsOfUse_Body: 'Insert Terms Of Service here',
            CLOUD_DID_PrivacyPolicy_Body: 'Mirror the child privacy policy here since everyone is registering under child accounts',
            CLOUD_DID_CookiesPolicy_Body: 'Insert Cookies Policy here',
            CLOUD_DID_CompanyOverview: 'Insert Company Overview here',
            CLOUD_DID_ChildPrivacyPolicy: 'Mirror the child privacy policy here again???',
            CLOUD_DID_SEAPolicy: 'What the hell is a SEA???'
        }
    });
});

/**
 * [POST]
 * Replacement for: https://api.disney.com/coregames/did/v3/recovery
 * Description: Requests a password reset
 */

router.post('/coregames/did/v3/check', async (request: express.Request, response: express.Response) => {
    // TODO - Implement password reset
    return response.status(200).send();
});

export default router;
