import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');
const requireFromRepo = createRequire(import.meta.url);
const AuditEngine = requireFromRepo(path.join(repoRoot, 'literature-screening-v2.2/audit-engine.js'));

test('builds project manifest and PRISMA counts export objects', () => {
  const manifest = AuditEngine.buildProjectManifestExport({
    projectId: 'project-1',
    projectName: '中文系统综述',
    aiMode: 'off',
  });
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'dedup_auto_removed', recordId: 'record-2' }),
  ];
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'title_abstract',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'full_text',
      decision: 'include',
    }),
  ];

  const countsExport = AuditEngine.buildPrismaCountsJson(decisions, events);

  assert.equal(manifest.project_id, 'project-1');
  assert.equal(manifest.project_name, '中文系统综述');
  assert.equal(manifest.ai_mode, 'off');
  assert.equal(countsExport.schemaVersion, AuditEngine.AUDIT_SCHEMA_VERSION);
  assert.equal(countsExport.source, 'screening_decisions_and_audit_events');
  assert.equal(countsExport.counts.recordsImported, 1);
  assert.equal(countsExport.counts.duplicatesRemoved, 1);
  assert.equal(countsExport.counts.reportsIncluded, 1);
  assert.equal(countsExport.counts.studiesIncluded, null, 'study mapping is unconfirmed');
});

