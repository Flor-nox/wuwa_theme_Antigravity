# wuwa_theme_Antigravity

《鸣潮》（Wuthering Waves）系列 **Google Antigravity** 复合 UI 主题与可选光学增强套件仓库。

按「**分类 → 共鸣者 / 剧情 / 场景 → 独立插件包**」结构组织，支持持续拓展新主题，并在多台电脑上通过一键脚本快速安装与同步。

> **素材来源与版权声明**
>
> 本仓库「梦枢心相（Dream Pivot Collection）」主题所使用的高清背景原图来源于 **《鸣潮》2026 年 10 月 4 日 B 站官方推送**（`©KURO GAMES ALL RIGHTS RESERVED`）。
> 美术素材不适用 GPL-3.0 代码协议，仅作个人学习与非商业美化参考。本仓库不隶属于库洛游戏（Kuro Games）或 Google LLC。

---

## 目录结构（可扩展架构）

```text
wuwa_theme_Antigravity/
├── README.md
├── LICENSE                                 # GNU GPL v3.0 协议全文
├── NOTICE                                  # 上游开源署名与修改说明
├── THIRD_PARTY_NOTICES.md                  # 第三方 MIT 组件版权声明
├── .gitignore
├── install.ps1                             # Windows 一键安装脚本（支持 -Theme 指定主题）
├── install.sh                              # macOS / Linux 一键安装脚本（支持 --theme 指定主题）
└── themes/
    └── resonators/                         # 共鸣者主题分类
        └── xin/                            # 共鸣者 - 心（梦州岁主「心月狐」分形 · 导电 · 音感仪）
            └── dream-pivot-collection/     # 梦枢心相（Ver.3.7《梦枢心相由心生》双预设）
                ├── plugin.json             # 原生主题插件清单（零依赖独立可用）
                ├── README.md
                ├── themes/                 # 两套暗色预设 JSON
                ├── assets/                 # logo.svg 与 2560×1440 壁纸原图
                ├── docs/preview.jpeg
                ├── sidecars/daemon/        # 原生 Sidecar 自启守护进程（restart_policy: always）
                └── runtime/                # 模块化增强引擎（模块隔离 + 独立开关 + 无损回退）
```

---

## 当前收录主题

### 共鸣者 · 心（Xin）

- **[Dream Pivot Collection（梦枢心相）](./themes/resonators/xin/dream-pivot-collection/README.md)**
  - 关联版本：Ver.3.7「镜锁妄世，心照红尘」· 潮汐任务第四章第四幕《梦枢心相由心生》（玄方篇终章）
  - 关联 OST：《梦枢心相由心生》（《万相由心何妨问天机》、《月声尽，心灯明》）
  - 包含两套可切换暗色预设：
    1. **Dream Pivot - Mystic Violet**：深靛紫底色 `#141526` + 绯红微光 `#E86A78` + 淡紫/浅蓝语法高亮（Home 壁纸 `0.55` 清晰展示，对话区 `0.20` 等效 80% 深色遮罩）
    2. **Dream Pivot - Golden Amber**：深暖棕底色 `#1A1614` + 琥珀金 `#F0B659` + 朱红/灰绿语法高亮（Home 壁纸 `0.52` 清晰展示，对话区 `0.18` 等效 82% 暖暗遮罩）

![梦枢心相概念预览](./themes/resonators/xin/dream-pivot-collection/docs/preview.jpeg)

---

## 内嵌增强模块（完全隔离 · 独立开关）

除原生静态主题 JSON 外，`dream-pivot-collection/runtime/` 提供零外部 npm 依赖的增强引擎（支持 Node 18 / 20 / 22+），**每个模块拥有独立的 `<style>` / `WeakMap` 作用域与生命周期 (`mount` / `update` / `destroy`)**：

