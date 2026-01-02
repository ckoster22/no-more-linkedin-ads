(function () {
    'use strict';

    // Track already-hidden elements to avoid re-processing
    const hiddenElements = new WeakSet();

    /**
     * Finds the parent container with class 'occludable-update' that contains a promoted post
     * @param {Node} textNode - The text node containing "Promoted"
     * @returns {HTMLElement|null} - The container element or null if not found
     */
    function findAdContainer(textNode) {
        let element = textNode.parentElement;

        while (element && element !== document.body) {
            // Check if this element has the occludable-update class
            if (element.classList && element.classList.contains('occludable-update')) {
                // Ensure it's within the main feed area
                const mainFeed = element.closest('main[aria-label*="Feed"]');
                if (mainFeed) {
                    return element;
                }
            }
            element = element.parentElement;
        }

        return null;
    }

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
     * Scans the page for promoted posts and hides them
     */
    function hidePromotedPosts() {
        // Primary method: Directly query occludable-update elements and check their content
        // This is more reliable than walking text nodes
        const allUpdates = document.querySelectorAll('.occludable-update');
        allUpdates.forEach(update => {
            // Skip if already hidden
            if (hiddenElements.has(update)) {
                return;
            }

            // Check if this update contains "Promoted" text (case-insensitive)
            const text = (update.textContent || '').toLowerCase();
            if (text.includes('promoted')) {
                // Ensure it's in the main feed
                const mainFeed = update.closest('main[aria-label*="Feed"]');
                if (mainFeed) {
                    hideAd(update);
                }
            }
        });

        // Secondary method: Find text nodes containing "Promoted" as fallback
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );

        const promotedTextNodes = [];
        let node;

        while (node = walker.nextNode()) {
            const text = node.textContent.trim().toLowerCase();
            // Match "Promoted" text (case-insensitive)
            if (text === 'promoted' || text.includes('promoted')) {
                promotedTextNodes.push(node);
            }
        }

        // Process each promoted text node
        promotedTextNodes.forEach(textNode => {
            const container = findAdContainer(textNode);
            if (container) {
                hideAd(container);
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
                            // Check if it's a feed update or contains one
                            if (node.classList && node.classList.contains('occludable-update')) {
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

