import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');
const requireFromRepo = createRequire(import.meta.url);
const AuditEngine = requireFromRepo(path.join(repoRoot, 'literature-screening-v2.2/audit-engine.js'));

test('creates a project manifest with conservative defaults', () => {
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-1',
    projectName: 'Acupuncture review',
  });

  assert.equal(manifest.projectId, 'project-1');
  assert.equal(manifest.projectName, 'Acupuncture review');
  assert.equal(manifest.reviewType, 'systematic_review');
  assert.equal(manifest.prismaVersion, 'PRISMA_2020');
  assert.equal(manifest.aiMode, 'off');
  assert.equal(manifest.appVersion, 'v2.5');
  assert.deepEqual(manifest.aiUsageRegistry, []);
  assert.equal(manifest.schemaVersion, AuditEngine.AUDIT_SCHEMA_VERSION);
  assert.ok(manifest.createdAt);
  assert.ok(manifest.updatedAt);
});

test('creates AI usage registry entries and keeps them normalized in the project manifest', () => {
  const registry = AuditEngine.upsertAiUsageRegistry([], {
    usageId: 'default-ai-mode',
    projectId: 'project-1',
    aiMode: 'assistive',
    providerType: 'local',
    providerName: 'local_mock_provider',
    modelName: 'mock-screening-assistant',
    allowedStages: ['title_abstract'],
    dataBoundary: 'local_only',
    userAcknowledged: true,
  });
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-1',
    aiMode: 'assistive',
    aiUsageRegistry: registry,
  });

  assert.equal(manifest.aiUsageRegistry.length, 1);
  assert.equal(manifest.aiUsageRegistry[0].usageId, 'default-ai-mode');
  assert.equal(manifest.aiUsageRegistry[0].providerType, 'local');
  assert.equal(manifest.aiUsageRegistry[0].dataBoundary, 'local_only');
});

test('creates AI suggestion events without turning them into final screening decisions', () => {
  const suggestion = AuditEngine.createAiSuggestionEvent({
    projectId: 'project-1',
    recordId: 'record-1',
    stage: 'title_abstract',
    mode: 'suggest_only',
    modelName: 'mock-screening-assistant',
    promptHash: 'prompt-hash',
    inputHash: 'input-hash',
    inputSummary: 'Trial abstract summary',
    suggestedDecision: 'include',
    rationale: 'Looks relevant',
    confidence: 0.82,
  });

  assert.equal(suggestion.projectId, 'project-1');
  assert.equal(suggestion.suggestedDecision, 'include');
  assert.equal(suggestion.humanAction, 'pending');
  assert.equal(suggestion.linkedDecisionId, '');
});

test('summarizes AI suggestion review boundaries for PRISMA-trAIce reporting', () => {
  const summary = AuditEngine.summarizeAiSuggestions([
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-1',
      recordId: 'record-1',
      suggestedDecision: 'include',
      humanAction: 'pending',
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-2',
      recordId: 'record-2',
      suggestedDecision: 'exclude',
      humanAction: 'accepted',
      linkedDecisionId: 'decision-2',
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-3',
      recordId: 'record-3',
      suggestedDecision: 'include',
      humanAction: 'edited',
      linkedDecisionId: 'decision-3',
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'suggestion-4',
      recordId: 'record-4',
      suggestedDecision: 'uncertain',
      humanAction: 'rejected',
    }),
  ]);

  assert.equal(summary.totalSuggestions, 4);
  assert.equal(summary.pendingSuggestions, 1);
  assert.equal(summary.reviewedSuggestions, 3);
  assert.equal(summary.linkedHumanDecisionCount, 2);
  assert.equal(summary.unlinkedReviewedSuggestionCount, 1);
  assert.equal(summary.advisoryOnlyReviewedSuggestionCount, 1);
  assert.equal(summary.acceptedOrEditedWithoutLinkedDecisionCount, 0);
  assert.equal(summary.byHumanAction.accepted, 1);
  assert.equal(summary.byHumanAction.edited, 1);
  assert.equal(summary.byHumanAction.rejected, 1);
  assert.equal(summary.bySuggestedDecision.include, 2);
});