test('builds AI usage registry and PRISMA-trAIce report exports', () => {
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-1',
    projectName: 'AI transparency review',
    aiMode: 'assistive',
    aiUsageRegistry: [{
      usageId: 'default-ai-mode',
      projectId: 'project-1',
      aiMode: 'assistive',
      providerType: 'local',
      providerName: 'local_mock_provider',
      modelName: 'mock-screening-assistant',
      allowedStages: ['title_abstract'],
      dataBoundary: 'local_only',
      userAcknowledged: true,
      metadata: {
        providerConfig: {
          apiKeyPresent: false,
          requestPolicy: 'disabled',
          realProviderConnected: false,
          endpointOrigin: 'https://api.example.test',
          apiKeyStorage: 'not_configured',
        },
      },
    }],
  });
  const registryExport = AuditEngine.buildAiUsageRegistryExport(manifest);
  const suggestionsJsonl = AuditEngine.serializeAiSuggestionEventsJsonl([
    AuditEngine.createAiSuggestionEvent({
      projectId: 'project-1',
      recordId: 'record-1',
      stage: 'title_abstract',
      mode: 'suggest_only',
      modelName: 'mock-screening-assistant',
      promptHash: 'prompt-hash',
      inputHash: 'input-hash',
      inputSummary: 'short summary',
      suggestedDecision: 'include',
      rationale: 'Mock suggestion',
      confidence: 0.7,
      humanAction: 'pending',
    }),
  ]);
  const report = AuditEngine.buildPrismaTraiceReportMarkdown(manifest, [
    AuditEngine.createAiSuggestionEvent({
      projectId: 'project-1',
      recordId: 'record-1',
      stage: 'title_abstract',
      mode: 'suggest_only',
      modelName: 'mock-screening-assistant',
      promptHash: 'prompt-hash',
      inputHash: 'input-hash',
      inputSummary: 'short summary',
      suggestedDecision: 'include',
      rationale: 'Mock suggestion',
      confidence: 0.7,
      humanAction: 'accepted',
      linkedDecisionId: 'decision-1',
    }),
    AuditEngine.createAiSuggestionEvent({
      projectId: 'project-1',
      recordId: 'record-2',
      stage: 'title_abstract',
      mode: 'suggest_only',
      modelName: 'mock-screening-assistant',
      promptHash: 'prompt-hash-2',
      inputHash: 'input-hash-2',
      inputSummary: 'second summary',
      suggestedDecision: 'exclude',
      rationale: 'Mock exclusion suggestion',
      confidence: 0.5,
      humanAction: 'rejected',
    }),
  ]);

  assert.equal(registryExport.aiMode, 'assistive');
  assert.equal(registryExport.registry.length, 1);
  assert.equal(registryExport.registry[0].provider_type, 'local');
  assert.equal(registryExport.registry[0].metadata.providerConfig.requestPolicy, 'disabled');
  assert.equal(JSON.parse(suggestionsJsonl.trim()).suggested_decision, 'include');
  assert.match(report, /AI Usage Registry/);
  assert.match(report, /AI Provider Boundary/);
  assert.match(report, /Request policy/);
  assert.match(report, /Real provider connected/);
  assert.match(report, /Endpoint origin/);
  assert.match(report, /\| assistive \| local \| local_mock_provider \| mock-screening-assistant \| disabled \| no \| local_only \| https:\/\/api\.example\.test \| no \| not_configured \|/);
  assert.match(report, /Exported AI Audit Files/);
  assert.match(report, /ai_usage_registry\.json/);
  assert.match(report, /ai_suggestions\.jsonl/);
  assert.match(report, /PRISMA_TRAICE_REPORT\.md/);
  assert.match(report, /AI Suggestion Review Trace Fields/);
  assert.match(report, /`reviewed_at`/);
  assert.match(report, /`human_edited_decision`/);
  assert.match(report, /`human_edited_exclusion_reason`/);
  assert.match(report, /`linked_decision_id`/);
  assert.match(report, /`prisma_count_boundary`/);
  assert.match(report, /AI Suggestion Summary/);
  assert.match(report, /Total suggestions: 2/);
  assert.match(report, /Reviewed suggestions: 2/);
  assert.match(report, /Pending suggestions: 0/);
  assert.match(report, /Linked human decisions: 1/);
  assert.match(report, /Reviewed suggestions without linked human decision: 1/);
  assert.match(report, /Advisory-only reviewed suggestions: 1/);
  assert.match(report, /Accepted or edited suggestions without linked human decision: 0/);
  assert.match(report, /\| accepted \| 1 \|/);
  assert.match(report, /\| rejected \| 1 \|/);
  assert.match(report, /\| include \| 1 \|/);
  assert.match(report, /\| exclude \| 1 \|/);
  assert.match(report, /human confirmation/i);
  assert.match(report, /rejected or ignored suggestions only update the AI suggestion log/i);
  assert.match(report, /screening_decisions\.csv` remains the final human decision ledger/i);

  const zhReport = AuditEngine.buildPrismaTraiceReportMarkdown(manifest, [], { language: 'zh' });
  assert.match(zhReport, /PRISMA-trAIce 透明报告/);
  assert.match(zhReport, /AI 使用登记/);
  assert.match(zhReport, /AI 服务边界/);
  assert.match(zhReport, /AI 建议处理摘要/);
  assert.match(zhReport, /辅助记录/);
  assert.match(zhReport, /本地示例服务/);
  assert.match(zhReport, /AI 建议不会/);
});

test('builds methods appendix review evidence markdown with dual-review and source-reliability summary', () => {
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-1',
    projectName: 'Defense Ready Review',
    aiMode: 'assistive',
    appVersion: 'v2.5',
  });
  const events = [
    AuditEngine.createAuditEvent({
      eventType: 'record_imported',
      recordId: 'record-1',
      sourceFile: 'cnki.enw',
      sourceDatabase: 'CNKI',
    }),
    AuditEngine.createAuditEvent({
      eventType: 'source_quality_warning',
      after: {
        warningRecordCount: 3,
        abstractTruncationCount: 1,
        abstractNoiseCount: 1,
        sourceMappingIncompleteCount: 1,
      },
    }),
  ];
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'title_abstract',
      decision: 'include',
      reviewerId: 'reviewer_A',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'full_text',
      decision: 'include',
      reviewerId: 'reviewer_A',
      qualityAppraisalStatus: 'complete',
      finalExportStatus: 'included',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-2',
      stage: 'full_text',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
      reviewerId: 'reviewer_B',
      qualityAppraisalStatus: 'in_progress',
      finalExportStatus: 'excluded',
    }),
  ];

  assert.equal(typeof AuditEngine.buildDefenseReadyAuditPackMarkdown, 'function');

  const pack = AuditEngine.buildDefenseReadyAuditPackMarkdown(
    manifest,
    events,
    decisions,
    {
      dualReviewSummary: {
        agreementMetrics: {
          pairedDecisionCount: 4,
          percentAgreement: 0.75,
          cohensKappa: 0.5,
        },
        exportGate: {
          hasUnresolvedConflicts: true,
          unresolvedConflictCount: 1,
          unresolvedScreeningConflictCount: 1,
          unresolvedQualityConflictCount: 0,
          status: 'blocked_pending_resolution',
        },
      },
      sourceReliabilitySummary: {
        totalRecords: 12,
        warningRecordCount: 3,
        abstractTruncationCount: 1,
        abstractNoiseCount: 1,
        sourceMappingIncompleteCount: 1,
      },
      qualitySummary: {
        totalAssessments: 2,
        completedAssessments: 1,
        inProgressAssessments: 1,
        evidenceTableReadyCount: 1,
        gradeSummaryReadyCount: 1,
      },
      aiSuggestionEvents: [
        AuditEngine.createAiSuggestionEvent({
          projectId: 'project-1',
          recordId: 'record-1',
          stage: 'title_abstract',
          mode: 'suggest_only',
          suggestedDecision: 'include',
          humanAction: 'accepted',
          linkedDecisionId: 'decision-1',
        }),
      ],
    }
  );

  assert.match(pack, /^# Methods Appendix \/ Review Evidence Package/m);
  assert.match(pack, /local-first evidence export/i);
  assert.match(pack, /reviewer response, thesis defense, or methods appendix/i);
  assert.match(pack, /## PRISMA Counts/);
  assert.match(pack, /## Dual-review Resolution Summary/);
  assert.match(pack, /Unresolved conflicts: 1/);
  assert.match(pack, /Percent agreement: 75%/);
  assert.match(pack, /## Quality Appraisal And Evidence Exports/);
  assert.match(pack, /Quality assessments: 2/);
  assert.match(pack, /## Chinese-source Reliability Summary/);
  assert.match(pack, /3 records carry source-quality warnings/);
  assert.match(pack, /These warnings do not automatically change screening decisions/);
  assert.match(pack, /## AI Boundary Summary/);
  assert.match(pack, /Human reviewers remain the final decision authority/);
  assert.match(pack, /## Appendix-ready Notes/);
});

test('review evidence package lists richer reliability summary by source database and warning type', () => {
  const pack = AuditEngine.buildDefenseReadyAuditPackMarkdown(
    AuditEngine.createProjectManifest({
      projectId: 'project-cn-1',
      projectName: 'Chinese Source Reliability Pack',
      aiMode: 'off',
      appVersion: 'v2.5',
    }),
    [
      AuditEngine.createAuditEvent({ eventType: 'record_imported', sourceDatabase: 'CNKI' }),
    ],
    [],
    {
      sourceReliabilitySummary: {
        totalRecords: 8,
        warningRecordCount: 4,
        abstractTruncationCount: 2,
        abstractNoiseCount: 1,
        sourceMappingIncompleteCount: 1,
        bySourceDatabase: {
          CNKI: 2,
          Wanfang: 1,
          VIP: 1,
        },
        byWarningType: {
          abstract_truncation_suspected: 2,
          abstract_noise_detected: 1,
          source_mapping_incomplete: 1,
        },
      },
    }
  );

  assert.match(pack, /Warnings by source database/i);
  assert.match(pack, /CNKI: 2/);
  assert.match(pack, /Wanfang: 1/);
  assert.match(pack, /VIP: 1/);
  assert.match(pack, /Warnings by warning type/i);
  assert.match(pack, /abstract_truncation_suspected: 2/);
  assert.match(pack, /abstract_noise_detected: 1/);
  assert.match(pack, /source_mapping_incomplete: 1/);
  assert.match(pack, /import-quality signals, not final screening decisions/i);
});

test('builds review evidence package markdown in zh when language is zh', () => {
  const pack = AuditEngine.buildDefenseReadyAuditPackMarkdown(
    AuditEngine.createProjectManifest({
      projectId: 'project-zh-1',
      projectName: '中文答辩包',
      aiMode: 'off',
      appVersion: 'v2.5',
    }),
    [],
    [],
    {
      language: 'zh',
      sourceReliabilitySummary: {
        warningRecordCount: 1,
        abstractTruncationCount: 1,
        abstractNoiseCount: 0,
        sourceMappingIncompleteCount: 0,
      },
    }
  );

  assert.match(pack, /^# 方法附录 \/ 复核证据包/m);
  assert.match(pack, /## 中文源可靠性摘要/);
  assert.match(pack, /这些提示不会自动改变筛选决定/);
  assert.match(pack, /人工复核者保留最终决定权/);
});

test('serializes audit package artifacts with stable escaping', () => {
  const events = [
    AuditEngine.createAuditEvent({
      eventId: 'event-1',
      eventType: 'record_imported',
      recordId: 'record-1',
      after: { title: '针灸, RCT' },
    }),
  ];
  const decisions = [
    AuditEngine.createScreeningDecision({
      decisionId: 'decision-1',
      recordId: 'record-1',
      stage: 'full_text',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
      notes: '中文备注, "quote"',
    }),
  ];

  const jsonl = AuditEngine.serializeEventsJsonl(events);
  const decisionCsv = AuditEngine.serializeScreeningDecisionsCsv(decisions);
  const reasonsCsv = AuditEngine.serializeExclusionReasonsCsv(decisions);
  const summary = AuditEngine.buildAuditSummaryMarkdown(
    AuditEngine.buildProjectManifestExport({ projectId: 'project-1', projectName: 'Audit Export' }),
    events,
    decisions
  );

  assert.equal(jsonl.trim().split('\n').length, 1);
  assert.equal(JSON.parse(jsonl).new_value.title, '针灸, RCT');
  assert.match(decisionCsv, /screening_stage,human_decision,exclusion_reason/);
  assert.match(reasonsCsv, /wrong_population,1/);
  assert.match(summary, /Schema version: audit\.v1/);
  assert.match(summary, /record_imported/);
  assert.match(summary, /fullTextExcluded/);
  assert.match(summary, /Unresolved Risks And Notes/);

  const zhSummary = AuditEngine.buildAuditSummaryMarkdown(
    AuditEngine.buildProjectManifestExport({ projectId: 'project-1', projectName: 'Audit Export' }),
    events,
    decisions,
    { language: 'zh' }
  );
  assert.match(zhSummary, /审计摘要/);
  assert.match(zhSummary, /事件摘要/);
  assert.match(zhSummary, /PRISMA 计数/);
  assert.match(zhSummary, /最终纳入研究数/);
  assert.match(zhSummary, /AI 建议不会/);
});

test('builds and verifies an M5 export snapshot manifest with artifact hashes', () => {
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-1',
    projectName: 'Export Snapshot Review',
    appVersion: 'v2.5',
  });
  const artifacts = [
    {
      role: 'audit_manifest',
      filename: 'project_manifest.json',
      mediaType: 'application/json;charset=utf-8',
      content: JSON.stringify(AuditEngine.buildProjectManifestExport(manifest), null, 2),
    },
    {
      role: 'audit_screening_decisions',
      filename: 'screening_decisions.csv',
      mediaType: 'text/csv;charset=utf-8',
      content: AuditEngine.serializeScreeningDecisionsCsv([
        AuditEngine.createScreeningDecision({
          decisionId: 'decision-1',
          projectId: 'project-1',
          recordId: 'record-1',
          stage: 'full_text',
          reviewerId: 'reviewer_A',
          decision: 'include',
        }),
      ]),
    },
  ];

  const snapshot = AuditEngine.buildExportSnapshotManifestJson(manifest, artifacts, {
    generatedAt: '2026-07-15T00:00:00.000Z',
  });
  const diagnosis = AuditEngine.diagnoseExportSnapshotManifest(snapshot, artifacts);

  assert.equal(snapshot.schemaVersion, 'export_snapshot.v1.local');
  assert.equal(snapshot.contractVersion, 'm5.v1');
  assert.equal(snapshot.producer, 'PRISMA Workbench');
  assert.equal(snapshot.producerVersion, '2.5-dual-review-release');
  assert.equal(snapshot.integrity.algorithm, 'SHA-256');
  assert.match(snapshot.snapshotId, /^export-[0-9a-f]{64}$/);
  assert.match(snapshot.integrity.artifactsHash, /^sha256:[0-9a-f]{64}$/);
  assert.match(snapshot.integrity.manifestHash, /^sha256:[0-9a-f]{64}$/);
  assert.equal(snapshot.artifactCount, 2);
  assert.deepEqual(snapshot.artifacts.map((artifact) => artifact.filename), [
    'project_manifest.json',
    'screening_decisions.csv',
  ]);
  assert.ok(snapshot.artifacts.every((artifact) => artifact.hash_algorithm === 'SHA-256'));
  assert.ok(snapshot.artifacts.every((artifact) => /^sha256:[0-9a-f]{64}$/.test(artifact.sha256)));
  assert.deepEqual(diagnosis.errors, []);
  assert.equal(diagnosis.ok, true);

  const tampered = {
    ...snapshot,
    artifacts: snapshot.artifacts.map((artifact) => artifact.filename === 'screening_decisions.csv'
      ? { ...artifact, size_bytes: artifact.size_bytes + 1 }
      : artifact),
  };
  assert.ok(AuditEngine.diagnoseExportSnapshotManifest(tampered, artifacts).errors.some((error) => error.code === 'artifact_integrity_mismatch'));
});

test('serializes AI suggestion review trace fields in JSONL exports', () => {
  const acceptedJsonl = AuditEngine.serializeAiSuggestionEventsJsonl([
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-accepted',
      projectId: 'project-1',
      recordId: 'record-1',
      suggestedDecision: 'include',
      humanAction: 'accepted',
      linkedDecisionId: 'decision-1',
      metadata: {
        reviewedAt: '2026-05-07T10:00:00.000Z',
        reviewNote: 'Human accepted AI suggestion and created a linked ScreeningDecision.',
      },
    }),
  ]);
  const editedJsonl = AuditEngine.serializeAiSuggestionEventsJsonl([
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-edited',
      projectId: 'project-1',
      recordId: 'record-2',
      suggestedDecision: 'include',
      humanAction: 'edited',
      linkedDecisionId: 'decision-2',
      metadata: {
        reviewedAt: '2026-05-07T10:01:00.000Z',
        humanEditedDecision: 'exclude',
        humanEditedExclusionReason: 'wrong_population',
        humanEditedOriginalExclusionReason: '\u4eba\u7fa4\u4e0d\u7b26',
        reviewNote: 'Human rewrote AI suggestion and created a linked ScreeningDecision.',
      },
    }),
  ]);
  const rejectedJsonl = AuditEngine.serializeAiSuggestionEventsJsonl([
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-rejected',
      projectId: 'project-1',
      recordId: 'record-3',
      suggestedDecision: 'uncertain',
      humanAction: 'rejected',
      metadata: {
        reviewedAt: '2026-05-07T10:02:00.000Z',
        reviewNote: 'Human rejected AI suggestion; no ScreeningDecision was created from this suggestion.',
      },
    }),
  ]);

  const accepted = JSON.parse(acceptedJsonl);
  const edited = JSON.parse(editedJsonl);
  const rejected = JSON.parse(rejectedJsonl);

  assert.equal(accepted.reviewed_at, '2026-05-07T10:00:00.000Z');
  assert.equal(accepted.review_note, 'Human accepted AI suggestion and created a linked ScreeningDecision.');
  assert.equal(accepted.prisma_count_boundary, 'linked_human_screening_decision_required_for_counts');
  assert.equal(edited.human_edited_decision, 'exclude');
  assert.equal(edited.human_edited_exclusion_reason, 'wrong_population');
  assert.equal(edited.human_edited_original_exclusion_reason, '\u4eba\u7fa4\u4e0d\u7b26');
  assert.equal(edited.prisma_count_boundary, 'linked_human_screening_decision_required_for_counts');
  assert.equal(rejected.linked_decision_id, null);
  assert.equal(rejected.prisma_count_boundary, 'advisory_log_only_not_counted_directly');
});

test('v2.2 app exposes all audit export download types', async () => {
  const source = await fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8');
  const expectedTypes = [
    'audit_manifest',
    'audit_events',
    'audit_screening_decisions',
    'audit_exclusion_reasons',
    'audit_prisma_counts',
    'audit_summary',
    'ai_usage_registry',
    'ai_suggestions',
    'prisma_traice_report',
    'export_snapshot_manifest',
    'defense_audit_pack',
  ];
  const expectedFiles = [
    'project_manifest.json',
    'events.jsonl',
    'screening_decisions.csv',
    'exclusion_reasons.csv',
    'prisma_counts.json',
    'audit_summary.md',
    'ai_usage_registry.json',
    'ai_suggestions.jsonl',
    'PRISMA_TRAICE_REPORT.md',
    'export_snapshot_manifest.json',
    'DEFENSE_AUDIT_PACK.md',
  ];

  expectedTypes.forEach((type) => assert.match(source, new RegExp(`'${type}'`)));
  expectedFiles.forEach((filename) => assert.match(source, new RegExp(filename.replace('.', '\\.'))));
  assert.match(source, /buildAuditExportContent/);
  assert.match(source, /buildPrismaCountsJson/);
  assert.match(source, /buildAuditSummaryMarkdown\(manifest, auditEvents, screeningDecisions, \{[\s\S]*aiSuggestionEvents,/);
  assert.match(source, /case 'defense_audit_pack':/);
  assert.match(source, /buildDefenseReadyAuditPackMarkdown\(/);
  assert.match(source, /buildExportSnapshotManifestContent/);
  assert.match(source, /buildExportSnapshotManifestJson/);
  assert.match(source, /EXPORT_SNAPSHOT_ARTIFACT_TYPES/);
});

test('v2.2 app summarizes reliability warnings with source and warning-type rollups for defense pack', async () => {
  const source = await fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8');

  assert.match(source, /bySourceDatabase/);
  assert.match(source, /byWarningType/);
  assert.match(source, /source_database|_source/);
  assert.match(source, /abstract_truncation_suspected/);
  assert.match(source, /abstract_noise_detected/);
  assert.match(source, /source_mapping_incomplete/);
});

test('v2.2 app derives defense pack evidence and grade readiness from actual export builders', async () => {
  const source = await fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8');

  assert.match(source, /function countDelimitedDataRows\(content\)/);
  assert.match(source, /evidenceTableReadyCount:\s*countDelimitedDataRows\(buildEvidenceTableExportContent\(\)\)/);
  assert.match(source, /gradeSummaryReadyCount:\s*countDelimitedDataRows\(buildGradeSummaryExportContent\(\)\)/);
  assert.doesNotMatch(source, /evidenceTableReadyCount: Number\(qualitySummaryBase\?\.completedAssessments \|\| 0\)/);
  assert.doesNotMatch(source, /gradeSummaryReadyCount: Number\(qualitySummaryBase\?\.completedAssessments \|\| 0\)/);
});

test('v2.2 app exposes V2.4 quality deliverables outside the frozen V2.3 audit trio', async () => {
  const source = await fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8');

  assert.match(source, /'quality_appraisal'/);
  assert.match(source, /quality_appraisal\.csv/);
  assert.match(source, /buildQualityAppraisalExportContent/);
  assert.match(source, /quality_export_generated/);
  assert.match(source, /'evidence_table'/);
  assert.match(source, /evidence_table\.csv/);
  assert.match(source, /buildEvidenceTableExportContent/);
  assert.match(source, /evidence_table_export_generated/);
  assert.match(source, /'grade_summary'/);
  assert.match(source, /grade_summary\.csv/);
  assert.match(source, /buildGradeSummaryExportContent/);
  assert.match(source, /grade_summary_export_generated/);
  assert.match(source, /'dual_review_conflicts'/);
  assert.match(source, /dual_review_conflicts\.csv/);
  assert.match(source, /serializeDualReviewConflictsCsv/);
  assert.match(source, /'dual_review_agreement'/);
  assert.match(source, /dual_review_agreement\.json/);
  assert.match(source, /serializeDualReviewAgreementJson/);
  assert.match(source, /dual_review_export_generated/);
  assert.match(source, /createResolverQualityAssessment/);
  assert.match(source, /createQualityConflictResolvedAuditEvent/);
  assert.match(source, /V25_FINAL_CONFLICT_GATED_EXPORT_TYPES/);
  assert.match(source, /V25_CONFLICT_EVIDENCE_EXPORT_TYPES/);
  assert.match(source, /export_conflict_blocked/);
  assert.match(source, /export_conflict_warning/);
  const auditExportTypesBlock = source.match(/const AUDIT_EXPORT_TYPES = Object\.freeze\(\[([\s\S]*?)\]\);/);
  assert.ok(auditExportTypesBlock);
  assert.doesNotMatch(auditExportTypesBlock[1], /'quality_appraisal'/);
  assert.doesNotMatch(auditExportTypesBlock[1], /'evidence_table'/);
  assert.doesNotMatch(auditExportTypesBlock[1], /'grade_summary'/);
  assert.doesNotMatch(auditExportTypesBlock[1], /'dual_review_conflicts'/);
  assert.doesNotMatch(auditExportTypesBlock[1], /'dual_review_agreement'/);
});

test('v2.5 conflict gate blocks final exports while keeping evidence exports available', async () => {
  const source = await fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8');

  const finalGateBlock = source.match(/const V25_FINAL_CONFLICT_GATED_EXPORT_TYPES = Object\.freeze\(\[([\s\S]*?)\]\);/);
  const evidenceGateBlock = source.match(/const V25_CONFLICT_EVIDENCE_EXPORT_TYPES = Object\.freeze\(\[([\s\S]*?)\]\);/);
  assert.ok(finalGateBlock);
  assert.ok(evidenceGateBlock);

  [
    'included',
    'excluded',
    'svg-colorful',
    'report',
    'quality_appraisal',
    'evidence_table',
    'grade_summary',
    'audit_prisma_counts',
    'audit_summary',
  ].forEach((type) => assert.match(finalGateBlock[1], new RegExp(`'${type}'`)));

  [
    'audit_events',
    'audit_screening_decisions',
    'audit_exclusion_reasons',
    'defense_audit_pack',
    'export_snapshot_manifest',
    'dual_review_conflicts',
    'dual_review_agreement',
  ].forEach((type) => assert.match(evidenceGateBlock[1], new RegExp(`'${type}'`)));

  assert.doesNotMatch(evidenceGateBlock[1], /'included'/);
  assert.doesNotMatch(evidenceGateBlock[1], /'quality_appraisal'/);
  assert.match(source, /recordConflictGateAuditEvent\('export_conflict_blocked'/);
  assert.match(source, /return false;/);
  assert.match(source, /recordConflictGateAuditEvent\('export_conflict_warning'/);
  assert.match(source, /Final result exports are blocked while unresolved dual-review conflicts remain|V2\.5 已阻止最终结果导出/);
});

test('v2.2 workspace includes the audit package export buttons', async () => {
  const workspaceHtml = await fs.readFile(
    path.join(repoRoot, 'app/index.html'),
    'utf8'
  );

  assert.match(workspaceHtml, /Audit Package/);
  assert.match(workspaceHtml, /downloadFile\('audit_manifest'\)/);
  assert.match(workspaceHtml, /downloadFile\('audit_events'\)/);
  assert.match(workspaceHtml, /downloadFile\('audit_screening_decisions'\)/);
  assert.match(workspaceHtml, /downloadFile\('audit_exclusion_reasons'\)/);
  assert.match(workspaceHtml, /downloadFile\('audit_prisma_counts'\)/);
  assert.match(workspaceHtml, /downloadFile\('audit_summary'\)/);
  assert.match(workspaceHtml, /downloadFile\('defense_audit_pack'\)/);
  assert.match(workspaceHtml, /downloadFile\('export_snapshot_manifest'\)/);
  assert.match(workspaceHtml, /downloadFile\('ai_usage_registry'\)/);
  assert.match(workspaceHtml, /downloadFile\('ai_suggestions'\)/);
  assert.match(workspaceHtml, /downloadFile\('prisma_traice_report'\)/);
  assert.match(workspaceHtml, /Methods Appendix \/ Review Evidence Package/);
  assert.match(workspaceHtml, /export_snapshot_manifest\.json/);
  assert.match(workspaceHtml, /SHA-256/);
  assert.match(workspaceHtml, /downloadFile\('quality_appraisal'\)/);
  assert.match(workspaceHtml, /quality_appraisal\.csv/);
  assert.match(workspaceHtml, /downloadFile\('evidence_table'\)/);
  assert.match(workspaceHtml, /evidence_table\.csv/);
  assert.match(workspaceHtml, /downloadFile\('grade_summary'\)/);
  assert.match(workspaceHtml, /grade_summary\.csv/);
  assert.match(workspaceHtml, /downloadFile\('dual_review_conflicts'\)/);
  assert.match(workspaceHtml, /dual_review_conflicts\.csv/);
  assert.match(workspaceHtml, /downloadFile\('dual_review_agreement'\)/);
  assert.match(workspaceHtml, /dual_review_agreement\.json/);
  assert.match(workspaceHtml, /dual-review-engine\.js/);
  assert.match(workspaceHtml, /class="surface-panel workspace-side-panel secondary-info-zone export-files-panel"/);
  assert.match(workspaceHtml, /class="info-box ai-readiness-box ai-transparency-panel"/);
  assert.match(workspaceHtml, /class="button-group audit-package-downloads"/);
  assert.doesNotMatch(workspaceHtml, /V2\.4(?:-beta)?/);
  assert.doesNotMatch(workspaceHtml, /V2\.6/);
  assert.match(workspaceHtml, /Conservative AI \/ PRISMA-trAIce/);
  assert.match(workspaceHtml, /reviewed_at/);
  assert.match(workspaceHtml, /human edit fields/);
  assert.match(workspaceHtml, /prisma_count_boundary/);
  assert.match(workspaceHtml, /Generate Conservative AI Suggestions/);
  assert.match(workspaceHtml, /Generate Local Example AI Suggestions/);
  assert.match(workspaceHtml, /configuration evidence, not a final decision ledger/);
  assert.match(workspaceHtml, /rejected suggestions do not enter PRISMA counts/);
  assert.match(workspaceHtml, /final counts come from human ScreeningDecision records/);
  assert.match(workspaceHtml, /PRISMA Literature Screening v2\.5/);
  assert.match(workspaceHtml, /no real AI provider is connected by default/i);
  assert.match(workspaceHtml, /GRADE remains human-confirmed/i);
  assert.match(workspaceHtml, /final GRADE and downgrade reasons stay human-confirmed/i);
});

test('v2.2 app exposes RIS export options for included and excluded records', async () => {
  const [source, workspaceHtml] = await Promise.all([
    fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8'),
    fs.readFile(path.join(repoRoot, 'app/index.html'), 'utf8'),
  ]);

  assert.match(source, /function serializeRecordsToRis\(records, options = \{\}\)/);
  assert.match(source, /case 'included_ris':/);
  assert.match(source, /filename = 'included_studies\.ris'/);
  assert.match(source, /case 'excluded_ris':/);
  assert.match(source, /filename = 'excluded_studies\.ris'/);
  assert.match(source, /application\/x-research-info-systems/);
  assert.match(source, /if \(normalizedFormat === 'ris'\) return `\$\{normalizedKind\}_ris`;/);
  assert.match(source, /if \(normalizedFormat === 'bibtex'\) return `\$\{normalizedKind\}_bibtex`;/);
  assert.match(workspaceHtml, /id="included-export-format"/);
  assert.match(workspaceHtml, /id="excluded-export-format"/);
  assert.match(workspaceHtml, /RIS/);
});

test('v2.2 app exposes result-table export format selectors', async () => {
  const [source, workspaceHtml] = await Promise.all([
    fs.readFile(path.join(repoRoot, 'literature-screening-v2.2/app.js'), 'utf8'),
    fs.readFile(path.join(repoRoot, 'app/index.html'), 'utf8'),
  ]);

  assert.match(source, /function downloadResultTableExport\(kind\)/);
  assert.match(source, /function getResultTableExportType\(kind, format\)/);
  assert.match(source, /function serializeRecordsToBibtex\(records, options = \{\}\)/);
  assert.match(source, /case 'included_bibtex':/);
  assert.match(source, /filename = 'included_studies\.bib'/);
  assert.match(source, /case 'excluded_bibtex':/);
  assert.match(source, /filename = 'excluded_studies\.bib'/);
  assert.match(workspaceHtml, /id="included-export-format"/);
  assert.match(workspaceHtml, /id="excluded-export-format"/);
  assert.match(workspaceHtml, /<option value="csv" selected>CSV<\/option>/);
  assert.match(workspaceHtml, /<option value="ris">RIS<\/option>/);
  assert.match(workspaceHtml, /<option value="bibtex">BibTeX<\/option>/);
  assert.match(workspaceHtml, /onclick="downloadResultTableExport\('included'\)"/);
  assert.match(workspaceHtml, /onclick="downloadResultTableExport\('excluded'\)"/);
});

test('v2.2 release hardening smoke keeps dual-review and export-format paths visible', async () => {
  const workspaceHtml = await fs.readFile(
    path.join(repoRoot, 'app/index.html'),
    'utf8'
  );

  [
    'single-mode-btn',
    'dual-mode-btn',
    'dual-review-setup',
    'reviewer-a-btn',
    'reviewer-b-btn',
    'included-export-format',
    'excluded-export-format',
  ].forEach((id) => {
    assert.match(workspaceHtml, new RegExp(`id="${id}"`));
  });

  assert.match(workspaceHtml, /setReviewMode\('dual'\)/);
  assert.match(workspaceHtml, /switchReviewer\('A'\)/);
  assert.match(workspaceHtml, /switchReviewer\('B'\)/);
  assert.match(workspaceHtml, /downloadResultTableExport\('included'\)/);
  assert.match(workspaceHtml, /downloadResultTableExport\('excluded'\)/);
  assert.match(workspaceHtml, /CSV/);
  assert.match(workspaceHtml, /RIS/);
  assert.match(workspaceHtml, /BibTeX/);
});

test('audit package exports use the stable snake_case ledger schema', () => {
  const manifest = AuditEngine.buildProjectManifestExport({
    projectId: 'project-1',
    projectName: 'Schema Review',
    appVersion: 'v2.3',
    aiMode: 'off',
    timestamp: '2026-04-28T00:00:00.000Z',
  });
  const eventJsonl = AuditEngine.serializeEventsJsonl([
    AuditEngine.createAuditEvent({
      eventId: 'event-1',
      projectId: 'project-1',
      recordId: 'record-1',
      eventType: 'record_imported',
      stage: 'import',
      sourceFile: 'cnki.rdf',
      sourceDatabase: 'CNKI',
      payload: { raw_field_keys: ['题名', '摘要'] },
      before: { imported: false },
      after: { imported: true },
      timestamp: '2026-04-28T00:01:00.000Z',
    }),
  ]);
  const decisionCsv = AuditEngine.serializeScreeningDecisionsCsv([
    AuditEngine.createScreeningDecision({
      decisionId: 'decision-1',
      projectId: 'project-1',
      recordId: 'record-1',
      sourceFile: 'cnki.rdf',
      sourceDatabase: 'CNKI',
      stage: 'full_text',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
      reviewerId: 'reviewer-1',
      conflictStatus: 'none',
      qualityAppraisalStatus: 'queued',
      aiAssistanceUsed: false,
      finalExportStatus: 'excluded',
      updatedAt: '2026-04-28T00:02:00.000Z',
    }),
  ]);

  assert.deepEqual(Object.keys(manifest), [
    'project_id',
    'project_name',
    'created_at',
    'updated_at',
    'app_version',
    'audit_schema_version',
    'prisma_version',
    'ai_mode',
    'data_residency',
    'export_generated_at',
  ]);
  assert.equal(manifest.data_residency, 'local_browser');
  assert.equal(manifest.export_generated_at, '2026-04-28T00:00:00.000Z');

  const event = JSON.parse(eventJsonl.trim());
  assert.deepEqual(Object.keys(event), [
    'event_id',
    'project_id',
    'record_id',
    'event_type',
    'stage',
    'timestamp',
    'actor_id',
    'source_file',
    'source_database',
    'payload',
    'previous_value',
    'new_value',
    'audit_schema_version',
  ]);
  assert.equal(event.source_file, 'cnki.rdf');
  assert.equal(event.source_database, 'CNKI');
  assert.deepEqual(event.previous_value, { imported: false });
  assert.deepEqual(event.new_value, { imported: true });

  const header = decisionCsv.split('\n')[0];
  assert.equal(
    header,
    'decision_id,project_id,record_id,source_file,source_database,screening_stage,human_decision,exclusion_reason,reviewer_id,conflict_status,quality_appraisal_status,ai_assistance_used,ai_model,ai_prompt_hash,ai_output_summary,final_export_status,updated_at,decision_source,source_detail,source_id,recorded_decision,decision_status,revision,review_status,effective_decision_id,original_reason'
  );
  assert.match(decisionCsv, /decision-1,project-1,record-1,cnki\.rdf,CNKI,full_text,exclude,wrong_population,reviewer-1,none,queued,false,,,,excluded,2026-04-28T00:02:00\.000Z/);
});

test('M1 audit pack does not invent agreement or kappa without independent pairs', () => {
  const reviewSummary = { agreementMetrics: { pairCount: 0, percentAgreement: null, cohensKappa: null } };
  for (const [language, expected] of [['en', /Agreement: not calculated[\s\S]+kappa: not calculated/i],
    ['zh', /一致率：未计算[\s\S]+kappa：未计算/i]]) {
    const md = AuditEngine.buildDefenseReadyAuditPackMarkdown({}, [], [], { language, dualReviewSummary: reviewSummary });
    assert.match(md, expected);
  }
  const mdWithPairs = AuditEngine.buildDefenseReadyAuditPackMarkdown({}, [], [], {
    language: 'en', dualReviewSummary: {agreementMetrics:{pairCount:2,percentAgreement:0.5,cohensKappa:0}}
  });
  assert.match(mdWithPairs, /Agreement: 50%[\s\S]+kappa: 0(?:\r?\n|$)/i);
});
