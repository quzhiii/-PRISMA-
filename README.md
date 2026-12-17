# PRISMA 系统综述筛选与审计工作台

先在数据库检索，再把导出的题录放进同一个项目。用工作台检查重复、记录纳排理由、交接两人的全文判断，并把流程图中的数字追溯到检索记录和研究报告。免费、本地优先，无需注册。

**第一次用？** [打开工作台](https://quzhiii.github.io/-PRISMA-/app/) →「加载公开演示数据」→ 在第 2 步核对规则 →「开始筛选」。[跟着合成示例练习](./docs/demo/README.md) · [接收双审任务](./docs/templates/dual-review-sop.md) · [恢复旧项目](./docs/PRISMA_M1_MAINTENANCE.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-V2.5%20Dual%20Review-brightgreen.svg)](https://quzhiii.github.io/-PRISMA-/)
[![Audit trail](https://img.shields.io/badge/Audit%20trail-events%20%2B%20decision%20ledger-0969da.svg)](./app/)
[![Local first](https://img.shields.io/badge/Local%20first-browser--based-2ea44f.svg)](https://quzhiii.github.io/-PRISMA-/)

[English](./README_EN.md) | 简体中文

[官网](https://quzhiii.github.io/-PRISMA-/) · [开始或恢复项目](https://quzhiii.github.io/-PRISMA-/start/) · [双人复核说明](https://quzhiii.github.io/-PRISMA-/dual-review/) · [资源中心](https://quzhiii.github.io/-PRISMA-/resources/) · [入口源码](./start/) · [提交问题](https://github.com/quzhiii/-PRISMA-/issues)

> 独立项目声明：这是独立开源项目，不隶属于 PRISMA Statement 官方组织，也未获其授权或背书。项目名称中的 PRISMA 用于说明面向 PRISMA 相关工作流；研究者仍需根据官方材料核对报告要求。

## 2026-12-17｜M1 维护更新

- **导入与去重**：尽量保留原文、换行和统计符号；名称或标识冲突的记录留给人工核对，不静默合并。空表或导入失败不覆盖当前项目。
- **筛选、双审与质量评价**：待定不算纳入；改判后旧仲裁失效。规则建议、人工结论和未评价状态分开记录。
- **计数与导出**：区分题录、报告与研究；未建立报告到研究的对应关系时，不猜研究数。同一审计 ZIP 共用快照时间并附文件校验清单。
- **升级前**：已有项目建议先导出完整 JSON，并保留原始题录文件。[完整维护说明](./docs/PRISMA_M1_MAINTENANCE.md)

## 手里有什么文件？

| 你要做的事 | 下一步 |
|---|---|
| 从真实检索开始 | 在数据库或注册平台自行检索，保留原始文件、检索式、日期和各来源命中数。选「创建项目并选择文件」，逐源核对读入数、字段映射及失败项。 |
| 参与双人全文复核 | 用独立浏览器配置接收本人 `Collaboration Seed`。完成本人判断后只交回 `Reviewer Decision Bundle`。这两种文件都不是项目备份。 |
| 继续或换设备 | 先把当前项目另存。选「查看恢复选项」→「选择完整项目 JSON」。快照和 autosave 依赖当前网站及浏览器配置，不能代替另存的文件。 |
| 分享结果 | 先核对进度、计数和隐私，再挑选必要的图表或脱敏表格。不要把含完整项目的下载包直接公开。 |

可导入 `CSV / TSV / RIS / ENW / BibTeX / RDF / TXT / NBIB`。不同数据库和导出选项的字段可能不同。**[检索策略助手](./docs/design/SEARCH_STRATEGY_ASSISTANT.md) 是设计说明，不是在线检索入口**。工作台不代登数据库、不代取全文，也不自动完成 Meta 分析。

## 从筛选到交稿

```text
导入文献 -> 保守去重 -> 配置筛选规则 -> 标题/摘要筛选 -> 全文复核 -> 质量评价 -> PRISMA 与审计包导出
```

1. **先对账。** 用原始导出复核被移除的重复项。疑似重复不直接扣数；即便 DOI 相同，题名和年份明显矛盾也要回查。缺年份、摘要残缺或导入失败须有去向，不能当作已排除。
2. **分清谁做了决定。** 规则结果和 AI 本地建议只作辅助，最终纳排由人工确认。人工核对题名和摘要，再按方案查找全文；未取到全文不等于读完后排除。排除时记理由。单审如实报单审，全文双审不意味着题摘也由两人独立筛过。
3. **判断能否定稿。** 待审、双审时只收到一人判断、分歧未解决或改判后未复核，都只能报进度。双审时检查当前两份决定及裁决依据，不把历史裁决、一致率或「导出」按钮当作完成证明。
4. **报告数和研究数分别核实。** 两个数据库收录同一篇文章，是两条记录、一份报告。同一试验的主要结果和随访论文是两份报告，经核实关联后才算一项研究。对应关系不全就报「研究数未确认」，不要把表格行数当作研究数。[术语和计数示例](https://pmc.ncbi.nlm.nih.gov/articles/PMC9014944/)
5. **核对评价。** 设计标签是提示。逐项记录偏倚风险和依据；[GRADE](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-14) 针对特定比较、特定结局的证据总体。未评不等于「高」或「低」，不适用时注明原因。证据表和 GRADE 模板不能替代人工评定。

## 双人复核边界

负责人在第 4 步选「双人审核」，从同一项目分别导出 A、B Seed。两人分别在不同浏览器配置或设备中导入各自的 Seed，独立判断后交回决定包。负责人回到**原项目**合并导入两包（merge import）、核对遗漏，再交由裁决人处理分歧。不要把含他人判断的完整备份当成任务包。操作、修订和异常处理见[双审交接说明](./docs/templates/dual-review-sop.md)。

协作依赖浏览器本地状态和文件交接，不提供账号、在线项目查询或实时同步。完整项目保存/加载是单独的备份路径。同页切换角色没有服务器级隔离，也不能证明两人独立完成了复核。

## 备份、导出和网络

- **为了恢复：** 第 3 步「项目会话」→「保存项目」。保留完整项目 JSON、原始检索文件和独立的历史副本。换设备、改规则、合并决定包、回滚或清理站点数据前先备份。先试恢复副本，再继续工作。
- **为了交换：** CSV、RIS、BibTeX 只传递各自支持的字段，不保证保留项目 ID、全部原文、来源、决定和历史。审计清单也不是备份。导出时用同一轮文件核对图、计数、决定和排除理由。
- **为了保密：** 数据默认在浏览器处理。页面可能从 `cdnjs.cloudflare.com` 加载 `js-yaml`；单篇翻译会把该条题名和摘要发送至 Google 翻译服务，打开全文会访问记录中的网址、DOI 或 PubMed。未经许可不要使用这些外部功能。AI 服务配置用于记录边界，不会开启真实模型请求。
- 用静态 HTTP 服务而非 `file://` 打开，避免浏览器限制 Worker 或文件处理。本地优先不代表离线功能齐全。Seed、决定包、项目文件和审计资料可能含摘要、备注、来源文件名和复核者信息，交接前核对收件人和授权。

## 主要导出

| 文件 | 核对什么 |
|---|---|
| `project_manifest.json`、`events.jsonl` | 项目信息、操作时间线与来源 |
| `screening_decisions.csv`、`exclusion_reasons.csv` | 阶段、决定来源、审查人、理由；规则记录不算人工决定 |
| `prisma_counts.json`、`audit_summary.md` | 各阶段去向、未决项、报告和研究的计数口径 |
| `dual_review_conflicts.csv`、`dual_review_agreement.json` | 成对决定、分歧及裁决；裁决不等于初始意见一致 |
| `quality_appraisal.csv`、`evidence_table.csv`、`grade_summary.csv` | 评价记录、证据提取、待人工核对的 GRADE 摘要 |
| `DEFENSE_AUDIT_PACK.md` | 方法附录 / 复核证据包：含来源提示，须由研究者核对，不是质量认证 |

## 当前公开版本线

| 版本线 | 入口 | 状态 |
|---|---|---|
| V2.5 dual-review closeout | `/app/` | 当前公开版本线，提供本地文件交接与分歧复核。 |
| V2.5.1 project history rollback | `/app/` | 当前 patch-line 能力，提供本地历史快照与项目回溯。 |

`literature-screening-v2.2/` 下的 HTML 是[兼容入口](./legacy/)。[M1 维护记录与旧项目核查](./docs/PRISMA_M1_MAINTENANCE.md)描述候选变更，不等于线上已更新。

[PRISMA 2020 报告指引](https://www.prisma-statement.org/prisma-2020) · [PRISMA-S 检索报告](https://www.prisma-statement.org/prisma-search) · [团队模板](./docs/templates/README.md) · [复现基准](./docs/benchmarks/README.md)

## 技术结构

```text
index.html                          -> 当前 V2.5 官网
start/index.html                    -> Demo、新建导入与项目恢复入口
app/index.html                      -> canonical 工作台
dual-review/index.html              -> 双人复核与文件交接边界
resources/index.html                -> 公开资源中心
literature-screening-v2.2/app.js   -> 主流程、复核、导出和状态管理
literature-screening-v2.2/audit-engine.js
                                    -> 审计模型、序列化和报告构建
literature-screening-v2.2/reviewer-bundle-engine.js
                                    -> Reviewer Bundle 协议纯逻辑
literature-screening-v2.2/project-package-engine.js
                                    -> 完整项目包诊断与恢复合同
scripts/build-public-site.mjs       -> 显式白名单静态构建
```

## 测试与构建

```powershell
node --test tests\public\public-site-alignment.test.mjs
node tests\run-all-regressions.js
node scripts\build-public-site.mjs
```

当前完整回归入口：`node tests\run-all-regressions.js`。

`dist/` 是忽略的生成物。公开部署应只上传该目录，不应直接发布仓库根目录。

## 许可证

[MIT License](./LICENSE)
