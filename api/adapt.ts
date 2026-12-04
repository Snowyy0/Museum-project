import { adaptResponse } from '../server/musea-adapt';

export default {
    fetch (request: Request): Promise<Response>
    {
        return adaptResponse(request, process.env.OPENROUTER_API_KEY);
    }
};