test('summarizes V2.6 advisory queue metadata without control-click usage claims', () => {
  const suggestions = [
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-1',
      recordId: 'record-1',
      stage: 'title_abstract',
      humanAction: 'pending',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'likely_relevant',
      },
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-2',
      recordId: 'record-2',
      stage: 'title_abstract',
      humanAction: 'rejected',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'needs_human_attention',
      },
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-3',
      recordId: 'record-3',
      stage: 'title_abstract',
      humanAction: 'edited',
      linkedDecisionId: 'decision-3',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'needs_human_exclusion_check',
      },
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-full-text-ignored',
      recordId: 'record-4',
      stage: 'full_text',
      humanAction: 'pending',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'likely_relevant',
      },
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-non-advisory-ignored',
      recordId: 'record-5',
      stage: 'title_abstract',
      humanAction: 'pending',
      metadata: {
        advisoryOnly: false,
        recommendedQueue: 'likely_relevant',
      },
    }),
  ];

  assert.equal(typeof AuditEngine.summarizeV26AdvisoryQueue, 'function');
  const summary = AuditEngine.summarizeV26AdvisoryQueue(suggestions);

  assert.equal(summary.totalSuggestions, 3);
  assert.equal(summary.pendingSuggestions, 1);
  assert.equal(summary.reviewedSuggestions, 2);
  assert.equal(summary.byRecommendedQueue.likely_relevant, 1);
  assert.equal(summary.byRecommendedQueue.needs_human_attention, 1);
  assert.equal(summary.byRecommendedQueue.needs_human_exclusion_check, 1);
});

test('PRISMA-trAIce and audit summaries describe advisory queue controls conservatively', () => {
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-queue-summary',
    projectName: 'Queue summary review',
    aiMode: 'assistive',
  });
  const suggestions = [
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-1',
      recordId: 'record-1',
      stage: 'title_abstract',
      humanAction: 'pending',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'likely_relevant',
      },
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-2',
      recordId: 'record-2',
      stage: 'title_abstract',
      humanAction: 'rejected',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'needs_human_attention',
      },
    }),
    AuditEngine.createAiSuggestionEvent({
      suggestionId: 'queue-3',
      recordId: 'record-3',
      stage: 'title_abstract',
      humanAction: 'edited',
      linkedDecisionId: 'decision-3',
      metadata: {
        advisoryOnly: true,
        recommendedQueue: 'needs_human_exclusion_check',
      },
    }),
  ];

  const report = AuditEngine.buildPrismaTraiceReportMarkdown(manifest, suggestions);
  const auditSummary = AuditEngine.buildAuditSummaryMarkdown(manifest, [], [], { aiSuggestionEvents: suggestions });

  [report, auditSummary].forEach((markdown) => {
    assert.match(markdown, /Advisory Queue Controls Summary/);
    assert.doesNotMatch(markdown, /V2\.6 Advisory Queue Controls Summary/);
    assert.match(markdown, /Total advisory queue suggestions: 3/);
    assert.match(markdown, /Pending advisory queue suggestions: 1/);
    assert.match(markdown, /Reviewed advisory queue suggestions: 2/);
    assert.match(markdown, /\| likely_relevant \| 1 \|/);
    assert.match(markdown, /\| needs_human_attention \| 1 \|/);
    assert.match(markdown, /\| needs_human_exclusion_check \| 1 \|/);
    assert.match(markdown, /queue labels, queue summary, priority sorting, review-state filters, and empty-state clarity/);
    assert.match(markdown, /available controls and derived metadata summaries, not tracked control-click usage/);
    assert.doesNotMatch(markdown, /automatic AI screening/);
  });
});

