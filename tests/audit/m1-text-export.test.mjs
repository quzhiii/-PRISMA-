import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// Load the active complete application and worker, not line-number slices. Synthetic only.
const root = process.env.PRISMA_TEST_ROOT || fileURLToPath(new URL('../../', import.meta.url));
const assets = path.join(root, 'literature-screening-v2.2');
const source = (file) => fs.readFileSync(path.join(assets, file), 'utf8');
function appHarness() {
  const nodes = {};
  const ctx = vm.createContext({
    TextEncoder, TextDecoder, Blob, console: { log() {}, warn() {}, error() {} },
    document: { readyState: 'loading', addEventListener() {},
      getElementById(id) { return nodes[id] ||= {}; } },
  }, { codeGeneration: { strings: false, wasm: false } });
  const load = (file) => vm.runInContext(source(file), ctx, { filename: file });
  for (const name of ['bibliography-codec.js','streaming-parser.js','audit-engine.js','dual-review-engine.js','project-package-engine.js','app.js']) {
    if (fs.existsSync(path.join(assets, name))) load(name);
  }
  const worker = vm.createContext({console, self: { postMessage() {} }, StreamingParser: ctx.StreamingParser,
    BibliographyCodec: ctx.BibliographyCodec });
  vm.runInContext(source('parser-worker.js'), worker);
  return { app: ctx, worker, nodes };
}

const sourceText = 'A 组 P < 0.05；B 组 P > 0.10。\n95% CI [−1.5, 0.35] ≤ ≥; “中英” x² H₂O &lt;tag&gt; <i>italic</i>';
const record = { record_id: 'report-A', title: '中文 "Title", 50% & #', abstract: sourceText, year: '2026', authors: '张三; Doe, Jane' };

test('M1 E1 plain text is not parsed as HTML, across lookup, normalization, upload and rules previews', () => {
  const { app, worker, nodes } = appHarness();
  assert.equal(app.getValue(record, 'abstract'), sourceText);
  assert.equal(app.normalizeChineseSourceRecord(record).abstract, sourceText);
  assert.equal(worker.enrichImportedRecord(record, 'sample.csv').abstract, sourceText);
  app.probe = { ...record, title: '<b>inert</b>', '<em>header</em>': 'plain' };
  vm.runInContext('uploadedData=[probe];displayPreviewTable();displayRulesPreview();', app);
  for (const key of ['previewTableHead','previewTableBody','rulesPreviewHead','rulesPreviewBody']) {
    assert.doesNotMatch(nodes[key].innerHTML, /<(?:em|b|i)>/);
    assert.match(nodes[key].innerHTML, /&lt;/);
  }
});

test('M1 E1 XML entities decode once; CDATA and source metadata remain recoverable', () => {
  const { worker } = appHarness();
  assert.equal(worker.cleanXmlText('P &lt; 0.05; P &#x3e; 0.10; &amp;lt;'), 'P < 0.05; P > 0.10; &lt;');
  assert.equal(worker.cleanXmlText('<![CDATA[' + sourceText + ']]>'), sourceText);
  const raw = sourceText + ' 下载频次：7';
  const clean = worker.enrichImportedRecord({ abstract: raw }, 'test.rdf');
  assert.equal(clean._abstract_original, raw);
  assert.equal(clean.abstract_noise_detected, true);
});

test('M1 E1 RIS preserves multiline text, including tag-shaped continuation, through streaming and fallback paths', () => {
  const { app, worker } = appHarness();
  const raw = sourceText + '\nER  - study label\n\nTail';
  const encoded = app.serializeRecordsToRis([{...record, abstract:raw}, record]);
  const session = app.StreamingParser.createStreamingSession({ format:'ris' });
  const rows = [];
  for (const c of encoded.replaceAll('\n','\r\n')) rows.push(...app.StreamingParser.pushChunk(session, c).records);
  rows.push(...app.StreamingParser.finishSession(session).records);
  for (const parsed of [rows, app.parseRISContent(encoded), worker.parseRIS(encoded)]) {
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].abstract, raw);
    assert.equal(parsed[1].abstract, sourceText);
  }
});

