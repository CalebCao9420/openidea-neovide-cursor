# Neovide Cursor

[简体中文](README.zh-CN.md) · [Changelog](CHANGELOG.md) · [Apache-2.0](LICENSE)

A full-height, elastic caret trail for [OpenIDEA](https://github.com/l0ng-ai/openidea), inspired by [Neovide](https://neovide.dev/). The trail stretches as you move between lines and contracts at the new caret position. At rest, OpenIDEA restores the native caret and its usual color.

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: light)" srcset="docs/islands-light.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/islands-dark.png">
  <img src="docs/demo.gif" alt="A pink caret trail stretches across several lines of TypeScript and settles at the next edit.">
</picture>

[Watch the 6-second demo (MP4)](docs/demo.mp4) · [Islands Light](docs/islands-light.png) · [Islands Dark](docs/islands-dark.png)

## Credits

Thank you to [Kaylee Simmons (@Kethku)](https://github.com/Kethku), creator of [Neovide](https://github.com/neovide/neovide), and to all its contributors. Even when the cursor jumps dozens of lines, [Neovide’s animated trail](https://neovide.dev/features.html#animated-cursor) makes it easy to see where it lands. That detail inspired us to build this plugin for OpenIDEA.

We used [30d98f9b2’s VS Code script](https://github.com/30d98f9b2/Neovide-Cursor/blob/52b3b040729e8560c240ab82936887631ded371b/neovide-cursor.js) as our direct reference for how the four corners follow the caret. Its timing informed the Standard preset, and its pink trail and glow inspired the default appearance.

That script grew out of [LengineerC’s VS Code implementation](https://github.com/LengineerC/vscode-neovide-cursor). In [the development notes](https://juejin.cn/post/7578917474659352627), LengineerC credits Neovide for the animation and [qwreey’s earlier work](https://github.com/qwreey/dotfiles/tree/master/vscode/trailCursorEffect) for detecting the cursor in VS Code. See [third-party notices](NOTICE.md) for source links and license terms.

## Try it offline

Download and extract the [source repository](https://github.com/CalebCao9420/openidea-neovide-cursor), then open [preview.html](preview.html) in a browser. The preview uses the plugin’s own renderer and has Chinese controls. It needs no build or local server.

Click two lines far apart, press **Shift + ↓** in the code area, or choose **重播拖尾** (Replay). Switch between light and dark backgrounds to check the glow. Changes here stay in the preview.

## Install in OpenIDEA

Use an OpenIDEA desktop build that includes [`caretEffects` from PR #11752](https://github.com/l0ng-ai/openidea/pull/11752) and supports **plugin API 1.26 or later in the 1.x series** (`^1.26` in [plugin.toml](plugin.toml)).

[OpenIDEA 0.1.62](https://github.com/l0ng-ai/openidea/blob/v0.1.62/wit/plugin.wit) shipped with API 1.25. That release and earlier versions cannot load the plugin, but you can still try the [offline preview](#try-it-offline).

1. From the welcome screen or a trusted project, open **Settings → Plugins**.
2. Open the gear menu and choose **Install Plugin from Disk…**. Select the extracted folder containing `plugin.toml`.
3. This source folder is unsigned. Verify the source and plugin ID (`caleb.neovide-cursor`) before confirming installation. Open a text file and click near the top, then near the bottom.

Drag across line numbers or make a rectangular selection, then click another split. The trail enters at the edge of the new pane. When you type with an input method, the native caret stays visible during composition. The trail resumes if the caret moves when you commit the text.

## Tune the trail

Open **Settings → Plugins → Neovide Cursor** and choose **Apply** after editing. The settings page follows the IDE language and supports English and Simplified Chinese.

**Standard** is the default. Choose **Light** for a short trail, **Smooth** for a softer glide, or **Intense** for a fast leading edge and a longer tail.

Adjust **Trail color** (default `#FFC0CB`) and **Glow intensity** (0–1, default 0.5) with any preset. Glow is on by default. You can turn it off and keep the trail.

Select **Custom** to adjust the four controls below. Switching presets preserves your custom values.

| Control | Default | Range | Effect |
| --- | ---: | ---: | --- |
| Trail stretch | 1.6× | 1.0–2.4× | Higher values keep the tail visible longer. |
| Jump duration | 125 ms | 80–200 ms | Sets the base timing for line changes and long jumps. |
| Typing duration | 50 ms | 40–100 ms | Sets the base timing for short moves on the same line. |
| Leading edge response | 20 ms | 8–32 ms | Lower values bring the front of the caret to its target sooner. |

For distinct jumps and subtle typing, try **180 ms** for jumps and **40 ms** for typing. Leave stretch and response at their defaults.

## When the trail is hidden

- The system’s **Reduce motion** setting disables trails in both the preview and the editor. OpenIDEA’s own **Reduce motion** setting affects only the editor.
- OpenIDEA skips effects in Restricted Mode. If several caret effects are enabled, the first matching one takes precedence.
- Scrolling or leaving the editor clears the current trail. The animation stops requesting frames at rest.

## Permissions and checks

The plugin requests no additional permissions. It draws from caret positions and sizes, viewport and input state, theme colors, and its own settings. It receives no document text and makes no network requests.

To check the source, run these commands from the repository root with Node.js 22 and `openidea-plugin` from a compatible OpenIDEA build.

```sh
node --test tests/*.test.mjs
openidea-plugin check .
```

### Optional browser test

Run `node --test tests/wheel.browser.mjs` from the plugin repository root if Node can find `@playwright/test` and Playwright has matching WebKit and Chromium builds. Both tests should pass. They check vertical and horizontal scrolling under the caret overlay and verify that the editor keeps focus.

To reuse an existing installation on macOS or Linux, adjust these example paths for your machine.

```sh
NODE_PATH="$PWD/../openidea/node_modules" \
PLAYWRIGHT_BROWSERS_PATH="$PWD/../playwright-browsers" \
node --test tests/wheel.browser.mjs
```

- If Node reports `Cannot find module '@playwright/test'`, set `NODE_PATH` to the `node_modules` directory containing `@playwright/test`. The example uses a sibling OpenIDEA checkout.
- If Playwright cannot find a browser executable, set `PLAYWRIGHT_BROWSERS_PATH` to the cache directory containing the browser build folders. Omit this line when using the default cache.
