import express from 'express';
import { config } from '@/config_manager';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/coregames/config/v1/infinity2/wiiu/
 * Description: Gets the URL config for all other features for Disney Infinity 2.0 Wii U
 */

router.get('/v2/config/wiiu', async (request: express.Request, response: express.Response) => {
    const apiUrl: string = config.domains.api;
    const cdnUrl: string = config.domains.cdn;

    const responseConfig = {
        url_inf_ticker: `${apiUrl}/v2/ticker/`,
        url_inf_ugc: `${apiUrl}/v2/ugc/wiiu/`,
        url_inf_profile: `${apiUrl}/v2/profile/wiiu/`,
        url_inf_leaderboard: `${apiUrl}/v2/leaderboards/`,
        // * I hope they don't mind us using their NATNEG still.
        domain_cg_natneg: 'gs.wiilink.ca',
        url_cg_friends: `${apiUrl}/coregames/friends/v1/`,
        url_cg_did_auth: `${apiUrl}/coregames/did/v2/`,
        url_cg_bi: `${apiUrl}/coregames/bi/v2/batch`,
        url_cg_cleanspeak: `${apiUrl}/coregames/cleanspeak/v1/`,
        url_cg_p2p_session: `${apiUrl}/coregames/sessions/v1/`,
        url_activity_stream_social: `${apiUrl}/v2/social/activitystream/`,
        url_activity_stream_links: `${apiUrl}/v2/activitystreamlinks/`,
        url_activity_stream_icons: `${cdnUrl}/infinity2cdn/icons`,
        url_social_like: `${apiUrl}/v2/social/likes/`,
        url_geo_ip_locale: `${apiUrl}/v2/geoip/`,
        url_geo_pixel: `${apiUrl}/v2/geopixel/`,
    };

    response.json(responseConfig);
});

export default router;