test('M1 E1 BibTeX handles nested braces, quotes, backslashes, punctuation and multiline abstracts in both paths', () => {
  const { app, worker } = appHarness();
  const raw = sourceText + '\n{group} {unmatched \\ % # $ _ ~ ^';
  const bib = app.serializeRecordsToBibtex([{...record, abstract:raw}, record]);
  for (const parse of [app.parseBibTeXContent, worker.parseBibTeX]) {
    const parsed = parse(bib);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].abstract, raw);
    assert.equal(parsed[0].title, record.title);
    assert.equal(parsed[0].authors, record.authors);
    assert.equal(parsed[1].abstract, sourceText);
    assert.equal(parse('@article{k, title={A {nested} title}, abstract="5% CI", year=2020}')[0].title, 'A {nested} title');
  }
});

test('M1 E3 CSV is a stable union of public fields; zero/false, quoted names, CR/LF, null and Unicode survive', () => {
  const { app } = appHarness();
  const rows = [{...record, _sourceFile:'private/sample.csv', local_path:'private/name', title_norm:'normalized', notes_private:'hidden'},
    {title:'Other', outcome:'复查,"记录"\r\nA', effect_estimate:0, public_flag:false, public_missing:null, public_rate:-0.2, private_meta:{user:'hidden'}}];
  const csv = app.generateExcelUTF8BOM(rows,'included');
  assert.equal(csv[0],'\uFEFF');
  assert.doesNotMatch(csv,/private|hidden|title_norm|normalized/);
  const parsed = app.parseDelimitedContent(csv);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].abstract, sourceText);
  assert.equal(parsed[1].outcome, rows[1].outcome);
  assert.equal(parsed[1].effect_estimate, '0');
  assert.equal(parsed[1].public_flag, 'false');
  assert.equal(parsed[1].public_missing, '');
  assert.equal(parsed[1].public_rate, '-0.2');
  assert.equal(csv.split('\n')[0],app.generateExcelUTF8BOM([...rows].reverse(),'included').split('\n')[0]);
  assert.match(app.generateExcelUTF8BOM([],'included'), /record_id/);
});

