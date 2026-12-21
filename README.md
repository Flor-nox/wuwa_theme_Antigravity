# wuwa_theme_Antigravity

《鸣潮》（Wuthering Waves）系列 **Google Antigravity** 复合 UI 主题合集仓库。

按「**分类 → 共鸣者 / 剧情 / 场景 → 独立插件包**」结构组织，方便持续拓展新的主题插件，并在多台电脑上通过一键脚本快速安装与同步。

> **素材来源与版权声明**
>
> 本仓库「梦枢心相（Dream Pivot Collection）」主题所使用的高清背景原图来源于 **《鸣潮》2026 年 10 月 4 日 B 站官方推送**（`©KURO GAMES ALL RIGHTS RESERVED`）。
> 本仓库仅提供 Antigravity 主题配色配置与个人学习/美化参考，不隶属于库洛游戏（Kuro Games）或 Google LLC，亦不用于任何商业用途。相关角色、美术作品及音乐版权均归库洛游戏所有。

---

## 目录结构（可扩展架构）

```text
wuwa_theme_Antigravity/
├── README.md
├── .gitignore
├── install.ps1                             # Windows 一键安装脚本（支持按主题名筛选）
├── install.sh                              # macOS / Linux 一键安装脚本（支持按主题名筛选）
└── themes/
    └── resonators/                         # 共鸣者主题分类
        └── xin/                            # 共鸣者 - 心（梦州岁主「心月狐」分形 · 导电 · 音感仪）
            └── dream-pivot-collection/     # 梦枢心相（Ver.3.7《梦枢心相由心生》双预设）
                ├── plugin.json
                ├── README.md
                ├── themes/
                │   ├── dream-pivot-mystic-violet.json
                │   └── dream-pivot-golden-amber.json
                ├── assets/
                │   ├── logo.svg
                │   ├── mystic-violet.jpg
                │   └── golden-amber.jpg
                └── docs/
                    └── preview.jpeg
```

### 后续拓展约定

- 新增共鸣者主题：`themes/resonators/<角色英文slug>/<plugin-dir>/`
- 新增剧情 / OST 主题（后续按需创建）：`themes/stories/<章节英文slug>/<plugin-dir>/`
- 新增场景 / 地区主题（后续按需创建）：`themes/scenes/<地区英文slug>/<plugin-dir>/`

只要插件目录中包含 `plugin.json`、`themes/` 与 `assets/`，根目录的 `install.ps1` 和 `install.sh` 都会自动发现并支持安装。

---

## 当前收录主题

### 共鸣者 · 心（Xin）

- **[Dream Pivot Collection（梦枢心相）](./themes/resonators/xin/dream-pivot-collection/README.md)**
  - 关联版本：Ver.3.7「镜锁妄世，心照红尘」· 潮汐任务第四章第四幕《梦枢心相由心生》（玄方篇终章）
  - 关联 OST：《梦枢心相由心生》（《万相由心何妨问天机》、《月声尽，心灯明》）
  - 包含预设：
    1. **Dream Pivot - Mystic Violet**：深靛紫底色 `#141526` + 绯红微光 `#E86A78` + 淡紫/浅蓝语法高亮，80% 深靛紫遮罩（`opacity: 0.20`）
    2. **Dream Pivot - Golden Amber**：深暖棕底色 `#1A1614` + 琥珀金 `#F0B659` + 朱红/灰绿语法高亮，82% 暖暗棕遮罩（`opacity: 0.18`）

![梦枢心相概念预览](./themes/resonators/xin/dream-pivot-collection/docs/preview.jpeg)

---

## 快速安装（新电脑同步）

### Windows (PowerShell)

```powershell
git clone https://github.com/Flor-nox/wuwa_theme_Antigravity.git
cd wuwa_theme_Antigravity

# 安装仓库内全部主题插件
powershell -ExecutionPolicy Bypass -File .\install.ps1

# 或仅安装指定主题插件
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Theme dream-pivot-collection
```

### macOS / Linux

```bash
git clone https://github.com/Flor-nox/wuwa_theme_Antigravity.git
cd wuwa_theme_Antigravity
chmod +x ./install.sh

# 安装全部主题插件
./install.sh

# 或仅安装指定主题插件
./install.sh --theme dream-pivot-collection
```

安装完成后，打开 Antigravity → **Settings > Appearance > Preset**（或在 **Plugins / Customizations** 中打开对应主题插件卡片）即可切换预设，随时也可切回 `Default`。

---

## 与 Obsidian Prism 共存提示

本仓库所有原生主题插件均不会与内置预设或现有插件产生命名冲突。如果同时安装了 **Obsidian Prism**：

1. 请将其色板（`palette`）设为 `host`（跟随宿主主题），明暗模式（`themeOverride`）设为 `auto`，以免覆盖本插件的配色与暗色模式。
2. 如需完整呈现本主题壁纸，请关闭 Obsidian Prism 自带的 `wallpaper` 模块，避免双层壁纸叠加。
