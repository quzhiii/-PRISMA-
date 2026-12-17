(function (root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }

  if (root && typeof root === 'object') {
    root.DualReviewEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DUAL_REVIEW_SCHEMA_VERSION = 'dual_review.v2.5-alpha';
  const VALID_SCREENING_DECISIONS = new Set(['include', 'exclude', 'not_retrieved', 'uncertain', 'pending']);
  const FINAL_DECISIONS = new Set(['include', 'exclude', 'not_retrieved']);
  const KNOWN_REASONS = new Set([
    'wrong_population', 'wrong_intervention_or_exposure', 'wrong_comparator', 'wrong_outcome',
    'wrong_study_design', 'non_empirical', 'duplicate', 'not_full_text_available', 'non_target_language',
    'outside_year_range', 'protocol_only', 'review_article', 'conference_abstract_only', 'other',
    '人群不符', '干预不符', '对照不符', '缺乏结局', '数据不完整', '研究设计不合适', '其他',
  ]);
  const RESOLVER_REVIEWER_IDS = new Set(['resolver', 'resolver_1', 'resolver-1', 'consensus', 'final', 'final_decision']);
  const QUALITY_CONFLICT_FIELDS = Object.freeze(['overall_judgement', 'status']);
  const DUAL_REVIEW_CONFLICT_EXPORT_COLUMNS = Object.freeze([
    'schema_version',
    'conflict_id',
    'conflict_type',
    'status',
    'stage',
    'record_id',
    'title',
    'field',
    'reviewer_a_id',
    'reviewer_a_decision',
    'reviewer_a_reason',
    'reviewer_b_id',
    'reviewer_b_decision',
    'reviewer_b_reason',
    'resolver_id',
    'final_decision',
    'final_reason',
    'differences',
    'updated_at',
  ]);

  function nowIso() {
    return new Date().toISOString();
  }

  function makeId(prefix) {
    const safePrefix = normalizeString(prefix, 'id').replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'id';

    if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
      return `${safePrefix}-${crypto.randomUUID()}`;
    }

    return `${safePrefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function normalizeString(value, fallback) {
    const normalized = String(value === undefined || value === null ? '' : value).trim();
    return normalized || fallback || '';
  }

  function normalizeText(value) {
    return normalizeString(value, '').toLowerCase();
  }

  function clonePlain(value, fallback) {
    if (value === undefined) return fallback;
    if (value === null) return null;
    if (Array.isArray(value)) return value.map((entry) => clonePlain(entry, entry));
    if (typeof value === 'object') {
      return Object.keys(value).reduce((acc, key) => {
        acc[key] = clonePlain(value[key], value[key]);
        return acc;
      }, {});
    }
    return value;
  }

  function normalizeObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return {};
    }

    return clonePlain(value, {});
  }

  function normalizeReviewerId(value, fallback) {
    return normalizeString(value, fallback || 'reviewer_1');
  }

  function getReviewerSlot(reviewerId) {
    const normalized = normalizeText(reviewerId).replace(/[^a-z0-9]/g, '');
    if (['reviewera', 'reviewer1', 'a', 'primary', 'main', 'reviewermain'].includes(normalized)) return 'A';
    if (['reviewerb', 'reviewer2', 'b', 'secondary', 'deputy', 'reviewersecondary'].includes(normalized)) return 'B';
    if (RESOLVER_REVIEWER_IDS.has(normalizeText(reviewerId))) return 'resolver';
    if (normalized.includes('resolver') || normalized.includes('consensus') || normalized.includes('final')) return 'resolver';
    return '';
  }

  function normalizeScreeningDecision(value) {
    const normalized = normalizeText(value);
    if (normalized === '__uncertain__' || normalized === 'unclear' || normalized === 'maybe') return 'uncertain';
    if (normalized === '__include__' || normalized === 'keep' || normalized === 'retain') return 'include';
    if (normalized === '__not_retrieved__') return 'not_retrieved';
    return VALID_SCREENING_DECISIONS.has(normalized) ? normalized : 'pending';
  }

  function normalizeReviewSelection(value, options = {}) {
    const rawValue = normalizeString(value, '');
    const knownReason = KNOWN_REASONS.has(rawValue)
      || (Array.isArray(options.exclusionReasons) && options.exclusionReasons.includes(rawValue));
    const decision = rawValue && knownReason ? 'exclude' : normalizeScreeningDecision(rawValue);
    return {
      decision,
      exclusionReason: decision === 'exclude' ? rawValue : '',
      originalValue: rawValue,
    };
  }

  function normalizeScreeningDecisionRecord(input) {
    const payload = input || {};
    const selection = payload.selection !== undefined
      ? normalizeReviewSelection(payload.selection)
      : null;
    const metadata = normalizeObject(payload.metadata);
    const rawDecision = payload.decision ?? payload.human_decision ?? selection?.decision;
    // The historical UI wrote an empty select as include, including untouched rows.
    // Preserve the stored data; require confirmation when projecting these ambiguous entries.
    const implicitKeep = (metadata.originalSelection === '' || metadata.original_selection === '')
      && normalizeScreeningDecision(rawDecision) === 'include';
    const decision = implicitKeep ? 'pending' : normalizeScreeningDecision(rawDecision);
    const timestamp = normalizeString(payload.updatedAt || payload.updated_at || payload.decidedAt || payload.decided_at, '');
    const reviewerId = normalizeString(payload.reviewerId || payload.reviewer_id, '');
    const exclusionReason = decision === 'exclude'
      ? normalizeString(payload.exclusionReason || payload.exclusion_reason || (selection && selection.exclusionReason), 'other')
      : '';

    return {
      decisionId: normalizeString(payload.decisionId || payload.decision_id, ''),
      projectId: normalizeString(payload.projectId || payload.project_id, ''),
      recordId: normalizeString(payload.recordId || payload.record_id, ''),
      stage: normalizeString(payload.stage || payload.screening_stage, 'full_text'),
      reviewerId,
      reviewerSlot: normalizeString(payload.reviewerSlot || payload.reviewer_slot || metadata.reviewerSlot || metadata.reviewer_slot, getReviewerSlot(reviewerId)),
      decision,
      exclusionReason,
      conflictStatus: normalizeString(payload.conflictStatus || payload.conflict_status, 'none'),
      finalExportStatus: normalizeString(payload.finalExportStatus || payload.final_export_status, 'not_exported'),
      source: normalizeString(payload.source, 'human'),
      notes: normalizeString(payload.notes, ''),
      decidedAt: normalizeString(payload.decidedAt || payload.decided_at, timestamp),
      updatedAt: timestamp,
      metadata,
      schemaVersion: normalizeString(payload.schemaVersion || payload.schema_version, DUAL_REVIEW_SCHEMA_VERSION),
    };
  }

  function createReviewerDecision(input = {}) {
    const entry = normalizeScreeningDecisionRecord(input);
    if (!entry.decisionId) entry.decisionId = makeId('decision');
    if (!entry.updatedAt) entry.updatedAt = nowIso();
    if (!entry.decidedAt) entry.decidedAt = entry.updatedAt;
    return entry;
  }

  function decisionSignature(input) {
    const decision = normalizeScreeningDecisionRecord(input);
    const reason = decision.metadata.originalReason || decision.exclusionReason;
    return decision.decision === 'exclude' ? `exclude:${reason || 'other'}` : decision.decision;
  }

  function compareDecisionTime(left, right) {
    if (left.decisionId && left.decisionId === right.decisionId) {
      const revisionDelta = (Number(left.metadata?.revision) || 0) - (Number(right.metadata?.revision) || 0);
      if (revisionDelta) return revisionDelta;
    }
    const leftTime = left.updatedAt || left.decidedAt || '';
    const rightTime = right.updatedAt || right.decidedAt || '';
    const delta = Date.parse(leftTime) - Date.parse(rightTime);
    if (Number.isFinite(delta) && delta !== 0) return delta;
    if (!Number.isFinite(delta) && leftTime !== rightTime) return leftTime.localeCompare(rightTime);
    return left.decisionId.localeCompare(right.decisionId);
  }

  function getLatestScreeningDecisions(decisions) {
    const byKey = new Map();
    (Array.isArray(decisions) ? decisions : []).forEach((entry) => {
      const decision = normalizeScreeningDecisionRecord(entry);
      if (!decision.recordId) return;
      const key = JSON.stringify([decision.projectId, decision.recordId, decision.stage, decision.reviewerId]);
      const existing = byKey.get(key);
      if (!existing || compareDecisionTime(existing, decision) < 0) {
        byKey.set(key, decision);
      } else if (compareDecisionTime(existing, decision) === 0
        && JSON.stringify(summarizeDecision(existing)) !== JSON.stringify(summarizeDecision(decision))) {
        // A divergent edit with the same identity and version has no defensible ordering.
        byKey.set(key, { ...decision, decision: 'pending' });
      }
    });
    return Array.from(byKey.values());
  }

  function isResolverDecision(decisionInput) {
    const decision = normalizeScreeningDecisionRecord(decisionInput);
    const metadata = normalizeObject(decision.metadata);
    const reviewerId = normalizeText(decision.reviewerId);

    return getReviewerSlot(reviewerId) === 'resolver'
      || RESOLVER_REVIEWER_IDS.has(reviewerId)
      || metadata.resolverAction === true
      || metadata.resolver_action === true
      || metadata.finalDecision === true
      || metadata.final_decision === true
      || metadata.resolutionSource === 'resolver'
      || metadata.resolution_source === 'resolver';
  }

  function isIndependentDecision(decision) {
    return !isResolverDecision(decision) && !['rule', 'ai', 'system', 'model'].includes(normalizeText(decision.source))
      && decision.reviewerId !== 'system_rule';
  }

  function matchesBinding(binding, decision) {
    if (!binding || !decision.decisionId || !decision.updatedAt) return false;
    const expected = summarizeDecision(decision);
    return Object.keys(expected).every(key => binding[key] === expected[key]);
  }

  // The same projection drives review rows, agreement, conflict evidence, counts and finalization.
  // Only full text is declared dual by the UI. Legacy pairs are recognized at either stage.
  function deriveScreeningStates(decisions, records = [], options = {}) {
    const groups = new Map();
    const scopedProject = normalizeString(options.projectId || options.project_id, '');
    const list = getLatestScreeningDecisions(decisions);
    const projects = new Set(list.map(d => d.projectId).filter(Boolean));
    const context = scopedProject || (projects.size === 1 ? [...projects][0] : '');
    const stage = options.stage || 'full_text';
    const recordMap = buildRecordMap(records);
    function groupFor(projectId, recordId, recordStage) {
      const key = JSON.stringify([projectId, recordId, recordStage]);
      if (!groups.has(key)) groups.set(key, { projectId, recordId, stage: recordStage, rows: [] });
      return groups.get(key);
    }
    recordMap.forEach((_, id) => groupFor(context, id, stage));
    list.forEach(decision => {
      if (scopedProject && decision.projectId && decision.projectId !== scopedProject) return;
      if (options.restrictToRecords && (!recordMap.has(decision.recordId) || decision.stage !== stage)) return;
      groupFor(decision.projectId || context, decision.recordId, decision.stage).rows.push(decision);
    });
    return Array.from(groups.values(), ({ projectId, recordId, stage: recordStage, rows }) => {
      const ordered = rows.sort(compareDecisionTime);
      const human = ordered.filter(isIndependentDecision);
      const resolver = ordered.filter(isResolverDecision).pop() || null;
      const declared = recordStage === 'full_text' ? options.reviewMode : options.titleAbstractReviewMode;
      const explicitDual = decision => /^reviewer[_-]?[ab]$/i.test(decision.reviewerId)
        || decision.metadata.reviewMode === 'dual';
      const dual = declared ? declared === 'dual' : Boolean(resolver
        || human.some(d => getReviewerSlot(d.reviewerId) === 'B' || d.reviewerId === options.reviewerBId)
        || (recordStage === 'full_text' && human.some(explicitDual)));
      const state = { projectId, recordId, stage: recordStage, reviewMode: dual ? 'dual' : 'single',
        reviewerA: null, reviewerB: null, singleDecision: null, resolverDecision: null, effectiveDecision: null };
      if (!dual) {
        const manual = human.filter(d => recordStage !== 'full_text' || (!explicitDual(d) && getReviewerSlot(d.reviewerId) !== 'B')).pop();
        const rule = recordStage === 'title_abstract'
          ? ordered.filter(d => d.reviewerId === 'system_rule' || d.source === 'rule').pop() : null;
        const single = manual || rule || null;
        state.singleDecision = single;
        if (single && FINAL_DECISIONS.has(single.decision)) state.effectiveDecision = single;
        state.status = state.effectiveDecision ? `single_${single.decision}` : 'pending_single';
        return state;
      }

      const pick = (slot, reviewerId) => human.filter(d => d.metadata.reviewMode !== 'single'
        && (reviewerId ? d.reviewerId === reviewerId : getReviewerSlot(d.reviewerId) === slot)).pop() || null;
      const a = state.reviewerA = pick('A', options.reviewerAId);
      const b = state.reviewerB = pick('B', options.reviewerBId);
      const missingA = !a || a.decision === 'pending';
      const missingB = !b || b.decision === 'pending' || a?.reviewerId === b.reviewerId;
      if (missingA || missingB) {
        state.status = missingA && missingB ? 'pending_both' : missingA ? 'pending_A' : 'pending_B';
      } else if (decisionSignature(a) === decisionSignature(b)) {
        if (FINAL_DECISIONS.has(a.decision)) state.effectiveDecision = a;
        state.status = state.effectiveDecision ? `agree_${a.decision}` : 'pending_confirmation';
      } else if (resolver && FINAL_DECISIONS.has(resolver.decision)
        && ['human', 'resolver'].includes(resolver.source)
        && matchesBinding(resolver.metadata.reviewerA, a) && matchesBinding(resolver.metadata.reviewerB, b)) {
        state.resolverDecision = state.effectiveDecision = resolver;
        state.status = 'resolved';
      } else {
        state.status = resolver ? 'reopened' : 'conflict';
      }
      return state;
    });
  }

  function pairRows(decisions, records, options) {
    const recordMap = buildRecordMap(records);
    const states = options.screeningStates || deriveScreeningStates(decisions, records, options);
    return states.filter(s => s.reviewMode === 'dual' || (s.stage === 'full_text' && s.status === 'pending_single'))
      .map(({recordId, stage, status, reviewerA, reviewerB, resolverDecision, singleDecision}) => {
        const a = reviewerA || singleDecision;
        const b = reviewerB;
        const pending = status.startsWith('pending_');
        const signatures = { reviewerA: a ? decisionSignature(a) : '', reviewerB: b ? decisionSignature(b) : '' };
        return {
          schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
          recordId, stage, record: recordMap.get(recordId) || null,
          reviewerA: a, reviewerB: b, resolverDecision, signatures,
          decisionStatus: status, pendingReview: pending,
          updatedAt: [a?.updatedAt, b?.updatedAt, resolverDecision?.updatedAt].filter(Boolean).sort().pop() || '',
        };
      }).sort((l, r) => l.stage.localeCompare(r.stage) || l.recordId.localeCompare(r.recordId));
  }

  function buildScreeningConflictQueue(decisions, records, options = {}) {
    return pairRows(decisions, records, options)
      .filter(row => !row.decisionStatus.startsWith('agree_'))
      .map(row => ({
        ...row,
        conflictId: `conflict-${row.stage}-${encodeURIComponent(row.recordId)}`,
        conflictType: row.pendingReview ? 'screening_pending' : 'screening',
        status: row.pendingReview ? row.decisionStatus : row.resolverDecision ? 'resolved' : 'pending',
        field: 'human_decision',
        createdAt: row.reviewerA?.updatedAt || row.reviewerB?.updatedAt || '',
      }));
  }

  function buildScreeningAgreementPairs(decisions, records, options = {}) {
    return pairRows(decisions, records, options)
      .filter(row => !row.pendingReview || row.decisionStatus === 'pending_confirmation')
      .map(row => {
        const agreement = row.signatures.reviewerA === row.signatures.reviewerB;
        return {
          ...row, agreement,
          pairId: `pair-${row.stage}-${encodeURIComponent(row.recordId)}`,
          status: agreement ? 'agreement' : 'disagreement',
          conflictStatus: agreement ? 'none' : row.resolverDecision ? 'resolved' : 'pending',
        };
      });
  }

  function calculateScreeningAgreementMetrics(decisions, records, options = {}) {
    const pairs = buildScreeningAgreementPairs(decisions, records, options);
    const metrics = calculateAgreementMetrics(
      pairs.map((pair) => pair.reviewerA),
      pairs.map((pair) => pair.reviewerB)
    );
    const disagreementPairs = pairs.filter((pair) => !pair.agreement);
    const resolvedDisagreements = disagreementPairs.filter((pair) => pair.conflictStatus === 'resolved');

    return {
      ...metrics,
      scope: 'screening',
      pairCount: pairs.length,
      disagreementPairCount: disagreementPairs.length,
      resolvedDisagreementCount: resolvedDisagreements.length,
      pendingDisagreementCount: disagreementPairs.length - resolvedDisagreements.length,
    };
  }

  function buildRecordMap(records) {
    const map = new Map();
    (Array.isArray(records) ? records : []).forEach((record, index) => {
      const recordId = getRecordId(record, index);
      if (recordId) map.set(recordId, record);
    });
    return map;
  }

  function getRecordId(record, index) {
    const source = record && typeof record === 'object' ? record : {};
    return normalizeString(
      source.record_id || source.recordId || source.id || source._engine_record_id || source.doi || source.DOI || source.DO || source.title || source.TI || source.T1,
      `record-${index + 1}`
    );
  }

  function createResolverScreeningDecision(conflictInput, input = {}) {
    const conflict = conflictInput || {};
    const selection = normalizeReviewSelection(input.selection !== undefined ? input.selection : input.finalDecision, input);
    const finalDecision = normalizeScreeningDecision(input.decision ?? selection.decision);
    const exclusionReason = finalDecision === 'exclude'
      ? normalizeString(input.exclusionReason || selection.exclusionReason, 'other')
      : '';
    const timestamp = normalizeString(input.resolvedAt || input.updatedAt, '') || nowIso();
    const recordId = normalizeString(input.recordId || conflict.recordId, '');
    const stage = normalizeString(input.stage || conflict.stage, 'full_text');

    return {
      decisionId: normalizeString(input.decisionId, makeId('resolution')),
      projectId: normalizeString(input.projectId, conflict.reviewerA?.projectId || conflict.reviewerB?.projectId),
      recordId,
      stage,
      decision: finalDecision,
      exclusionReason,
      reviewerId: normalizeReviewerId(input.resolverId || input.reviewerId, 'resolver_1'),
      conflictStatus: FINAL_DECISIONS.has(finalDecision) ? 'resolved' : 'pending',
      finalExportStatus: finalDecision === 'include' ? 'included' : finalDecision === 'exclude' ? 'excluded' : 'warning',
      source: 'human',
      notes: normalizeString(input.notes || input.discussion, ''),
      decidedAt: timestamp,
      updatedAt: timestamp,
      metadata: {
        ...normalizeObject(input.metadata),
        resolverAction: true,
        finalDecision: true,
        conflictId: normalizeString(conflict.conflictId, ''),
        reviewerA: conflict.reviewerA ? summarizeDecision(conflict.reviewerA) : null,
        reviewerB: conflict.reviewerB ? summarizeDecision(conflict.reviewerB) : null,
        resolutionSource: 'resolver',
        schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
      },
    };
  }

  function summarizeDecision(decisionInput) {
    const decision = normalizeScreeningDecisionRecord(decisionInput);
    return {
      decisionId: decision.decisionId,
      projectId: decision.projectId,
      recordId: decision.recordId,
      stage: decision.stage,
      reviewerId: decision.reviewerId,
      decision: decision.decision,
      exclusionReason: decision.exclusionReason,
      originalReason: normalizeString(decision.metadata.originalReason, ''),
      notes: decision.notes,
      revision: Number(decision.metadata.revision) || 0,
      updatedAt: decision.updatedAt,
    };
  }

  function createResolverAuditEvent(conflictInput, resolverDecisionInput, input = {}) {
    const conflict = conflictInput || {};
    const resolverDecision = normalizeScreeningDecisionRecord(resolverDecisionInput || {});

    return {
      eventType: 'review_conflict_resolved',
      recordId: resolverDecision.recordId || conflict.recordId || '',
      stage: resolverDecision.stage || conflict.stage || 'full_text',
      before: {
        conflictId: normalizeString(conflict.conflictId, ''),
        status: normalizeString(conflict.status, 'pending'),
        reviewerA: conflict.reviewerA ? summarizeDecision(conflict.reviewerA) : null,
        reviewerB: conflict.reviewerB ? summarizeDecision(conflict.reviewerB) : null,
      },
      after: {
        conflictId: normalizeString(conflict.conflictId, ''),
        status: 'resolved',
        finalDecision: resolverDecision.decision,
        exclusionReason: resolverDecision.exclusionReason,
        resolverId: resolverDecision.reviewerId,
      },
      reason: normalizeString(input.reason || resolverDecision.exclusionReason, ''),
      source: 'human',
      metadata: {
        ...normalizeObject(input.metadata),
        resolverAction: true,
        resolutionNote: normalizeString(input.notes || input.discussion || resolverDecision.notes, ''),
        schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
      },
    };
  }

  function createResolverQualityAssessment(conflictInput, input = {}) {
    const conflict = conflictInput || {};
    const timestamp = normalizeString(input.resolvedAt || input.updatedAt || input.updated_at, '') || nowIso();
    const recordId = normalizeString(input.recordId || input.record_id || conflict.recordId || conflict.record_id, '');
    const reviewerId = normalizeReviewerId(input.resolverId || input.resolver_id || input.reviewerId || input.reviewer_id, 'resolver_1');
    const domainJudgements = normalizeQualityDomainJudgements(
      input.domainJudgements || input.domain_judgements || input.domainScores || input.domain_scores || input.domains,
      conflict
    );
    const domainRows = Object.keys(domainJudgements).sort().map((domainId) => ({
      domain_id: domainId,
      judgement: domainJudgements[domainId],
    }));

    return {
      assessment_id: normalizeString(input.assessmentId || input.assessment_id, `quality-resolution-${recordId || makeId('record')}`),
      project_id: normalizeString(input.projectId || input.project_id, ''),
      record_id: recordId,
      reviewer_id: reviewerId,
      reviewer_slot: 'resolver',
      overall_judgement: normalizeString(input.overallJudgement || input.overall_judgement, 'not_assessed'),
      status: normalizeString(input.status, 'complete'),
      domain_scores: domainRows,
      domains: domainRows,
      notes: normalizeString(input.notes || input.discussion, ''),
      updated_at: timestamp,
      metadata: {
        ...normalizeObject(input.metadata),
        resolverAction: true,
        finalDecision: true,
        conflictId: normalizeString(conflict.conflictId || conflict.conflict_id, ''),
        reviewerA: conflict.reviewerA ? summarizeQualityAssessment(conflict.reviewerA) : null,
        reviewerB: conflict.reviewerB ? summarizeQualityAssessment(conflict.reviewerB) : null,
        resolutionSource: 'resolver',
        schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
      },
      schema_version: DUAL_REVIEW_SCHEMA_VERSION,
    };
  }

  function normalizeQualityDomainJudgements(input, conflictInput) {
    const judgements = {};
    const source = input || {};

    if (Array.isArray(source)) {
      source.forEach((row) => {
        const domainId = normalizeString(row && (row.domain_id || row.domain || row.id || row.label), '');
        if (!domainId) return;
        judgements[domainId] = normalizeString(row && (row.judgement || row.score || row.value), 'not_assessed');
      });
    } else if (source && typeof source === 'object') {
      Object.keys(source).forEach((domainId) => {
        const value = source[domainId];
        judgements[domainId] = normalizeString(
          value && typeof value === 'object' ? (value.judgement || value.score || value.value) : value,
          'not_assessed'
        );
      });
    }

    const conflict = conflictInput || {};
    const domainIds = new Set();
    [conflict.reviewerA, conflict.reviewerB].forEach((assessment) => {
      Object.keys((assessment && assessment.domainJudgements) || {}).forEach((domainId) => domainIds.add(domainId));
    });
    (Array.isArray(conflict.differences) ? conflict.differences : []).forEach((difference) => {
      const field = normalizeString(difference && difference.field, '');
      if (field.startsWith('domain:')) domainIds.add(field.slice('domain:'.length));
    });

    domainIds.forEach((domainId) => {
      if (Object.prototype.hasOwnProperty.call(judgements, domainId)) return;
      const reviewerAValue = conflict.reviewerA && conflict.reviewerA.domainJudgements
        ? conflict.reviewerA.domainJudgements[domainId]
        : '';
      const reviewerBValue = conflict.reviewerB && conflict.reviewerB.domainJudgements
        ? conflict.reviewerB.domainJudgements[domainId]
        : '';
      judgements[domainId] = normalizeString(reviewerAValue || reviewerBValue, 'not_assessed');
    });

    return judgements;
  }

  function summarizeQualityAssessment(assessmentInput) {
    const assessment = assessmentInput && assessmentInput.recordId
      ? assessmentInput
      : normalizeQualityAssessment(assessmentInput || {});

    return {
      reviewerId: normalizeString(assessment.reviewerId || assessment.reviewer_id, ''),
      overallJudgement: normalizeString(assessment.overallJudgement || assessment.overall_judgement, 'not_assessed'),
      status: normalizeString(assessment.status, 'not_started'),
      domainJudgements: clonePlain(assessment.domainJudgements || assessment.domain_judgements || {}, {}),
      updatedAt: normalizeString(assessment.updatedAt || assessment.updated_at, ''),
    };
  }

  function createQualityConflictResolvedAuditEvent(conflictInput, resolverAssessmentInput, input = {}) {
    const conflict = conflictInput || {};
    const resolverAssessment = normalizeQualityAssessment(resolverAssessmentInput || {});
    const conflictId = normalizeString(conflict.conflictId || conflict.conflict_id, '');

    return {
      eventType: 'quality_conflict_resolved',
      recordId: resolverAssessment.recordId || conflict.recordId || '',
      stage: 'quality',
      before: {
        conflictId,
        status: normalizeString(conflict.status, 'pending'),
        reviewerA: conflict.reviewerA ? summarizeQualityAssessment(conflict.reviewerA) : null,
        reviewerB: conflict.reviewerB ? summarizeQualityAssessment(conflict.reviewerB) : null,
        differences: clonePlain(conflict.differences || [], []),
      },
      after: {
        conflictId,
        status: 'resolved',
        finalValues: {
          overallJudgement: resolverAssessment.overallJudgement,
          status: resolverAssessment.status,
          domainJudgements: clonePlain(resolverAssessment.domainJudgements || {}, {}),
        },
        resolverId: resolverAssessment.reviewerId,
      },
      reason: normalizeString(input.reason || input.notes || resolverAssessment.raw?.notes, ''),
      source: 'human',
      metadata: {
        ...normalizeObject(input.metadata),
        resolverAction: true,
        resolutionNote: normalizeString(input.notes || input.discussion || resolverAssessment.raw?.notes, ''),
        schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
        conflictId,
      },
    };
  }

  function getDomainJudgementMap(assessment) {
    const rows = Array.isArray(assessment && assessment.domain_scores)
      ? assessment.domain_scores
      : Array.isArray(assessment && assessment.domains)
        ? assessment.domains
        : [];
    const map = {};

    rows.forEach((row) => {
      const domainId = normalizeString(row && (row.domain_id || row.domain || row.id || row.label), '');
      if (!domainId) return;
      map[domainId] = normalizeString(row && (row.judgement || row.score || row.value), 'not_assessed');
    });

    return map;
  }

  function normalizeQualityAssessment(input) {
    const payload = input || {};
    const metadata = normalizeObject(payload.metadata);
    const reviewerId = normalizeReviewerId(payload.reviewer_id || payload.reviewerId, '');
    const recordId = normalizeString(payload.record_id || payload.recordId, '');
    const metadataResolver = metadata.resolverAction === true
      || metadata.resolver_action === true
      || metadata.finalDecision === true
      || metadata.final_decision === true
      || metadata.resolutionSource === 'resolver'
      || metadata.resolution_source === 'resolver';

    return {
      assessmentId: normalizeString(payload.assessment_id || payload.assessmentId || payload.id, `qa-${recordId || makeId('record')}`),
      recordId,
      reviewerId,
      reviewerSlot: normalizeString(payload.reviewerSlot || payload.reviewer_slot || metadata.reviewerSlot || metadata.reviewer_slot, metadataResolver ? 'resolver' : getReviewerSlot(reviewerId)),
      overallJudgement: normalizeString(payload.overall_judgement || payload.overallJudgement || payload.overall_risk || payload.overallRisk, 'not_assessed'),
      status: normalizeString(payload.status, 'not_started'),
      domainJudgements: getDomainJudgementMap(payload),
      updatedAt: normalizeString(payload.updated_at || payload.updatedAt, ''),
      raw: payload,
    };
  }

  function buildQualityConflictQueue(assessments, options = {}) {
    const latestByRecordReviewer = new Map();
    (Array.isArray(assessments) ? assessments : []).forEach((entry) => {
      const assessment = normalizeQualityAssessment(entry);
      if (!assessment.recordId || !assessment.reviewerId) return;
      const key = `${assessment.recordId}::${assessment.reviewerId}`;
      const existing = latestByRecordReviewer.get(key);
      if (!existing || compareAssessmentTime(existing, assessment) <= 0) {
        latestByRecordReviewer.set(key, assessment);
      }
    });

    const byRecord = new Map();
    latestByRecordReviewer.forEach((assessment) => {
      if (!byRecord.has(assessment.recordId)) byRecord.set(assessment.recordId, []);
      byRecord.get(assessment.recordId).push(assessment);
    });

    const conflicts = [];
    byRecord.forEach((group, recordId) => {
      const resolver = group.filter((assessment) => assessment.reviewerSlot === 'resolver').sort(compareAssessmentTime).pop() || null;
      const reviewerA = group.find((assessment) => assessment.reviewerSlot === 'A' || assessment.reviewerId === options.reviewerAId);
      const reviewerB = group.find((assessment) => assessment.reviewerSlot === 'B' || assessment.reviewerId === options.reviewerBId);

      if (!reviewerA || !reviewerB) return;

      const differences = getQualityDifferences(reviewerA, reviewerB);
      if (differences.length === 0) return;

      // P1 fix: Invalidate resolver if either reviewer edited after resolution
      const resolverStillValid = resolver
        && resolver.updatedAt
        && reviewerA.updatedAt
        && reviewerB.updatedAt
        && compareAssessmentTime(resolver, reviewerA) >= 0
        && compareAssessmentTime(resolver, reviewerB) >= 0;
      const effectiveResolver = resolverStillValid ? resolver : null;

      conflicts.push({
        conflictId: `quality-conflict-${String(recordId).replace(/[^a-z0-9_-]/gi, '_')}`,
        conflictType: 'quality',
        schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
        recordId,
        stage: 'quality',
        reviewerA,
        reviewerB,
        resolverDecision: effectiveResolver,
        status: effectiveResolver ? 'resolved' : 'pending',
        differences,
        updatedAt: effectiveResolver ? effectiveResolver.updatedAt : (reviewerB.updatedAt || reviewerA.updatedAt),
      });
    });

    return conflicts.sort((left, right) => normalizeString(left.recordId, '').localeCompare(normalizeString(right.recordId, '')));
  }

  function compareAssessmentTime(left, right) {
    const leftTime = normalizeString(left && left.updatedAt, '');
    const rightTime = normalizeString(right && right.updatedAt, '');

    if (leftTime !== rightTime) {
      return leftTime.localeCompare(rightTime);
    }

    return normalizeString(left && left.assessmentId, '').localeCompare(normalizeString(right && right.assessmentId, ''));
  }

  function getQualityDifferences(reviewerA, reviewerB) {
    const differences = [];

    QUALITY_CONFLICT_FIELDS.forEach((field) => {
      const left = normalizeString(reviewerA && reviewerA[field === 'overall_judgement' ? 'overallJudgement' : field], '');
      const right = normalizeString(reviewerB && reviewerB[field === 'overall_judgement' ? 'overallJudgement' : field], '');
      if (left !== right) {
        differences.push({ field, reviewerA: left, reviewerB: right });
      }
    });

    const domains = new Set([
      ...Object.keys((reviewerA && reviewerA.domainJudgements) || {}),
      ...Object.keys((reviewerB && reviewerB.domainJudgements) || {}),
    ]);
    domains.forEach((domainId) => {
      const left = normalizeString(reviewerA.domainJudgements[domainId], 'not_assessed');
      const right = normalizeString(reviewerB.domainJudgements[domainId], 'not_assessed');
      if (left !== right) {
        differences.push({ field: `domain:${domainId}`, reviewerA: left, reviewerB: right });
      }
    });

    return differences;
  }

  function calculateAgreementMetrics(reviewerAValues, reviewerBValues) {
    const aList = Array.isArray(reviewerAValues) ? reviewerAValues : [];
    const bList = Array.isArray(reviewerBValues) ? reviewerBValues : [];
    const sampleSize = Math.min(aList.length, bList.length);
    const aLabels = [];
    const bLabels = [];

    for (let index = 0; index < sampleSize; index += 1) {
      aLabels.push(toAgreementLabel(aList[index]));
      bLabels.push(toAgreementLabel(bList[index]));
    }

    let agreementCount = 0;
    for (let index = 0; index < sampleSize; index += 1) {
      if (aLabels[index] === bLabels[index]) agreementCount += 1;
    }

    const percentAgreement = sampleSize > 0 ? agreementCount / sampleSize : null;
    const kappaStats = calculateCohensKappa(aLabels, bLabels);

    return {
      schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
      sampleSize,
      agreementCount,
      disagreementCount: sampleSize - agreementCount,
      percentAgreement,
      percentAgreementRounded: sampleSize ? Math.round(percentAgreement * 1000) / 1000 : null,
      percentAgreementPercent: sampleSize ? Math.round(percentAgreement * 1000) / 10 : null,
      kappa: kappaStats.kappa,
      observedAgreement: kappaStats.observedAgreement,
      expectedAgreement: kappaStats.expectedAgreement,
      categories: kappaStats.categories,
      confusionMatrix: kappaStats.confusionMatrix,
    };
  }

  function toAgreementLabel(value) {
    if (value && typeof value === 'object') {
      if (value.decision || value.human_decision || value.selection !== undefined) {
        return decisionSignature(value);
      }
      if (value.overall_judgement || value.overallJudgement || value.status) {
        return [
          normalizeString(value.overall_judgement || value.overallJudgement, 'not_assessed'),
          normalizeString(value.status, 'not_started'),
        ].join(':');
      }
    }

    return decisionSignature({ selection: value });
  }

  function calculateCohensKappa(labelsA, labelsB) {
    const aList = Array.isArray(labelsA) ? labelsA : [];
    const bList = Array.isArray(labelsB) ? labelsB : [];
    if (aList.length !== bList.length) {
      throw new Error('Reviewer decision arrays must have equal length.');
    }

    const sampleSize = aList.length;
    if (sampleSize === 0) {
      return {
        kappa: null,
        observedAgreement: null,
        expectedAgreement: null,
        categories: [],
        confusionMatrix: {},
      };
    }

    const categories = Array.from(new Set([...aList, ...bList])).sort();
    const confusionMatrix = {};
    categories.forEach((left) => {
      confusionMatrix[left] = {};
      categories.forEach((right) => {
        confusionMatrix[left][right] = 0;
      });
    });

    for (let index = 0; index < sampleSize; index += 1) {
      confusionMatrix[aList[index]][bList[index]] += 1;
    }

    let observedMatches = 0;
    categories.forEach((category) => {
      observedMatches += confusionMatrix[category][category] || 0;
    });
    const observedAgreement = observedMatches / sampleSize;

    let expectedAgreement = 0;
    categories.forEach((category) => {
      const rowSum = categories.reduce((sum, col) => sum + (confusionMatrix[category][col] || 0), 0);
      const colSum = categories.reduce((sum, row) => sum + (confusionMatrix[row][category] || 0), 0);
      expectedAgreement += (rowSum * colSum) / (sampleSize * sampleSize);
    });

    // Perfect raw agreement in a single category has no chance-corrected estimate.
    const kappa = expectedAgreement === 1
      ? null
      : (observedAgreement - expectedAgreement) / (1 - expectedAgreement);

    return {
      kappa: kappa === null ? null : Math.round(kappa * 1000) / 1000,
      observedAgreement: Math.round(observedAgreement * 1000) / 1000,
      expectedAgreement: Math.round(expectedAgreement * 1000) / 1000,
      categories,
      confusionMatrix,
    };
  }

  function buildExportGateStatus(input = {}) {
    const screeningConflicts = Array.isArray(input.screeningConflicts) ? input.screeningConflicts
      : buildScreeningConflictQueue(input.screeningDecisions || input.decisions || [], input.records || [], input.options || input);
    const pendingReviews = screeningConflicts.filter(row => row?.pendingReview);
    const qualityConflicts = Array.isArray(input.qualityConflicts) ? input.qualityConflicts : [];
    const unresolvedScreening = screeningConflicts.filter((conflict) => conflict && !conflict.pendingReview && conflict.status !== 'resolved');
    const unresolvedQuality = qualityConflicts.filter((conflict) => conflict && conflict.status !== 'resolved');
    const unresolvedConflictCount = unresolvedScreening.length + unresolvedQuality.length;
    const warnings = [];

    if (pendingReviews.length) warnings.push(`${pendingReviews.length} incomplete full-text review(s).`);
    if (unresolvedScreening.length > 0) {
      warnings.push(`${unresolvedScreening.length} unresolved screening conflict(s) remain.`);
    }

    if (unresolvedQuality.length > 0) {
      warnings.push(`${unresolvedQuality.length} unresolved quality appraisal conflict(s) remain.`);
    }

    return {
      schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
      status: warnings.length ? 'warning' : 'clear',
      canFinalize: warnings.length === 0,
      pendingReviewCount: pendingReviews.length,
      pendingReviewerACount: pendingReviews.filter(c => ['pending_both', 'pending_A'].includes(c.decisionStatus)).length,
      pendingReviewerBCount: pendingReviews.filter(c => ['pending_both', 'pending_B'].includes(c.decisionStatus)).length,
      hasUnresolvedConflicts: unresolvedConflictCount > 0,
      unresolvedConflictCount,
      unresolvedScreeningConflictCount: unresolvedScreening.length,
      unresolvedQualityConflictCount: unresolvedQuality.length,
      warnings,
    };
  }

  function buildDualReviewAgreementExport(input = {}) {
    const screeningDecisions = Array.isArray(input.screeningDecisions)
      ? input.screeningDecisions
      : Array.isArray(input.decisions)
        ? input.decisions
        : [];
    const records = Array.isArray(input.records) ? input.records : [];
    const screeningPairs = Array.isArray(input.screeningPairs)
      ? input.screeningPairs
      : buildScreeningAgreementPairs(screeningDecisions, records, input.options || {});
    const screeningConflicts = Array.isArray(input.screeningConflicts)
      ? input.screeningConflicts
      : buildScreeningConflictQueue(screeningDecisions, records, input.options || {});
    const qualityConflicts = Array.isArray(input.qualityConflicts)
      ? input.qualityConflicts
      : buildQualityConflictQueue(input.qualityAssessments || [], input.options || {});
    const screeningMetrics = input.screeningAgreementMetrics
      || calculateAgreementMetrics(
        screeningPairs.map((pair) => pair.reviewerA),
        screeningPairs.map((pair) => pair.reviewerB)
      );
    const exportGate = input.exportGate || buildExportGateStatus({ screeningConflicts, qualityConflicts });
    const states = input.screeningStates || deriveScreeningStates(screeningDecisions, records, input.options || {});
    const reviewMode = input.reviewMode || input.options?.reviewMode || (states.some(s => s.reviewMode === 'dual') ? 'dual' : 'single');
    const progress = states.map(row => ({
      recordId: row.recordId, stage: row.stage, status: row.status,
      effectiveDecision: row.effectiveDecision?.decision || null,
    }));

    return {
      schemaVersion: DUAL_REVIEW_SCHEMA_VERSION,
      exportType: 'dual_review_agreement',
      reviewMode,
      reviewStatus: input.reviewStatus || (exportGate.canFinalize ? 'reviewed' : 'draft'),
      generatedAt: normalizeString(input.generatedAt, '') || nowIso(),
      screening: {
        progress,
        metrics: {
          ...screeningMetrics,
          ...(screeningPairs.length ? {} : {
            sampleSize: 0, kappa: null, observedAgreement: null, expectedAgreement: null, percentAgreement: null,
            percentAgreementRounded: null, percentAgreementPercent: null,
          }),
          scope: 'screening',
          pairCount: screeningPairs.length,
          disagreementPairCount: screeningPairs.filter((pair) => !pair.agreement).length,
          resolvedDisagreementCount: screeningPairs.filter((pair) => !pair.agreement && pair.conflictStatus === 'resolved').length,
          pendingDisagreementCount: screeningPairs.filter((pair) => !pair.agreement && pair.conflictStatus !== 'resolved').length,
        },
        pairs: screeningPairs.map(summarizeAgreementPair),
      },
      conflicts: {
        screening: summarizeConflicts(screeningConflicts.filter(row => !row.pendingReview)),
        quality: summarizeConflicts(qualityConflicts),
      },
      exportGate,
    };
  }

  function serializeDualReviewAgreementJson(input = {}) {
    return `${JSON.stringify(buildDualReviewAgreementExport(input), null, 2)}\n`;
  }

  function serializeDualReviewConflictsCsv(input = {}, qualityInput) {
    const screeningConflicts = Array.isArray(input)
      ? input
      : Array.isArray(input.screeningConflicts)
        ? input.screeningConflicts
        : [];
    const qualityConflicts = Array.isArray(qualityInput)
      ? qualityInput
      : Array.isArray(input.qualityConflicts)
        ? input.qualityConflicts
        : [];
    const rows = screeningConflicts
      .map((conflict) => conflictToExportRow(conflict))
      .concat(qualityConflicts.map((conflict) => conflictToExportRow(conflict)));
    const header = DUAL_REVIEW_CONFLICT_EXPORT_COLUMNS.join(',');
    const body = rows.map((row) => DUAL_REVIEW_CONFLICT_EXPORT_COLUMNS.map((column) => csvCell(row[column])).join(','));

    return [header, ...body].join('\n') + '\n';
  }

  function summarizeAgreementPair(pairInput) {
    const pair = pairInput || {};

    return {
      pairId: normalizeString(pair.pairId || pair.pair_id, ''),
      recordId: normalizeString(pair.recordId || pair.record_id, ''),
      stage: normalizeString(pair.stage, ''),
      title: getRecordTitle(pair.record),
      status: normalizeString(pair.status, ''),
      conflictStatus: normalizeString(pair.conflictStatus || pair.conflict_status, ''),
      decisionStatus: pair.decisionStatus,
      reviewerA: pair.reviewerA ? summarizeDecision(pair.reviewerA) : null,
      reviewerB: pair.reviewerB ? summarizeDecision(pair.reviewerB) : null,
      signatures: {
        reviewerA: normalizeString(pair.signatures && pair.signatures.reviewerA, ''),
        reviewerB: normalizeString(pair.signatures && pair.signatures.reviewerB, ''),
      },
      resolverDecision: pair.resolverDecision ? summarizeDecision(pair.resolverDecision) : null,
      updatedAt: normalizeString(pair.updatedAt || pair.updated_at, ''),
    };
  }

  function conflictToExportRow(conflictInput) {
    const conflict = conflictInput || {};
    const isQuality = normalizeString(conflict.conflictType || conflict.conflict_type, '') === 'quality';
    const reviewerA = conflict.reviewerA || {};
    const reviewerB = conflict.reviewerB || {};
    const resolver = conflict.resolverDecision || null;
    const differences = Array.isArray(conflict.differences)
      ? conflict.differences
      : conflict.signatures
        ? [{ field: normalizeString(conflict.field, 'human_decision'), reviewerA: conflict.signatures.reviewerA, reviewerB: conflict.signatures.reviewerB }]
        : [];

    return {
      schema_version: normalizeString(conflict.schemaVersion || conflict.schema_version, DUAL_REVIEW_SCHEMA_VERSION),
      conflict_id: normalizeString(conflict.conflictId || conflict.conflict_id, ''),
      conflict_type: normalizeString(conflict.conflictType || conflict.conflict_type, 'screening'),
      status: normalizeString(conflict.status, 'pending'),
      stage: normalizeString(conflict.stage, isQuality ? 'quality' : ''),
      record_id: normalizeString(conflict.recordId || conflict.record_id, ''),
      title: getRecordTitle(conflict.record || reviewerA.raw || reviewerB.raw),
      field: isQuality
        ? differences.map((difference) => normalizeString(difference.field, '')).filter(Boolean).join(';')
        : normalizeString(conflict.field, 'human_decision'),
      reviewer_a_id: normalizeString(reviewerA.reviewerId || reviewerA.reviewer_id, ''),
      reviewer_a_decision: isQuality ? summarizeQualityAssessmentForExport(reviewerA) : conflict.reviewerA ? decisionSignature(reviewerA) : '',
      reviewer_a_reason: isQuality ? '' : normalizeString(reviewerA.exclusionReason || reviewerA.exclusion_reason, ''),
      reviewer_b_id: normalizeString(reviewerB.reviewerId || reviewerB.reviewer_id, ''),
      reviewer_b_decision: isQuality ? summarizeQualityAssessmentForExport(reviewerB) : conflict.reviewerB ? decisionSignature(reviewerB) : '',
      reviewer_b_reason: isQuality ? '' : normalizeString(reviewerB.exclusionReason || reviewerB.exclusion_reason, ''),
      resolver_id: resolver ? normalizeString(resolver.reviewerId || resolver.reviewer_id, '') : '',
      final_decision: resolver ? (isQuality ? summarizeQualityAssessmentForExport(resolver) : decisionSignature(resolver)) : '',
      final_reason: resolver && !isQuality ? normalizeString(resolver.exclusionReason || resolver.exclusion_reason, '') : '',
      differences: JSON.stringify(differences),
      updated_at: normalizeString(conflict.updatedAt || conflict.updated_at, ''),
    };
  }

  function summarizeQualityAssessmentForExport(assessmentInput) {
    const assessment = assessmentInput && assessmentInput.raw
      ? assessmentInput
      : normalizeQualityAssessment(assessmentInput || {});
    const domains = assessment.domainJudgements && typeof assessment.domainJudgements === 'object'
      ? Object.keys(assessment.domainJudgements)
        .sort()
        .map((domainId) => `${domainId}:${assessment.domainJudgements[domainId]}`)
        .join(';')
      : '';

    return [
      `overall:${normalizeString(assessment.overallJudgement || assessment.overall_judgement, 'not_assessed')}`,
      `status:${normalizeString(assessment.status, 'not_started')}`,
      domains ? `domains:${domains}` : '',
    ].filter(Boolean).join('|');
  }

  function getRecordTitle(record) {
    const source = record && typeof record === 'object' ? record : {};
    return normalizeString(source.title || source.TI || source.T1 || source.name || '', '');
  }

  function summarizeConflicts(conflicts) {
    const summary = {
      total: 0,
      pending: 0,
      resolved: 0,
      byType: {},
      byStage: {},
    };

    (Array.isArray(conflicts) ? conflicts : []).forEach((conflict) => {
      const status = conflict && conflict.status === 'resolved' ? 'resolved' : 'pending';
      summary.total += 1;
      summary[status] += 1;
      increment(summary.byType, normalizeString(conflict && conflict.conflictType, 'unknown'));
      increment(summary.byStage, normalizeString(conflict && conflict.stage, 'unknown'));
    });

    return summary;
  }

  function increment(target, key) {
    target[key] = (target[key] || 0) + 1;
  }

  function csvCell(value) {
    if (value === null || value === undefined) {
      return '';
    }

    const raw = typeof value === 'object' ? JSON.stringify(value) : String(value);
    const text = typeof value === 'string' && /^[\s\u0000-\u001f]*[=+@-]/.test(raw) ? "'" + raw : raw;
    if (/[",\n\r]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
  }

  return {
    DUAL_REVIEW_SCHEMA_VERSION,
    DUAL_REVIEW_CONFLICT_EXPORT_COLUMNS,
    normalizeReviewSelection,
    normalizeScreeningDecision,
    normalizeScreeningDecisionRecord,
    createReviewerDecision,
    createResolverScreeningDecision,
    createResolverAuditEvent,
    createResolverQualityAssessment,
    createQualityConflictResolvedAuditEvent,
    getLatestScreeningDecisions,
    deriveScreeningStates,
    buildScreeningConflictQueue,
    buildScreeningAgreementPairs,
    buildQualityConflictQueue,
    buildExportGateStatus,
    buildDualReviewAgreementExport,
    summarizeConflicts,
    calculateAgreementMetrics,
    calculateScreeningAgreementMetrics,
    calculateCohensKappa,
    serializeDualReviewAgreementJson,
    serializeDualReviewConflictsCsv,
    isResolverDecision,
    decisionSignature,
    getReviewerSlot,
  };
});