test('M1 E3 spreadsheet protection is applied during exchange only, including audit CSV', () => {
  const { app } = appHarness();
  const sample = { title:'  =1+1', abstract:'@text', authors:'+label', public_value:'-2.4E-5' };
  const out = app.parseDelimitedContent(app.generateExcelUTF8BOM([sample],'included'))[0];
  assert.equal(out.title,"'  =1+1");
  assert.equal(out.abstract,"'@text");
  assert.equal(out.authors,"'+label");
  assert.equal(out.public_value,'-2.4E-5');
  assert.equal(sample.title,'  =1+1');
  const audit = app.AuditEngine.serializeScreeningDecisionsCsv([{reviewerId:'@operator',recordId:'X',source:'human',decision:'include'}]);
  assert.match(audit, /'@operator/);
});

test('M1 E3 audit decision provenance distinguishes rule, advisory AI, assisted human, resolver, legacy and superseded row', () => {
  const { app } = appHarness();
  const seed = {projectId:'P',recordId:'R',stage:'title_abstract',decision:'include',updatedAt:'2026-01-01'};
  const list = [
    {...seed, decisionId:'1', reviewerId:'system_rule', source:'rule'},
    {...seed, decisionId:'2', reviewerId:'model', source:'ai'},
    {...seed, decisionId:'3', reviewerId:'owner', source:'human_ai_confirmation', aiAssistanceUsed:true},
    {...seed, decisionId:'4', reviewerId:'resolver_1', source:'human', metadata:{resolutionSource:'resolver'}},
    {...seed, decisionId:'5', reviewerId:'unverified'},
    {...seed, decisionId:'6', reviewerId:'owner', source:'human', decision:'exclude', updatedAt:'2026-02-03'},
  ];
  const rows = app.parseDelimitedContent(app.AuditEngine.serializeScreeningDecisionsCsv(list));
  assert.deepEqual(Array.from(rows,r=>r.decision_source), ['rule','ai','human','resolver','unknown','human']);
  assert.deepEqual(Array.from(rows,r=>r.human_decision), ['','','include','','','exclude']);
  assert.deepEqual(Array.from(rows,r=>r.recorded_decision), ['include','include','include','include','include','exclude']);
  assert.equal(rows[2].decision_status,'historical');
  assert.equal(rows[5].decision_status,'current');
  assert.equal(rows[2].source_detail,'human_ai_confirmation');
});

test('M1 E3 ZIP stored UTF-8 bytes equal the snapshot SHA-256 including BOM; replay protection survives backup', async () => {
  const { app } = appHarness();
  vm.runInContext("currentProjectId='synthetic';uploadedData=[{title:'示例'}];appliedReviewerBundleIds=['seen-1'];", app);
  const backup = app.buildProjectBackupForExport();
  assert.equal(backup.appliedReviewerBundleIds[0], 'seen-1');
  const items = [{ filename:'PRISMA-Project.json', content:JSON.stringify(backup), role:'project_backup' },
    { filename:'table.csv', content:'\uFEFFid,姓名\n1,张三', role:'included'}];
  const manifest = app.AuditEngine.buildExportSnapshotManifestJson({projectId:'synthetic'},items);
  const zip = Buffer.from(await app.buildStoredExportZip([...items, { filename:'export_snapshot_manifest.json', content:JSON.stringify(manifest) }]).arrayBuffer());
  const files = new Map();
  for (let off=0; zip.readUInt32LE(off)===0x04034b50;) {
    assert.equal(zip.readUInt16LE(off+8),0);
    const size = zip.readUInt32LE(off+18), n = zip.readUInt16LE(off+26), start = off + 30 + n + zip.readUInt16LE(off+28);
    files.set(zip.subarray(off+30,off+30+n).toString('utf8'),zip.subarray(start,start+size));
    off = start+size;
  }
  assert.equal(files.size,3);
  assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
  for (const desc of JSON.parse(files.get('export_snapshot_manifest.json')).artifacts) {
    assert.equal(files.get(desc.filename).length,desc.size_bytes);
    assert.equal('sha256:'+createHash('sha256').update(files.get(desc.filename)).digest('hex'),desc.sha256);
  }
});

test('M1 E3 repeated exports create bounded, non-recursive recovery points without mutating prior history', () => {
  const ctx = vm.createContext({});
  vm.runInContext(source('project-history-engine.js'), ctx);
  const initial = [{ snapshot_id: 'legacy', state:{ projectHistory:[{ snapshot_id: 'older' }] } }];
  const serialized = JSON.stringify(initial);
  let history = initial;
  for (let i = 0; i < 12; i++) {
    history = ctx.ProjectHistoryEngine.addProjectSnapshot(history, {
      uploadedData: [record], screeningDecisions:[{ decisionId:i }], projectHistory:history,
    }, { snapshotId: 'test-' + i });
  }
  assert.equal(history.length, 13);
  assert.equal(JSON.stringify(initial),serialized);
  assert.ok(history.slice(0,-1).every(entry => !Object.hasOwn(entry.state,'projectHistory')));
  assert.equal(history[0].state.screeningDecisions[0].decisionId,11);
  assert.equal(history[11].state.screeningDecisions[0].decisionId,0);
  assert.ok(JSON.stringify(history).length < 40_000);
});

test('M1 privacy: each translation needs consent before any network or UI change, without a second destination', async () => {
  const { app, nodes } = appHarness();
  const requests = [], prompts = [], opened = [];
  let approved = false, success = true;
  const row = { ...record, doi:'10.1234/fake', _abstract_original:'not-for-translation' };
  app.probe = row;
  app.window = { confirm(msg) { prompts.push(msg); return approved; }, open(...args){ opened.push(args); } };
  app.fetch = async (url, options) => {
    requests.push({url, options});
    return {ok:success,status:success ? 200 : 503,json:async () => [[['模拟译文']]]};
  };
  nodes['record-translation-panel'] = {style:{display:'none'}};
  nodes['record-translation-content'] = {textContent:'before'};
  nodes['translate-record-btn-0'] = {disabled:false,textContent:'translate'};
  vm.runInContext('screeningResults = {included:[probe]};showToast=()=>{};', app);
  const before = JSON.stringify({row,nodes});
  await app.translateRecordToChinese(0);
  assert.equal(requests.length, 0);
  assert.equal(opened.length, 0);
  assert.equal(JSON.stringify({row,nodes}),before);
  assert.match(prompts[0], /Google Translate/);
  assert.match(prompts[0], /translate\.googleapis\.com/);
  assert.match(prompts[0], /标题.*摘要/);
  assert.match(prompts[0], /title.*abstract/);
  approved = true;
  await app.translateRecordToChinese(0);
  assert.equal(requests.length,1);
  const endpoint = new URL(requests[0].url);
  assert.equal(endpoint.origin,'https://translate.googleapis.com');
  assert.equal(endpoint.searchParams.get('q'),'Title:\n'+record.title+'\n\nAbstract:\n'+sourceText);
  assert.equal(requests[0].options.credentials,'omit');
  assert.equal(requests[0].options.referrerPolicy,'no-referrer');
  assert.equal(requests[0].options.redirect,'error');
  assert.equal(nodes['record-translation-content'].textContent,'模拟译文');
  success = false;
  row.abstract = '';
  await app.translateRecordToChinese(0);
  assert.equal(prompts.length,3);
  assert.doesNotMatch(prompts[2], /摘要|abstract/);
  assert.equal(requests.length,2);
  assert.equal(opened.length,0);
  assert.equal(nodes['translate-record-btn-0'].disabled,false);
  assert.equal(nodes['translate-record-btn-0'].textContent,'translate');
  row.title = '';
  row.abstract = 'A';
  approved = false;
  await app.translateRecordToChinese(0);
  assert.equal(prompts.length,4);
  assert.doesNotMatch(prompts[3], /标题|title/);
  assert.equal(requests.length,2);
  assert.equal(opened.length,0);
});

test('M1 E3 a refreshed ledger and backup share the export timestamp; legacy reasons do not use an empty placeholder ledger', () => {
  const { app } = appHarness();
  vm.runInContext(`
    currentProjectId='legacy';
    uploadedData=[{title:'Test'}];
    screeningResults={included:[],excluded:[]};
    projectManifest={projectId:'legacy',exportGeneratedAt:'2000-01-01T00:00:00Z'};
    screeningDecisions=[{projectId:'legacy',decisionId:'d1',recordId:'R',stage:'full_text',reviewerId:'reviewer_1',
      source:'human',decision:'exclude',exclusionReason:'wrong_population',updatedAt:'2020-01-01T00:00:00Z'}];
    getUnresolvedConflictGateStatus=()=>({canFinalize:false});
    getPrismaLedgerOptions=()=>({projectId:'legacy',reviewMode:'single'});
    refreshPrismaLedger=()=>({generatedAt:'2001-01-01T00:00:00Z',denominator:'legacy_aggregate_only',
      counts:{fullTextExcluded:1},reconciled:false,ledger:[],issues:['intake_snapshot_unavailable']});
  `, app);
  const context = app.prepareExportContext();
  assert.equal(context.counts.denominator,'legacy_aggregate_only');
  assert.equal(context.counts.generatedAt,context.generatedAt);
  const backup = JSON.parse(app.buildExportContentForSnapshot('project_backup',context));
  assert.equal(backup.timestamp,context.generatedAt);
  assert.equal(backup.projectManifest.exportGeneratedAt,context.generatedAt);
  const raw = app.buildExportContentForSnapshot('audit_exclusion_reasons',context);
  const parse = (text) => app.parseDelimitedContent(text).find(row=>row.exclusionReason==='wrong_population').count;
  assert.equal(parse(raw),'1');
  vm.runInContext("getPrismaLedgerOptions=()=>({projectId:'legacy',reviewMode:'single',intakeRecords:[]});",app);
  assert.equal(parse(app.buildExportContentForSnapshot('audit_exclusion_reasons',context)),'0');
});

test('M1 r03 one ZIP export stamps the manifest and dual-review agreement with the same snapshot clock value; separate exports get separate values', async () => {
  const { app } = appHarness();
  vm.runInContext(`
    currentProjectId='snapshot-clock';
    uploadedData=[{title:'Synthetic'}];
    uploadedFiles=[];
    screeningResults={included:[],excluded:[]};
    screeningDecisions=[];
    qualityAssessments=[];
    auditEvents=[];
    aiSuggestionEvents=[];
    projectManifest={projectId:'snapshot-clock',projectName:'Synthetic snapshot',exportGeneratedAt:'2000-01-01T00:00:00Z'};
    isDualReviewMode=false;
    refreshPrismaLedger=()=>({generatedAt:'2001-01-01T00:00:00Z',denominator:'legacy_aggregate_only',counts:{},reconciled:true,ledger:[]});
    getUnresolvedConflictGateStatus=()=>({canFinalize:false,unresolvedConflictCount:0,pendingReviewCount:0});
    getPrismaLedgerOptions=()=>({projectId:'snapshot-clock',reviewMode:'single'});
    canExportFinalResults=()=>false;
    getCurrentFulltextReviewStates=()=>[];
    getFulltextReviewRecordsForConflictState=()=>[];
    getQualityReviewConflictInputs=()=>[];
    refreshDualReviewConflictState=()=>({screeningPairs:[],screeningConflicts:[],qualityConflicts:[],agreementMetrics:null,exportGate:{canFinalize:false,unresolvedConflictCount:0,pendingReviewCount:0}});
    getCandidateDuplicateExportData=()=>[];
    getAiSuggestionPanelLang=()=>'en';
  `, app);

  const NativeDate = vm.runInContext('Date', app);
  const clockStart = NativeDate.parse('2026-12-17T10:00:00.000Z');
  let clockTicks = 0;
  class SequentialClockDate extends NativeDate {
    constructor(...args) {
      if (args.length === 0) super(clockStart + (++clockTicks) * 1000);
      else super(...args);
    }
    static now() { return clockStart + (++clockTicks) * 1000; }
  }
  app.Date = SequentialClockDate;

  const parseStoredZip = (zip) => {
    const files = new Map();
    for (let off = 0; zip.readUInt32LE(off) === 0x04034b50;) {
      const size = zip.readUInt32LE(off + 18);
      const nameLength = zip.readUInt16LE(off + 26);
      const start = off + 30 + nameLength + zip.readUInt16LE(off + 28);
      files.set(zip.subarray(off + 30, off + 30 + nameLength).toString('utf8'), zip.subarray(start, start + size));
      off = start + size;
    }
    return files;
  };
  const exportZip = async () => {
    const context = app.prepareExportContext();
    const { artifacts, manifest } = app.freezeExportSnapshot(context);
    const zip = Buffer.from(await app.buildStoredExportZip([
      ...artifacts,
      { filename: 'export_snapshot_manifest.json', content: JSON.stringify(manifest, null, 2) },
    ]).arrayBuffer());
    const files = parseStoredZip(zip);
    return {
      context,
      manifest,
      manifestFile: JSON.parse(files.get('export_snapshot_manifest.json').toString('utf8')),
      agreement: JSON.parse(files.get('dual_review_agreement.json').toString('utf8')),
      status: JSON.parse(files.get('export_status.json').toString('utf8')),
      backup: JSON.parse(files.get('PRISMA-Project.json').toString('utf8')),
    };
  };

  const first = await exportZip();
  assert.equal(first.agreement.generatedAt, first.manifestFile.generatedAt);
  assert.equal(first.agreement.generatedAt, first.context.generatedAt);
  assert.equal(first.status.generated_at, first.manifestFile.generatedAt);
  assert.equal(first.backup.timestamp, first.manifestFile.generatedAt);

  const second = await exportZip();
  assert.equal(second.agreement.generatedAt, second.manifestFile.generatedAt);
  assert.equal(second.agreement.generatedAt, second.context.generatedAt);
  assert.notEqual(second.manifestFile.generatedAt, first.manifestFile.generatedAt);
});

test('M1 E3 title-only exclusions do not invent a report ID; cleared study mappings stay cleared', () => {
  const { app } = appHarness();
  const row = {record_id:'R',_exclude_stage:'title/abstract',study_id:'',studyId:'old'};
  const [title, full] = app.parseDelimitedContent(app.generateExcelUTF8BOM([row,
    {...row,record_id:'F',_exclude_stage:'fulltext'}], 'excluded'));
  assert.equal(title.report_id,'');
  assert.equal(title.study_id,'');
  assert.equal(full.report_id,'F');
});

test('M1 privacy: full-text actions disclose the actual destination and value type, reject unsafe addresses, and honor cancel', () => {
  const { app } = appHarness();
  const prompts = [], opened = [];
  let approve = false;
  app.URL = URL;
  app.window = { confirm(msg) { prompts.push(msg); return approve; }, open(...args){ opened.push(args); } };
  app.items = [
    {doi:'10.1234/synthetic'}, {pmid:'12345678'},
    {url:'https://example.invalid:8443/path?ref=abc'},
    {url:'https://example.invalid@localhost/test'}, {url:'file:///unavailable'}, {url:'https://'},
  ];
  vm.runInContext('screeningResults={included:items};showToast=()=>{};',app);
  for (let i=0; i<3; i++) app.viewFulltext(i);
  assert.equal(prompts.length,3);
  assert.equal(opened.length,0);
  const destinations = ['doi.org','pubmed.ncbi.nlm.nih.gov','example.invalid:8443'];
  const fields = ['DOI','PMID','stored URL'];
  for (let i=0; i<3; i++) {
    assert.ok(prompts[i].includes(destinations[i]));
    assert.ok(prompts[i].includes(fields[i]));
  }
  approve = true;
  for (let i=0; i<app.items.length; i++) app.viewFulltext(i);
  assert.equal(prompts.length,6);
  assert.equal(opened.length,3);
  assert.deepEqual(opened.map(([url])=>new URL(url).host), destinations);
  assert.ok(opened.every(([,target,features])=>target==='_blank' && features==='noopener,noreferrer'));
  for (const row of app.items.slice(3)) assert.equal(app.getFulltextLinkInfo(row).url,'');
});

test('M1 recovery: empty and failed parses must not replace the active or resumable project', async () => {
  for (const newProject of [true, false]) {
    for (const input of ['title,abstract\n', 'title,abstract\n"incomplete']) {
      const { app } = appHarness();
      app.events = [];
      app.newProject = newProject;
      app.input = input;
      vm.runInContext(`
        currentProjectId='previous';
        pendingNewProjectSession=newProject;
        uploadedData=[{title:'preserve'}]; uploadedFiles=[{name:'previous.csv'}];
        screeningDecisions=[{recordId:'1',decision:'include'}];
        importJobs=[{id:'previous-job'}];
        projectHistory=[{snapshot_id:'old'}];
        const previous = {uploadedData,uploadedFiles,screeningDecisions,importJobs,projectHistory};
        loadImportProgress=()=>null;clearImportProgress=()=>{};
        renderImportJobShell=()=>{};updateProgress=()=>{};showProgress=()=>{};showLoading=()=>{};
        hideProgress=()=>{};hideLoading=()=>{};showDetailedError=(type)=>events.push(type);
        persistCurrentProjectState=()=>events.push('persist');
        startNewProjectSession=()=>events.push('replace');
        createProjectHistorySnapshot=()=>events.push('snapshot');
        parseFileInChunks=async()=>parseDelimitedContent(input);
      `,app);
      await app.handleImportFiles([{name:'synthetic.csv',size:input.length}]);
      assert.deepEqual(app.events,[input.includes('incomplete') ? 'parsing_error' : 'empty_file']);
      assert.equal(vm.runInContext(`
        currentProjectId==='previous' && pendingNewProjectSession===newProject &&
        previous.uploadedData===uploadedData && previous.uploadedFiles===uploadedFiles &&
        previous.screeningDecisions===screeningDecisions && previous.importJobs===importJobs &&
        previous.projectHistory===projectHistory && importJobs.length===1 && importJobs[0].id==='previous-job'
      `,app),true);
    }
  }
});
