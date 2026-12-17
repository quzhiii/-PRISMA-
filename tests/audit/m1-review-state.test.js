const test = require('node:test');
const assert = require('node:assert/strict');
const dual = require('../../literature-screening-v2.2/dual-review-engine.js');
const audit = require('../../literature-screening-v2.2/audit-engine.js');
const handoff = require('../../literature-screening-v2.2/reviewer-bundle-engine.js');
const options = { reviewMode: 'dual', projectId: 'p' };
const records = [{ id: 'r', title: 'Synthetic' }];
const now = '2026-12-17T00:00:00.000Z';
function decision(slot, value, extra = {}) {
  return audit.createScreeningDecision({
    projectId: 'p', recordId: 'r', stage: 'full_text', decisionId: slot, reviewerId: 'reviewer_' + slot,
    decision: value, decidedAt: now, updatedAt: now, source: 'human', ...extra,
  });
}
const A = decision('A', 'include');
const B = decision('B', 'exclude', { exclusionReason: 'wrong_population' });
const resolve = (a, b, extra = {}) => dual.createResolverScreeningDecision(
  dual.buildScreeningConflictQueue([a, b], records, options)[0],
  { projectId: 'p', decision: 'include', updatedAt: now, ...extra }
);
const state = (rows, opts = options) => dual.deriveScreeningStates(rows, records, opts).find(d => d.recordId === 'r' && d.stage === 'full_text');
const gate = (rows, opts = options) => dual.buildExportGateStatus({
  screeningConflicts: dual.buildScreeningConflictQueue(rows, records, opts),
});
const counted = (rows, opts = options) => audit.getCountableDecisions(rows, opts).filter(d => d.stage === 'full_text');

test('M1 E4: no default inclusion, unknown/cleared legacy selections require confirmation', () => {
  for (const raw of ['', '  ', undefined, null, 'unsupported-value']) assert.equal(dual.normalizeReviewSelection(raw).decision, 'pending');
  assert.equal(dual.normalizeReviewSelection('__include__').decision, 'include');
  assert.equal(dual.normalizeReviewSelection('__not_retrieved__').decision, 'not_retrieved');
  assert.equal(dual.normalizeReviewSelection('other custom reason', { exclusionReasons: ['other custom reason'] }).decision, 'exclude');
  const implicit = { ...A, metadata: { originalSelection: '' } };
  assert.equal(gate([implicit, decision('B', 'include')]).status, 'warning');
  assert.equal(counted([implicit, decision('B', 'include')]).length, 0);
});

test('M1 E4: pending A, B, both and uncertain do not pass; single and dual are separate', () => {
  for (const [rows, status] of [[[], 'pending_both'], [[A], 'pending_B'], [[B], 'pending_A'], [[A, decision('B','pending')], 'pending_B']]) {
    assert.equal(gate(rows).status, 'warning');
    assert.equal(gate(rows).pendingReviewCount, 1);
    assert.equal(gate(rows).unresolvedConflictCount, 0);
    assert.equal(state(rows).status, status);
    assert.equal(counted(rows).length, 0);
  }
  assert.equal(audit.calculatePrismaCountsFromDecisions([A], []).fullTextIncluded, 0);
  assert.equal(dual.buildDualReviewAgreementExport({ screeningDecisions: [A], records }).exportGate.status, 'warning');
  assert.equal(gate([decision('A','uncertain'),decision('B','uncertain')]).status, 'warning');
  const single = decision('1','include');
  assert.equal(counted([single], {reviewMode:'single'}).length, 1);
  assert.equal(counted([single], options).length, 0);
  assert.equal(counted([A], {reviewMode:'single'}).length, 0);
  assert.equal(counted([{...A, source:'rule'}, decision('B','include')]).length, 0);
  assert.equal(counted([{...A, source:'ai'}, decision('B','include')]).length, 0);
});

