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
const QualityEngine = requireFromRepo(path.join(repoRoot, 'literature-screening-v2.2/quality-engine.js'));

async function loadFixtures() {
  const raw = await fs.readFile(path.join(repoRoot, 'tests/fixtures/quality/tier1-study-designs.json'), 'utf8');
  return JSON.parse(raw);
}

test('quality engine creates Tier 1 appraisal templates without a design-derived grade', async () => {
  const fixtures = await loadFixtures();
  const rct = fixtures.find((entry) => entry.id === 'fixture-rct');
  const review = fixtures.find((entry) => entry.id === 'fixture-review');

  const rctAssessment = QualityEngine.createQualityAssessment(rct.record);
  const reviewAssessment = QualityEngine.createQualityAssessment(review.record);

  assert.equal(rctAssessment.study_design, QualityEngine.STUDY_DESIGN_FAMILIES.RCT);
  assert.equal(rctAssessment.tool_family, QualityEngine.TOOL_FAMILIES.ROB2);
  assert.equal(rctAssessment.template_id, 'rct_rob2_v24_alpha');
  assert.equal(rctAssessment.domain_scores.length, 6);
  assert.equal(rctAssessment.evidence_initial, 'not_assessed');
  assert.equal(reviewAssessment.study_design, QualityEngine.STUDY_DESIGN_FAMILIES.SYSTEMATIC_REVIEW);
  assert.equal(reviewAssessment.tool_family, QualityEngine.TOOL_FAMILIES.AMSTAR_2);
  assert.equal(reviewAssessment.template_id, 'systematic_review_amstar2_robis_v24_alpha');
});

test('quality engine records high overall risk without inferring or downgrading outcome certainty', () => {
  const assessment = QualityEngine.createQualityAssessment(
    {
      id: 'risk-rct',
      title: 'Randomized trial with major bias concerns',
      abstract: 'This randomized controlled trial had significant allocation concerns.',
    },
    {
      overallRisk: 'high',
      status: QualityEngine.ASSESSMENT_STATUS.IN_PROGRESS,
    }
  );

  assert.equal(assessment.status, QualityEngine.ASSESSMENT_STATUS.IN_PROGRESS);
  assert.equal(assessment.evidence_initial, 'not_assessed');
  assert.equal(assessment.evidence_final, 'not_assessed');
  assert.equal(assessment.overall_risk, 'high');
  assert.deepEqual(assessment.evidence_adjustments, []);
});

test('quality engine hydrates assessment fields from import aliases', () => {
  const assessment = QualityEngine.createQualityAssessment({
    TI: 'Systematic review and meta-analysis of acupuncture for chronic pain',
    AB: 'We conducted a systematic review and meta-analysis of randomized trials.',
    TY: 'review',
    OT: ['acupuncture', 'meta-analysis'],
  });

  assert.equal(
    assessment.record_id,
    'Systematic review and meta-analysis of acupuncture for chronic pain'
  );
  assert.equal(
    assessment.title,
    'Systematic review and meta-analysis of acupuncture for chronic pain'
  );
  assert.equal(
    assessment.abstract,
    'We conducted a systematic review and meta-analysis of randomized trials.'
  );
  assert.equal(assessment.publication_type, 'review');
  assert.equal(
    assessment.study_design,
    QualityEngine.STUDY_DESIGN_FAMILIES.SYSTEMATIC_REVIEW
  );
  assert.equal(assessment.tool_family, QualityEngine.TOOL_FAMILIES.AMSTAR_2);
  assert.equal(assessment.evidence_initial, 'not_assessed');
});

