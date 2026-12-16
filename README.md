# POE2 Nexus Trade · 市集跃迁引擎 (v1.1.6)

面向 [Path of Exile 2 官方市集 (`pathofexile.com/trade2/search`)](https://www.pathofexile.com/trade2/search) 的浏览器扩展（Chrome / Edge Manifest V3）：物品与界面简繁汉化、中英双语搜索、装备词条选择器、去镶嵌物 DPS/防御计算排序、重复卖家查找、收藏同步，以及可选的 GitHub 自托管 `.crx` 整包更新。

仓库地址：<https://github.com/gcorance/poe2-nexus-trade>

## 快速开始（无需构建）

1. 克隆仓库：

   ```bash
   git clone https://github.com/gcorance/poe2-nexus-trade.git
   ```

2. 在 Chrome 打开 `chrome://extensions/`（Edge 打开 `edge://extensions/`），开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的仓库根目录。
4. 打开 `https://www.pathofexile.com/trade2/search`，在扩展弹窗中选择语言并开始使用。

本地加载不需要安装依赖或执行构建。Python 脚本仅用于可选的词库同步和 CRX 打包。

## 核心功能

- **poe2db.tw 界面与物品卡简繁汉化**：网络层识别下拉词库（中英双语），增量 DOM 原地汉化物品卡标题、底材、属性、需求与词缀，并支持 **简体中文 / 繁體中文 / English** 无刷新切换。
- **交易历史全量汉化**：Merchant History 中的 Sold/Bought/For/Yesterday 等界面词条，以及稀有、魔法、传奇物品的分段名称均支持简繁汉化。
- **「选装备 → 分区选词条」构建器**：32 大类装备部位网格、可选底材、动态词条来源分区，支持一键加入 **+必中 (AND)** 或 **非 (NOT)** 词条组；每张物品卡内置「⚡词条」提取。
- **去镶嵌物计算与排序**：剔除 `runeMods` / 符文 / 灵魂核心，按 POE2 品质公式计算 **总DPS / 物理DPS / 元素DPS / 总DPH / 物理DPH / 总元素抗 / 总全抗 / 护甲 / 闪避 / 能量护盾** 及 **@20% 品质** 数值。
- **重复卖家查找**：统计多件上架卖家，支持限流安全批量扫描、按件数或价格排序、页面高亮定位与「只看他」。
- **收藏管理与远程同步**：收藏搜索与单件装备，内置 **GitHub Gist** 与 **WebDAV** 三向时间戳合并同步。
- **GitHub 自托管 `.crx` 自动更新**：推送到 `main` 或版本 Tag 后，GitHub Actions 自动打包 `.crx`、发布 Release 并更新 `updates.xml`。

## 项目结构

```text
manifest.json                  扩展清单（Manifest V3）
background.js                  请求代理、定时检查与下载
content/                       汉化、计算、卖家、收藏同步、更新与 HUD
page/nexus-bridge.js           主世界拦截桥接
popup/                         工具栏弹窗
data/                          poe2db 词库与物品数据
scripts/                       CRX 签名打包、词库同步、更新配置脚本
.github/workflows/             签名 CRX3 Release 工作流
updates.xml                    Chrome / Edge 扩展更新清单
update-manifest.example.json   扩展内热更新清单示例
```

## 可选：启用 GitHub 自托管 `.crx` 自动更新

> 本仓库已配置签名发布：签名私钥只保存在 GitHub Actions Secret `CRX_PRIVATE_KEY` 中，**不会出现在源码或提交历史**。下面的步骤供 Fork 或重新部署到其他仓库时参考；发布新版本时请递增 `manifest.json` 的 `version` 并推送到 `main`（工作流会自动创建 Tag），也可直接推送 `v*` Tag。

### 1. 生成固定签名密钥与扩展 ID

需要 Python 3 与 OpenSSL（Windows 的 Git Bash 自带 `openssl`）。在仓库根目录运行：

```bash
python3 scripts/pack_crx3.py --gen-key key.pem
```

终端会输出 32 位固定 Extension ID，以及一段 Base64 编码的私钥。`key.pem` 与这段 Base64 私钥都属于敏感凭据，**切勿提交、粘贴到 Issue/PR 或公开分享**；`.gitignore` 已排除 `key.pem` 和常见 PEM 文件。

### 2. 写入仓库地址与扩展 ID

```bash
python3 scripts/configure_github.py --repo gcorance/poe2-nexus-trade --appid <你的32位扩展ID>
```

该命令会更新 `manifest.json` 中的 `update_url` 和 `updates.xml`，并在 `policy/` 生成 Chrome / Edge 的 Windows 自动更新策略文件。如果使用 Fork，把 `--repo` 换成自己的 `owner/repo`。

### 3. 配置 GitHub Actions Secret

进入仓库 **Settings → Secrets and variables → Actions → New repository secret**：

- Name：`CRX_PRIVATE_KEY`
- Secret：第 1 步输出的 Base64 私钥字符串

配置 Secret 后再推送 `main` 或版本 Tag。未配置时，发布任务会报错并停止，不会生成未签名的发布包。

### 4. 自动发布版本

`.github/workflows/release-crx.yml` 会在以下情况运行：

- **推送到 `main`**：从 `manifest.json` 读取 `version`，自动生成 `v<version>` Tag 并发布；如果该版本的 Release 已存在（例如只改文档、未升级版本），检测任务会跳过构建，不会覆盖已发布版本。
- **推送 `v*` Tag**：按该 Tag 发布或更新对应 Release。
- **手动 `workflow_dispatch`**：可选填 Tag，留空则使用 `manifest.json` 的版本。

发布任务会把版本同步到清单，签名生成 `poe2-nexus-trade.crx` 与 `poe2-nexus-trade.zip`，创建或更新 GitHub Release，并把 `updates.xml`、`update-manifest.json` 等清单提交回 `main`。工作流回写提交带有防循环判断，不会再次触发发布。

发布新版本时，只需递增 `manifest.json` 的 `version` 并推送到 `main`，无需手动打 Tag：

```bash
# 例：发布 v1.1.6
git add .
git commit -m "release: update extension to v1.1.6"
git push origin main
```

### 5. 浏览器端安装与自动更新

按提示以管理员权限导入 `policy/install-chrome-autoupdate.reg` 或 `policy/install-edge-autoupdate.reg`，重启浏览器。浏览器会根据 `updates.xml` 安装扩展并检查更新；之后发布新版本只需更新版本号并推送 `main`（或推送新 Tag），Release 工作流会自动更新 `updates.xml`。导入 `policy/uninstall-autoupdate.reg` 可移除对应强制安装项。

> **Windows 平台限制**：Chrome / Edge 只允许受管设备（例如已加入 Microsoft Active Directory 域或 Entra ID 的 Windows 设备）通过 `ExtensionInstallForcelist` 策略强制安装官方商店之外的扩展。普通未受管 Windows 电脑即使以管理员权限导入上述 `.reg` 文件，也无法通过此方式安装自托管 CRX；这类电脑可在扩展页开启开发者模式后「加载已解压的扩展程序」，但该安装方式不享受 CRX 自动更新。

## 开发与维护脚本

- `python3 scripts/sync_poe2db.py --out data --repo gcorance/poe2-nexus-trade --ext-ver 1.1.6`：从 poe2db.tw 同步英/简/繁名称并生成 `update-manifest.json`（需要 `beautifulsoup4`）。
- `python3 scripts/pack_crx3.py --pack . --key key.pem --out poe2-nexus-trade.crx`：本地签名打包 CRX3（需要 OpenSSL 和已有的 `key.pem`）。
- `python3 scripts/configure_github.py --help`：查看更新配置脚本参数。

## 说明

- 本项目是非官方社区工具，与 Grinding Gear Games、Path of Exile 2 或 poe2db.tw 的运营方无隶属或背书关系；相关名称与内容归各权利人所有。使用前请自行了解并遵守游戏及平台条款。
- 仓库当前未附 `LICENSE` 文件；公开可见不等同于授予开源许可。
