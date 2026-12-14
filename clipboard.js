// Chrome serializes this function for executeScript. It must be self-contained.
export async function writeUrl(url) {
    try {
        await navigator.clipboard.writeText(url);
        return true;
    } catch {
        return false;
    }
}

export async function copyCurrentUrl(tab) {
    const current = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    const url = current?.url || current?.pendingUrl;
    if (!url || current.id == null) return;

    // The focused document can be either the page or the side panel.
    const [frame] = await chrome.scripting.executeScript({
        target: { tabId: current.id },
        func: writeUrl,
        args: [url],
    }).catch(() => []);
    await chrome.runtime.sendMessage({
        action: 'urlCopy',
        windowId: current.windowId,
        fallbackUrl: frame?.result === true ? undefined : url,
    }).catch(() => {}); // The panel may be closed.
}
