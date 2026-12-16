# POE2 Nexus Trade · 市集跃迁引擎 (v1.3.4)

面向 [Path of Exile 2 官方市集 (`pathofexile.com/trade2/search`)](https://www.pathofexile.com/trade2/search) 的浏览器扩展（Chrome / Edge Manifest V3）：物品与界面简繁汉化、中英双语搜索、装备词条选择器、传奇物品资料库、去镶嵌物 DPS/防御计算排序、重复卖家查找、收藏同步，以及面向开发者模式加载的本地整包自更新助手。

仓库地址：<https://github.com/gcorance/poe2-nexus-trade>

## 快速开始（无需构建）

1. 克隆仓库：

   ```bash
   git clone https://github.com/gcorance/poe2-nexus-trade.git
   ```

2. 在 Chrome 打开 `chrome://extensions/`（Edge 打开 `edge://extensions/`），开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的仓库根目录。
4. 打开 `https://www.pathofexile.com/trade2/search`，在扩展弹窗或页面控制台中使用。

本地加载不需要安装依赖或执行构建。

## 核心功能

- **poe2db.tw 界面与物品卡简繁汉化**：网络层识别下拉词库（中英双语），增量 DOM 原地汉化物品卡标题、底材、属性、需求与词缀，并支持 **简体中文 / 繁體中文 / English** 无刷新切换。
- **交易历史全量汉化**：Merchant History 中的 Sold/Bought/For/Yesterday 等界面词条，以及稀有、魔法、传奇物品的分段名称均支持简繁汉化。
- **「选装备 → 分区选词条」构建器**：32 大类装备部位网格、可选底材、动态词条来源分区，支持一键添加词条组；控制台词条/提取/特殊珠宝页统一为简洁的「+添加」操作，每张物品卡内置「⚡词条」提取。
- **T 阶区间与市集原生联动**：支持可点击 T1–Tn 阶数值区间（左键填最小值加入必中，右键填精确区间），修复 T 阶空值与双区间点伤显示；点击市集原生「添加词条筛选」「物品分类」输入框会自动弹出联动浮窗，实时同步官方分类列表并读取当前已选装备分类过滤非本类词条。
- **碑牌与分类联动修复**：修复碑牌（tablet）等官方短分类 ID 无法匹配专属词库与 8 大石板分区的问题。
- **重载后上下文失效保护**：为 `chrome.runtime` / `chrome.storage` 调用增加失效保护与刷新提示，修复扩展更新或重载后旧市集页面触发 `Extension context invalidated` 报错。
- **传奇物品资料库与去镶嵌物计算排序**：内置传奇数据并支持在线补充；剔除符文/灵魂核心后计算 **总DPS / 物理DPS / 元素DPS / 总DPH / 物理DPH / 总元素抗 / 总全抗 / 护甲 / 闪避 / 能量护盾** 及 **@20% 品质** 数值。
- **重复卖家查找**：统计多件上架卖家，支持限流安全批量扫描、按件数或价格排序、页面高亮定位与「只看他」。
- **收藏管理与远程同步**：收藏搜索与单件装备，内置 **GitHub Gist** 与 **WebDAV** 三向时间戳合并同步。
- **可拖动控制台**：6 个标签页单行显示；按住标题栏可自由拖动面板并记住位置，双击标题栏复位。
- **开发者模式本地整包自更新**：通过当前用户注册的本地 Native Messaging 助手下载 GitHub Release ZIP、覆盖更新插件目录并自动重载扩展，无需管理员权限。

## 整包自动更新（开发者模式，免管理员）

> v1.2.0 起改用本地自更新助手，不再使用自托管 CRX、`updates.xml` 或 Windows 企业策略。该助手面向 Windows，以当前用户权限运行，只更新本地「加载已解压的扩展程序」目录。

1. 按「快速开始」加载本目录后，在扩展页面或插件「热更新」页复制当前扩展 ID（解压扩展的 ID 由目录路径决定）。
2. 注册本地助手，二选一：
   - 双击仓库内 `native-updater/install_updater.bat`（自动从 Chrome/Edge 配置中识别当前目录的扩展 ID，无需手动输入；找不到时才提示粘贴）；或
   - 在插件「热更新」页点击「下载预填 ID 注册脚本 (.bat)」并运行下载的脚本。

   注册只写入当前用户的 `HKCU` 注册表项，并生成本地 `native-updater/com.poe2nexus.updater.json`，不需要管理员权限。
3. 回到市集页面的「热更新」标签，点击「重新检测」。显示「本地助手已连接」后即可：
   - 点击「立即整包更新并自动重载」手动更新；或
   - 勾选「后台检测到新版本时自动覆盖更新并重载扩展」，由扩展定时检查并自动更新。

更新助手从更新清单中的 `downloadUrl` 下载 `poe2-nexus-trade.zip`，解压后合并覆盖插件目录（保留 `.git` 与本地注册 JSON），随后扩展调用 `chrome.runtime.reload()` 重载。移动插件目录后需要重新运行注册脚本。卸载注册项可运行 `native-updater/uninstall_updater.bat`。

> 词库热更新与整包更新相互独立：在「热更新」页点击「词库/汉化零重启热更新」可只更新词库数据，无需重载扩展。

## 自动发版工作流

`.github/workflows/release.yml` 会在以下情况运行：

- **推送到 `main`**：从 `manifest.json` 读取 `version`，自动生成 `v<version>` Tag 并发布；如果该版本的 Release 已存在（例如只改文档、未升级版本），会跳过构建。
- **推送 `v*` Tag**：按该 Tag 发布或更新对应 Release。
- **手动 `workflow_dispatch`**：可选填 Tag，留空时使用 `manifest.json` 的版本。

构建任务会同步版本号与 `update-manifest.json`（保留同版本已有更新日志），打包发布 ZIP，创建或更新 GitHub Release，并把清单提交回 `main`。自动回写提交带有防循环判断，不会重复发版。

发布新版本时，递增 `manifest.json` 的 `version`、更新日志与代码，提交并推送到 `main` 即可，无需手动打 Tag：

```bash
# 例：发布 v1.3.4
git add .
git commit -m "release: update extension to v1.2.0"
git push origin main
```

## 项目结构

```text
manifest.json                  扩展清单（Manifest V3）
background.js                  请求代理、更新检查与 Native Messaging 调用
content/                       汉化、计算、卖家、收藏同步、热更新与 HUD
page/nexus-bridge.js           主世界拦截桥接
popup/                         工具栏弹窗
data/                          词库、底材、传奇物品等数据
native-updater/                Windows 免管理员本地自更新助手与注册/卸载脚本
scripts/sync_poe2db.py         官方市集与 poe2db.tw 全量数据同步脚本
.github/workflows/release.yml  ZIP Release 与更新清单工作流
update-manifest.json           扩展与词库更新清单
update-manifest.example.json   更新清单示例
```

## 开发与维护脚本

- `python3 scripts/sync_poe2db.py --out data --repo gcorance/poe2-nexus-trade --ext-ver 1.3.4`：从 POE2 国际服/国服官方市集 API 与 poe2db.tw 同步词条翻译、中繁物品名、按装备部位区分的 T1–Tn 精确档位与词缀池，并刷新 `data/manifest-data.json` 与 `update-manifest.json`（需要 `beautifulsoup4`；可用 `--only stats|names|tiers` 仅同步某一类数据，`--delay` 调整请求间隔）。
- `native-updater/nexus_updater_host.ps1`：本地更新助手主体，实现 Chrome Native Messaging 协议与 ZIP 合并更新。

## 说明

- 本项目是非官方社区工具，与 Grinding Gear Games、Path of Exile 2 或 poe2db.tw 的运营方无隶属或背书关系；相关名称与内容归各权利人所有。使用前请自行了解并遵守游戏及平台条款。
- 本地自更新助手以当前用户权限运行，并会写入插件目录；请只使用本仓库或可信来源的脚本，并自行评估风险。
- 仓库当前未附 `LICENSE` 文件；公开可见不等同于授予开源许可。
