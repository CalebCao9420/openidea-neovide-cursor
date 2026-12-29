# Third-party notices

Neovide Cursor for OpenIDEA is distributed under the [Apache License 2.0](LICENSE).
The following projects informed the animation and its design.

## Sources

- [Neovide](https://github.com/neovide/neovide) inspired the elastic motion of the caret. Its [cursor renderer](https://github.com/neovide/neovide/blob/main/src/renderer/cursor_renderer/mod.rs) animates the four corners using [damped springs](https://github.com/neovide/neovide/blob/main/src/renderer/animation_utils.rs). [License](https://github.com/neovide/neovide/blob/main/LICENSE)
- [30d98f9b2’s Neovide Cursor](https://github.com/30d98f9b2/Neovide-Cursor) was our direct reference. The [VS Code script](https://github.com/30d98f9b2/Neovide-Cursor/blob/52b3b040729e8560c240ab82936887631ded371b/neovide-cursor.js#L225-L260) informed the choice of leading corners, the timing factors for the trailing corners and the [default motion and appearance](https://github.com/30d98f9b2/Neovide-Cursor/blob/52b3b040729e8560c240ab82936887631ded371b/neovide-cursor.js#L33-L59). Its [license](https://github.com/30d98f9b2/Neovide-Cursor/blob/52b3b040729e8560c240ab82936887631ded371b/LICENSE) retains LengineerC’s copyright notice.
- [LengineerC’s VS Code script](https://github.com/LengineerC/vscode-neovide-cursor/blob/f7e4ac3cc2db466558257e8613b274c88e808fd0/neovide-cursor.js) is the upstream project of that fork. [LengineerC’s account](https://juejin.cn/post/7578917474659352627) describes how Neovide’s animation and qwreey’s cursor detection came together. [License](https://github.com/LengineerC/vscode-neovide-cursor/blob/f7e4ac3cc2db466558257e8613b274c88e808fd0/LICENSE)
- [qwreey’s VS Code cursor trail](https://github.com/qwreey/dotfiles/tree/master/vscode/trailCursorEffect) is an earlier reference for the VS Code integration. This plugin receives caret positions from OpenIDEA through `caretEffects`. [Original post](https://www.reddit.com/r/vscode/comments/11e66xh/i_made_neovide_alike_cursor_effect_on_vscode/) · [License](https://github.com/qwreey/dotfiles/blob/master/LICENSE)

## MIT License

The projects above share the following terms. Their copyright notices are reproduced as published.

```text
Copyright (c) 2023 Neovide Contributors
Copyright (c) 2025 LengineerC
Copyright (c) 2023 (+'cat').toFixed() == (+'cute').toFixed()

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
