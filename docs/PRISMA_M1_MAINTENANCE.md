# M1 候选维护说明 / M1 candidate maintenance notes

**核查范围 / Scope:** [V2.5 源码基线 / source baseline `9f5ca84`](https://github.com/quzhiii/-PRISMA-/tree/9f5ca8434975a4c96a28f8813266fc7cb76b3f43) → `app/index.html`。以下问题来自合成反例，未确定最早受影响的版本，不说明某个真实项目已经受损。M1 是候选维护工作，不代表线上已发布或所有旧包均兼容。

These checks address synthetic counterexamples on the linked V2.5 source, not a measured failure rate or a finding about your project. The first affected version is unknown. This is not a release announcement or a promise of compatibility with every old backup.

## 先保留原件 / Keep the originals

1. 在原版本第 3 步「项目会话」中选「保存项目」。检查下载完成，按项目、日期和轮次分别存放完整项目 JSON、原检索文件、A/B 决定包及上次导出。旧文件只读保留。 / In Step 3 of the original build, use **Project Session → Save Project**. Check the download. Retain read-only originals of the project JSON, database exports, reviewer returns and prior outputs by project, date and round.
2. 用**新的浏览器配置**试恢复副本：「查看恢复选项」→「选择完整项目 JSON」。如果拿到的是 ZIP，先在可信位置解压并选择其中的完整项目 JSON；不要选项目清单或快照清单。 / In a **fresh browser profile**, use **Show recovery options → Choose full-project JSON** on a copy. For an archive, extract it in a trusted location first. Choose the project JSON, not a project or snapshot manifest.
3. 恢复后核对项目 ID、模式、角色、来源条数、待审数、当前决定与理由、历史裁决、人工评价及研究映射。刷新后再查一次。发现异常时不要覆盖旧包、合并新决定或提交结果。 / After restore and again after reload, compare project ID, mode, role, source totals, pending items, decisions and reasons, adjudication history, manual appraisals and study links. On any discrepancy, do not overwrite, merge or report.
4. 若需回退，在独立配置中用**原版本和原备份**恢复到原检查点。先另存候选版新增工作，逐条核对后再决定如何转录。不要假定旧版本能读新包。浏览器快照和 autosave 不是跨设备备份。 / To roll back, use the **original build and original backup** in a separate profile. Preserve new work separately and reconcile it before carrying it over. Do not assume older builds can read newer packages. Local snapshots and autosave are not portable backups.

## 旧项目要查哪里 / What to recheck

| 对象 / Area | 核查动作 / Check |
|---|---|
| 原文 / Text | 从源文件抽查 `P < 0.05` 与 `P > 0.10` 同时出现的摘要、符号和换行。已丢失的字句只能从原件核实，不猜补。 / Compare statistical signs, line breaks and excerpts with source files. Never reconstruct missing text by guessing. |
| 设计与评价 / Appraisal | 复核“非随机”和随机抽样等标签。保留已有人工判断；来源不明的 `high` 先查证，不能自动当作已评或改成低。 / Check non-randomized designs and random sampling. Preserve manual judgements. Verify unexplained `high` values rather than accepting or downgrading them automatically. |
| 导出 / Exports | 逐行核对后几条记录独有的结局、效应量、零值和来源。`system_rule` 不能替代人工判断。 / Check outcomes and estimates populated only in later rows, zeros and provenance. `system_rule` is not human confirmation. |
| 决定 / Decisions | 查空白是否被当作纳入、是否仅一人提交、旧裁决是否仍对应两份当前决定。无证据的纳入须重新人工确认。 / Recheck blanks, one-sided reviews and whether rulings match both current decisions. Reconfirm unsupported inclusions manually. |
| 计数 / Counts | 从各来源起，对账缺年份、疑似重复、未获取全文与全文排除。按报告映射核实研究数。更新型综述另行核对上轮与本轮，不假定自动分开。 / Trace missing years, candidates, non-retrieval and exclusions from source totals. Verify study links. In an updated review reconcile earlier and new results separately. |
| 书目身份 / Identity | 复查同 DOI 但题名、年份矛盾的条目，分开核对 PMID 和 DOI。不要把方案、主报告和随访报告直接删作重复。 / Check conflicting metadata under one DOI and verify PMID separately. Do not discard protocols, main results or follow-ups as duplicates on that basis. |

## 候选导出核对 / Candidate export checks

以下是核对目标，不是线上功能清单。以实际下载内容为准。These are checks for the candidate, not claims about the live site.

- `PRISMA-DRAFT-YYYY-MM-DD.zip`：进度。若复核仍未完成，检查没有把未决项作为正式纳入；若仅研究映射未完成，报告数可核，研究数仍待确认。 / Progress only. Pending decisions must not count as final inclusions. With incomplete linkage, report totals may be available but the study count is unconfirmed.
- `PRISMA-Export-YYYY-MM-DD.zip`：核对 **同一包内** 的 `export_snapshot_manifest.json`、实际文件字节数和 SHA-256；单独再次下载的清单可能来自另一次快照。包名不能证明研究结论正确。 / Match byte lengths and SHA-256 against the manifest **inside that same archive**. A separately generated manifest may reflect a different snapshot. A filename is not scientific validation.
- `PRISMA-Project.json`：恢复用的敏感文件。CSV 的公开列和 `public_*` 扩展列不是所有输入字段；防公式处理可能在文本前加单引号。RIS/BibTeX 只核对可表达字段。保留原始题录文件。 / The project JSON is sensitive recovery material. CSV public columns and `public_*` extensions do not represent every input field. Formula-like text may carry a protective apostrophe. Check RIS/BibTeX only for supported fields. Keep original source files.

遇到差异，在[问题区](https://github.com/quzhiii/-PRISMA-/issues)只提供版本、浏览器、重现步骤和最小合成例。不要粘贴真实摘要、项目备份、未脱敏截图或控制台日志。 / If reporting a discrepancy, provide the build, browser, steps and a minimal synthetic example only. Do not post real abstracts, backups, unredacted screenshots or console logs.
