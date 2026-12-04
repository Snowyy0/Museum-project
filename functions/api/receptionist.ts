import { receptionistResponse } from '../../server/musea-receptionist';

export function onRequest ({ request, env }: { request: Request; env: { OPENROUTER_API_KEY?: string } }): Promise<Response>
{
    return receptionistResponse(request, env.OPENROUTER_API_KEY);
}
