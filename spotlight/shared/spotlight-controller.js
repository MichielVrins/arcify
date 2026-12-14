import { SelectionManager } from './selection-manager.js';
import { SpotlightMessageClient } from './message-client.js';
import { combineResults, createSpotlight, renderResults } from './shared-component-logic.js';
import { SpotlightUtils } from './ui-utilities.js';
import { SpotlightTabMode } from './search-types.js';

export function mountSpotlightController({
    root, mode, initialValue = '', onSuccess = () => {}, onEscape = () => {},
}) {
    const { input, results } = createSpotlight(root);
    const selection = new SelectionManager(results, input);
    let requestSequence = 0;
    let timer;
    let busy = false;
    let instant;

    function display(items, reset = false, empty = 'Start typing to search tabs, bookmarks, and history') {
        renderResults(results, items, empty);
        selection.updateResults(items, reset);
    }

    function refresh(typed = false) {
        const query = input.value.trim();
        const sequence = ++requestSequence;
        clearTimeout(timer);
        instant = SpotlightUtils.generateInstantSuggestion(query);
        // Never allow Enter to use a result left over from a previous query.
        display(instant ? [instant] : [], true, 'Loading tabs…');
        const local = SpotlightMessageClient.getSuggestions(query);
        void local.then(matches => {
            if (sequence === requestSequence) display(combineResults(instant, matches));
        });
        if (typed && query.length >= 2 && !instant?.url) {
            timer = setTimeout(async () => {
                const [matches, remote] = await Promise.all([local, SpotlightMessageClient.getAutocomplete(query)]);
                if (sequence === requestSequence && remote.length) {
                    display(combineResults(instant, matches, remote));
                }
            }, 200);
        }
    }

    function dispose() {
        clearTimeout(timer);
        requestSequence++;
    }

    async function run(result, destination = mode) {
        if (!result || busy) return;
        busy = true;
        dispose();
        const ok = await SpotlightMessageClient.handleResult(result, destination);
        busy = false;
        if (ok) {
            onSuccess();
        } else if (root.isConnected) {
            display([], true, 'Couldn’t open this result. Edit the search to try again.');
        }
    }

    function keyDown(event) {
        if (event.isComposing || event.keyCode === 229) return;
        if (selection.handleKeyDown(event)) return;
        if (event.key === 'Enter' || event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat) return;
            if (event.key === 'Escape') {
                if (mode === SpotlightTabMode.CURRENT_TAB && !initialValue && input.value) {
                    input.value = '';
                    refresh();
                } else onEscape();
            } else if ((event.ctrlKey || event.metaKey) && instant) {
                void run(instant, SpotlightTabMode.NEW_TAB);
            } else {
                void run(selection.getSelectedResult());
            }
        }
    }

    input.addEventListener('keydown', keyDown);
    input.addEventListener('input', event => {
        if (!event.isComposing) refresh(true);
    });
    input.addEventListener('compositionstart', dispose);
    input.addEventListener('compositionend', () => refresh(true));
    results.addEventListener('mousedown', event => event.preventDefault());
    results.addEventListener('click', event => {
        const item = event.target.closest('.arcify-spotlight-result-item');
        if (item) void run(selection.results[Number(item.dataset.index)]);
    });

    // A Chrome side panel can retain keyboard focus after opening a page dialog.
    // Forward only editing/navigation keys, leaving browser shortcuts alone.
    function relayKey(event) {
        const { key } = event;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'a') {
            input.select();
        } else if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') {
            let at = key === 'Home' ? 0 : input.value.length;
            if (key === 'ArrowLeft') at = start === end ? Math.max(0, start - 1) : start;
            if (key === 'ArrowRight') at = start === end ? Math.min(at, end + 1) : end;
            input.setSelectionRange(at, at);
        } else if (key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
            input.setRangeText(key, start, end, 'end');
            refresh(true);
        } else if (key === 'Backspace' || key === 'Delete') {
            const from = start === end && key === 'Backspace' ? Math.max(0, start - 1) : start;
            const to = start === end && key === 'Delete' ? Math.min(input.value.length, end + 1) : end;
            input.setRangeText('', from, to, 'end');
            refresh(true);
        } else {
            keyDown(new KeyboardEvent('keydown', event));
        }
    }

    function focus() {
        input.focus({ preventScroll: true });
        input.select();
    }

    input.value = initialValue;
    refresh();
    focus();
    return { focus, refresh, relayKey, dispose };
}
