# 三基三严刷题

面向医师、中医、中西医、针推的纯静态刷题网页：**无需登录、无后端、无第三方统计或注入脚本、无外部请求**，打开即刷。支持在线访问，也提供可完全离线的单文件 HTML。

- **在线入口（GitHub Pages）**：<https://zhaoqite-arch.github.io/-sanji-practice/>
- **扫码二维码**：`qr/sanji-sanyan-qr.png`（1080×1080，已用 jsQR 与 ZXing 双解码校验，内容为上面的网址）
- **离线单文件**：`offline/sanji-sanyan-offline.html`（约 674 KB，CSS / JS / 图标 / 插图全部内联，`file://` 双击即可用，零网络请求）
- **测试报告**：`docs/TEST_REPORT.md`

> 仓库名以实际创建结果为准：当前仓库为 `zhaoqite-arch/-sanji-practice`（开头带连字符），因此 Pages 地址对应为 `https://zhaoqite-arch.github.io/-sanji-practice/`。工作流会按“账号名 + 仓库名”自动解析站点地址并重建离线版与二维码；若之后把仓库改名为 `sanji-practice`，重新触发一次工作流即可得到 `https://zhaoqite-arch.github.io/sanji-practice/`。

> 大陆网络可达性：GitHub Pages 在中国大陆的可达性并不稳定，本仓库发布后的实测结果如实记录在 `docs/TEST_REPORT.md` 中。若在线入口打不开，请直接使用离线单文件，或参考报告中的国内托管方案。

## 功能

| 功能 | 说明 |
| --- | --- |
| 顺序练习 | 按题号顺序作答，自动定位到首个未做题；记录上次位置，刷新/重开后可继续 |
| 随机练习 | 从当前题库随机抽取 20 题 |
| 背题模式 | 直接显示正确答案与解析，**不写入作答记录、不计分**；可在答题页随时切换「练习 / 背题」 |
| 模拟考试 | 10 / 20 / 50 / 100 题，15 / 30 / 60 分钟或不限时；中途退出保存作答并继续计时，到时自动交卷；交卷后出分、答题卡、试卷回顾、错题与未答题重练；练习记录保留最近 20 场 |
| 错题本 | 答错自动收进「待复习」；**重练答对后归档到「已掌握」**（保留历史错误次数）；再次答错回到待复习 |
| 我的收藏 | 列表与答题页均可星标收藏，收藏页集中复习 |
| 搜索 | 按题干、选项关键词或题号（`12`、`第12题`、`#12`、`12题`）搜索；忽略空白、大小写与常见标点 |
| 答题卡 | 答题卡面板显示对错/已答状态，输入题号或点题号即可跳题 |
| 设置与备份 | 大号字体、答对自动下一题；练习进度导出为 JSON、导入 JSON 恢复（严格校验，非法备份不写入）；清空本机记录 |
| 扫码刷题 | 页面内「扫码刷题」生成当前网址二维码，可复制链接或保存 PNG |
| 离线可用 | 单文件 HTML 复制到任意目录/手机均可打开；localStorage 不可用时仍可刷题（会提示本次记录仅在当前页面有效） |

## 题库

- **医师**：429 题（第 1–429 题，4 或 6 个选项，含 A–F），保留原题号、原答案；原题库本身没有解析字段。
- **中医、中西医、针推**：402 题（第 1–402 题，4 个选项），含分类（基本技能 133 / 基本理论 134 / 基础知识 135）与原题解析。
- 合计 **831 题**。`tests/core.test.mjs` 用规范哈希逐字段校验：除去新增的 `review` 标注字段外，两套题库与原始网页内容完全一致。

### 两处原题疑点（醒目标注「待核对」，原文未改）

| 题号 | 原答案 | 疑点 | 处理 |
| --- | --- | --- | --- |
| 中医类 第 267 题 | B（腹泻） | 原解析结尾写「故选 **F**（腹泻……）」，但本题只有 A–D 四个选项，不存在选项 F（答案内容与解析一致，仅字母表述有误） | 原题号、原答案 B、原解析原文全部保留；列表显示「待核对」标签，答题页显示醒目提示；作答前只提示问题不剧透，作答后显示完整说明 |
| 中医类 第 402 题 | C（气不摄血） | 原解析写「**血热妄行**属血分证，非气血同病特有证型」，但「血热妄行」不在本题 A–D 选项中，解析与选项不对应 | 同上，保留原文与答案 C，醒目标注待核对 |

题库页顶部另有提示条说明当前范围存在的待核对题目；设置页「题库说明」也同步注明。**这两题请以教材或原卷为准。**

## 相对原公开网页的改动

1. **移除托管平台注入脚本**：删除 `index.html` 末尾由 Cloudflare 注入的 `challenge-platform` 脚本（`window.__CF$cv$params`），全站不再有任何第三方脚本、统计或外部请求。
2. **窄屏布局修复**：此前 560px 以下首页插图（`medicine.webp`）与「切换题库」按钮、统计文字重叠；561–740px 中医长标题的「切换题库」按钮压到插图。现将 ≤740px 的 hero 改为网格布局（标题行独占、统计与插图分列、按钮整行），280–1280px 全区间实测无重叠、无横向滚动。
3. **待核对醒目标注**：`questions.js` 仅给 `tcm267`、`tcm402` 追加 `review` 元数据（标题 / 简短提示 / 完整说明），原 `text`、`choices`、`correct`、`category`、`explanation` 字段未改动；`app.js` 与 `styles.css` 增加提示条、题号标签与答题页提示框。
4. **备份导入更严格**：`core.js` 的 `sanitize()` 拒绝以数组伪装 `records` / `stars` 的非法 JSON。
5. **错题清空提示**：错题全部归档后，错题本「待复习」显示「暂无待复习的错题」而不是通用无结果提示。
6. **离线单文件与二维码构建脚本**：新增 `scripts/build_offline.py`、`scripts/make_qr.mjs`。

