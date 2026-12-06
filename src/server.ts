import express from 'express';
import morgan from 'morgan';
import { connect as connectDatabase } from './database';
import { LOG_INFO, LOG_SUCCESS } from './logger';

import authentication_v1 from '@/services/api/coregames/did/v1/index';
import authentication_v2 from '@/services/api/coregames/did/v2/index';
import authentication_v3 from '@/services/api/coregames/did/v3/index';
import friends from '@/services/api/coregames/friends/v1/index';
import cleanspeak from '@/services/api/coregames/cleanspeak/v1/index';

import infinity1_profiles from '@/services/api/infinity1/profile';
import infinity1_config from '@/services/api/infinity1/config';
import infinity1_ticker from '@/services/api/infinity1/ticker';
import infinity1_geoip from '@/services/api/infinity1/geoip';
import infinity1_private_ugc from '@/services/api/infinity1/private-ugc';
import infinity1_public_ugc from '@/services/api/infinity1/public-ugc';
import infinity1_stubs from '@/services/api/infinity1/stubs';

import infinity2_config from '@/services/api/infinity2/config';
import infinity2_geoip from '@/services/api/infinity2/geoip';
import infinity2_ugc from '@/services/api/infinity2/ugc';
import infinity2_profiles from '@/services/api/infinity2/profiles';
import infinity2_leaderboards from '@/services/api/infinity2/leaderboards';
import infinity2_ticker from '@/services/api/infinity2/ticker';
import infinity2_stubs from '@/services/api/infinity2/stubs';

import infinity3_config from '@/services/api/infinity3/config';
import infinity3_ugc from '@/services/api/infinity3/ugc';
import infinity3_profiles from '@/services/api/infinity3/profiles';
import infinity3_leaderboards from '@/services/api/infinity3/leaderboards';
import infinity3_ticker from '@/services/api/infinity3/ticker';
import infinity3_moderation from '@/services/api/infinity3/moderation';
import infinity3_frontier from '@/services/api/infinity3/frontier';
import infinity3_prestige from '@/services/api/infinity3/prestige_stub';
import infinity3_stubs from '@/services/api/infinity3/stubs';

import { config } from '@/config_manager';

const {
    http: { port },
} = config;

const app = express();
const api = express.Router();
const _cdn = express.Router();

app.use(morgan('dev'));

// * This is an annoying thing, but the profiles endpoints needs the raw body. It must be registered before express.json() so that it's own handler can get the raw body
api.use(infinity1_profiles);
api.use(infinity2_profiles);
api.use(infinity3_profiles);

LOG_INFO('Setting up Middleware');

// * Disney Infinity 1.0 Toyboxes

app.use(
    express.raw({
        limit: '50mb',
        type: 'multipart/form-data',
    })
);

// * Disney Infinity 2.0 Profile Unlocks

app.use(
    express.raw({
        limit: '50mb',
        type: 'application/vnd.disney.infinity.unlocks+content-stream',
    })
);

// * Disney Infinity 2.0 Toyboxes
app.use(
    express.raw({
        limit: '50mb',
        type: 'multipart/vnd.disney.infinity.toybox+form-data',
    })
);

// * Standard responses
app.use(
    express.json({
        limit: '50mb',
        verify(request: any, _response, buffer) {
            request.rawBody = buffer;
        },
    })
);

// * Cleanspeak

app.use(express.urlencoded({ extended: true }));

LOG_INFO(`Setting up routes`);
api.use(authentication_v1);
api.use(authentication_v2);
api.use(authentication_v3);
api.use(friends);
api.use(cleanspeak);

api.use(infinity1_config);
api.use(infinity1_ticker);
api.use(infinity1_geoip);
api.use(infinity1_private_ugc);
api.use(infinity1_public_ugc);
api.use(infinity1_stubs);

api.use(infinity2_config);
api.use(infinity2_geoip);
api.use(infinity2_ugc);
api.use(infinity2_leaderboards);
api.use(infinity2_ticker);
api.use(infinity2_stubs);

api.use(infinity3_config);
api.use(infinity3_ugc);
api.use(infinity3_leaderboards);
api.use(infinity3_ticker);
api.use(infinity3_moderation);
api.use(infinity3_frontier);
api.use(infinity3_prestige);
api.use(infinity3_stubs);

app.use(api);

async function main(): Promise<void> {
    // Starts the server
    LOG_INFO('Starting server');

    await connectDatabase();

    app.listen(port, () => {
        LOG_SUCCESS(`Server started on port ${port}`);
    });
}

main().catch(console.error);
