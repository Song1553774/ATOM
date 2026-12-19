# ATOM · 万物解构

直列四缸四冲程汽油机交互实验。以 Node 24、Three.js 和 esbuild 构建单文件离线演示。

## 开发记录

从用户分享的「查看网站内容」恢复需求，云端 v0.1 的源文件没有随分享对话提供。此仓库从本地重建开始记录，保留原型的教学慢放、1-3-4-2 顺序与离线运行目标。用户选择汽车发动机，要求分阶段提交与可复现。Codex 参与实现、测试和文档。

## 快速复现

直接演示可双击 dist/ATOM-I4.html，无需网络。源码包构建需要 Node.js 24 和 npm，首次安装需要访问 npm 仓库。在解压后的项目根目录运行以下命令。

```powershell
npm ci
npm test
npm run build
npm run check
```

最后一项需要安装 Microsoft Edge。它通过 Playwright 以离线模式打开生成的 HTML，检查暂停、单步、选缸、拆解与组装，保存桌面、拆解和手机尺寸截图。普通观看仅需支持 WebGL 2 的浏览器。index.html 是构建模板，请打开 dist 目录内的成品。

## 模型与验证

- engine.js 以一缸做功上止点为 0°，每 180° 依次切换至 3、4、2 缸。曲柄半径 0.68、连杆长 2.04，均为相对单位。活塞销高度为 r cos θ + √(L² − r² sin² θ)。engine.test.js 逐度验证周期、镜像活塞、冲程顺序与理想气门时序。
- model.js 使用程序化几何构造机构。双凸轮轴为曲轴半速。气门升程由理想函数控制，没有计算凸轮接触、气门重叠、燃烧压力或碰撞。颜色只表示冲程。拆解为分组示意，不能作为维修指导。
- app.js 使用 Three.js 的 OrbitControls、RoomEnvironment 和 PMREMGenerator，参考 https://github.com/mrdoob/three.js/tree/dev/examples 。构建时保留 Three.js MIT 许可。无外部模型或在线字体。

## 迭代与待办

Codex 按分享对话重建运动学后加入气门及分组拆解。首次 1366×768 截图发现飞轮下缘被截断，调整横屏相机距离并复测。Git 日志记录各阶段，本文仅为摘要。请单独保存完整参赛对话及评测材料。DeepSeek 控制、在线服务和故障模拟尚未接入。未配置远程仓库。
