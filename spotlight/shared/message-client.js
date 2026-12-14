import { Logger } from '../../logger.js';

async function request(action, payload = {}) {
    try {
        const response = await chrome.runtime.sendMessage({ action, ...payload });
        if (response?.success) return response;
        Logger.error(`[Spotlight] ${action} failed`, response?.error);
    } catch (error) {
        Logger.error(`[Spotlight] ${action} failed`, error);
    }
    return null;
}

export class SpotlightMessageClient {
    static async getSuggestions(query) {
        return (await request('getSpotlightSuggestions', { query }))?.results || [];
    }

    static async getAutocomplete(query) {
        return (await request('getAutocomplete', { query }))?.suggestions || [];
    }

    static async handleResult(result, mode) {
        const response = await request('spotlightHandleResult', {
            result, mode, disposable: window.history.length === 1
        });
        return Boolean(response);
    }
}