test('creates audit events with normalized actor and source metadata', () => {
  const event = AuditEngine.createAuditEvent({
    projectId: 'project-1',
    eventType: 'record_imported',
    recordId: 'record-1',
    after: { title: 'Trial record' },
  });

  assert.equal(event.projectId, 'project-1');
  assert.equal(event.eventType, 'record_imported');
  assert.equal(event.recordId, 'record-1');
  assert.equal(event.actorId, 'system');
  assert.equal(event.actorRole, 'system');
  assert.equal(event.source, 'system');
  assert.equal(event.schemaVersion, AuditEngine.AUDIT_SCHEMA_VERSION);
  assert.ok(event.eventId);
  assert.ok(event.timestamp);
});

test('appends events immutably and filters a record audit trail', () => {
  const first = AuditEngine.createAuditEvent({
    eventId: 'event-1',
    timestamp: '2026-04-27T00:00:00.000Z',
    eventType: 'record_imported',
    recordId: 'record-1',
  });
  const second = AuditEngine.createAuditEvent({
    eventId: 'event-2',
    timestamp: '2026-04-27T00:01:00.000Z',
    eventType: 'rule_screen_decision',
    recordId: 'record-2',
  });
  const third = AuditEngine.createAuditEvent({
    eventId: 'event-3',
    timestamp: '2026-04-27T00:02:00.000Z',
    eventType: 'full_text_decision_finalized',
    recordId: 'record-1',
  });

  const initial = [first];
  const next = AuditEngine.appendAuditEvent(initial, second);
  const finalEvents = AuditEngine.appendAuditEvent(next, third);

  assert.equal(initial.length, 1);
  assert.equal(finalEvents.length, 3);
  assert.deepEqual(
    AuditEngine.getAuditTrail(finalEvents, 'record-1').map((event) => event.eventId),
    ['event-1', 'event-3']
  );
});

test('creates and updates screening decisions without losing original decision time', () => {
  const initial = AuditEngine.createScreeningDecision({
    recordId: 'record-1',
    stage: 'title_abstract',
    decision: 'exclude',
    exclusionReason: 'wrong_population',
    reviewerId: 'system_rule',
    source: 'rule',
    decidedAt: '2026-04-27T00:00:00.000Z',
  });
  const updated = AuditEngine.updateScreeningDecision(initial, {
    decision: 'include',
    exclusionReason: '',
    reviewerId: 'reviewer_1',
    source: 'human',
    updatedAt: '2026-04-27T00:10:00.000Z',
  });

  assert.equal(updated.recordId, 'record-1');
  assert.equal(updated.stage, 'title_abstract');
  assert.equal(updated.decision, 'include');
  assert.equal(updated.exclusionReason, '');
  assert.equal(updated.decidedAt, '2026-04-27T00:00:00.000Z');
  assert.equal(updated.updatedAt, '2026-04-27T00:10:00.000Z');
});

test('calculates PRISMA counts from durable decisions and dedup events', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'title_abstract',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-2',
      stage: 'title_abstract',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'full_text',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-3',
      stage: 'full_text',
      decision: 'exclude',
      exclusionReason: 'not_full_text_available',
    }),
  ];
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-2' }),
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-3' }),
    AuditEngine.createAuditEvent({ eventType: 'dedup_auto_removed', recordId: 'record-4' }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, events);

  assert.equal(counts.recordsImported, 3);
  assert.equal(counts.duplicatesRemoved, 1);
  assert.equal(counts.titleAbstractIncluded, 1);
  assert.equal(counts.titleAbstractExcluded, 1);
  assert.equal(counts.fullTextAssessed, 2);
  assert.equal(counts.fullTextExcluded, 1);
  assert.equal(counts.reportsIncluded, 1);
  assert.equal(counts.studiesIncluded, null, 'a report is not a confirmed study');
});

