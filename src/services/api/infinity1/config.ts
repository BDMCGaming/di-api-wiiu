import express from 'express';
import { config } from '@/config_manager';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/infinity/config/v1/wiiu
 * Description: Gets the URL config for all other features for Disney Infinity 1.0 Wii U
 */

// TODO - Function CKFReceiveCloudURLs mentions configs for server_friend, server_chat, host_friend, host_chat. We need to find out what these are

router.get('/v1/config/wiiu', async (request: express.Request, response: express.Response) => {
    const apiUrl: string = config.domains.api;
    const cdnUrl: string = config.domains.cdn;

    const responseConfig = {
        url_authentication: `${apiUrl}/coregames/did/v1/`,
        url_bi: `${apiUrl}/bi/v1/batch`,
        // TODO: Find the official URL path that this uses
        url_geopixel: `${apiUrl}/v1/geopixel/`,
        url_feed_ticker: `${apiUrl}/v1/wiiu/ticker/`,
        url_feed_storefront: `${apiUrl}/v1/wiiu/storefront/`,
        url_saved_games: `${apiUrl}/v1/save/wiiu/`,
        url_ugc_public: `${apiUrl}/v1/ugc/wiiu/public/`,
        url_ugc_private: `${apiUrl}/v1/ugc/wiiu/private/`,
        url_profiles: `${apiUrl}/v1/profiles/wiiu`,
        url_catalogs: `${apiUrl}/v1/catalogs/`,
        url_missions: `${apiUrl}/v1/missions/`,
        url_events: `${apiUrl}/v1/events/`,
        url_activity_stream: `${apiUrl}/disneynetwork/activitystream/v1`,
        url_activity_stream_icons: `${cdnUrl}/infinity1/streamicons/`,
        url_activity_stream_links: `${apiUrl}`,
        url_geoip_locale: `${apiUrl}/v1/geoip/`,
        // * I hope they don't mind us using their NATNEG servers.
        url_natneg_domain: 'openspy.net',
    };

    response.json(responseConfig);
});

export default router;
