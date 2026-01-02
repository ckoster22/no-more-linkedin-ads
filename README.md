# No More LinkedIn Ads

A Chrome extension that automatically hides sponsored and promoted posts from your LinkedIn feed.

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in the top right)
4. Click "Load unpacked"
5. Select the `no-more-linkedin-ads` directory

## How It Works

The extension:
- Detects posts containing "Promoted" text in your LinkedIn feed
- Automatically hides these sponsored posts using CSS `display: none`
- Works with dynamically loaded content (infinite scroll)
- Handles LinkedIn's client-side navigation

## Features

- **Automatic Detection**: Scans for ads on page load and as new content is added
- **Dynamic Content Support**: Uses MutationObserver to catch ads loaded via infinite scroll
- **Non-Intrusive**: Only hides ads in the main feed area, doesn't affect other LinkedIn features
- **Performance Optimized**: Tracks already-hidden elements to avoid duplicate processing

## Technical Details

- Uses Manifest V3
- Content script runs on LinkedIn feed pages
- Targets elements with class `occludable-update` that contain "Promoted" text
- Only processes elements within the main feed area

## Browser Support

- Chrome (Manifest V3)
- Edge (Chromium-based)

## License

MIT