test('quality engine serializes quality_appraisal.csv with domain rows and escaping', () => {
  const assessment = QualityEngine.createQualityAssessment(
    {
      id: 'record-rct',
      title: 'Randomized trial, with quote "marker"',
      abstract: 'A randomized controlled trial with blinded outcome assessment.',
    },
    {
      domainScores: [
        {
          domain_id: 'randomization',
          judgement: 'low_risk',
          supporting_quote: 'Random sequence generation described.',
          reviewer_note: 'Checked protocol.',
        },
      ],
      overallJudgement: 'some_concerns',
      status: QualityEngine.ASSESSMENT_STATUS.IN_PROGRESS,
      updatedAt: '2026-05-11T00:00:00.000Z',
    }
  );

  const csv = QualityEngine.serializeQualityAppraisalCsv([assessment]);
  const lines = csv.split('\n');

  assert.equal(
    lines[0],
    'assessment_id,record_id,title,study_type,tool_family,template_id,domain,judgement,supporting_quote,reviewer_note,overall_judgement,status,updated_at,design_candidate,design_source,appraisal_source,reviewer_id'
  );
  assert.equal(lines.length, 7);
  assert.match(csv, /qa-record-rct,record-rct,"Randomized trial, with quote ""marker""",rct,rob2,rct_rob2_v24_alpha,randomization,low_risk/);
  assert.match(csv, /allocation_concealment,not_assessed/);
  assert.match(csv, /some_concerns,in_progress,2026-05-11T00:00:00.000Z/);
});

test('quality_appraisal.csv reflects reviewer item-level edits', () => {
  const assessment = QualityEngine.createQualityAssessment(
    {
      id: 'record-editable',
      title: 'Cohort study with reviewer edits',
      abstract: 'A cohort study followed exposed and unexposed patients.',
    },
    {
      domainScores: [
        {
          domain_id: 'cohort_selection',
          judgement: 'high_risk',
          supporting_quote: 'Baseline imbalance reported on page 4.',
          reviewer_note: 'Reviewer changed from not_assessed after full-text check.',
        },
      ],
      overallJudgement: 'high_risk',
      status: QualityEngine.ASSESSMENT_STATUS.COMPLETED,
      updatedAt: '2026-05-11T08:00:00.000Z',
    }
  );

  const csv = QualityEngine.serializeQualityAppraisalCsv([assessment]);

  assert.match(csv, /cohort_selection,high_risk,Baseline imbalance reported on page 4\.,Reviewer changed from not_assessed after full-text check\.,high_risk,completed,2026-05-11T08:00:00\.000Z/);
  assert.match(csv, /comparability,not_assessed/);
});