test('normalizes legacy audit event names to the design contract while preserving count compatibility', () => {
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'dedup_auto_removed', recordId: 'record-2' }),
    AuditEngine.createAuditEvent({ eventType: 'dedup_candidate_flagged', recordId: 'record-3' }),
    AuditEngine.createAuditEvent({ eventType: 'rule_screen_decision', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'full_text_decision_finalized', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'quality_queue_prepared', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'study_design_suggested', recordId: 'record-1' }),
  ];
  const jsonl = AuditEngine.serializeEventsJsonl(events);
  const exportedTypes = jsonl.trim().split('\n').map((line) => JSON.parse(line).event_type);

  assert.deepEqual(exportedTypes, [
    'record_imported',
    'hard_duplicate_removed',
    'candidate_duplicate_flagged',
    'rule_screening_decision',
    'manual_screening_decision',
    'quality_appraisal_started',
    'quality_appraisal_updated',
  ]);
  assert.equal(AuditEngine.calculatePrismaCountsFromDecisions([], events).duplicatesRemoved, 1);
  assert.equal(
    AuditEngine.calculatePrismaCountsFromDecisions([], [
      AuditEngine.createAuditEvent({ eventType: 'hard_duplicate_removed', recordId: 'record-2' }),
    ]).duplicatesRemoved,
    1
  );
});

test('serializes audit events as JSONL', () => {
  const events = [
    AuditEngine.createAuditEvent({
      eventId: 'event-1',
      timestamp: '2026-04-27T00:00:00.000Z',
      eventType: 'record_imported',
      recordId: 'record-1',
    }),
    AuditEngine.createAuditEvent({
      eventId: 'event-2',
      timestamp: '2026-04-27T00:01:00.000Z',
      eventType: 'rule_screen_decision',
      recordId: 'record-1',
    }),
  ];

  const jsonl = AuditEngine.serializeEventsJsonl(events);
  const lines = jsonl.trim().split('\n');

  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[0]).event_id, 'event-1');
  assert.equal(JSON.parse(lines[1]).event_type, 'rule_screening_decision');
});

test('serializes screening decisions and exclusion reasons as CSV', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'full_text',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
      notes: '中文备注, with comma',
    }),
  ];

  const decisionCsv = AuditEngine.serializeScreeningDecisionsCsv(decisions);
  const reasonCsv = AuditEngine.serializeExclusionReasonsCsv(decisions);

  assert.match(decisionCsv, /record_id,source_file,source_database,screening_stage,human_decision,exclusion_reason/);
  assert.match(decisionCsv, /record-1,,,full_text,exclude,wrong_population/);
  assert.match(reasonCsv, /wrong_population/);
  assert.match(reasonCsv, /1/);
});

test('builds an audit summary markdown report', () => {
  const manifest = AuditEngine.createProjectManifest({
    projectId: 'project-1',
    projectName: 'Audit test',
  });
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-1' }),
    AuditEngine.createAuditEvent({ eventType: 'export_generated', recordId: '' }),
  ];
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-1',
      stage: 'full_text',
      decision: 'include',
    }),
  ];

  const summary = AuditEngine.buildAuditSummaryMarkdown(manifest, events, decisions);

  assert.match(summary, /# Audit Summary/);
  assert.match(summary, /Audit test/);
  assert.match(summary, /record_imported/);
  assert.match(summary, /studiesIncluded/);
  assert.match(summary, /Unresolved Risks And Notes/);
});

