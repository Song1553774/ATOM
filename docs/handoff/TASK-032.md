# TASK-032 · M01 表冠实验第一阶段

本地功能提交 `3d82714`，整合基线 `3578f73`。操作入口见 [README](../../README.md)。这次在原有 Three.js 机芯上增加拨针轮系、档位切换、透视材质、微距和本地挑战。参考了 [watch-simulator](https://github.com/OlegG90/watch-simulator) 的分路径教学方式和 [Mechanical Watch](https://ciechanow.ski/mechanical-watch/) 的拨针机构展示。未引入外部模型或新运行依赖。

## 复验

1. 执行 `npm test` 和 `npm run build`。本次 173 项单测通过，统一版和 M01 单文件均已构建。
2. 执行 `node watch/crown-check.js`。Edge 通过鼠标命中、拉出和转动、滚轮微调、上链、暂停走时调表、退出后回装保留时间、目标时刻、手势中断、正误预测、离线问答和模拟服务场景校验。直接读取三维对象转角，证实手动调时 30 分钟时分针转 180°、时针转 15°，同一模拟时刻的小秒针、走时轮系和擒纵叉角度未变。截图在本机 dist/crown-detail.jpg、dist/crown-challenge.jpg、dist/crown-mobile.jpg。
3. `node watch/context-check.js` 首跑发现 70% 拆装位置被新增拨针轮系遮挡。将该组随针盘移开并独立标识，原断言未改，复验通过。其余通过项包括 `node watch/guide-check.js`、`node watch/director-check.js`、`npm run watch:check` 对应的 `node watch/check.js`、`npm run gallery:check` 和 `npm run check`。
4. 复核时可先上链再拉出，比较两路高亮，再点「一圈挑战」故意选错，转一圈核对反馈。调时档打开导师问「现在调了多少分钟？」可核对本轮读数。用户明确输入目标时间时动作由本地白名单执行，服务模式的普通问题沿用 /api/watch。

## 边界

转角按教学齿数计算。离合、拨叉和上链为运动示意，未求解齿面接触、发条储能或制造间隙。手机为浏览器视口模拟，未使用实体手机。未调用真实在线模型。工作区原有 .taste-skill 目录未纳入提交。待独立审查。
