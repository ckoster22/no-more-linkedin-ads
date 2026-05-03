(function () {
    'use strict';

    // The only reliable signal that a feed post is an ad is that its
    // ellipsis ("Open control menu") dropdown contains a "Hide ad" item.
    // The menu is rendered on demand, so we have to open it to read it.
    //
    // Strategy: for each post we haven't checked, programmatically click
    // its ellipsis button, watch for nodes added to the DOM, look for
    // "Hide ad" text in them, then close the menu (Escape + toggle click).
    // While probing we add a body class so a CSS rule can hide menus that
    // pop up, keeping the flash off-screen.

    const probedButtons = new WeakSet();
    const hiddenPosts = new WeakSet();
    const HIDE_AD_RE = /\bhide ad\b/i;
    const MENU_OPEN_WAIT_MS = 80;
    const MENU_CLOSE_WAIT_MS = 30;

    const ELLIPSIS_SELECTOR = 'button[aria-label^="Open control menu"]';

    injectMenuSuppressionStyle();

    let probeChain = Promise.resolve();

    function injectMenuSuppressionStyle() {
        const style = document.createElement('style');
        style.textContent = `
            body.nmla-probing [role="menu"],
            body.nmla-probing [class*="artdeco-dropdown__content"],
            body.nmla-probing [class*="dropdown"][class*="open"] {
                visibility: hidden !important;
                pointer-events: none !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function findPostContainer(node) {
        let el = node.parentElement;
        while (el && el !== document.body) {
            if (el.getAttribute('role') === 'listitem') return el;
            el = el.parentElement;
        }
        return null;
    }

    function hidePost(container) {
        if (!container || hiddenPosts.has(container)) return;
        container.style.setProperty('display', 'none', 'important');
        hiddenPosts.add(container);
    }

    function userHasMenuOpen() {
        // Don't probe while the user has their own menu open elsewhere.
        const open = document.querySelector(`${ELLIPSIS_SELECTOR}[aria-expanded="true"]`);
        return !!open;
    }

    async function probeButton(button) {
        if (probedButtons.has(button) || !button.isConnected) return;
        if (userHasMenuOpen()) return; // try again on the next scan

        const post = findPostContainer(button);
        if (!post) {
            probedButtons.add(button);
            return;
        }

        let foundHideAd = false;
        const observer = new MutationObserver((mutations) => {
            if (foundHideAd) return;
            for (const m of mutations) {
                for (const node of m.addedNodes) {
                    if (node.nodeType !== Node.ELEMENT_NODE) continue;
                    if (HIDE_AD_RE.test(node.textContent || '')) {
                        foundHideAd = true;
                        return;
                    }
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });

        document.body.classList.add('nmla-probing');

        try {
            button.click();
            await sleep(MENU_OPEN_WAIT_MS);

            if (foundHideAd) {
                hidePost(post);
            }

            // Close the menu. Try Escape first (least disruptive); fall
            // back to toggling the button if it's still expanded.
            document.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true,
            }));
            await sleep(MENU_CLOSE_WAIT_MS);
            if (button.isConnected && button.getAttribute('aria-expanded') === 'true') {
                button.click();
                await sleep(MENU_CLOSE_WAIT_MS);
            }
        } finally {
            observer.disconnect();
            document.body.classList.remove('nmla-probing');
            probedButtons.add(button);
        }
    }

    function enqueue(button) {
        probeChain = probeChain.then(() => probeButton(button)).catch(() => {});
    }

    function scan(root = document) {
        const buttons = root.querySelectorAll(ELLIPSIS_SELECTOR);
        buttons.forEach((b) => {
            if (!probedButtons.has(b)) enqueue(b);
        });
    }

    // Watch for new posts being added to the feed.
    const feedObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
            for (const node of m.addedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE) continue;
                if (node.matches?.(ELLIPSIS_SELECTOR)) {
                    enqueue(node);
                } else if (node.querySelectorAll) {
                    scan(node);
                }
            }
        }
    });
    feedObserver.observe(document.body, { childList: true, subtree: true });

    // Initial scan once the DOM is ready.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => scan());
    } else {
        scan();
    }

    // LinkedIn uses client-side routing; rescan when the URL changes.
    let lastUrl = location.href;
    setInterval(() => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            setTimeout(scan, 500);
            setTimeout(scan, 1500);
        }
    }, 1000);
})();
