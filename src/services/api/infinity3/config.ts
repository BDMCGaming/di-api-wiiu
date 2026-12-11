import express from 'express';
import { config } from '@/config_manager';

const router: express.Router = express.Router();

/**
 * [GET]
 * Replacement for: https://api.disney.com/coregames/config/v1/infinity3/wiiu/
 * Description: Gets the URL config for all other features for Disney Infinity 3.0 Wii U
 */

router.get('/v3/config/wiiu', async (request: express.Request, response: express.Response) => {
    const apiUrl: string = config.domains.api;
    const cdnUrl: string = config.domains.cdn;

    const responseConfig = {
        url_inf_ticker: `${apiUrl}/v3/ticker/`,
        url_inf_ugc: `${apiUrl}/v3/ugc/wiiu/`,
        url_inf_profile: `${apiUrl}/v3/profile/wiiu/`,
        url_inf_leaderboard: `${apiUrl}/v3/leaderboards/`,
        url_inf_entitlement: `${apiUrl}/v3/entitlements`,
        domain_cg_natneg: 'gs.wiilink.ca',
        url_cg_friends: `${apiUrl}/coregames/friends/v1/`,
        url_inf_moderation: `${apiUrl}/v3/moderation`,
        url_inf_prestige: `${apiUrl}/v3/prestige`,
        url_inf_videolist: `${apiUrl}/v3/videolist/`,
        url_inf_magic_band: `${apiUrl}/v3/magicband/`,
        url_inf_access: `${apiUrl}/v3/access`,
        url_activity_stream_links: `${apiUrl}/v2/activitystreamlinks/`,
        url_cg_did_auth: `${apiUrl}/coregames/did/v3/`,
        url_cg_p2p_session: `${apiUrl}/coregames/sessions/v1/`,
        url_activity_stream_social: `${apiUrl}/v2/social/activitystream/`,
        url_cg_bi: `${apiUrl}/coregames/bi/v2/batch`,
        url_radio_disney: 'INACTIVE',
        url_inf_ums: `${apiUrl}/v3/umfrontier/`,
        url_prestige_icons: `${cdnUrl}/infinity3/prestige`,
        url_cdn_posters: `${cdnUrl}/infinity3/posters`,
        url_ums_icons: `${cdnUrl}/infinity3/ums`,
        url_activity_stream_icons: `${cdnUrl}/infinity3cdn/icons`,
    };

    response.json(responseConfig);
});

export default router;
