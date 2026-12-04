import { curatorResponse } from '../server/musea-curator';

export default {
    fetch (request: Request): Promise<Response>
    {
        return curatorResponse(request, process.env.OPENROUTER_API_KEY);
    }
};
