(function (root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }

  if (root && typeof root === 'object') {
    root.QualityEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STUDY_DESIGN_FAMILIES = Object.freeze({
    RCT: 'rct',
    SYSTEMATIC_REVIEW: 'systematic_review',
    COHORT: 'cohort',
    CASE_CONTROL: 'case_control',
    CROSS_SECTIONAL: 'cross_sectional',
    DIAGNOSTIC_ACCURACY: 'diagnostic_accuracy',
    NON_RANDOMIZED_INTERVENTION: 'non_randomized_intervention',
    OBSERVATIONAL: 'observational',
    QUASI_EXPERIMENTAL: 'quasi_experimental',
    PROTOCOL: 'protocol',
    CASE_REPORT: 'case_report',
    CASE_SERIES: 'case_series',
    OTHER: 'other',
  });

  const TOOL_FAMILIES = Object.freeze({
    ROB2: 'rob2',
    ROBINS_I: 'robins_i',
    NEWCASTLE_OTTAWA_SCALE: 'newcastle_ottawa_scale',
    JBI: 'jbi',
    QUADAS_2: 'quadas_2',
    AMSTAR_2: 'amstar_2',
    ROB2_LITE: 'rob2_lite',
    AMSTAR2_LITE: 'amstar2_lite',
    JBI_NOS_LITE: 'jbi_nos_lite',
    ROBINS_I_LITE: 'robins_i_lite',
    CASE_REPORT_LITE: 'case_report_lite',
    GENERIC: 'generic_quality_shell',
  });

  const EVIDENCE_LEVELS = Object.freeze({
    HIGH: 'high',
    MODERATE: 'moderate',
    LOW: 'low',
    VERY_LOW: 'very_low',
  });

  const ASSESSMENT_STATUS = Object.freeze({
    NOT_STARTED: 'not_started',
    QUEUED: 'queued',
    IN_PROGRESS: 'in_progress',
    COMPLETE: 'complete',
    COMPLETED: 'completed',
    NEEDS_FULL_TEXT: 'needs_full_text',
  });

  const QUALITY_APPRAISAL_SCHEMA_VERSION = 'quality_appraisal.m1';
  const QUALITY_TEMPLATE_VERSION = 'v2.4-alpha';
  const QUALITY_JUDGEMENT_OPTIONS = Object.freeze([
    'low_risk',
    'some_concerns',
    'high_risk',
    'unclear',
    'not_applicable',
    'not_assessed',
  ]);
  const QUALITY_EXPORT_COLUMNS = Object.freeze([
    'assessment_id',
    'record_id',
    'title',
    'study_type',
    'tool_family',
    'template_id',
    'domain',
    'judgement',
    'supporting_quote',
    'reviewer_note',
    'overall_judgement',
    'status',
    'updated_at',
    'design_candidate',
    'design_source',
    'appraisal_source',
    'reviewer_id',
  ]);
  const EVIDENCE_TABLE_SCHEMA_VERSION = 'evidence_table.m1';
  const EVIDENCE_TABLE_COLUMNS = Object.freeze([
    'record_id',
    'title',
    'authors',
    'year',
    'study_design',
    'population',
    'intervention',
    'comparison',
    'outcome',
    'effect_measure',
    'effect_estimate',
    'quality_judgement',
    'certainty_of_evidence',
    'notes',
    'design_candidate',
    'design_source',
    'appraisal_status',
    'appraisal_source',
    'reviewer_id',
    'reported_judgement',
    'reported_certainty',
    'certainty_source',
    'study_id',
    'report_id',
    'grade_reviewer_id',
  ]);
  const GRADE_SUMMARY_SCHEMA_VERSION = 'grade_summary.m1';
  const GRADE_SUMMARY_COLUMNS = Object.freeze([
    'outcome',
    'population',
    'intervention',
    'comparison',
    'study_count',
    'record_ids',
    'study_designs',
    'effect_summary',
    'quality_judgement_summary',
    'baseline_certainty',
    'manual_grade_certainty',
    'grade_status',
    'downgrade_reasons',
    'notes',
    'report_count',
    'study_count_status',
    'grade_reviewer_id',
  ]);

  const QUALITY_APPRAISAL_TEMPLATES = Object.freeze({
    [STUDY_DESIGN_FAMILIES.RCT]: createQualityTemplate({
      template_id: 'rct_rob2_v24_alpha',
      study_type: STUDY_DESIGN_FAMILIES.RCT,
      recommended_tool_family: TOOL_FAMILIES.ROB2,
      alternative_tool_families: [],
      required_fields: [
        'randomization',
        'allocation_concealment',
        'blinding',
        'missing_data',
        'outcome_measurement',
        'selective_reporting',
      ],
      domains: [
        ['randomization', 'Randomization process'],
        ['allocation_concealment', 'Allocation concealment'],
        ['blinding', 'Blinding of participants, personnel, or assessors'],
        ['missing_data', 'Missing outcome data'],
        ['outcome_measurement', 'Outcome measurement'],
        ['selective_reporting', 'Selective reporting'],
      ],
      notes: 'Use for randomized trials. Do not assign final risk automatically from title or abstract alone.',
      export_format: QUALITY_EXPORT_COLUMNS,
    }),
    [STUDY_DESIGN_FAMILIES.COHORT]: createQualityTemplate({
      template_id: 'cohort_robins_i_nos_v24_alpha',
      study_type: STUDY_DESIGN_FAMILIES.COHORT,
      recommended_tool_family: TOOL_FAMILIES.ROBINS_I,
      alternative_tool_families: [TOOL_FAMILIES.NEWCASTLE_OTTAWA_SCALE],
      required_fields: [
        'cohort_selection',
        'exposure_measurement',
        'comparability',
        'outcome_assessment',
        'follow_up_adequacy',
      ],
      domains: [
        ['cohort_selection', 'Cohort selection'],
        ['exposure_measurement', 'Exposure measurement'],
        ['comparability', 'Comparability and confounding'],
        ['outcome_assessment', 'Outcome assessment'],
        ['follow_up_adequacy', 'Follow-up adequacy'],
      ],
      notes: 'Use for prospective or retrospective cohort studies. Record design direction in reviewer notes.',
      export_format: QUALITY_EXPORT_COLUMNS,
    }),
    [STUDY_DESIGN_FAMILIES.CASE_CONTROL]: createQualityTemplate({
      template_id: 'case_control_nos_jbi_v24_alpha',
      study_type: STUDY_DESIGN_FAMILIES.CASE_CONTROL,
      recommended_tool_family: TOOL_FAMILIES.NEWCASTLE_OTTAWA_SCALE,
      alternative_tool_families: [TOOL_FAMILIES.JBI],
      required_fields: [
        'case_definition',
        'control_selection',
        'exposure_ascertainment',
        'matching_or_comparability',
        'non_response',
      ],
      domains: [
        ['case_definition', 'Case definition'],
        ['control_selection', 'Control selection'],
        ['exposure_ascertainment', 'Exposure ascertainment'],
        ['matching_or_comparability', 'Matching or comparability'],
        ['non_response', 'Non-response'],
      ],
      notes: 'Use for case-control studies. Record case and control source details before final judgement.',
      export_format: QUALITY_EXPORT_COLUMNS,
    }),
    [STUDY_DESIGN_FAMILIES.CROSS_SECTIONAL]: createQualityTemplate({
      template_id: 'cross_sectional_jbi_axis_v24_alpha',
      study_type: STUDY_DESIGN_FAMILIES.CROSS_SECTIONAL,
      recommended_tool_family: TOOL_FAMILIES.JBI,
      alternative_tool_families: ['axis'],
      required_fields: [
        'sampling_frame',
        'sample_size',
        'measurement_validity',
        'confounders',
        'response_rate',
      ],
      domains: [
        ['sampling_frame', 'Sampling frame'],
        ['sample_size', 'Sample size and representativeness'],
        ['measurement_validity', 'Measurement validity'],
        ['confounders', 'Confounders'],
        ['response_rate', 'Response rate'],
      ],
      notes: 'Use for surveys, prevalence studies, and cross-sectional association studies.',
      export_format: QUALITY_EXPORT_COLUMNS,
    }),
    [STUDY_DESIGN_FAMILIES.DIAGNOSTIC_ACCURACY]: createQualityTemplate({
      template_id: 'diagnostic_accuracy_quadas2_v24_alpha',
      study_type: STUDY_DESIGN_FAMILIES.DIAGNOSTIC_ACCURACY,
      recommended_tool_family: TOOL_FAMILIES.QUADAS_2,
      alternative_tool_families: [],
      required_fields: [
        'patient_selection',
        'index_test',
        'reference_standard',
        'flow_and_timing',
        'applicability_concerns',
      ],
      domains: [
        ['patient_selection', 'Patient selection'],
        ['index_test', 'Index test'],
        ['reference_standard', 'Reference standard'],
        ['flow_and_timing', 'Flow and timing'],
        ['applicability_concerns', 'Applicability concerns'],
      ],
      notes: 'Use for diagnostic accuracy studies. Separate risk of bias from applicability concerns.',
      export_format: QUALITY_EXPORT_COLUMNS,
    }),
    [STUDY_DESIGN_FAMILIES.SYSTEMATIC_REVIEW]: createQualityTemplate({
      template_id: 'systematic_review_amstar2_robis_v24_alpha',
      study_type: STUDY_DESIGN_FAMILIES.SYSTEMATIC_REVIEW,
      recommended_tool_family: TOOL_FAMILIES.AMSTAR_2,
      alternative_tool_families: ['robis'],
      required_fields: [
        'protocol',
        'search_strategy',
        'study_selection',
        'data_extraction',
        'risk_of_bias',
        'synthesis_method',
        'publication_bias',
      ],
      domains: [
        ['protocol', 'Protocol registered or justified'],
        ['search_strategy', 'Search strategy'],
        ['study_selection', 'Study selection'],
        ['data_extraction', 'Data extraction'],
        ['risk_of_bias', 'Risk of bias appraisal'],
        ['synthesis_method', 'Synthesis method'],
        ['publication_bias', 'Publication bias'],
      ],
      notes: 'Use for systematic reviews, meta-analyses, and umbrella-review source reviews.',
      export_format: QUALITY_EXPORT_COLUMNS,
    }),
  });

  function createQualityTemplate(input) {
    const template = input || {};
    return Object.freeze({
      template_id: template.template_id,
      study_type: template.study_type,
      recommended_tool_family: template.recommended_tool_family,
      alternative_tool_families: Object.freeze((template.alternative_tool_families || []).slice()),
      required_fields: Object.freeze((template.required_fields || []).slice()),
      judgement_options: QUALITY_JUDGEMENT_OPTIONS,
      domains: Object.freeze((template.domains || []).map((domain, index) => Object.freeze({
        domain_id: domain[0],
        label: domain[1],
        required: true,
        order: index + 1,
      }))),
      notes: template.notes || '',
      export_format: Object.freeze((template.export_format || QUALITY_EXPORT_COLUMNS).slice()),
      version: QUALITY_TEMPLATE_VERSION,
      schema_version: QUALITY_APPRAISAL_SCHEMA_VERSION,
    });
  }

  const GENERIC_QUALITY_TEMPLATE = createQualityTemplate({
    template_id: 'generic_quality_shell_v24_alpha',
    study_type: STUDY_DESIGN_FAMILIES.OTHER,
    recommended_tool_family: TOOL_FAMILIES.GENERIC,
    alternative_tool_families: [],
    required_fields: [
      'general_quality_notes',
    ],
    domains: [
      ['general_quality_notes', 'General quality notes'],
    ],
    notes: 'Use only when the study design is not yet confirmed. Replace with a study-design template before final reporting when possible.',
    export_format: QUALITY_EXPORT_COLUMNS,
  });

  function getAssessmentRecordId(record, fallbackIndex) {
    const candidate = pickFirstNonEmpty(
      record && record.record_id,
      record && record.recordId,
      record && record.id,
      record && record._engine_record_id,
      getRecordDoi(record),
      getRecordTitle(record)
    );

    if (candidate) {
      return String(candidate).trim();
    }

    return `record-${Number.isFinite(fallbackIndex) ? fallbackIndex + 1 : Date.now()}`;
  }

  function getRecordTitle(record) {
    return readRecordField(record, ['title', 'TI', 'T1', 'dc:title', 'dcterms:title']);
  }

  function getRecordAbstract(record) {
    return readRecordField(record, ['abstract', 'AB', 'N2', 'dcterms:abstract', 'dc:description', 'Abstract Note', 'Notes']);
  }

  function getRecordKeywords(record) {
    return readRecordField(record, ['keywords', 'KW', 'OT', 'keyword', 'Manual Tags', 'Automatic Tags']);
  }

  function getRecordPublicationType(record) {
    return readRecordField(record, ['publication_type', 'type', 'TY', 'PT', 'z:itemType']);
  }

  function getRecordStudyDesign(record) {
    return readRecordField(record, ['study_design', 'studyDesign']);
  }

  function getRecordDoi(record) {
    return readRecordField(record, ['doi', 'DOI', 'DO', 'identifier_raw']);
  }

  // These cues only select a candidate template. A sample, blinding or an
  // isolated mention of "randomized" is not evidence of random allocation.
  function detectStudyDesignFamily(recordOrText) {
    const record = typeof recordOrText === 'string' ? { title: recordOrText } : (recordOrText || {});
    const clean = (text) => normalizeText(text).replace(/[‐‑‒–—−_]/g, '-');
    const title = clean(getRecordTitle(record));
    const type = clean(getRecordPublicationType(record));
    const body = clean([getRecordAbstract(record), getRecordKeywords(record), getRecordStudyDesign(record)].join(' '));
    const d = STUDY_DESIGN_FAMILIES;

    if (/\bprotocol\b|研究方案|试验方案|試驗方案|研究計畫/.test(title + ' ' + type)
        || /\b(?:this|study|trial|review) protocol (?:describes|for|outlines)\b|本研究方案/.test(body)) return d.PROTOCOL;

    function candidate(text) {
      if (/systematic (?:literature )?review|meta[- ]analysis|系统综述|荟萃分析|meta\s*分析/.test(text)) return d.SYSTEMATIC_REVIEW;
      if (/case series|病例系列/.test(text)) return d.CASE_SERIES;
      if (/case report|病例报告/.test(text)) return d.CASE_REPORT;
      if (/quasi[- ]?(?:experiment|random)|interrupted time series|differences?[- ]in[- ]differences?|准实验|类实验|中断时间序列|双重差分/.test(text)) return d.QUASI_EXPERIMENTAL;
      if (/case[- ]?control|病例对照/.test(text)) return d.CASE_CONTROL;
      if (/cross[- ]?sectional|survey study|横断面/.test(text)) return d.CROSS_SECTIONAL;
      if (/\bcohort\b|队列研究|回顾性队列/.test(text)) return d.COHORT;
      if (/\bobservational\b|观察性研究/.test(text)) return d.OBSERVATIONAL;
      if (/\bnon[- ]?randomi[sz]ed sampl|(?:非|未)随机(?:抽取|抽样)/.test(text)) return d.OTHER;
      if (/\b(?:non[- ]?|not (?:a |an )?|without )randomi[sz](?:ed|ation)|\bnot (?:randomly (?:assigned|allocated)|an? rct)\b|(?:非|未|没有|并非|不)(?:采用|进行|经|用)?随机/.test(text)) return d.NON_RANDOMIZED_INTERVENTION;
      if (/diagnostic accuracy|index test|reference standard|quadas|诊断准确性|诊断试验/.test(text)) return d.DIAGNOSTIC_ACCURACY;
      if (/\brct\b|\brandomi[sz]ed[- ](?:(?:controlled|clinical|parallel|placebo-controlled|double[- ]blind)[- ,]+)*trials?\b|\brandomly (?:assigned|allocated) (?:to|into)\b|\brandomi[sz]ed (?:to|into)\b|随机(?:分配|分组|对照|双盲对照|单盲对照)/.test(text)) return d.RCT;
      return d.OTHER;
    }

    // Prefer a specific title over background references to other designs.
    const primary = candidate(title);
    if (primary !== d.OTHER && primary !== d.RCT) return primary;
    const supporting = candidate(type + ' ' + body);
    if (primary === d.RCT && ![d.OTHER, d.RCT].includes(supporting)) return d.OTHER;
    return primary === d.OTHER ? supporting : primary;
  }

  function suggestToolFamily(studyDesignFamily) {
    switch (studyDesignFamily) {
      case STUDY_DESIGN_FAMILIES.RCT:
        return TOOL_FAMILIES.ROB2;
      case STUDY_DESIGN_FAMILIES.SYSTEMATIC_REVIEW:
        return TOOL_FAMILIES.AMSTAR_2;
      case STUDY_DESIGN_FAMILIES.COHORT:
        return TOOL_FAMILIES.ROBINS_I;
      case STUDY_DESIGN_FAMILIES.CASE_CONTROL:
        return TOOL_FAMILIES.NEWCASTLE_OTTAWA_SCALE;
      case STUDY_DESIGN_FAMILIES.CROSS_SECTIONAL:
        return TOOL_FAMILIES.JBI;
      case STUDY_DESIGN_FAMILIES.DIAGNOSTIC_ACCURACY:
        return TOOL_FAMILIES.QUADAS_2;
      case STUDY_DESIGN_FAMILIES.NON_RANDOMIZED_INTERVENTION:
        return TOOL_FAMILIES.ROBINS_I_LITE;
      case STUDY_DESIGN_FAMILIES.CASE_REPORT:
      case STUDY_DESIGN_FAMILIES.CASE_SERIES:
        return TOOL_FAMILIES.CASE_REPORT_LITE;
      default:
        return TOOL_FAMILIES.GENERIC;
    }
  }

  // Compatibility hook. No certainty is assigned from a report design.
  function getInitialEvidenceLevel() {
    return 'not_assessed';
  }

  function getQualityTemplate(studyDesignFamily) {
    const normalized = normalizeStudyDesignFamily(studyDesignFamily);
    return QUALITY_APPRAISAL_TEMPLATES[normalized] || GENERIC_QUALITY_TEMPLATE;
  }

  function listQualityTemplates() {
    return Object.keys(QUALITY_APPRAISAL_TEMPLATES)
      .sort()
      .map((key) => QUALITY_APPRAISAL_TEMPLATES[key]);
  }

  function normalizeStudyDesignFamily(value) {
    const normalized = normalizeText(value);
    return Object.keys(STUDY_DESIGN_FAMILIES)
      .map((key) => STUDY_DESIGN_FAMILIES[key])
      .includes(normalized)
      ? normalized
      : STUDY_DESIGN_FAMILIES.OTHER;
  }

  function normalizeAssessmentStatus(value) {
    const normalized = normalizeText(value);
    if (Object.keys(ASSESSMENT_STATUS).map((key) => ASSESSMENT_STATUS[key]).includes(normalized)) {
      return normalized;
    }

    return ASSESSMENT_STATUS.NOT_STARTED;
  }

  function normalizeJudgement(value) {
    const normalized = normalizeText(value);
    return QUALITY_JUDGEMENT_OPTIONS.includes(normalized) ? normalized : 'not_assessed';
  }

  function createTemplateDomainAssessments(template, existingDomains) {
    const existing = Array.isArray(existingDomains) ? existingDomains : [];
    const byId = new Map(existing.map((domain) => [
      normalizeText(domain && (domain.domain_id || domain.domain || domain.id || domain.name)),
      domain,
    ]));

    return template.domains.map((domain) => {
      const previous = byId.get(domain.domain_id) || {};
      return {
        domain_id: domain.domain_id,
        label: domain.label,
        judgement: normalizeJudgement(previous.judgement || previous.score || previous.value),
        supporting_quote: normalizeStringValue(previous.supporting_quote || previous.supportingQuote || previous.quote),
        reviewer_note: normalizeStringValue(previous.reviewer_note || previous.reviewerNote || previous.note || previous.notes),
      };
    });
  }

  function buildEvidenceAssessment(input) {
    const payload = input || {};
    const studyDesignFamily = payload.studyDesignFamily || detectStudyDesignFamily(payload.record || payload.text || '');
    const adjustments = Array.isArray(payload.adjustments) ? payload.adjustments.slice() : [];
    return {
      studyDesignFamily,
      toolFamily: payload.toolFamily || suggestToolFamily(studyDesignFamily),
      overallRisk: normalizeOverallRisk(payload.overallRisk),
      initial: payload.initial || 'not_assessed',
      adjustments,
      // Historical reviewer values are preserved, never used as outcome grades.
      final: payload.reviewerOverride || 'not_assessed',
      rationale: adjustments.map((entry) => entry && entry.reason).filter(Boolean),
    };
  }

  function appraisalSource(value, fallback = 'legacy_unverified') {
    const source = normalizeText(value);
    if (['ai', 'model', 'model_suggestion'].includes(source)) return 'model_suggestion';
    return ['human', 'resolver', 'rule_candidate', 'not_assessed', 'legacy_unverified'].includes(source)
      ? source : fallback;
  }

  function reportedCertainty(assessment) {
    return [assessment.certainty_of_evidence, assessment.certaintyOfEvidence,
      assessment.evidence_final, assessment.evidenceFinal, assessment.manual_grade_certainty]
      .map(normalizeEvidenceLevel).find(Boolean) || '';
  }

  function certaintySource(assessment) {
    if (!reportedCertainty(assessment)) return 'not_assessed';
    if (assessment.certainty_source === 'legacy_unverified') return 'legacy_unverified';
    if (appraisalSource(assessment.certainty_source || assessment.source) === 'model_suggestion') return 'model_suggestion';
    return normalizeStringValue(assessment.override_reason || assessment.overrideReason)
      && normalizeStringValue(assessment.reviewer_id || assessment.reviewerId)
      ? 'reviewer_override' : 'legacy_unverified';
  }

  function isGradeNotApplicable(assessment) {
    return assessment.grade_applicability === 'not_applicable'
      && assessment.grade_applicability_source === 'human'
      && Boolean(normalizeStringValue(assessment.grade_reviewer_id));
  }

  function createQualityAssessment(record, overrides) {
    const options = overrides || {};
    const recordId = options.recordId || getAssessmentRecordId(record, options.fallbackIndex);
    const studyDesignFamily = normalizeStudyDesignFamily(options.studyDesignFamily || detectStudyDesignFamily(record));
    const template = getQualityTemplate(studyDesignFamily);
    const evidence = buildEvidenceAssessment({
      record,
      studyDesignFamily,
      toolFamily: options.toolFamily || template.recommended_tool_family,
      overallRisk: options.overallRisk,
      adjustments: options.evidenceAdjustments,
      initial: options.evidenceInitial,
      reviewerOverride: options.evidenceFinal,
      overrideReason: options.overrideReason,
    });
    const domainScores = createTemplateDomainAssessments(template, options.domainScores || options.domains);
    const status = normalizeAssessmentStatus(options.status);

    return {
      id: options.id || `qa-${recordId}`,
      assessment_id: options.assessmentId || options.assessment_id || options.id || `qa-${recordId}`,
      project_id: options.projectId || null,
      record_id: recordId,
      title: getRecordTitle(record),
      abstract: getRecordAbstract(record),
      publication_type: getRecordPublicationType(record),
      status,
      study_design: studyDesignFamily,
      study_type: studyDesignFamily,
      design_candidate: detectStudyDesignFamily(record),
      design_source: appraisalSource(options.designSource, options.studyDesignFamily ? 'legacy_unverified' : 'rule_candidate'),
      appraisal_source: appraisalSource(options.appraisalSource, options.overallJudgement || options.overall_judgement || options.domainScores || options.domains ? 'legacy_unverified' : 'not_assessed'),
      tool_family: evidence.toolFamily,
      template_id: options.templateId || options.template_id || template.template_id,
      template_version: template.version,
      schema_version: QUALITY_APPRAISAL_SCHEMA_VERSION,
      required_fields: template.required_fields.slice(),
      judgement_options: QUALITY_JUDGEMENT_OPTIONS.slice(),
      domain_scores: domainScores,
      domains: domainScores,
      overall_risk: evidence.overallRisk,
      overall_judgement: normalizeJudgement(options.overallJudgement || options.overall_judgement || options.overallRisk),
      evidence_initial: evidence.initial,
      evidence_adjustments: evidence.adjustments,
      evidence_final: evidence.final,
      certainty_source: certaintySource({ evidenceFinal: evidence.final, overrideReason: options.overrideReason,
        reviewerId: options.reviewerId || options.reviewer_id, certainty_source: options.certaintySource || options.appraisalSource }),
      override_reason: options.overrideReason || '',
      reviewer_id: normalizeStringValue(options.reviewerId || options.reviewer_id || ''),
      notes: options.notes || '',
      updated_at: options.updatedAt || new Date().toISOString(),
    };
  }

  // Hydrate without re-running historical downgrades or swapping a saved
  // reviewer's template for today's title-based candidate. Keep extension fields.
  function restoreQualityAssessment(record, input, fallbackIndex) {
    const saved = input || {};
    const source = record || saved;
    const recordId = saved.record_id || saved.recordId || getAssessmentRecordId(source, fallbackIndex);
    const design = saved.study_design || saved.study_type || saved.studyDesignFamily;
    const base = createQualityAssessment(source, {
      recordId, studyDesignFamily: design, id: saved.id, assessmentId: saved.assessment_id || saved.assessmentId,
      projectId: saved.project_id || saved.projectId, updatedAt: saved.updated_at || saved.updatedAt,
      toolFamily: saved.tool_family || saved.toolFamily, templateId: saved.template_id || saved.templateId,
      reviewerId: saved.reviewer_id || saved.reviewerId, overallJudgement: saved.overall_judgement || saved.overallJudgement,
      overallRisk: saved.overall_risk || saved.overallRisk, evidenceAdjustments: saved.evidence_adjustments || saved.evidenceAdjustments,
      evidenceInitial: saved.evidence_initial || saved.evidenceInitial, evidenceFinal: saved.evidence_final || saved.evidenceFinal,
      overrideReason: saved.override_reason || saved.overrideReason,
    });
    const domains = [saved.domain_scores, saved.domains, saved.domainScores]
      .find((list) => Array.isArray(list) && list.length) || base.domain_scores;
    return {
      ...base, ...saved,
      // Viewing or exporting an undated legacy entry is not a reviewer edit.
      updated_at: saved.updated_at ?? saved.updatedAt ?? '',
      title: saved.title || base.title, abstract: saved.abstract || base.abstract,
      publication_type: saved.publication_type || base.publication_type,
      study_design: design || base.study_design,
      design_candidate: record ? base.design_candidate : (saved.design_candidate || base.design_candidate),
      design_source: appraisalSource(saved.design_source, design ? 'legacy_unverified' : 'rule_candidate'),
      appraisal_source: appraisalSource(saved.appraisal_source || saved.source, 'legacy_unverified'),
      certainty_source: certaintySource(saved),
      domain_scores: domains, domains: saved.domains || domains,
    };
  }

  function summarizeQualityAssessments(assessments, includedRecords) {
    const list = Array.isArray(assessments) ? assessments : [];
    const totalIncluded = Array.isArray(includedRecords) ? includedRecords.length : list.length;
    const byStatus = {
      not_started: 0,
      queued: 0,
      in_progress: 0,
      complete: 0,
      completed: 0,
      needs_full_text: 0,
    };
    const byToolFamily = {};
    const byAppraisalSource = {};

    list.forEach((assessment) => {
      let status = normalizeAssessmentStatus(assessment?.status);
      const source = appraisalSource(assessment?.appraisal_source);
      if (['complete', 'completed'].includes(status) && (!['human', 'resolver'].includes(source)
          || normalizeJudgement(assessment?.overall_judgement) === 'not_assessed')) status = 'in_progress';
      if (Object.prototype.hasOwnProperty.call(byStatus, status)) {
        byStatus[status] += 1;
      }

      const toolFamily = assessment && assessment.tool_family ? assessment.tool_family : TOOL_FAMILIES.GENERIC;
      byToolFamily[toolFamily] = (byToolFamily[toolFamily] || 0) + 1;

      byAppraisalSource[source] = (byAppraisalSource[source] || 0) + 1;
    });

    return {
      totalIncluded,
      totalAssessments: list.length,
      missingAssessments: Math.max(totalIncluded - list.length, 0),
      completedAssessments: byStatus.completed + byStatus.complete,
      byStatus,
      byToolFamily,
      byAppraisalSource,
    };
  }

  function serializeQualityAppraisalCsv(assessments) {
    const rows = flattenQualityAppraisalRows(assessments);
    const header = QUALITY_EXPORT_COLUMNS.join(',');
    const body = rows.map((row) => QUALITY_EXPORT_COLUMNS.map((column) => csvCell(row[column])).join(','));
    return [header, ...body].join('\n');
  }

  function flattenQualityAppraisalRows(assessments) {
    const list = Array.isArray(assessments) ? assessments : [];
    const rows = [];

    list.forEach((assessmentInput, index) => {
      const assessment = normalizeQualityAssessmentForExport(assessmentInput, index);
      const domains = assessment.domain_scores.length > 0
        ? assessment.domain_scores
        : createTemplateDomainAssessments(getQualityTemplate(assessment.study_design), []);

      domains.forEach((domain) => {
        rows.push({
          assessment_id: assessment.assessment_id,
          record_id: assessment.record_id,
          title: assessment.title,
          study_type: assessment.study_design,
          tool_family: assessment.tool_family,
          template_id: assessment.template_id,
          domain: domain.domain_id || domain.domain || domain.id || domain.name || domain.label || '',
          judgement: normalizeJudgement(domain.judgement || domain.score || domain.value),
          supporting_quote: domain.supporting_quote || domain.supportingQuote || domain.quote || '',
          reviewer_note: domain.reviewer_note || domain.reviewerNote || domain.note || domain.notes || '',
          overall_judgement: assessment.overall_judgement,
          status: assessment.status,
          updated_at: assessment.updated_at,
          design_candidate: assessment.design_candidate,
          design_source: assessment.design_source,
          appraisal_source: assessment.appraisal_source,
          reviewer_id: assessment.reviewer_id,
        });
      });
    });

    return rows;
  }

  function normalizeQualityAssessmentForExport(assessmentInput, index) {
    const assessment = assessmentInput && typeof assessmentInput === 'object' ? assessmentInput : {};
    const studyDesignFamily = normalizeStudyDesignFamily(assessment.study_design || assessment.study_type || assessment.studyDesignFamily);
    const template = getQualityTemplate(studyDesignFamily);
    const recordId = normalizeStringValue(assessment.record_id || assessment.recordId || `record-${index + 1}`);
    const assessmentId = normalizeStringValue(assessment.assessment_id || assessment.assessmentId || assessment.id || `qa-${recordId}`);
    const stored = [assessment.domain_scores, assessment.domains, assessment.domainScores]
      .find((list) => Array.isArray(list) && list.length);
    const domainScores = stored ? stored.filter(Boolean) : createTemplateDomainAssessments(template, []);

    return {
      assessment_id: assessmentId,
      record_id: recordId,
      title: normalizeStringValue(assessment.title),
      status: normalizeAssessmentStatus(assessment.status),
      study_design: studyDesignFamily,
      tool_family: normalizeStringValue(assessment.tool_family || assessment.toolFamily || template.recommended_tool_family),
      template_id: normalizeStringValue(assessment.template_id || assessment.templateId || template.template_id),
      domain_scores: domainScores,
      overall_judgement: normalizeJudgement(assessment.overall_judgement || assessment.overallJudgement || assessment.overall_risk || assessment.overallRisk),
      design_candidate: assessment.design_candidate || detectStudyDesignFamily(assessment),
      design_source: appraisalSource(assessment.design_source),
      appraisal_source: appraisalSource(assessment.appraisal_source || assessment.source),
      reviewer_id: normalizeStringValue(assessment.reviewer_id || assessment.reviewerId),
      reported_certainty: reportedCertainty(assessment),
      certainty_source: certaintySource(assessment),
      grade_reviewer_id: isGradeNotApplicable(assessment) ? normalizeStringValue(assessment.grade_reviewer_id) : '',
      notes: normalizeStringValue(assessment.notes),
      updated_at: normalizeStringValue(assessment.updated_at || assessment.updatedAt),
    };
  }

  function serializeEvidenceTableCsv(records, assessments) {
    const rows = flattenEvidenceTableRows(records, assessments);
    const header = EVIDENCE_TABLE_COLUMNS.join(',');
    const body = rows.map((row) => EVIDENCE_TABLE_COLUMNS.map((column) => csvCell(row[column])).join(','));
    return [header, ...body].join('\n');
  }

  function serializeGradeSummaryCsv(records, assessments) {
    const rows = flattenGradeSummaryRows(records, assessments);
    const header = GRADE_SUMMARY_COLUMNS.join(',');
    const body = rows.map((row) => GRADE_SUMMARY_COLUMNS.map((column) => csvCell(row[column])).join(','));
    return [header, ...body].join('\n');
  }

  function flattenEvidenceTableRows(records, assessments) {
    const recordList = Array.isArray(records) ? records : [];
    const assessmentList = Array.isArray(assessments) ? assessments : [];
    const assessmentsByRecordId = new Map();

    assessmentList.forEach((assessmentInput, index) => {
      const assessment = normalizeQualityAssessmentForExport(assessmentInput, index);
      assessmentsByRecordId.set(assessment.record_id, assessment);
    });

    if (!Array.isArray(records)) {
      return assessmentList.map((assessmentInput, index) => {
        const assessment = normalizeQualityAssessmentForExport(assessmentInput, index);
        return buildEvidenceTableRow({}, assessment, index);
      });
    }

    // A partial N/A marker is not a review-wide decision. An explicit empty
    // inclusion list must never export previously excluded appraisals.
    const allNA = recordList.every((record, index) => assessmentsByRecordId.get(getAssessmentRecordId(record, index))?.grade_reviewer_id);
    return recordList.map((record, index) => {
      const recordId = getAssessmentRecordId(record, index);
      const assessment = assessmentsByRecordId.get(recordId)
        || normalizeQualityAssessmentForExport(createQualityAssessment(record, { recordId, fallbackIndex: index }), index);
      return buildEvidenceTableRow(record, assessment, index, allNA);
    });
  }

  function buildEvidenceTableRow(record, assessment, index, allNA = false) {
    const source = record && typeof record === 'object' ? record : {};
    const normalizedAssessment = assessment || normalizeQualityAssessmentForExport({}, index);
    const recordId = normalizeStringValue(normalizedAssessment.record_id || getAssessmentRecordId(source, index));
    const studyDesign = normalizeStudyDesignFamily(
      normalizedAssessment.study_design
      || getRecordStudyDesign(source)
      || detectStudyDesignFamily(source)
    );

    return {
      record_id: recordId,
      title: readEvidenceSourceField(source, ['title', 'TI', 'T1', 'dc:title', 'dcterms:title']) || normalizedAssessment.title,
      authors: readEvidenceSourceField(source, ['authors', 'AU', 'author', 'Author', 'dc:creator', 'dcterms:creator']),
      year: readEvidenceSourceField(source, ['year', 'PY', 'DP', 'Publication Year', 'publication_year', 'dcterms:issued', 'dc:date', 'prism:publicationDate']),
      study_design: studyDesign,
      population: readEvidenceSourceField(source, ['population', 'Population', 'participants', 'sample', 'patients', 'PICOS_population']),
      intervention: readEvidenceSourceField(source, ['intervention', 'Intervention', 'exposure', 'treatment', 'index_test', 'PICOS_intervention']),
      comparison: readEvidenceSourceField(source, ['comparison', 'Comparison', 'comparator', 'control', 'PICOS_comparison']),
      outcome: readEvidenceSourceField(source, ['outcome', 'Outcome', 'outcomes', 'primary_outcome', 'endpoint', 'PICOS_outcome']),
      effect_measure: readEvidenceSourceField(source, ['effect_measure', 'effectMeasure', 'measure', 'effect_size_type', 'statistic']),
      effect_estimate: readEvidenceSourceField(source, ['effect_estimate', 'effectEstimate', 'estimate', 'effect_size', 'result', 'results']),
      quality_judgement: ['human', 'resolver'].includes(normalizedAssessment.appraisal_source)
        && !['not_started', 'queued'].includes(normalizedAssessment.status)
        ? normalizedAssessment.overall_judgement : 'not_assessed',
      certainty_of_evidence: allNA ? 'not_applicable' : 'not_assessed',
      design_candidate: normalizedAssessment.design_candidate,
      design_source: normalizedAssessment.design_source,
      appraisal_status: normalizedAssessment.status,
      appraisal_source: normalizedAssessment.appraisal_source,
      reviewer_id: normalizedAssessment.reviewer_id,
      reported_judgement: normalizedAssessment.overall_judgement,
      reported_certainty: normalizedAssessment.reported_certainty,
      certainty_source: normalizedAssessment.certainty_source,
      study_id: readEvidenceSourceField(source, ['study_id', 'studyId']),
      report_id: readEvidenceSourceField(source, ['report_id', 'reportId']) || recordId,
      grade_reviewer_id: allNA ? normalizedAssessment.grade_reviewer_id : '',
      notes: normalizeStringValue(normalizedAssessment.notes || source.notes || source.note || ''),
    };
  }

  function flattenGradeSummaryRows(records, assessments) {
    const evidenceRows = flattenEvidenceTableRows(records, assessments);
    const groups = new Map();
    const reportClaims = new Map();

    evidenceRows.forEach((row) => {
      // One report ID cannot identify two distinct retained records, even if
      // both claim the same study or appear in different outcome groups.
      const first = reportClaims.get(row.report_id);
      if (!first) reportClaims.set(row.report_id, row);
      else if (first.record_id !== row.record_id || first.study_id !== row.study_id) {
        reportClaims.set(row.report_id, { ambiguous: true });
      }
      const key = buildGradeSummaryGroupKey(row);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(row);
    });

    return Array.from(groups.values()).map((rows) => buildGradeSummaryRow(rows, reportClaims));
  }

  function buildGradeSummaryGroupKey(row) {
    if (!row.outcome) return JSON.stringify(['missing_outcome', row.record_id]);
    return JSON.stringify([row.outcome, row.population, row.intervention, row.comparison].map(normalizeText));
  }

  function buildGradeSummaryRow(rows, reportClaims) {
    const list = Array.isArray(rows) ? rows : [];
    const first = list[0] || {};
    const mapped = list.length > 0 && list.every((row) => row.study_id && !reportClaims.get(row.report_id)?.ambiguous);
    const notApplicable = list.length > 0 && list.every((row) => row.certainty_of_evidence === 'not_applicable');
    const requiresReview = list.some((row) => row.reported_certainty);

    return {
      outcome: normalizeStringValue(first.outcome),
      population: normalizeStringValue(first.population),
      intervention: normalizeStringValue(first.intervention),
      comparison: normalizeStringValue(first.comparison),
      study_count: mapped ? String(new Set(list.map((row) => row.study_id)).size) : '',
      report_count: String(new Set(list.map((row) => row.record_id)).size),
      study_count_status: mapped ? 'confirmed' : 'unconfirmed',
      record_ids: joinUniqueValues(list.map((row) => row.record_id)),
      study_designs: joinUniqueValues(list.map((row) => `${row.study_design} [${row.design_source}]`)),
      effect_summary: joinUniqueValues(list.map((row) => buildEffectSummaryCell(row))),
      quality_judgement_summary: summarizeQualityJudgements(list),
      baseline_certainty: '',
      manual_grade_certainty: '',
      grade_status: notApplicable ? 'not_applicable' : (requiresReview ? 'needs_confirmation' : 'not_assessed'),
      grade_reviewer_id: notApplicable ? joinUniqueValues(list.map((row) => row.grade_reviewer_id)) : '',
      downgrade_reasons: '',
      notes: notApplicable ? 'Reviewer marked GRADE not applicable for this review.'
        : 'Outcome-level GRADE requires separate human assessment. Report judgements and design hints are not grades.',
    };
  }

  function buildEffectSummaryCell(row) {
    const measure = normalizeStringValue(row && row.effect_measure);
    const estimate = normalizeStringValue(row && row.effect_estimate);
    return [measure, estimate].filter(Boolean).join(' ');
  }

  function summarizeQualityJudgements(rows) {
    const counts = {};
    (Array.isArray(rows) ? rows : []).forEach((row) => {
      const judgement = normalizeJudgement(row && row.quality_judgement);
      counts[judgement] = (counts[judgement] || 0) + 1;
    });

    return QUALITY_JUDGEMENT_OPTIONS
      .filter((judgement) => counts[judgement])
      .map((judgement) => `${judgement}: ${counts[judgement]}`)
      .join('; ');
  }

  function joinUniqueValues(values) {
    const seen = new Set();
    const output = [];

    (Array.isArray(values) ? values : []).forEach((value) => {
      const normalized = normalizeStringValue(value);
      if (!normalized || seen.has(normalized)) {
        return;
      }

      seen.add(normalized);
      output.push(normalized);
    });

    return output.join('; ');
  }

  function readRecordField(record, fields) {
    if (!record || typeof record !== 'object') {
      return '';
    }

    for (let index = 0; index < fields.length; index += 1) {
      const value = normalizeRecordFieldValue(record[fields[index]]);
      if (value) {
        return value;
      }
    }

    return '';
  }

  function readEvidenceSourceField(record, fields) {
    return readRecordField(record, fields);
  }

  function normalizeRecordFieldValue(value) {
    if (Array.isArray(value)) {
      return value
        .map((item) => String(item === undefined || item === null ? '' : item).trim())
        .filter(Boolean)
        .join('; ');
    }

    if (value === undefined || value === null) {
      return '';
    }

    if (typeof value === 'object') {
      return '';
    }

    return String(value).trim();
  }

  function normalizeStringValue(value) {
    if (value === undefined || value === null) {
      return '';
    }

    return String(value).trim();
  }

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeOverallRisk(value) {
    const normalized = normalizeText(value);
    if (normalized === 'high') return 'high';
    if (normalized === 'critical') return 'critical';
    if (normalized === 'low') return 'low';
    return 'unclear';
  }

  function normalizeEvidenceLevel(value) {
    const normalized = normalizeText(value);
    return Object.keys(EVIDENCE_LEVELS)
      .map((key) => EVIDENCE_LEVELS[key])
      .includes(normalized)
      ? normalized
      : '';
  }

  function pickFirstNonEmpty() {
    for (let index = 0; index < arguments.length; index += 1) {
      const candidate = arguments[index];
      if (candidate === undefined || candidate === null) continue;
      if (String(candidate).trim()) return candidate;
    }

    return '';
  }

  function csvCell(value) {
    if (value === null || value === undefined) {
      return '';
    }

    let text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    // Protect exchange files, not the source record. Signed numbers are data.
    if (typeof value === 'string' && /^[\s\u0000-\u001f\u200B-\u200D\uFEFF]*[=+@\-＝＋＠－]/u.test(text)
        && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text.trim())) text = "'" + text;
    if (/[",\n\r]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }

    return text;
  }

  return {
    STUDY_DESIGN_FAMILIES,
    TOOL_FAMILIES,
    EVIDENCE_LEVELS,
    ASSESSMENT_STATUS,
    QUALITY_APPRAISAL_SCHEMA_VERSION,
    QUALITY_TEMPLATE_VERSION,
    QUALITY_JUDGEMENT_OPTIONS,
    QUALITY_EXPORT_COLUMNS,
    EVIDENCE_TABLE_SCHEMA_VERSION,
    EVIDENCE_TABLE_COLUMNS,
    GRADE_SUMMARY_SCHEMA_VERSION,
    GRADE_SUMMARY_COLUMNS,
    QUALITY_APPRAISAL_TEMPLATES,
    getQualityTemplate,
    listQualityTemplates,
    detectStudyDesignFamily,
    suggestToolFamily,
    getInitialEvidenceLevel,
    buildEvidenceAssessment,
    createQualityAssessment,
    restoreQualityAssessment,
    isGradeNotApplicable,
    summarizeQualityAssessments,
    flattenQualityAppraisalRows,
    serializeQualityAppraisalCsv,
    flattenEvidenceTableRows,
    serializeEvidenceTableCsv,
    flattenGradeSummaryRows,
    serializeGradeSummaryCsv,
    getAssessmentRecordId,
  };
});