## 目录结构

```
index.html                 在线站点入口（已清理注入脚本）
styles.css / app.js        界面与交互
questions.js               题库数据（831 题，含 2 处 review 标注）
core.js                    纯逻辑规则（状态、统计、搜索、考试、备份校验）
qr.js                      二维码生成（内置 Kawasaki Arase 的 QRCode 库，MIT）
logo.svg                   站点图标
hero.js                    首页插图（原 medicine.webp 的 base64 文本），页面不再依赖二进制图片
offline/sanji-sanyan-offline.html   离线单文件（构建产物）
qr/sanji-sanyan-qr.png     扫码二维码 + sanji-sanyan-qr.verification.json（由 Actions 生成并双解码校验）
docs/TEST_REPORT.md        完整测试报告
docs/logs/                 核心逻辑与端到端测试原始输出
docs/screenshots/          E2E 自动截图（本地运行测试时生成，不随仓库提交）
tests/                     core.test.mjs（37 项）+ e2e.test.mjs（21 项）+ live.test.mjs（线上实测 6 项）
scripts/                   离线版构建、二维码生成
bootstrap/                 首次部署脚本与补丁（从原公开网页取回原始文件并校验哈希）
package.json               测试与构建脚本
```

## 本地运行与测试

在线站点是纯静态页面，任意静态服务器即可：

```bash
python -m http.server 8080          # 然后打开 http://127.0.0.1:8080/
```

测试（Node.js ≥ 18；浏览器使用本机已安装的 Microsoft Edge / Chrome，`playwright-core` 不下载浏览器）：

```bash
npm install
npm test                            # 37 项核心逻辑测试 + 21 项浏览器端到端测试
npm run test:core
npm run test:e2e
node tests/live.test.mjs https://zhaoqite-arch.github.io/-sanji-practice/   # 可选：线上实测（不随 npm test 运行）
```

- 如浏览器不在默认路径，设置环境变量 `EDGE_PATH` 指向 `msedge.exe` / `chrome.exe`。
- E2E 覆盖：顺序/随机/背题不计分/错题归档/收藏/搜索/答题卡跳题/模拟考试全流程/JSON 导出导入/待核对标注/280–1280px 布局回归/二维码解码/`file://` 离线单文件（断网上下文、改名复制到新目录、零网络请求）。

## 重新生成离线版与二维码

```bash
# 默认地址为 https://zhaoqite-arch.github.io/sanji-practice/，可显式传入实际站点地址
python scripts/build_offline.py --url https://zhaoqite-arch.github.io/sanji-practice/
node scripts/make_qr.mjs https://zhaoqite-arch.github.io/sanji-practice/
```

离线版会把 `QUIZ_PUBLIC_URL` 写成上面的发布地址，因此离线状态下点「扫码刷题」也能给出在线入口二维码。

## 部署

推送到 `main` 后由 GitHub Actions（`.github/workflows/deploy.yml`）自动完成：

1. 按 `账号名 + 仓库名` 解析当前站点地址（`https://<owner>.github.io/<repo>/`）；
2. 首次运行时执行 `bootstrap/bootstrap.sh`：从原公开网页取回 8 个原始文件并校验 SHA-256，应用补丁生成站点、`hero.js` 与离线单文件，并与本地已验证版本的 SHA-256 比对（生成文件 8/8 逐字节一致；离线单文件内嵌站点地址，先归一化地址再校验，内容一致）；
3. 按当前站点地址重建离线单文件，并生成扫码二维码 PNG、用 jsQR + ZXing 双解码校验；
4. 把生成结果回写仓库 `main`（提交信息带 `[skip ci]`，避免循环触发）；
5. 通过 `actions/configure-pages`、`actions/upload-pages-artifact`、`actions/deploy-pages` 发布到 GitHub Pages（站点根目录为 `_site/`）。

也可以在仓库 `Settings → Pages` 查看发布状态；站点内容与仓库根目录的站点文件一致。

> 首次使用 GitHub Pages 时需在仓库 `Settings → Pages → Build and deployment` 把 `Source` 选为 `GitHub Actions`（一次即可）。工作流里 `actions/configure-pages` 的 `enablement` 选项无法用默认 `GITHUB_TOKEN` 开启 Pages，需先手动开启，之后每次推送都会自动构建与部署。

## 说明

- 所有练习记录只保存在当前浏览器 `localStorage`（键名 `sanjisanyan.qbank.v1`），不会上传到任何服务器；换设备或清理浏览器数据前请先「设置与备份 → 导出备份」。
- 题库、答案与解析沿用原题库，仅供考试复习使用；遇到疑问请核对教材与原卷。
- 尚未在真实安卓手机上做人工实测（自动化测试在桌面版 Edge 内核完成）；详见测试报告。
