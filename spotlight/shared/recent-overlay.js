// A manual popover lives in the top layer without moving keyboard focus.
// Keep tab titles and thumbnails out of the host page's accessible DOM.
let visible;
let dismissal;

export function hideRecentTabs(token) {
    if (!visible || (token && visible.token !== token)) return;
    clearTimeout(dismissal);
    visible.host.remove();
    visible = null;
}

export function recentTabsVisible() {
    return Boolean(visible);
}

export function showRecentTabs({ items, selected, token }) {
    if (document.hidden) return;
    hideRecentTabs();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'closed' });
    const panel = document.createElement('div');
    panel.popover = 'manual';
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('aria-label', 'Recent tabs');
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
        :host { all: initial !important; }
        * { box-sizing: border-box; }
        [popover] {
            position: fixed; inset: 0; margin: auto;
            width: min(94vw, ${items.length * 196 + 24}px);
            max-height: 92vh; padding: 12px; border: 0;
            border-radius: 22px; background: rgb(32 32 35 / 93%);
            box-shadow: 0 12px 60px rgb(0 0 0 / 35%);
            backdrop-filter: blur(20px);
            font: 500 13px/1.35 system-ui, sans-serif;
            color: white; pointer-events: none;
            grid-template-columns: repeat(${items.length}, minmax(0, 1fr));
            gap: 6px; scrollbar-width: none;
        }
        [popover]:popover-open { display: grid; }
        section { min-width: 0; border-radius: 14px; padding: 9px; }
        section[aria-selected=true] { background: rgb(255 255 255 / 18%); outline: 2px solid #d6a6ff; }
        figure {
            display: grid; place-items: center; height: clamp(58px, 12vh, 105px);
            border-radius: 8px; background: rgb(255 255 255 / 8%);
            margin: 0 0 9px; overflow: hidden;
        }
        img { width: 24px; height: 24px; object-fit: contain; }
        .preview { width: 100%; height: 100%; min-height: 0; object-fit: cover; }
        header { display: flex; align-items: center; gap: 7px; }
        header img { width: 16px; height: 16px; flex: none; }
        span, small { display: block; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        small { opacity: .7; font-size: 11px; }
        @media (max-width: 820px) {
            [popover] { grid-template-columns: 1fr; width: min(360px, 90vw); }
            figure { display: none; }
        }
    `);
    shadow.adoptedStyleSheets = [sheet];
    let active;
    for (const item of items) {
        const card = document.createElement('section');
        card.setAttribute('role', 'option');
        card.setAttribute('aria-selected', String(item.id === selected));
        if (item.id === selected) active = card;
        const figure = document.createElement('figure');
        const preview = document.createElement('img');
        preview.addEventListener('error', () => {
            preview.src = chrome.runtime.getURL('assets/default_icon.png');
        }, { once: true });
        preview.src = item.preview || item.icon;
        if (item.preview) preview.className = 'preview';
        preview.alt = '';
        figure.append(preview);
        const header = document.createElement('header');
        const icon = document.createElement('img');
        icon.addEventListener('error', () => {
            icon.src = chrome.runtime.getURL('assets/default_icon.png');
        }, { once: true });
        icon.src = item.icon;
        icon.alt = '';
        const name = document.createElement('span');
        name.textContent = item.title;
        const domain = document.createElement('small');
        domain.textContent = item.domain;
        name.append(domain);
        header.append(icon, name);
        card.append(figure, header);
        panel.append(card);
    }
    shadow.append(panel);
    document.documentElement.append(host);
    visible = { host, token };
    panel.showPopover();
    active?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    dismissal = setTimeout(() => hideRecentTabs(token), 3000);
}
