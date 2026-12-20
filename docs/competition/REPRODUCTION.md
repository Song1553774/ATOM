# 复现指南（10 分钟）

最后核对：2026-12-20 · 复现提交 `d9dbfd4` · 记录人：执行智能体（本机实测，非他人转述）

## 0. 结论先行

在一台 Windows 机器上，从一个**独立的 Git 克隆**（无 `node_modules`、无 `dist`）出发，完成安装 → 测试 → 构建 → 打开离线页面，**耗时 9.1 秒**（不含浏览器自动化验收）。四个浏览器验收脚本另计 130 秒。

只要本机具备 Node.js 与 Edge，评委可以在 10 分钟内看到完整产品。

## 1. 环境要求

| 项 | 要求 | 本次实测 |
| --- | --- | --- |
| 操作系统 | Windows 10 / 11（本指南按 Windows 写） | Windows NT 10.0.26100.0 |
| PowerShell | 5.1 或 7 | 5.1.26100.1882 |
| Node.js | 24.x（`package.json` 未锁定 engines，本项目实测用 24） | v24.21.0 |
| npm | 随 Node 附带 | 11.19.0 |
| 浏览器 | Microsoft Edge（`npm run check` 等脚本使用 `channel: "msedge"`）或 Chrome | Edge（版本随系统更新） |
| 显卡/显示 | 支持 WebGL 2 | 已确认 `webgl2: true` |
| 网络 | 仅在 `npm ci` 时需要访问 npm 官方源 | 本次使用本机 npm 缓存 |

> 若本机没有 Edge，`npm run check` 与三个专项脚本会失败，但**构建和离线运行不受影响**——这两个能力不依赖浏览器自动化。

## 2. 从零复现（核心路径）

```powershell
# 1) 取代码（克隆或解压源码包都行）
git clone <仓库地址> atom
Set-Location atom

# 2) 安装依赖（只用 package-lock.json 里已锁定的版本）
npm ci

# 3) 单元测试
npm test

# 4) 构建单文件产物
npm run build

# 5) 打开产品
Start-Process (Resolve-Path .\dist\ATOM-V12.html)
```

第 5 步也可直接双击 `dist\ATOM-V12.html`。**必须构建后再打开**：`index.html` 是模板（内含 `CSS_HERE` / `JS_HERE` 占位符），直接打开它不会工作。

不需要：Python、Blender、数据库、任何账号或密钥。

## 3. 本次实测数据

### 3.1 环境

| 项 | 值 |
| --- | --- |
| 机器 | Intel Core i7-14650HX · 15.7 GB RAM |
| 系统 | Windows NT 10.0.26100.0 |
| Node / npm | v24.21.0 / 11.19.0 |
| 复现提交 | `d9dbfd4`（81 条提交，82 个受版本控制的文件） |
| 克隆方式 | `git clone E:\wanwu <临时目录>`（本机独立克隆，非联网克隆） |

### 3.2 核心路径耗时

| 步骤 | 命令 | 耗时 | 退出码 |
| --- | --- | --- | --- |
| 安装 | `npm ci` | 5.5 s | 0 |
| 单元测试 | `npm test` | 2.1 s | 0 |
| 构建 | `npm run build` | 0.6 s | 0 |
| **核心合计** | — | **9.1 s** | — |
| 离线首次打开 | 自动化测量（见 3.4） | 3.4 s | — |

### 3.3 构建产物

```text
dist/ATOM-V12.html
字节数   4,173,371
SHA256   DD53ACEA272950394C2E05CFB157A6F1D8630D86CA43E155262DD08D7A74085D
```

产物是**单个 HTML 文件**，CSS、JS、Three.js、HDR 环境贴图、零件网格数据全部内联。断网、无本地服务时可直接双击运行。

### 3.4 离线首次打开（自动化测量）

在干净克隆中用 Edge 离线（`offline: true`）打开 `file:///.../dist/ATOM-V12.html`：

| 阶段 | 耗时 |
| --- | --- |
| 浏览器启动 | 219 ms |
| 页面加载完成 | 3,143 ms |
| `ATOMLab` / `ATOMTeaching` 就绪 | 32 ms |
| **合计** | **3,394 ms** |

同时确认：`protocol = "file:"`、`canvas = true`、`webgl2 = true`、`window.ATOMLab` 与 `window.ATOMTeaching` 均存在。

### 3.5 完整回归耗时

