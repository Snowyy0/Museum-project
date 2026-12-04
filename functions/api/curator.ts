import { curatorResponse } from '../../server/musea-curator';

export function onRequest ({ request, env }: { request: Request; env: { OPENROUTER_API_KEY?: string } }): Promise<Response>
{
    return curatorResponse(request, env.OPENROUTER_API_KEY);
}