test('M1 E4: one effective decision, same-tick revision/ID/reason changes invalidate a bound resolver', () => {
  const R = resolve(A, B);
  const original = [A, B, R];
  assert.equal(R.metadata.reviewerA.decisionId, A.decisionId);
  assert.equal(state(original).status, 'resolved');
  assert.equal(gate(original).status, 'clear');
  assert.equal(counted(original)[0].decision, 'include');
  for (const edit of [
    { decisionId: 'other-id' }, { exclusionReason: 'wrong_outcome' }, { metadata: { revision: 2 } },
    { metadata: {originalReason: 'custom correction'} }, { notes: 'changed reason' }, { updatedAt: '2026-12-17T00:00:01.000Z' },
  ]) {
    const rows = [R, {...B, ...edit}, A];
    assert.equal(state(rows).status, 'reopened');
    assert.equal(dual.buildScreeningConflictQueue(rows, records, options)[0].resolverDecision, null);
    assert.equal(dual.buildScreeningAgreementPairs(rows, records, options)[0].resolverDecision, null);
    assert.equal(dual.calculateScreeningAgreementMetrics(rows, records, options).resolvedDisagreementCount, 0);
    assert.equal(gate(rows).status, 'warning');
    assert.equal(counted(rows).length, 0);
  }
  assert.equal(dual.calculateScreeningAgreementMetrics(original, records, options).percentAgreement, 0);
  assert.equal(state([A,B,{...R, metadata:{resolverAction:true}}]).status, 'reopened');
  assert.equal(state([A,B,{...R, projectId:'other'}]).status, 'conflict');
  assert.equal(state([A,B,{...R, stage:'title_abstract'}]).status, 'conflict');
  assert.equal(state([A,{...B, projectId:'other'},R]).status, 'pending_B');
  assert.equal(gate([A,B,resolve(A,B,{decision:'pending'})]).status, 'warning');
});

test('M1 E4: agreement supersedes historical resolver, not retrieved differs from exclusion', () => {
  const R = resolve(A, B);
  const bothExclude = [R, B, decision('A','exclude',{exclusionReason:B.exclusionReason})];
  assert.equal(audit.calculatePrismaCountsFromDecisions(bothExclude, []).fullTextIncluded, 0);
  assert.equal(state(bothExclude).status, 'agree_exclude');
  assert.equal(state(bothExclude).resolverDecision, null);
  assert.equal(counted(bothExclude).length, 1);
  assert.equal(counted(bothExclude)[0].decision, 'exclude');
  assert.equal(state([A, decision('B','include')]).status, 'agree_include');
  const missing = [decision('A','not_retrieved'),decision('B','not_retrieved')];
  assert.equal(state(missing).status, 'agree_not_retrieved');
  assert.equal(gate(missing).status, 'clear');
  assert.equal(counted(missing)[0].decision, 'not_retrieved');
  const other = slot => decision(slot, 'exclude', { exclusionReason:'other', metadata: {originalReason:'reason-'+slot} });
  assert.equal(state([other('A'),other('B')]).status, 'conflict');
});

function project(decisions = []) {
  return { currentProjectId:'p', uploadedData:records, uploadedFiles:[], projectManifest:{projectId:'p'},
    screeningResults:{ fulltextRecords:records, included:records, excluded:[], counts:{} }, screeningDecisions:decisions };
}
function pack(...decisions) {
  return handoff.createReviewerDecisionBundle(project(decisions), {reviewerId:'reviewer_B'});
}

