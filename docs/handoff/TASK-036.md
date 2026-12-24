# TASK-036 · AI 反证实验室与匿名复核

2026-12-24 · 执行者 Codex · REVIEW。范围为上传评审版本，基线 `a9758b3`，产品 `ef2db6c`。沿用双模型引导挑战，新增自由提问、实测与教师复核。不含外部发布。用户审批与独立审查均待进行。

## 新增能力与对应改动

- `64c706a`　输入一句判断。程序检索候选，在线模型选择对照实验、摘录原话并提出新问题。检查字数、引用、类型和返回字段。模型不得写入读数或改分。离线用字符 TF–IDF 匹配和领域规则，支持更改假设。
- `2e46fa6`　用户先核对方案，再预测。单场景依次运行正常、失火或腕表操作。V12 原来只允许 1、7 缸，实测 3、8 缸被拒后改为按原点火顺序接受全部十二缸。原有双模型挑战复用场景准备函数。M01 核对耗尽、调时、上链、松手与暂停。
- `f28ba8d`　匿名文件剔除原话、模型输出和账号，保留数值、条件与预测。教师批量导入或通过 Node 脚本重算，按反例轮数排序。打印版包含原话，分享前检查隐私。匿名文件仅核对内部一致性。
- `ef2db6c`　保留[五次真实规划](../../challenge/examples.json)作为历史档案。重新运行计算新读数，界面明确标注历史。在线回答与本地建议冲突时允许选择。无法识别时明确标记回退。实验码仅带试验类型和目标。

## 如何复验

1. 用 [README](../../README.md) 安装构建，打开统一入口，点击 AI 反证实验室。输入“三缸和八缸分别失火，能靠总次数定位吗？”先选“是”。两个缺口应分别在 240° 与 540°，计数均为 11。
2. 用实验码 `both.7`。失火与正常在相同角度销高相同，M01 暂停后还有储备但不释放。试试切后台、退出、重做。支持 `motion.12`、`slot.3.8`、`dial` 与 `power`。
3. 导出匿名证据。经“教师复核”导入，或用 `node challenge/verify.js 记录.atom.json`。重复 JSON 样本只计一次，改动暂停储备量时整份拒绝。命令行按文件分别重算，传入重复文件会分别计数。
4. 用户确认才外发。历史记录属于脚本联调样例，复核汇总按轮次计数，不能代表真实参与人数或成绩。

## 开发验证

- `npm test` 214/214。新增 `node challenge/lab.check.js` 及独立参数 `--mock`、`--phone` 和 `--live`。桌面、390×844 模拟、冲突选择、错误引文、拒识回退、取消、历史方案、复验码、批量复核、打印和匿名下载已通过。
- `npm run check`、`npm run gallery:check`、`npm run watch:check`、`npm run journey:check`、`npm run challenge:check`、`node challenge/journey.check.js --mobile`、`node challenge/home.check.js`、`node challenge/retake.check.js`、`node challenge/material.check.js`、`node challenge/fallback.check.js` 在开发迭代中通过。M01 六张固定机位图近黑像素均为零。
- 真实接口需当次授权。最后的五类在线规划 5/5，挑战选题 4/4，导师与问答 7/7。早期出现跨题意图串用及调时误拒识，按失败记录，详见[评估](../architecture/AI_EVALUATION.md)。这三批预设操作不衡量自由输入的整体准确率。
- 范围限制包括五种实验、调时固定 15 分钟、每圈补充 60 模拟秒及软件暂停对照。未开展真人试用、实体手机测试或评审链接全新网络复现。技术说明待审批，成片与完整对话附件需另行交件。远端 main 仍为 `79bfe0d`，不含本版。

## 参考与取舍

[中国海洋大学获奖清单](https://news.ouc.edu.cn/2026/1113/c602a123196/page.htm)中，知芽 LearnTree 的方向是动态学习画像和诊断。这里选择本轮预测与证据复核，避免把少量数据扩张为长期画像。[上海农林职业技术学院获奖案例](https://www.shafc.edu.cn/2026/1116/c3947a635310/page.htm)将任务产物传递到下一个环节。这里用匿名采样包连接学习与复核。两者属于同类竞赛参考。没有据此预测本赛获奖概率。

设计参考 [H5P 分支场景](https://github.com/h5p/h5p-branching-scenario)、[Natural TF–IDF](https://github.com/NaturalNode/natural/blob/master/lib/natural/tfidf/tfidf.js) 与 [Lunr 向量相似度](https://github.com/olivernn/lunr.js/blob/master/lib/vector.js)。保留原有 Three.js 仿真和判定函数，未添加生产依赖。
