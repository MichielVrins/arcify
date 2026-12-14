// The input retains focus. aria-activedescendant tracks the keyboard cursor
// while an optional second batch of suggestions is still arriving.
export class SelectionManager {
    constructor(container, input) {
        this.container = container;
        this.input = input;
        this.selectedIndex = 0;
        this.results = [];
        this.moved = false;
    }

    updateResults(results, reset = false) {
        const current = this.moved && !reset ? this.getSelectedResult() : null;
        this.results = results;
        this.selectedIndex = current ? Math.max(0, results.indexOf(current)) : 0;
        if (reset) this.moved = false;
        this.updateVisualSelection();
    }

    getSelectedResult() {
        return this.results[this.selectedIndex] || null;
    }

    updateVisualSelection() {
        const items = this.container.querySelectorAll('.arcify-spotlight-result-item');
        items.forEach((item, index) => {
            const selected = index === this.selectedIndex;
            item.classList.toggle('selected', selected);
            item.setAttribute('aria-selected', String(selected));
        });
        const active = items[this.selectedIndex];
        if (active) {
            this.input.setAttribute('aria-activedescendant', active.id);
            active.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        } else {
            this.input.removeAttribute('aria-activedescendant');
        }
    }

    handleKeyDown(event) {
        const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
        if (altKey || ctrlKey || metaKey || event.isComposing || !this.results.length) return false;
        if (key !== 'Tab' && key !== 'ArrowUp' && key !== 'ArrowDown') return false;
        event.preventDefault();
        event.stopPropagation();
        const step = key === 'ArrowUp' || (key === 'Tab' && shiftKey) ? -1 : 1;
        const count = this.results.length;
        this.selectedIndex = (this.selectedIndex + step + count) % count;
        this.moved = true;
        this.updateVisualSelection();
        return true;
    }
}
