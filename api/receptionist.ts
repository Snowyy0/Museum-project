import { receptionistResponse } from '../server/musea-receptionist';

export default {
    fetch (request: Request): Promise<Response>
    {
        return receptionistResponse(request, process.env.OPENROUTER_API_KEY);
    }
};