| 脚本 | 覆盖 | 耗时 | 退出码 |
| --- | --- | --- | --- |
| `npm run check` | 页面加载、十二缸切换、单步、视角、分层、控制台错误、截图 | 84.9 s | 0 |
| `node lab.check.js` | 实验入口、失火/恢复、慢放回绕、缺口定位、对照、移动视口 | 21.8 s | 0 |
| `node lesson.check.js` | 导师阶段流转、模拟决策、非法返回、过期丢弃、接管 | 13.1 s | 0 |
| `node questions.check.js` | 推荐题、草稿、移动布局、演示中止 | 10.2 s | 0 |
| **完整回归合计** | 含前面所有步骤 | **139.1 s** | 全 0 |

以上是提交 `d9dbfd4` 的实测（2026-12-20）。TASK-003 之后新增第五个浏览器脚本 `node lesson.online.check.js`（假上游 + 本机服务 + Edge，约 30 秒，占用 4173/4174 端口），并重写了 `node lesson.check.js`；这两个脚本的耗时**尚未在独立克隆中重测**，不要沿用 139.1 s 作为当前完整回归时间。

截图 34 张，全部输出到 `dist/`（被 `.gitignore` 忽略，不入库）。

## 4. 能力边界（复现时请注意）

| 能力 | 是否需要密钥 / 网络 |
| --- | --- |
| 整机、剖视、16 步拆解 | 否 |
| 单缸失火实验、同缸对照、整机燃烧可视化 | 否 |
| 普通助手（离线规则）、推荐问题 | 否 |
| 实验导师（离线教学状态机） | 否 |
| 真实模型问答 | **需要**密钥 + 本地服务，且本项目**未做真实联调验收** |
| 视觉截图、性能基准 | 否（需 Edge） |

没有密钥时，上面所有「否」的能力都能完整演示；产品不会因为缺密钥而报错或降级显示。

## 5. 可选：启用在线助手

在线能力是**可选项**，不装也能完成全部离线演示。

```powershell
# 在项目根目录
$env:DEEPSEEK_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'DeepSeek API Key' -AsSecureString)).Password
try { npm run assistant } finally { Remove-Item Env:DEEPSEEK_API_KEY }
```

然后打开 <http://127.0.0.1:4173/>。

环境变量模板（**不含密钥**）：

```text
DEEPSEEK_API_KEY=
DEEPSEEK_MODEL=deepseek-flash
```

事实说明：

- 项目**没有**自动加载 `.env` 文件的代码，仓库也**没有** `.env.example`（`.gitignore` 的 `.env*` 会把这类文件一起忽略）。上面是供手动设置环境变量用的模板块。
- `DEEPSEEK_MODEL` 不设时默认 `deepseek-flash`。
- 服务只监听 `127.0.0.1`，并校验 `Host` 与 `Origin`。
- 请勿把密钥写进任何提交文件、截图或视频。

## 6. 常见失败与处理

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 双击 `index.html` 一片空白 | 那是模板，不是产物 | `npm run build` 后打开 `dist/ATOM-V12.html` |
| 页面白屏且控制台报 WebGL 错误 | 浏览器不支持 WebGL 2 或硬件加速被关 | 用最新 Edge/Chrome，打开硬件加速 |
| `npm run check` 报 `channel: msedge` 找不到 | 未安装 Microsoft Edge | 安装 Edge，或跳过浏览器类检查 |
| `npm ci` 报锁文件不一致 | 有人改过 `package.json` 未更新锁文件 | 不要 `npm install` 改锁文件；先核对 `git status` |
| `npm ci` 很慢或失败 | 网络无法访问 npm 源 | 换可用源；本项目只用三个开发依赖，体积不大 |
| 构建产物打开很慢（低端机） | 单文件 4.17 MB，需解析并初始化 WebGL | 属于预期；本机实测 3.4 s |
| 移动端显示拥挤 | 只在 390×844 视口做过模拟验证 | 属已知限制，非缺陷报告 |

## 7. 不依赖 Blender 的演示路径

网页产品**完全不需要 Blender**。`machine.py` / `packshot.py` / `export-scene.js` 只用于重新生成零件网格或离线静帧；跳过它们不影响构建、测试与全部交互功能。

## 8. 复现结果的适用范围

- 本次是**同一台机器上的独立 Git 克隆**，能证明「干净工作目录可复现」。
- 它**不能**证明「全新操作系统 / 全新电脑 / 无任何缓存环境可复现」：npm 缓存已存在，5.5 秒的安装时间未包含网络下载。
- 若要在评审机器上复现，请预留更长的安装时间（视网络），其余步骤耗时基本不受影响。

## 9. 一句话版本

```powershell
git clone <仓库> atom; cd atom; npm ci; npm test; npm run build; start .\dist\ATOM-V12.html
```