| 模块开关 Key | 名称 | 作用说明 | 默认 |
| :--- | :--- | :--- | :--- |
| `priorityShield` | 优先级护盾 | 解除其他插件（如 Obsidian Prism `optics-css.js`）对原生壁纸层的 `display: none` 隐藏，确保梦枢心相壁纸与色板优先 | `true` |
| `optics` | 梦枢光学效果 | 按双预设主题色定制的毛玻璃卡片、双色棱镜顶边流光、输入框环境光晕与平滑动效（遵循 `prefers-reduced-motion`） | `true` |
| `wallpaperEnhance` | 壁纸增强 | 强制居中 `object-fit: cover` 不拉伸，支持独立微调 Home / 对话区壁纸透明度与背景模糊 | `true` |
| `hostI18n` | 内嵌汉化 | 无损可回退中文界面翻译（`WeakMap` 快照回滚、防死循环保护、默认自动礼让外部汉化防冲突） | `true` |
| `quickPanel` | 快捷开关面板 | Shadow DOM 完全隔离的悬浮开关胶囊（`Alt+Shift+D`），实时启停模块并调节壁纸透明度 | `true` |

---

## 快速安装与使用（多机同步）

### Windows (PowerShell)

```powershell
git clone https://github.com/Flor-nox/wuwa_theme_Antigravity.git
cd wuwa_theme_Antigravity
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

### macOS / Linux

```bash
git clone https://github.com/Flor-nox/wuwa_theme_Antigravity.git
cd wuwa_theme_Antigravity
chmod +x ./install.sh && ./install.sh
```

### 原生 Sidecar 自动启动与管理（推荐 · 永久生效，重启不丢失）

插件已内置官方规格的 **`sidecars/daemon/sidecar.json`（`"restart_policy": "always"`）**：

- 首次安装或更新后，打开 Antigravity **Customizations → Dream Pivot Collection** 启用一次插件即可；
- 之后**每次启动或重启 Antigravity、按 `Ctrl+R` 刷新窗口**，后台守护进程都会自动拉起并挂载壁纸、局部边缘流光、汉化与右下角「梦枢」面板；
- 停用或卸载插件时，后台进程也会随插件自动停止。

> **新电脑提示**：增强引擎通过 Antigravity 本地调试端口（`DevToolsActivePort`）挂载。若新电脑尚未启用该端口，只需在 Antigravity 快捷方式启动参数末尾加上 `--remote-debugging-port=0` 即可。

### 手动命令行控制（可选，需 Node.js ≥ 18）

```bash
# 进入已安装插件目录的 runtime（Windows 示例）
cd "$HOME/.gemini/config/plugins/dream-pivot-collection/runtime"

# 查看状态 / 单次注入 / 后台守护监听
node dream-pivot-ctl.mjs status
node dream-pivot-ctl.mjs inject
node dream-pivot-ctl.mjs start

# 单独开关某个模块（热生效）
node dream-pivot-ctl.mjs disable hostI18n
node dream-pivot-ctl.mjs enable optics

# 调整 Home / 对话区壁纸透明度（热生效）
node dream-pivot-ctl.mjs set wallpaper.homeOpacity 0.60
node dream-pivot-ctl.mjs set wallpaper.chatOpacity 0.24

# 完整无损卸除所有注入效果
node dream-pivot-ctl.mjs remove
```

---

## 与 Obsidian Prism 共存说明

如果你同时安装了 Obsidian Prism（光学棱镜），本主题的 `priorityShield` 会自动在激活 Dream Pivot 时让本主题壁纸与核心配色优先；仍推荐在 Obsidian Prism 中将 `palette` 设为 `host`、`themeOverride` 设为 `auto`，并将 `features.wallpaper` 设为 `false`，避免多余的后台壁纸层开销。

---

## 开源协议与参考项目致谢

本仓库代码与内嵌增强引擎遵循 **[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)** 开源协议，完整署名与上游声明见 [`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。

- **光学效果参考项目**：**[Obsidian Prism](https://github.com/RMvdesi/obsidian-prism)**（作者 `@RMvdesi`，`GPL-3.0-only`）——参考了其光学玻璃材质层次、棱镜边缘流光设计、`DevToolsActivePort` CDP 端口发现方式以及外部汉化防冲突礼让架构，并按梦枢心相双色板独立重写与重构。
- **内嵌汉化词典来源**：**[yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese)**（`v3.3.63`，`MIT License`，经 Obsidian Prism 收录复用）。

> Built with reference to [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [@RMvdesi](https://github.com/RMvdesi), licensed under [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html). Upstream component notices are preserved in `NOTICE` and `THIRD_PARTY_NOTICES.md`.
