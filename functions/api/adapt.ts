import { adaptResponse } from '../../server/musea-adapt';

export function onRequest ({ request, env }: { request: Request; env: { OPENROUTER_API_KEY?: string } }): Promise<Response>
{
    return adaptResponse(request, env.OPENROUTER_API_KEY);
}