test('M1 E4: duplicate, stale, simultaneous divergent, wrong-project and out-of-scope packages cannot overwrite a newer review', () => {
  const v1 = {...B, metadata:{ revision:1 }};
  const v2 = {...B, decision:'include', metadata:{revision:2}};
  const merged = handoff.applyReviewerDecisionBundle(project([A]), pack(v2));
  assert.equal(state(merged.screeningDecisions).status, 'agree_include');
  for (const bad of [
    pack(v2), pack(v1), pack({...B, metadata:{revision:2}}), pack({...v2,projectId:'other'}),
    pack({...v2,recordId:'other'}), pack({...v2, metadata:{resolverAction:true}}), pack(v2,v2),
    {...pack(v2), decisionsHash:undefined, integrity:undefined, bundleId:undefined},
  ]) {
    assert.throws(() => handoff.applyReviewerDecisionBundle(merged, bad), { code:'invalid_reviewer_bundle' });
  }
  const stale = {...B,updatedAt:'2026-11-30T00:00:00.000Z'};
  assert.throws(() => handoff.applyReviewerDecisionBundle(project([B]), pack(stale)), { code:'invalid_reviewer_bundle' });
  assert.equal(state(merged.screeningDecisions).status, 'agree_include');
});

test('M1 E4: seed discloses no review draft, judgement, status, prior assignment, or history, including after finalization', () => {
  const owner = project([A]);
  owner.screeningResults.included = [];
  owner.screeningResults.excluded = [{...records[0],_exclude_stage:'fulltext',_exclude_reason:'secret value'}];
  owner.screeningResults.manualReviewDraft = {0:'secret value'};
  owner.screeningResults.studyMappings = {r:'secret value'};
  owner.screeningResults.counts = {included:0, secret:'secret value'};
  owner.screeningResults.reviewerSeedSlot = 'A';
  owner.projectManifest.reviewers = [{name:'secret value'}];
  owner.projectManifest.aiUsageRegistry = [{endpoint:'secret value'}];
  const seed = handoff.createCollaborationSeedPackage(owner, {reviewerId:'reviewer_B'});
  assert.doesNotMatch(JSON.stringify(seed), /secret value/);
  assert.deepEqual(seed.screeningResults.fulltextRecords, records);
  const context = handoff.applyCollaborationSeedPackage({}, JSON.parse(JSON.stringify(seed)));
  assert.equal(context.screeningResults.reviewerSeedSlot, 'B');
  assert.equal(context.currentStep,4);
  assert.throws(() => handoff.applyCollaborationSeedPackage({}, {...seed, screeningResults:{...seed.screeningResults, manualReviewDraft:{0:'include'}}}));
  assert.throws(() => handoff.applyReviewerDecisionBundle(owner,seed));
});

test('M1 E4: single review never pairs reviewer_1 with itself or implies a kappa', () => {
  const report = dual.buildDualReviewAgreementExport({
    records, screeningDecisions: [decision('1','include')], options: { reviewMode: 'single' },
  });
  assert.equal(report.reviewMode, 'single');
  assert.equal(report.screening.metrics.pairCount, 0);
  assert.equal(report.screening.metrics.kappa, null);
  assert.equal(report.screening.metrics.percentAgreement, null);
  assert.equal(report.screening.progress[0].status, 'single_include');
});

test('M1 E4: no pairs or identical single-category pairs have undefined kappa, not 0/1', () => {
  const noPairs = dual.calculateScreeningAgreementMetrics([A], records, options);
  for (const key of ['observedAgreement','expectedAgreement','percentAgreement','percentAgreementPercent','kappa']) {
    assert.equal(noPairs[key], null);
  }
  const same = [A, decision('B','include')];
  const json = JSON.parse(dual.serializeDualReviewAgreementJson({ screeningDecisions:same, records, options }));
  assert.equal(json.screening.metrics.pairCount, 1);
  assert.equal(json.screening.metrics.percentAgreement, 1);
  assert.equal(json.screening.metrics.expectedAgreement, 1);
  assert.equal(json.screening.metrics.kappa, null);
  const mixed = dual.calculateAgreementMetrics(['include','not_retrieved'], ['include','not_retrieved']);
  assert.equal(mixed.kappa, 1);
  const opposed = dual.calculateAgreementMetrics(['include','not_retrieved'], ['not_retrieved','include']);
  assert.equal(opposed.kappa, -1);
});
