# 快速上手 / Quick start

这里有两个**互相独立**的练习：用公开 Demo 检查去重，或用下方 6 条题录模拟一次综述。全部为虚构材料，不要访问示例 DOI，也不要把示例当作研究证据。已有项目请先另存完整 JSON。

Two **separate** exercises: inspect duplicates in the public demo, or rehearse a review with the six records below. All materials are fictional. Do not follow example DOIs or cite these results. Save a full-project JSON before leaving any existing project.

## A · 先看一个重复项 / Inspect a duplicate

打开 `/app/` →「加载公开演示数据」→ 第 2 步用可视化表单设置 2019–2025 年、中英文，包含词每行一个：`高血压`、`hypertension`。排除词为 `动物实验` 和 `animal study`，理由 `wrong_study_design`。取消「启用保护机制」，否则同时含有纳入词的动物实验可能被保留。点「开始筛选」。这套练习规则不适用于真实项目。

Serve the build over HTTP. Open `/app/` → **Load public demo dataset**. In the Step 2 visual form, use 2019–2025, both languages and one inclusion term per line: `高血压` and `hypertension`. Exclude `动物实验` and `animal study` with reason `wrong_study_design`. Uncheck **Enable priority protection** so an inclusion match does not override the exclusion. Select **Start Screening**. These practice rules are not a real protocol.

The demo dataset contains 21 records from five simulated sources. 公开样本共有 21 条记录，来自 5 个模拟来源。

| Source | Records | Inspect / 核对 |
|---|---:|---|
| CNKI | 11 | DOI, title matches, noisy or truncated abstracts / DOI、同题名与截断摘要 |
| Wanfang | 2 | Full-width punctuation / 全角标点 |
| VIP | 3 | Missing abstract / 缺失摘要 |
| SinoMed | 2 | PMID, missing journal / PMID、缺失期刊 |
| PubMed | 3 | English records / 英文记录 |

- DOI `10.1234/tcm.2023.001` identifies two copies of the same report. 两条题录指向同一报告，移除 1 条硬重复后应余 20 条。
- There is 1 title candidate duplicate identified by the current `DedupEngine.run` output: `针刺治疗高血压的临床研究` (2022). Candidate duplicates must be confirmed by a human reviewer and are not automatically removed. 这对同题名记录只有一条带 DOI，作者也不完全相同。先核实，不再直接扣 1 条。
- `余略` suggests truncation; `基金：` may be part of the abstract. Compare with the original before editing. 看到「余略」要核查原文，不能只因含有「基金：」就删除后文。

## B · 从六条记录到一项研究 / Six records, one study

**M1 候选版练习，不代表公开站已更新。** 以下是按方案手算的目标，不是运行日志。缺少相应操作或数目不符时停下核查，不要为凑数删除记录。

**M1 candidate exercise, not a live-site release claim.** The figures below are hand-calculated expectations, not test results. If the relevant controls are missing or counts differ, stop and investigate rather than deleting rows.

研究问题：提醒能否增加成年人的每周阅读时间？只纳入成年人对照研究，接受主报告及随访。两个模拟数据库各导出 3 条记录。把两段分别存为 UTF-8 文件，同时导入一个新项目。

Question: Do reminders increase adults' weekly reading time? Include controlled studies of adults, both main and follow-up reports. Save the two blocks as separate UTF-8 files and import both into **one new project**.

**`north.csv`**

```csv
title,authors,year,abstract,doi,acquisition_route
Reading reminders in adults,Lin M,2024,Trial R17 compared reminders with no reminders. A 组 P < 0.05；B 组 P > 0.10。,10.5555/m1-demo-r17,database
School reading challenge,He N,,Reading prompts for children aged 8 to 10.,,database
Evening alerts,Chen Q,2023,Controlled study of reading reminders in adults.,,database
```

**`south.csv`**

```csv
title,authors,year,abstract,doi,acquisition_route
Reading reminders in adults,Lin M,2024,Trial R17 compared reminders with no reminders. A 组 P < 0.05；B 组 P > 0.10。,10.5555/m1-demo-r17,database
Twelve months of reading time,Lin M,2025,Follow-up of the same participants in trial R17.,10.5555/m1-demo-r17-followup,database
Reading app design,Sun J,2022,Editorial with no participants or comparison.,,database
```

**模拟全文信息 / Simulated full-text notes.** 两篇 Lin 报告均注明：试验 R17，同一中心、同一批 80 名成年人，同一对照组，分别报告 8 周和 12 个月的阅读时间；未描述分配隐藏。Chen 报告在约定查找结束后仍未取到。Both Lin reports identify trial R17, the same centre, 80 adults and the same comparator, at 8 weeks and 12 months. Allocation concealment is not described. The Chen report could not be retrieved after the planned attempts.

| 步骤 | 操作与核对 / Action and check |
|---|---|
| 1–2 | 核对来源和字段。年份 2019–2025，中英文，清空纳入词和排除词，再开始筛选。 / Verify sources and field mappings. Use 2019–2025, both languages and **no inclusion or exclusion keywords**. Start screening. |
| 3 | 6 条输入，扣 1 条重复，余 5 条。He 缺年份，先留待核；Sun 是社论，排除。其余 3 条送全文。 / 6 records minus 1 duplicate leaves 5. Keep He pending because the year is missing. Exclude Sun as an editorial. Seek the other 3 reports. |
| 3 | 核查 He 的摘要后，因参与者是儿童而排除，**不是因为缺年份**。此时 5 = 2 条题摘排除 + 3 份待取全文。保存项目。 / After checking the abstract, exclude He for **age, not missing year**. Now 5 = 2 title/abstract exclusions + 3 reports sought. Save the project. |
| 4 | 单审练习：Chen 选「未获取全文」，两篇 Lin 均明确纳入。双审练习则先按[交接说明](../templates/dual-review-sop.md)分发任务。 / Single review: mark Chen not retrieved and explicitly include both Lin reports. For dual review, follow the [handoff](../templates/dual-review-sop.md) before recording decisions. |
| 5 | 核查设计、偏倚风险与支持信息。缺少分配隐藏信息就记不清楚或待核，不凭题名给高等级。 / Check design and risk of bias. Record missing information on concealment as unknown or pending under the chosen tool. A title cannot establish high certainty. |
| 6 | 核对报告映射：两份 Lin 报告都关联至 `R17`。再核对计数、图和决定表。 / Link both Lin reports to study `R17`. Compare the counts, diagram and decision table. |

**自检 / Check:** 3 份请求获取 = 1 份未取到 + 2 份实际评估；2 份评估 = 0 份全文排除 + 2 份纳入报告。映射前研究数未确认；核实后为 **2 份报告、1 项研究**，不能把 80 人加成 160 人。

3 reports sought = 1 not retrieved + 2 assessed. Of those assessed, 0 were excluded and 2 included. Study count is unconfirmed until linkage: **2 reports, 1 study**, not 160 participants.

**最后验证恢复 / Check recovery.** 另存完整项目 JSON。在新浏览器配置中点「查看恢复选项」→「选择完整项目 JSON」。用同一轮的备份核对角色、进度、决定、原始不等号和报告映射。不要用 CSV、Seed、决定包或清单恢复。Save a new full-project JSON. In a fresh profile select **Show recovery options** → **Choose full-project JSON**. Check the role, progress, decisions, original inequalities and report links for that checkpoint. Do not restore from a CSV, Seed, decision bundle or manifest.
