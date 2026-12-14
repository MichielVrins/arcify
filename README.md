# Arcify: Arc-like Vertical Tab Spaces

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

A Chrome extension that replicates Arc browser's tab management system, providing a vertical sidebar for efficient tab organization and management.

This is a fork of the original https://github.com/nisargkolhe/arcify extension. The ui is still similar, but almost the whole sidebar is redone. 
Notable changes:
- Not using bookmarks as a datastore and instead use the extensions built-in JSON datastore. This fixes alot of weird behaviors
- Removed spaces
- Removed grouping of tabs
- Color matching with the browser
- Pinned tabs now stay on their original website and create a new temporary tab when trying to navigate away


![Demo](assets/extension.gif)

## Features

- Pin links, organize them in folders, and keep favorites above the tab list.
- Click the favicon of a pin that has navigated away to return to its saved page. The context menu also offers **Back to Pinned URL** and **Replace Pinned URL**.
- Middle-click to close a live tab. Closing a pin or favorite this way keeps the saved link.
- Click the speaker to mute or unmute a tab, or use the tab's context menu. **Duplicate Tab** uses Chrome's built-in duplication for open tabs.
- Reopening the sidebar in the same browser session restores each window's temporary tab order, custom names, and expanded folders. Pins and folders persist across restarts.
- Collapsed folders show the active tab by default. Enable **Show All Open Tabs in Collapsed Folders** in Settings to show the other open tabs too.
- **Close Tabs Below** respects split rows and keeps both halves of the selected split open.

## Development Setup

### Prerequisites

- Node.js (v20 or higher)
- pnpm
- Google Chrome or Chromium-based browser
- Git (for version control)
- Basic knowledge of HTML, CSS, and JavaScript

### Quick Start

1. **Clone and Install**
   ```bash
   git clone https://github.com/nisargkolhe/arcify.git
   cd arcify
   pnpm install
   ```

2. **Development Build**
   ```bash
   pnpm run dev
   ```
   This creates a `dist-dev/` folder with source maps for debugging and watches for file changes.

3. **Production Build**
   ```bash
   pnpm run build
   ```
   This creates an optimized `dist/` folder ready for distribution.

4. **Create Distribution Package**
   ```bash
   pnpm run build:zip
   ```
   This builds the extension and creates `arcify-extension.zip` for Chrome Web Store submission.

### Loading the Extension in Chrome

1. **Open Chrome Extensions page**
   - Navigate to `chrome://extensions/`
   - Or go to Menu → More Tools → Extensions

2. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top right corner

3. **Load the Extension**
   - Click "Load unpacked"
   - Select the `dist/` or `dist-dev/` directory
   - The extension should now appear in your browser

### Development Workflow

1. **Make Changes**
   - Edit source files in the root directory
   - For development: `npm run dev` (watches for changes)
   - For production testing: `npm run build`

2. **Reload Extension**
   - Go to `chrome://extensions/`
   - Click the refresh icon on the Arcify extension card
   - Or use Ctrl+R in the extension's popup/sidebar

3. **Debug**
   - Use Chrome DevTools for the extension pages
   - Check the extension's service worker in `chrome://extensions/`
   - View console logs in the extension's background page

### Build Scripts

- `pnpm run dev` - Development build with file watching
- `pnpm test` - Run regression tests
- `pnpm run typecheck` - Check sidebar types
- `pnpm run build` - Production build
- `pnpm run build:zip` - Build and create zip package
- `pnpm run zip` - Create zip from existing build
- `pnpm run clean` - Remove all build artifacts
- `pnpm run preview` - Preview the built extension
- `pnpm run info` - Display build information and status

### Release Process

Each push to `main` builds and publishes a rolling **Arcify main build** prerelease. It contains `arcify-extension.zip` and its SHA-256 checksum.

Download the latest main build from the [GitHub Releases page](https://github.com/MichielVrins/arcify/releases/tag/main-build). Extract the ZIP, then load the extracted folder through `chrome://extensions` with Developer mode enabled.

## Issues and Feature Requests

We use GitHub Issues to track bugs and feature requests. Before creating a new issue:

1. Search existing issues to avoid duplicates
2. Use our issue templates when available

### Reporting Bugs 🐛

1. Go to the [Issues](https://github.com/nisargkolhe/arcify/issues) page
2. Click "New Issue"
3. Choose "Bug Report" template if available
4. Include:
   - Clear description of the bug
   - Steps to reproduce
   - Expected vs actual behavior
   - Browser version and OS
   - Screenshots if applicable

### Feature Requests 💡

1. Go to the [Issues](https://github.com/nisargkolhe/arcify/issues) page
2. Click "New Issue"
3. Choose "Feature Request" template if available
4. Include:
   - Clear description of the feature
   - Use cases
   - Potential implementation ideas (optional)
   - Mock-ups or examples (if applicable)

## Contributing

Discord to discuss development: https://discord.gg/D9jQHQnjNb

We welcome contributions! Here's how you can help:

1. Fork the Repository
   - Create a fork of this repository on GitHub

2. Create a Branch
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. Make Your Changes
   - Write clean, documented code
   - Follow existing code style
   - Test your changes thoroughly

4. Commit Your Changes
   ```bash
   git commit -m "Add: brief description of your changes"
   ```

5. Push to Your Fork
   ```bash
   git push origin feature/your-feature-name
   ```

6. Submit a Pull Request
   - Create a Pull Request from your fork to our main repository
   - Provide a clear description of the changes
   - Reference any related issues

### Contribution Guidelines

- Write meaningful commit messages
- Update documentation as needed
- Add comments to your code where necessary
- Test your changes before submitting
- Follow existing code style and conventions

## License

This project is licensed under the GNU General Public License v3.0 - see the [LICENSE](LICENSE) file for details.

### What this means:

- You can freely use, modify, and distribute this software
- If you modify and distribute this software, you must:
  - Make your modifications available under the GPL
  - Include the original copyright notice
  - Provide access to the source code
  - Include the full license text

## Contact

If you have any questions or suggestions, please open an issue on GitHub.

## Acknowledgments

- Inspired by the Arc Browser's innovative tab management system. Huge thanks to the Arc team for coming up with the system we've all grown to love!
- Thanks to all contributors who help improve this project 