test('builds a PRISMA-trAIce report with a No-AI statement by default', () => {
  const report = AuditEngine.buildPrismaTraiceReportMarkdown(
    AuditEngine.createProjectManifest({
      projectId: 'project-1',
      projectName: 'No AI review',
      aiMode: 'off',
    }),
    []
  );

  assert.match(report, /# PRISMA-trAIce Report/);
  assert.match(report, /No-AI Statement/);
  assert.match(report, /No AI provider was enabled/);
  assert.match(report, /AI Provider Boundary/);
  assert.match(report, /\| off \| none \| - \| - \| disabled \| no \| local_only \| - \| no \| not_configured \|/);
  assert.match(report, /Exported AI Audit Files/);
  assert.match(report, /ai_suggestions\.jsonl/);
  assert.match(report, /screening_decisions\.csv` remains the final human decision ledger/i);
});

test('v2.5 workspace loads audit engine before app.js', async () => {
  const workspaceHtml = await fs.readFile(
    path.join(repoRoot, 'app/index.html'),
    'utf8'
  );
  const auditIndex = workspaceHtml.indexOf('audit-engine.js?v=20260427-v22-audit');
  const appIndex = workspaceHtml.indexOf('app.js?v=');

  assert.ok(auditIndex > 0);
  assert.ok(appIndex > auditIndex);
  assert.match(workspaceHtml, /PRISMA Literature Screening v2\.5/);
});

test('v2.2 db worker declares audit stores and message handlers', async () => {
  const workerSource = await fs.readFile(
    path.join(repoRoot, 'literature-screening-v2.2/db-worker.js'),
    'utf8'
  );

  assert.match(workerSource, /PRISMA_LiteratureDB_v2\.2/);
  assert.match(workerSource, /PROJECT_MANIFEST_STORE = 'project_manifest'/);
  assert.match(workerSource, /AUDIT_EVENT_STORE = 'audit_events'/);
  assert.match(workerSource, /SCREENING_DECISION_STORE = 'screening_decisions'/);
  assert.match(workerSource, /case 'APPEND_AUDIT_EVENTS'/);
  assert.match(workerSource, /case 'GET_SCREENING_DECISIONS'/);
});

test('PRISMA count replay handles empty data gracefully', () => {
  const emptyCounts = AuditEngine.calculatePrismaCountsFromDecisions([], []);
  assert.equal(emptyCounts.recordsImported, 0);
  assert.equal(emptyCounts.duplicatesRemoved, 0);
  assert.equal(emptyCounts.titleAbstractIncluded, 0);
  assert.equal(emptyCounts.titleAbstractExcluded, 0);
  assert.equal(emptyCounts.titleAbstractUncertain, 0);
  assert.equal(emptyCounts.fullTextAssessed, 0);
  assert.equal(emptyCounts.fullTextIncluded, 0);
  assert.equal(emptyCounts.fullTextExcluded, 0);
  assert.equal(emptyCounts.studiesIncluded, 0);

  const nullCounts = AuditEngine.calculatePrismaCountsFromDecisions(null, null);
  assert.equal(nullCounts.recordsImported, 0);

  const undefinedCounts = AuditEngine.calculatePrismaCountsFromDecisions(undefined, undefined);
  assert.equal(undefinedCounts.studiesIncluded, 0);
});

test('PRISMA count replay deduplicates import events by recordId', () => {
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-A' }),
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-A' }),
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-A' }),
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: 'record-B' }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions([], events);
  assert.equal(counts.recordsImported, 2);
});

test('PRISMA count replay keeps latest decision per record-stage-reviewer triple', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-X',
      stage: 'title_abstract',
      reviewerId: 'reviewer-1',
      decision: 'include',
      decidedAt: '2026-01-01T10:00:00.000Z',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-X',
      stage: 'title_abstract',
      reviewerId: 'reviewer-1',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
      decidedAt: '2026-01-02T10:00:00.000Z',
    }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.titleAbstractExcluded, 1);
  assert.equal(counts.titleAbstractIncluded, 0);
});

test('PRISMA count replay excludes unresolved dual-review conflicts from final counts', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-Y',
      stage: 'title_abstract',
      reviewerId: 'reviewer-1',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-Y',
      stage: 'title_abstract',
      reviewerId: 'reviewer-2',
      decision: 'exclude',
      exclusionReason: 'wrong_outcome',
    }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.titleAbstractIncluded, 0);
  assert.equal(counts.titleAbstractExcluded, 0);
});

test('PRISMA count replay uses resolver decision for resolved dual-review conflicts', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-Y',
      stage: 'title_abstract',
      reviewerId: 'reviewer-1',
      decision: 'include',
      conflictStatus: 'pending',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-Y',
      stage: 'title_abstract',
      reviewerId: 'reviewer-2',
      decision: 'exclude',
      exclusionReason: 'wrong_outcome',
      conflictStatus: 'pending',
    }),
  ];
  const dual = requireFromRepo(path.join(repoRoot, 'literature-screening-v2.2/dual-review-engine.js'));
  decisions.push(dual.createResolverScreeningDecision({
    recordId: 'record-Y', stage: 'title_abstract', reviewerA: decisions[0], reviewerB: decisions[1],
  }, { decision: 'exclude', exclusionReason: 'wrong_outcome' }));

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.titleAbstractIncluded, 0);
  assert.equal(counts.titleAbstractExcluded, 1);
});

test('PRISMA count replay lets manual single-review decisions override rule decisions', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-rule-human',
      stage: 'title_abstract',
      reviewerId: 'system_rule',
      decision: 'include',
      source: 'rule',
      decidedAt: '2026-01-01T10:00:00.000Z',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-rule-human',
      stage: 'title_abstract',
      reviewerId: 'reviewer_1',
      decision: 'exclude',
      exclusionReason: 'wrong_population',
      source: 'human',
      decidedAt: '2026-01-01T10:01:00.000Z',
    }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.titleAbstractIncluded, 0);
  assert.equal(counts.titleAbstractExcluded, 1);
});

test('PRISMA count replay counts matching dual-review decisions once', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-agree',
      stage: 'full_text',
      reviewerId: 'reviewer_A',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-agree',
      stage: 'full_text',
      reviewerId: 'reviewer_B',
      decision: 'include',
    }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.fullTextIncluded, 1);
  assert.equal(counts.reportsIncluded, 1);
  assert.equal(counts.studiesIncluded, null, 'a report is not a confirmed study');
});

test('PRISMA count replay handles decisions across multiple stages for the same record', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-Z',
      stage: 'title_abstract',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-Z',
      stage: 'full_text',
      decision: 'exclude',
      exclusionReason: 'wrong_study_design',
    }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.titleAbstractIncluded, 1);
  assert.equal(counts.fullTextAssessed, 1);
  assert.equal(counts.fullTextExcluded, 1);
  assert.equal(counts.studiesIncluded, 0);
});

test('PRISMA count replay counts pending decisions as not assessed at full text', () => {
  const decisions = [
    AuditEngine.createScreeningDecision({
      recordId: 'record-P1',
      stage: 'full_text',
      decision: 'pending',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-P2',
      stage: 'full_text',
      decision: 'include',
    }),
    AuditEngine.createScreeningDecision({
      recordId: 'record-P3',
      stage: 'full_text',
      decision: 'uncertain',
    }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions(decisions, []);
  assert.equal(counts.fullTextAssessed, 2);
  assert.equal(counts.fullTextIncluded, 1);
  assert.equal(counts.fullTextExcluded, 0);
});

test('PRISMA count replay counts anonymous events without recordId', () => {
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'record_imported', recordId: '' }),
    AuditEngine.createAuditEvent({ eventType: 'record_imported' }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions([], events);
  assert.equal(counts.recordsImported, 2);
});

test('PRISMA count replay mixes legacy and normalized dedup event names', () => {
  const events = [
    AuditEngine.createAuditEvent({ eventType: 'dedup_auto_removed', recordId: 'r-old' }),
    AuditEngine.createAuditEvent({ eventType: 'hard_duplicate_removed', recordId: 'r-new' }),
  ];

  const counts = AuditEngine.calculatePrismaCountsFromDecisions([], events);
  assert.equal(counts.duplicatesRemoved, 2);
});
