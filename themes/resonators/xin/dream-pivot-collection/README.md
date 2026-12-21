# Dream Pivot Collection（梦枢心相）

- **分类**：共鸣者 · 心（Xin）——《鸣潮》Ver.3.7 登场的 5 星导电属性共鸣者（音感仪），梦州岁主「心月狐」的一缕分形。
- **剧情 / OST**：潮汐任务第四章·第四幕《梦枢心相由心生》（玄方篇终章）及同名 OST 专辑（《万相由心何妨问天机》、《月声尽，心灯明》）。
- **图片素材来源**：《鸣潮》2026 年 10 月 4 日 B 站官方推送（`©KURO GAMES ALL RIGHTS RESERVED`，仅作个人非商业主题美化参考）。

![概念预览](./docs/preview.jpeg)

## 预设一览与壁纸透明度

| 预设名称 | 底色 | 主强调色 | 语法配色基调 | 壁纸遮罩 |
| :--- | :--- | :--- | :--- | :--- |
| **Dream Pivot - Mystic Violet** | `#141526`（深靛紫） | `#E86A78`（绯红微光） | 淡紫 `#D39BF2` / 浅蓝 `#A6D5FA` | Home `0.55`（抵消顶部渐变淡出）· 对话区 `0.20`（等效 80% 遮罩） |
| **Dream Pivot - Golden Amber** | `#1A1614`（深暖棕） | `#F0B659`（琥珀金） | 朱红 `#F39A7E` / 灰绿 `#9ECAA0` | Home `0.52` · 对话区 `0.18`（等效 82% 遮罩） |

## 护眼对比度实测（WCAG AA）

经基础底色、卡片、侧栏及原图 **99% 分位最亮像素叠加对话区遮罩后的最差背景 (`wp_p99`)** 实测验证：

- **正文 (`foreground`)**：Mystic Violet **15.59:1**（`wp_p99`: **9.42:1**） / Golden Amber **15.35:1**（`wp_p99`: **8.80:1**）
- **主按钮 (`primaryForeground` / `primary`)**：Mystic Violet **5.81:1** / Golden Amber **9.87:1**
- **状态色与 18 个 Prism 语法 token**：全部通过 WCAG AA 标准（正文/状态色 ≥ `4.5:1`，注释 ≥ `3:1`）。

## 可选内嵌增强模块（`runtime/`）

每个模块均独立隔离、可单独开关、可 100% 无损卸载：

- `priorityShield`：主题优先级护盾（解除 Obsidian Prism 对原生壁纸的隐藏规则）
- `optics`：按 Mystic Violet / Golden Amber 定制的毛玻璃、棱镜流光与环境光晕
- `wallpaperEnhance`：居中 `object-fit: cover` 与独立 Home/对话区透明度、模糊控制
- `hostI18n`：无损可回退中文界面翻译（默认自动礼让外部汉化；如需强行接管，将 `config.json` 中 `i18n.yieldToExternal` 设为 `false`）
- `quickPanel`：Shadow DOM 悬浮快捷开关面板（`Alt+Shift+D`）

命令行控制：`node runtime/dream-pivot-ctl.mjs <status|inject|start|stop|remove|enable <mod>|disable <mod>|set <key> <val>>`

---

## 开源协议与参考项目致谢

- 代码遵循 **`GPL-3.0-only`**（见 `LICENSE`），完整声明见 `NOTICE` 与 `THIRD_PARTY_NOTICES.md`。
- **光学效果参考项目**：**[Obsidian Prism](https://github.com/RMvdesi/obsidian-prism)**（`@RMvdesi`，`GPL-3.0-only`）。
- **汉化词典来源**：**[yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese)**（`MIT License`）。