test('quality engine serializes evidence_table.csv from included records and quality assessments', () => {
  const record = {
    id: 'record-evidence',
    title: 'Cohort study of hospital payment reform',
    authors: 'Chen A; Li B',
    year: '2024',
    abstract: 'A cohort study evaluated policy exposure and patient outcomes.',
    population: 'Tertiary hospital patients',
    exposure: 'Payment reform',
    comparator: 'Usual payment',
    primary_outcome: 'Length of stay',
    effect_measure: 'mean difference',
    effect_estimate: '-1.2 days',
  };
  const assessment = QualityEngine.createQualityAssessment(record, {
    recordId: 'record-evidence',
    reviewerId: 'A', appraisalSource: 'human', status: 'in_progress',
    overallJudgement: 'some_concerns',
    evidenceFinal: QualityEngine.EVIDENCE_LEVELS.LOW,
    notes: 'Needs manual GRADE confirmation.',
    updatedAt: '2026-05-11T00:00:00.000Z',
  });

  const csv = QualityEngine.serializeEvidenceTableCsv([record], [assessment]);
  const lines = csv.split('\n');

  assert.equal(
    lines[0],
    'record_id,title,authors,year,study_design,population,intervention,comparison,outcome,effect_measure,effect_estimate,quality_judgement,certainty_of_evidence,notes,design_candidate,design_source,appraisal_status,appraisal_source,reviewer_id,reported_judgement,reported_certainty,certainty_source,study_id,report_id,grade_reviewer_id'
  );
  assert.equal(lines.length, 2);
  assert.match(csv, /record-evidence,Cohort study of hospital payment reform,Chen A; Li B,2024,cohort,Tertiary hospital patients,Payment reform,Usual payment,Length of stay,mean difference,'-1\.2 days,some_concerns,not_assessed,Needs manual GRADE confirmation\.,cohort,rule_candidate,in_progress,human,A,some_concerns,low,legacy_unverified/);
});

test('quality engine serializes grade_summary.csv as a human-confirmed GRADE scaffold', () => {
  const records = [
    {
      id: 'record-grade-1',
      title: 'Randomized trial of exercise for pain',
      abstract: 'A randomized trial evaluated structured exercise.',
      population: 'Adults with chronic pain',
      intervention: 'Structured exercise',
      comparison: 'Usual care',
      outcome: 'Pain intensity',
      effect_measure: 'mean difference',
      effect_estimate: '-1.4 points',
    },
    {
      id: 'record-grade-2',
      title: 'Second randomized trial of exercise for pain',
      abstract: 'A randomized controlled trial evaluated supervised exercise.',
      population: 'Adults with chronic pain',
      intervention: 'Structured exercise',
      comparison: 'Usual care',
      outcome: 'Pain intensity',
      effect_measure: 'mean difference',
      effect_estimate: '-0.9 points',
    },
  ];
  const assessments = records.map((record) => QualityEngine.createQualityAssessment(record, {
    recordId: record.id,
    reviewerId: 'A', appraisalSource: 'human', status: 'in_progress',
    overallRisk: 'high',
    overallJudgement: 'some_concerns',
  }));

  const csv = QualityEngine.serializeGradeSummaryCsv(records, assessments);
  const lines = csv.split('\n');

  assert.equal(
    lines[0],
    'outcome,population,intervention,comparison,study_count,record_ids,study_designs,effect_summary,quality_judgement_summary,baseline_certainty,manual_grade_certainty,grade_status,downgrade_reasons,notes,report_count,study_count_status,grade_reviewer_id'
  );
  assert.equal(lines.length, 2);
  assert.match(csv, /Pain intensity,Adults with chronic pain,Structured exercise,Usual care,,record-grade-1; record-grade-2,rct \[rule_candidate\],mean difference -1\.4 points; mean difference -0\.9 points,some_concerns: 2,,,not_assessed,,Outcome-level GRADE requires separate human assessment\..*,2,unconfirmed,/);
});

test('M1 E2: a design hint never supplies a report or outcome certainty', () => {
  for (const title of ['A non-randomized intervention study', 'Randomized trial', 'Systematic review', '未知']) {
    const record = { id: 'R', title };
    const assessment = QualityEngine.createQualityAssessment(record);
    assert.equal(assessment.status, 'not_started');
    assert.equal(assessment.design_source, 'rule_candidate');
    assert.equal(assessment.evidence_final, 'not_assessed');
    assert.equal(assessment.overall_judgement, 'not_assessed');
    for (const input of [[], [assessment]]) {
      const [row] = QualityEngine.flattenEvidenceTableRows([record], input);
      const [grade] = QualityEngine.flattenGradeSummaryRows([record], input);
      assert.equal(row.certainty_of_evidence, 'not_assessed');
      assert.equal(row.quality_judgement, 'not_assessed');
      assert.equal(grade.baseline_certainty, '');
      assert.equal(grade.manual_grade_certainty, '');
      assert.equal(grade.grade_status, 'not_assessed');
    }
  }
});

test('M1 E2: preserve old values and custom domains on repeated hydration, never transfer them into GRADE', () => {
  const record = { id: 'r', title: 'Non-randomized trial', outcome: 'Pain' };
  const legacy = {
    record_id: 'r', status: 'complete', study_design: 'rct', tool_family: 'old_tool',
    evidence_final: 'high', evidence_initial: 'high', overall_judgement: 'some_concerns',
    domains: [{ domain_id: 'custom', judgement: 'high_risk', supporting_quote: 'P < 0.05, P > 0.10' }],
    reviewer_assessments: { A: { notes: 'retain' } }, notes: 'saved', unfamiliar: 'retained',
    evidence_adjustments: [{ direction: 'downgrade', steps: 1, reason: 'prior' }],
  };
  const stored = structuredClone(legacy);
  const restored = QualityEngine.restoreQualityAssessment(record, legacy);
  assert.deepEqual(QualityEngine.restoreQualityAssessment(record, restored), restored);
  assert.deepEqual(legacy, stored);
  for (const [key, value] of Object.entries(legacy)) assert.deepEqual(restored[key], value, key);
  assert.equal(restored.design_source, 'legacy_unverified');
  assert.equal(restored.design_candidate, 'non_randomized_intervention');
  const [row] = QualityEngine.flattenEvidenceTableRows([record], [restored]);
  assert.equal(row.reported_certainty, 'high');
  assert.equal(row.certainty_source, 'legacy_unverified');
  assert.equal(row.certainty_of_evidence, 'not_assessed');
  assert.equal(row.appraisal_source, 'legacy_unverified');
  assert.match(QualityEngine.serializeQualityAppraisalCsv([restored]), /custom,high_risk,"P < 0.05, P > 0.10"/);
  const [grade] = QualityEngine.flattenGradeSummaryRows([record], [restored]);
  assert.equal(grade.grade_status, 'needs_confirmation');
  assert.equal(grade.manual_grade_certainty, '');
  assert.equal(grade.baseline_certainty, '');
});

test('M1 E2: separate human study appraisal, model suggestion and reviewer override', () => {
  const record = { id: 'r', title: 'Randomized trial', outcome: 'Pain' };
  const human = QualityEngine.createQualityAssessment(record, {
    overallJudgement: 'low_risk', reviewerId: 'A', appraisalSource: 'human',
    status: 'completed', evidenceFinal: 'moderate', overrideReason: 'original note',
  });
  const [row] = QualityEngine.flattenEvidenceTableRows([record], [human]);
  assert.equal(row.reported_certainty, 'moderate');
  assert.equal(row.certainty_source, 'reviewer_override');
  assert.equal(row.certainty_of_evidence, 'not_assessed');
  assert.equal(row.quality_judgement, 'low_risk');
  assert.equal(row.appraisal_source, 'human');
  const ai = { ...human, appraisal_source: 'model_suggestion', certainty_source: 'model_suggestion' };
  const [unconfirmed] = QualityEngine.flattenEvidenceTableRows([record], [ai]);
  assert.equal(unconfirmed.quality_judgement, 'not_assessed');
  assert.equal(unconfirmed.appraisal_source, 'model_suggestion');
  assert.equal(unconfirmed.certainty_of_evidence, 'not_assessed');
  assert.equal(unconfirmed.certainty_source, 'model_suggestion');
  assert.equal(QualityEngine.flattenGradeSummaryRows([record], [human])[0].manual_grade_certainty, '');
});

test('M1 E2: explicit review-level GRADE N/A is independent from domain N/A, mixed/unsigned markers fail closed', () => {
  const records = [{ id: 'a', outcome: 'Pain' }, { id: 'b', outcome: 'Pain' }];
  const assessments = records.map((record) => QualityEngine.createQualityAssessment(record, {
    overallJudgement: 'not_applicable', status: 'complete', reviewerId: 'A', appraisalSource: 'human',
  }));
  const grade = () => QualityEngine.flattenGradeSummaryRows(records, assessments)[0];
  assert.equal(grade().grade_status, 'not_assessed');
  assessments.forEach(a => { a.grade_applicability = 'not_applicable'; });
  assert.notEqual(grade().grade_status, 'not_applicable');
  assessments[0].grade_applicability_source = 'human';
  assessments[0].grade_reviewer_id = 'A';
  assert.notEqual(grade().grade_status, 'not_applicable');
  assessments[1].grade_applicability_source = 'human';
  assessments[1].grade_reviewer_id = 'A';
  assert.equal(grade().grade_status, 'not_applicable');
  assert.equal(grade().manual_grade_certainty, '');
  assert.equal(grade().grade_reviewer_id, 'A');
  assert.equal(QualityEngine.flattenEvidenceTableRows(records, assessments)[0].certainty_of_evidence, 'not_applicable');
});

test('M1 E2: missing outcomes stay separate; reports are not counted as independent studies', () => {
  const records = [{ id: 'a' }, { id: 'b' }];
  assert.equal(QualityEngine.flattenGradeSummaryRows(records, []).length, 2);
  records.forEach(r => { r.outcome = 'Pain'; });
  let [group] = QualityEngine.flattenGradeSummaryRows(records, []);
  assert.equal(group.study_count, '');
  assert.equal(group.study_count_status, 'unconfirmed');
  assert.equal(group.report_count, '2');
  records[0].study_id = 'S';
  records[1].studyId = 'S';
  [group] = QualityEngine.flattenGradeSummaryRows(records, []);
  assert.equal(group.study_count, '1');
  assert.equal(group.study_count_status, 'confirmed');
  assert.equal(group.report_count, '2');
  const stale = QualityEngine.createQualityAssessment(records[0]);
  assert.deepEqual(QualityEngine.flattenEvidenceTableRows([], [stale]), []);
  assert.deepEqual(QualityEngine.flattenGradeSummaryRows([], [stale]), []);
});

test('M1 E2: quality exports protect spreadsheets without changing source values or numeric effects', () => {
  const record = { id: 'a', title: '=1+2', outcome: '+unsafe', effect_estimate: -1.2 };
  const assessment = QualityEngine.createQualityAssessment(record, { notes: ' @formula' });
  const csv = QualityEngine.serializeEvidenceTableCsv([record], [assessment]);
  assert.match(csv, /'=1\+2/);
  assert.match(csv, /'@formula/);
  assert.match(csv, /,-1\.2,/);
  assert.match(QualityEngine.serializeGradeSummaryCsv([record], [assessment]), /'\+unsafe/);
  assert.match(QualityEngine.serializeQualityAppraisalCsv([assessment]), /'=1\+2/);
  assert.equal(record.title, '=1+2');
});

test('M1 E2: multiply claimed report IDs retain distinct records, without a confirmed study count', () => {
  for (const secondStudy of ['S1', 'S2']) {
    const records = [
      { record_id: 'a', report_id: 'P1', study_id: 'S1', outcome: 'Pain' },
      { record_id: 'b', report_id: 'P1', study_id: secondStudy, outcome: 'Pain' },
    ];
    const [row] = QualityEngine.flattenGradeSummaryRows(records, []);
    assert.equal(row.report_count, '2');
    assert.equal(row.study_count, '');
    assert.equal(row.study_count_status, 'unconfirmed');
    assert.equal(row.grade_status, 'not_assessed');
    assert.equal(row.manual_grade_certainty, '');
    records[1].outcome = 'Function';
    const separate = QualityEngine.flattenGradeSummaryRows(records, []);
    assert.equal(separate.length, 2);
    assert.ok(separate.every((entry) => entry.report_count === '1' && entry.study_count_status === 'unconfirmed'));
  }
});

test('M1 E2: hydration must not invent reviewer timestamps or promote an old grade after a later appraisal edit', () => {
  const stored = { recordId: 'R', evidence_final: 'high', override_reason: 'old', domains: [{ id: 'x', score: 'low_risk' }] };
  const restored = QualityEngine.restoreQualityAssessment(null, stored);
  assert.equal(restored.updated_at, '');
  assert.equal(restored.certainty_source, 'legacy_unverified');
  const edited = QualityEngine.restoreQualityAssessment(null, { ...restored, reviewer_id: 'B', appraisal_source: 'human' });
  assert.equal(edited.certainty_source, 'legacy_unverified');
  assert.equal(edited.evidence_final, 'high');
  assert.equal(QualityEngine.flattenQualityAppraisalRows([edited])[0].domain, 'x');
});
