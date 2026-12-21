# Dream Pivot Collection（梦枢心相）

- **分类**：共鸣者 · 心（Xin）——《鸣潮》Ver.3.7 登场的 5 星导电属性共鸣者（音感仪），梦州岁主「心月狐」的一缕分形。
- **剧情 / OST**：潮汐任务第四章·第四幕《梦枢心相由心生》（玄方篇终章）及同名 OST 专辑（《万相由心何妨问天机》、《月声尽，心灯明》）。
- **图片素材来源**：《鸣潮》2026 年 10 月 4 日 B 站官方推送（`©KURO GAMES ALL RIGHTS RESERVED`，仅作个人主题学习与美化参考）。

![概念预览](./docs/preview.jpeg)

## 预设一览

| 预设名称 | 底色 | 主强调色 | 语法配色基调 | 壁纸与遮罩 |
| :--- | :--- | :--- | :--- | :--- |
| **Dream Pivot - Mystic Violet** | `#141526`（深靛紫） | `#E86A78`（绯红微光） | 淡紫 `#D39BF2` / 浅蓝 `#A6D5FA` | `mystic-violet.jpg`，`opacity: 0.20`（等效 80% 深靛紫遮罩） |
| **Dream Pivot - Golden Amber** | `#1A1614`（深暖棕） | `#F0B659`（琥珀金） | 朱红 `#F39A7E` / 灰绿 `#9ECAA0` | `golden-amber.jpg`，`opacity: 0.18`（等效 82% 深暖棕遮罩） |

## 护眼对比度实测（WCAG AA）

经基础底色、卡片、侧栏及原图 **99% 分位最亮像素叠加遮罩后的最差背景 (`wp_p99`)** 实测验证：

- **正文 (`foreground`)**：
  - Mystic Violet `#ECEEF9` vs `#141526` → **15.59:1**（`wp_p99`：**9.42:1**）
  - Golden Amber `#F4ECE2` vs `#1A1614` → **15.35:1**（`wp_p99`：**8.80:1**）
- **主按钮 (`primaryForeground` / `primary`)**：
  - Mystic Violet → **5.81:1**
  - Golden Amber → **9.87:1**
- **状态色与语法高亮**：正文、链接、代码、状态色全部满足 `≥ 4.5:1`，18 个 Prism 语法 token 全部通过 WCAG AA 标准（注释 ≥ `3:1`）。

## 壁纸渲染说明

- `wallpapers.home` 与 `wallpapers.chat` 均采用 Antigravity 原生居中 `object-cover` 铺满模式，不拉伸不变形。
- 两张壁纸保留 `3200×1800` 原图（单文件均 `< 4 MiB`），通过 `opacity`（`0.20` / `0.18`）叠加在深色底色上实现 80% / 82% 半透明遮罩效果，后续可根据个人喜好自由微调。

## 安装

请在仓库根目录运行：

- Windows：`powershell -ExecutionPolicy Bypass -File .\install.ps1 -Theme dream-pivot-collection`
- macOS / Linux：`./install.sh --theme dream-pivot-collection`
