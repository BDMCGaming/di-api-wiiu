import express from 'express';
import morgan from 'morgan';
import { connect as connectDatabase } from './database';
import { LOG_INFO, LOG_SUCCESS } from './logger';

import authentication_v1 from '@/services/api/coregames/did/v1/index';
import authentication_v2 from '@/services/api/coregames/did/v2/index';

import infinity1_profiles from '@/services/api/infinity1/profile';
import infinity1_config from '@/services/api/infinity1/config';
import infinity1_ticker from '@/services/api/infinity1/ticker';
import infinity1_geoip from '@/services/api/infinity1/geoip';
import infinity1_private_ugc from '@/services/api/infinity1/private-ugc';
import infinity1_public_ugc from '@/services/api/infinity1/public-ugc';
import infinity1_stubs from '@/services/api/infinity1/stubs';

import infinity2_config from '@/services/api/infinity2/config';
import infinity2_geoip from '@/services/api/infinity2/geoip';

import { config } from '@/config_manager';

const {
    http: { port },
} = config;
const app = express();
const api = express.Router();

// * This is an annoying thing, but the profiles end point needs the raw body. It must be registered before express.json() so that it's own handler can get the raw body
api.use(infinity1_profiles);

LOG_INFO('Setting up Middleware');
app.use(morgan('dev'));
app.use(
    express.json({
        limit: '50mb',
        verify(request: any, _response, buffer) {
            request.rawBody = buffer;
        },
    })
);
app.use(
    express.raw({
        limit: '50mb',
        type: 'multipart/form-data',
    })
);

LOG_INFO(`Setting up routes`);
api.use(authentication_v1);
api.use(authentication_v2);

api.use(infinity1_config);
api.use(infinity1_ticker);
api.use(infinity1_geoip);
api.use(infinity1_private_ugc);
api.use(infinity1_public_ugc);
api.use(infinity1_stubs);

api.use(infinity2_config);
api.use(infinity2_geoip);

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
