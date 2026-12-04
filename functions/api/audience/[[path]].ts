import { catalogue } from '@musea/shared/content';
import { audienceResponse, type AudienceDatabase } from '../../../server/musea-audience';

export const onRequest = ({ request, env }: { request: Request; env: { AUDIENCE_DB?: AudienceDatabase } }): Promise<Response> =>
    audienceResponse(request, env.AUDIENCE_DB, (id) => catalogue.byId.has(id));
