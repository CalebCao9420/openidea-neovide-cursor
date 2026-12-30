# Neovide Cursor

[English](README.md) · [更新记录](CHANGELOG.md) · [Apache-2.0 许可证](LICENSE)

为 [OpenIDEA](https://github.com/l0ng-ai/openidea) 提供 11 种光标动效。默认的**经典**模式受 [Neovide](https://neovide.dev/) 启发，整根光标沿移动方向拉伸，随后收拢到落点。动画结束后，编辑器恢复原生光标的颜色和闪烁方式。

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: light)" srcset="docs/islands-light.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/islands-dark.png">
  <img src="docs/demo.gif" alt="粉色光标拖尾跨过多行 TypeScript 代码，再收拢到新的落点。">
</picture>

[观看 6 秒演示（MP4）](docs/demo.mp4) · [浅色主题](docs/islands-light.png) · [深色主题](docs/islands-dark.png)

## 致谢

感谢 [Neovide](https://github.com/neovide/neovide) 的发起人 [Kaylee Simmons（@Kethku）](https://github.com/Kethku) 和所有贡献者。在 Neovide 里，即使光标一次跳过几十行，视线也能沿着[光标拖尾](https://neovide.dev/features.html#animated-cursor)找到落点。正是这个细节启发我们为 OpenIDEA 做了这款插件。

我们直接参考了 [30d98f9b2 的 VS Code 脚本](https://github.com/30d98f9b2/Neovide-Cursor/blob/52b3b040729e8560c240ab82936887631ded371b/neovide-cursor.js)，让光标的四个角以不同速度跟随移动。标准预设参考了它的基础时长，默认的粉色拖尾和辉光也来自这份脚本。

这份脚本源自 [LengineerC 的 VS Code 实现](https://github.com/LengineerC/vscode-neovide-cursor)。LengineerC 在[开发记录](https://juejin.cn/post/7578917474659352627)中提到，动画参考了 Neovide，光标检测则参考了 [qwreey 的早期实现](https://github.com/qwreey/dotfiles/tree/master/vscode/trailCursorEffect)。相关源码和许可条款见[第三方声明](NOTICE.md)。

## 先看效果

下载并解压[仓库源码](https://github.com/CalebCao9420/openidea-neovide-cursor)，用浏览器打开 [preview.html](preview.html) 即可离线预览。预览页和插件使用同一套绘制代码，无需编译或启动本地服务。

从**模式**里选一种动效，点击代码区的不同位置，或按 **Shift + ↓** 跨行跳转。按字母键模拟连续输入，点击**重播动效**观察同一组动作。**重置本模式**只恢复当前模式的默认值。预览中的调整不写入编辑器。

## 安装到 OpenIDEA

请使用包含 [PR #11752 中的 `caretEffects` 光标特效扩展点](https://github.com/l0ng-ai/openidea/pull/11752) 的 OpenIDEA 桌面版。[plugin.toml](plugin.toml) 中的 `^1.26` 表示**插件接口版本须在 1.x 系列内且至少为 1.26**。

[OpenIDEA 0.1.62](https://github.com/l0ng-ai/openidea/blob/v0.1.62/wit/plugin.wit) 正式版使用插件接口 1.25。该版本及更早的正式版无法加载此插件，仍可通过[离线预览](#先看效果)体验拖尾。

1. 在欢迎页或受信任的项目中打开 **设置 → 插件**。
2. 点击齿轮，选择 **从磁盘安装插件…**，选中解压后直接包含 `plugin.toml` 的文件夹。
3. 源码目录未签名。核对来源和插件标识 `caleb.neovide-cursor` 后确认安装。打开一个文本文件，分别点击屏幕上方和下方的两行。

试试在行号栏拖选多行，或在代码区框选一块矩形区域，然后点击另一个分屏。跨分屏时，经典拖尾从目标分屏边缘接入。中文输入法组字时保留原生光标。确认文字后，光标移向新位置时会重新触发动效。

## 选择动效

打开 **设置 → 插件 → Neovide Cursor**，修改后点击 **应用**。设置页跟随编辑器的界面语言，支持简体中文和英文。

在 **光标动效 → 动效模式** 中选择模式。已有用户默认使用经典模式，原有参数继续生效。切换模式会保留各自的设置。

| 模式 | 效果与设置 |
| --- | --- |
| 经典 Classic | 弹性拖尾，支持下方的预设、颜色和辉光设置。 |
| 丝带 Ribbon | 长距离跳转时丝带翻转，短距离移动时收为一笔。 |
| 聚焦 Focus | 跳转距离达到四倍行高时，光环向落点收拢。 |
| 流动 Flow | 连续转向时延续上一段的速度。**Flow 设置 → 线条样式**可选原版、柔弧、游丝、薄雾，后三种可以调转弯柔和度。 |
| 行笔 Ink | 随着移动距离改变笔触，收笔时留下细线。 |
| 星尘 Comet | 金色光点沿弧线移动，沿途的光粒逐渐熄灭。 |
| 弹跳球 Bounce | 小球沿抛物线落下并回弹，途中转向时从当前位置接着飞。 |
| 行标 Guide | 同行跳转刷新标记，跨行标记各自在 370 毫秒内淡出。 |
| 飞刀 Knife | 一次投出 1–8 把，默认 1 把。多把时随机分波，逐字输入时保留之前的消散过程。可调速度、半径和加速曲线。 |
| 光球 Light Orb | 默认在上一光标处唤起 80 毫秒，飞向新光标，电弧向外扩散并在 200 毫秒内消散。方向、直径、速度和时间均可调。 |
| 飞剑 Sword | **Sword 设置 → 唤起方式**可选出鞘、侧掠、弹射。飞剑入位后默认悬停 100 毫秒，转向光标突刺。消散默认 240 毫秒，最长 400 毫秒。 |

OpenIDEA 插件接口 1.26 只提供光标位置等状态。原地重选时编辑器可能不发送新位置，行标就无法刷新。同一行内很短的水平移动会按打字处理，避免每输入一个字符都闪一次。

### 调整经典拖尾

默认预设是 **标准**。喜欢短促的拖尾可选 **轻盈**，喜欢柔和起步可选 **丝滑**。想让光标前端迅速到位、拖尾更明显，可选 **强烈**。

所有预设都能调整 **拖尾颜色**（默认 `#FFC0CB`）和 **辉光强度**（0–1，默认 0.5）。辉光默认开启，可以单独关闭。

选择 **自定义** 后可以调节以下四项。切换到其他预设会保留自定义值。

| 参数 | 默认值 | 范围 | 作用 |
| --- | ---: | ---: | --- |
| 拖尾拉伸程度 | 1.6× | 1.0–2.4× | 数值越大，尾部停留越久。 |
| 跳转动画时长 | 125 ms | 80–200 ms | 控制跨行、远距离跳转的基础时长。 |
| 打字动画时长 | 50 ms | 40–100 ms | 控制同一行内短距离移动的基础时长。 |
| 光标前端响应时间 | 20 ms | 8–32 ms | 数值越小，前端越快到达落点。 |

想让跨行跳转更醒目、连续打字时拖尾更短，可以把跳转时长设为 **180 ms**，打字时长设为 **40 ms**，其余两项保留默认值。

## 什么时候看不到动效

- 系统开启减少动态效果后，预览页和编辑器都会停用动效。OpenIDEA 的 **减少动画** 设置只影响编辑器。
- OpenIDEA 在受限模式下停用光标特效。同时启用多个光标特效时，只有第一个满足条件的特效生效。
- 滚动或离开编辑区会清除当前动效。动画结束后，插件停止请求绘制帧。
- 可见光标超过 16 个时，新增模式只为主光标播放动画，其余光标仍然可见。经典模式保持原有行为。
- 飞剑会避让同一光标之前唤起的剑。位置拥挤时最多延迟 240 毫秒。若仍找不到合适的路径，插件会跳过这次唤起。

## 权限与检查

插件无需申请额外权限。绘制页使用光标位置和尺寸、编辑区可视范围、输入状态、主题颜色及插件自身的设置。它不接收文档正文，也不发起网络请求。

在源码根目录执行以下命令。第一条用 Node.js 22 运行测试，第二条用兼容版本的 `openidea-plugin` 校验插件。

```sh
node --test tests/*.test.mjs
openidea-plugin check .
```

### 浏览器测试（可选）

如果 Node 能找到 `@playwright/test`，且 Playwright 已有配套的 WebKit 和 Chromium，在插件仓库根目录运行 `node --test tests/*.browser.mjs`。每个浏览器运行两项测试，覆盖 11 种模式的绘制、原生光标恢复、分模式重置，以及动效层下的横向和纵向滚动与编辑器焦点。

在 macOS 或 Linux 上复用已有安装时，请将以下示例路径换成本机的实际路径。

```sh
NODE_PATH="$PWD/../openidea/node_modules" \
PLAYWRIGHT_BROWSERS_PATH="$PWD/../playwright-browsers" \
node --test tests/*.browser.mjs
```

- 如果 Node 报 `Cannot find module '@playwright/test'`，将 `NODE_PATH` 指向包含 `@playwright/test` 的 `node_modules` 目录。示例使用同级 OpenIDEA 仓库的依赖。
- 如果 Playwright 找不到浏览器可执行文件，将 `PLAYWRIGHT_BROWSERS_PATH` 指向存放各浏览器版本子目录的缓存目录。使用默认缓存时可省略这一行。
