# 双人全文复核交接 / Independent full-text review

**只交接本轮全文任务。** 题摘筛选和质量评价由谁做、是否独立，须分阶段另记。两个浏览器标签页可能共用站点存储；两人应使用不同设备或不同浏览器配置。角色按钮不等于账号或权限隔离。

**This handoff is for full-text review.** Document who screened titles/abstracts and who assessed quality separately. Two tabs can share site storage. Use separate browser profiles or devices. Role buttons do not provide authentication or access control.

## 中文

1. **负责人发任务。** 先冻结来源、规则、待审报告和排除理由，记录项目 ID、轮次及人数。第 3 步「保存项目」另存备份。第 4 步选「双人审核」，在录入全文判断前分别点「导出 Reviewer A Seed」「导出 Reviewer B Seed」。核对文件内容，只把对应的 `Collaboration Seed` 发给本人。另行提供获准查阅的全文或获取路径。
2. **A、B 各自接收。** 在各自的工作台用「接收双审任务包」（若有）或第 4 步「导入 Collaboration Seed」。先确认项目、轮次、本人角色与任务条数。没有入口、同 ID 项目已有进度或身份不符，先停下核对版本及备份；不要用「选择完整项目 JSON」导入 Seed，也不要用含他人意见的备份代替。
3. **独立判断并交回。** 阅读后明确纳入，或选择排除理由；仍在查找或不确定时保留待审，确认无法获取后才记「未获取全文」。核对自己的已审与待审条数，点「导出 reviewer decision bundle」。把本人的决定包交回负责人；无需等待对方完成，未完成的包须说明是进度。
4. **负责人合并。** 回到原项目，先备份，再用第 4 步「导入 reviewer decision bundle」逐份导入。核对项目 ID、来源版本、角色、记录数和复核时间。收到重复包、早于当前决定的包、跨项目包、校验失败或不兼容的旧包，停止合并，保留原件，请原审查人在匹配的项目版本重新导出。不要改 JSON 或按文件名猜新旧。
5. **裁决人处理分歧。** 只收到一份判断就找另一位补审。两人不一致时，对照全文、方案及双方理由，另记裁决和依据，保留原判断。任一方修改判断或理由后，重新核对当前配对；旧裁决只留历史。两位最终都排除时，旧的纳入裁决不能再计数。
6. **归档。** 对照两个最新决定包、分歧表、当前裁决、报告映射和统计，再另存项目。未结项请标进度。`dual_review_agreement.json` 反映配对意见，不能把裁决后的统一口径当成原始一致率。

## English

1. **Owner:** Freeze sources, rules, report queue and exclusion reasons. Record the project ID, round and assignments. Back up via **Save Project** in Step 3. In Step 4 choose **Dual Review**. Before recording any full-text decisions, export a separate **Reviewer A Seed** and **Reviewer B Seed**. Inspect each file and send it only to its assigned reviewer. Provide permitted access to the reports separately.
2. **Reviewers:** In your own profile use **Receive review seed** if available, or **Import Collaboration Seed** in Step 4. Verify project, round, role and queue size. If the control is missing, progress already exists for that ID or the assignment does not match, stop and check versions and backups. Do not load a Seed as full-project JSON or use a backup containing someone else's opinions.
3. **Work independently:** Explicitly include each eligible report or choose a reason for exclusion. Leave uncertain items or ongoing retrieval pending. Mark a report not retrieved only after retrieval attempts have ended. Check completed and remaining items, then **Export Reviewer Decision Bundle**. Return only your bundle to the owner. You need not wait for the other reviewer; label partial handoffs as progress.
4. **Owner:** Back up the original project again. Use **Import Reviewer Decision Bundle** in Step 4 for each return. Check project ID, source version, role, record count and decision times. Stop on duplicate, stale, wrong-project, invalid or incompatible files. Keep the originals and ask the reviewer to export again from the matching project version. Never edit JSON or infer freshness from filenames.
5. **Resolver:** Request a missing review before adjudicating. For disagreements, check the report, protocol and both reasons. Record the resolution and rationale separately. After either judgement or reason changes, review the current pair again. The old resolution belongs to the history. If both reviewers now exclude, a previous inclusion ruling must not count.
6. **Archive:** Compare the latest bundles, conflicts, current resolutions, report links and counts. Save a new project backup. Mark unfinished work as progress. Do not treat an adjudicated consensus as initial agreement in `dual_review_agreement.json`.

**隐私 / Privacy:** Seed 可能有题录、摘要及来源文件名；决定包可能有备注、标识和评价。只通过获准渠道交接。文件摘要可核对内容是否一致，不能验证发送者身份或加密数据。Seeds may include records, abstracts and filenames; bundles may include notes, identifiers and assessments. Use an approved channel. Hashes can help compare contents but do not authenticate the sender or encrypt the data.

[用合成数据练习 / Practice with synthetic records](../demo/README.md)
