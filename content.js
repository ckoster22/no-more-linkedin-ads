(function () {
    'use strict';

    // Track already-hidden elements to avoid re-processing
    const hiddenElements = new WeakSet();

    /**
     * Hides a single ad container
     * @param {HTMLElement} container - The container element to hide
     */
    function hideAd(container) {
        if (!container || hiddenElements.has(container)) {
            return;
        }

        container.style.display = 'none';
        hiddenElements.add(container);
    }

    /**
     * Finds the visible parent container of a feed update element.
     * LinkedIn uses display:contents on data-view-name elements, so we need the parent.
     * @param {HTMLElement} element - The feed update element
     * @returns {HTMLElement|null} - The visible container or null
     */
    function findVisibleContainer(element) {
        let current = element.parentElement;
        while (current && current !== document.body) {
            const style = window.getComputedStyle(current);
            // Find the first parent that's not display:contents and has actual height
            if (style.display !== 'contents') {
                return current;
            }
            current = current.parentElement;
        }
        return null;
    }

    /**
     * Checks if an element contains a "Promoted" label
     * @param {HTMLElement} element - The element to check
     * @returns {boolean} - True if element contains a "Promoted" label
     */
    function hasPromotedLabel(element) {
        // Look for "Promoted" text in p or span elements
        // Matches: "Promoted", "Promoted by X", etc.
        const textElements = element.querySelectorAll('p, span');
        for (const el of textElements) {
            const text = el.textContent.trim().toLowerCase();
            if (text === 'promoted' || text.startsWith('promoted by ')) {
                return true;
            }
        }
        return false;
    }

    /**
     * Scans the page for promoted posts and hides them
     */
    function hidePromotedPosts() {
        // Primary method: Find feed updates using data-view-name attribute
        // This is more stable than class names which LinkedIn obfuscates
        const feedUpdates = document.querySelectorAll('[data-view-name="feed-full-update"]');

        feedUpdates.forEach(update => {
            if (hasPromotedLabel(update)) {
                // The data-view-name element uses display:contents, so hide its visible parent
                const container = findVisibleContainer(update);
                if (container && !hiddenElements.has(container)) {
                    // Verify we're in the main feed area
                    const mainFeed = container.closest('main');
                    if (mainFeed) {
                        hideAd(container);
                    }
                }
            }
        });

        // Fallback: Also check for legacy occludable-update class
        const legacyUpdates = document.querySelectorAll('.occludable-update');
        legacyUpdates.forEach(update => {
            if (hiddenElements.has(update)) {
                return;
            }
            if (hasPromotedLabel(update)) {
                const mainFeed = update.closest('main');
                if (mainFeed) {
                    hideAd(update);
                }
            }
        });
    }

    /**
     * Initial scan when page loads
     */
    function initialScan() {
        // Run immediately
        hidePromotedPosts();

        // Also run after delays to catch dynamically loaded content
        setTimeout(() => {
            hidePromotedPosts();
        }, 500);

        setTimeout(() => {
            hidePromotedPosts();
        }, 1500);

        setTimeout(() => {
            hidePromotedPosts();
        }, 3000);
    }

    /**
     * Sets up MutationObserver to watch for dynamically loaded content
     */
    function setupObserver() {
        const observer = new MutationObserver((mutations) => {
            let shouldCheck = false;

            mutations.forEach((mutation) => {
                // Check if new nodes were added
                if (mutation.addedNodes.length > 0) {
                    mutation.addedNodes.forEach((node) => {
                        // Only process element nodes
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            // Check if it's a feed update or contains one (new method)
                            if (node.getAttribute && node.getAttribute('data-view-name') === 'feed-full-update') {
                                shouldCheck = true;
                            } else if (node.querySelector && node.querySelector('[data-view-name="feed-full-update"]')) {
                                shouldCheck = true;
                            }
                            // Legacy check for occludable-update class
                            else if (node.classList && node.classList.contains('occludable-update')) {
                                shouldCheck = true;
                            } else if (node.querySelector && node.querySelector('.occludable-update')) {
                                shouldCheck = true;
                            }
                        }
                    });
                }
            });

            if (shouldCheck) {
                // Debounce: wait a bit before checking to avoid excessive scans
                setTimeout(() => {
                    hidePromotedPosts();
                }, 300);
            }
        });

        // Start observing the document body for changes
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Run initial scan
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initialScan();
            setupObserver();
        });
    } else {
        initialScan();
        setupObserver();
    }

    // Periodic check to catch any ads that might be missed
    setInterval(() => {
        hidePromotedPosts();
    }, 2000);

    // Also run on navigation (LinkedIn uses client-side routing)
    let lastUrl = location.href;
    const navigationObserver = new MutationObserver(() => {
        const url = location.href;
        if (url !== lastUrl) {
            lastUrl = url;
            // Re-scan after navigation (WeakSet will naturally handle removed elements)
            setTimeout(() => {
                hidePromotedPosts();
            }, 500);
            setTimeout(() => {
                hidePromotedPosts();
            }, 1500);
        }
    });

    navigationObserver.observe(document, { subtree: true, childList: true });

})();

