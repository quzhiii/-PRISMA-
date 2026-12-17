import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const AuditEngine = require('../../literature-screening-v2.2/audit-engine.js');
const DedupEngine = require('../../dedup-engine.js');
const app = fs.readFileSync(new URL('../../literature-screening-v2.2/app.js',import.meta.url),'utf8');
const slice = (first,last) => app.slice(app.indexOf('function '+first+'('),app.indexOf('function '+last+'(',app.indexOf('function '+first+'(')));
const ctx=vm.createContext({columnMapping:{},DedupEngine,AUDIT_ENGINE:AuditEngine,getPreferredAbstractValue:r=>r.abstract||'', console:{log(){},warn(){}}});
vm.runInContext(slice('runDedupForScreening','getSelectedPrismaMode'),ctx);

const rules={time_window:{start_year:2020,end_year:2026},include_any:[],exclude:[],language:{allow:[]},required_one_of:[]};
const a={record_id:'a',title:'Trial result',year:'2022',doi:'10.9999/abc',_source:'Citation',acquisition_route:'database'};
const b={record_id:'b',title:'Follow up',year:'2023',acquisition_route:'register'};
const c={record_id:'c',title:'Unretrievable',year:'2024',acquisition_route:'other'};
const d={record_id:'d',title:'Ineligible',year:'2021'};
const e={record_id:'e',title:'Missing year',_source:'PubMed or a file name is not a route'};
const f={...a,record_id:'f',acquisition_route:'other'};
const rows=[a,b,c,d,e,f];
const decision = (recordId,stage,choice,more={})=>({recordId,stage,decision:choice,decisionId:recordId+stage,source:'human',reviewerId:stage==='title_abstract'?'title_reviewer':'reviewer_1',...more});
const decisions=[
  ...['a','b','c'].map(id=>decision(id,'title_abstract','include')),
  decision('d','title_abstract','exclude',{exclusionReason:'wrong_population'}),
  decision('a','full_text','include'),decision('b','full_text','include'),decision('c','full_text','not_retrieved')
];
const opts = {reviewMode:'single',intakeRecords:rows,duplicates:[{...f,_retained_record_id:'a'}],pending:[{...e,_pending_reason:'missing_year'}]};
test('active screening retains missing year with a reason, separates honest routes, and never makes rules final',()=>{
  const out=ctx.performScreening(rows,rules);
  assert.equal(out.counts.duplicates,1);
  assert.equal(out.pending.length,1);
  assert.equal(out.pending[0].record_id,'e');
  assert.equal(out.pending[0]._pending_reason,'missing_year');
  assert.equal(out.counts.identified_db,1);
  assert.equal(out.counts.identified_register,1);
  assert.equal(out.counts.identified_other,2);
  assert.equal(out.counts.identified_unknown,2);
  assert.equal(out.counts.included,0);
  assert.equal(out.counts.after_dupes,out.included.length+out.excluded.length+out.pending.length);
  assert.equal(out.intakeRecords.length,6);
});
test('time, keyword, language, required and malformed metadata all retain explicit dispositions',()=>{
  const controls=[{...a,year:'2019'},{...b,title:'unmatched',abstract:'available text'},{...c,title:'保留'},{...d,title:'保留 review',abstract:'test'},e,
    {record_id:'x',title:'keep',year:'2020',abstract:'known'},{record_id:'err',_parse_error:'column_mismatch'}];
  const out=ctx.performScreening(controls,{...rules,include_any:['保留','keep'],exclude:[{keyword:'review',reason:'secondary'}],required_one_of:['abstract'],language:{allow:['english']}});
  assert.equal(out.counts.after_dupes,out.included.length+out.excluded.length+out.pending.length);
  assert.ok(out.pending.every(x=>x._pending_reason));
  assert.ok(out.excluded.every(x=>x._exclude_reason));
  assert.ok(out.pending.some(x=>x._pending_reason==='missing_required_field'));
  assert.ok(out.pending.some(x=>x._pending_reason==='parse_error'));
  assert.ok(out.excluded.some(x=>x._exclude_reason==='outside_time_window'));
  assert.ok(out.excluded.some(x=>x._exclude_reason==='include_keyword_not_found'));
  assert.ok(out.excluded.some(x=>x._exclude_reason==='language_not_allowed'));
});
test('intake record IDs remain distinct even for colliding source IDs and identical DOIs',()=>{
  const out=ctx.performScreening([a,{...a,title:'Severe contradiction'},{...a,record_id:'a~2',title:'Another mismatch'}],rules);
  assert.equal(new Set(out.intakeRecords.map(x=>x.record_id)).size,3);
  assert.equal(out.counts.duplicates,0);
});
test('6→5→4→3→2 reports; studies are unknown without complete explicit mapping',()=>{
  const data=AuditEngine.buildPrismaCountsJson(decisions,[],opts);
  const counts=data.counts;
  assert.equal(counts.recordsImported,6);
  assert.equal(counts.duplicatesRemoved,1);
  assert.equal(counts.metadataPending,1);
  assert.equal(counts.titleAbstractScreened,4);
  assert.equal(counts.titleAbstractExcluded,1);
  assert.equal(counts.reportsSought,3);
  assert.equal(counts.reportsNotRetrieved,1);
  assert.equal(counts.fullTextAssessed,2);
  assert.equal(counts.fullTextExcluded,0);
  assert.equal(counts.reportsIncluded,2);
  assert.equal(counts.studiesIncluded,null);
  assert.equal(counts.studyCountStatus,'unconfirmed');
  assert.equal(data.ledger.length,6);
  assert.equal(data.reconciled,true);
  assert.ok(data.equations.every(x=>x.balanced && x.input===x.output));
  assert.equal(data.ledger.find(x=>x.recordId==='f').retainedRecordId,'a');
  assert.equal(data.ledger.find(x=>x.recordId==='c').disposition,'not_retrieved');
  assert.equal(data.ledger.find(x=>x.recordId==='e').reason,'missing_year');
  for(const [studyMappings,n] of [[{a:'S1'},null],[{a:'S1',b:'S1'},1],[{a:'S1',b:'S2'},2]]){
    const ledger=AuditEngine.buildPrismaCountsJson(decisions,[],{...opts,studyMappings});
    assert.equal(ledger.counts.studiesIncluded,n);
    assert.equal(ledger.counts.reportsIncluded,2);
  }
});
test('rule-only, pending retrieval, explicit automation and withdrawn TA do not leak old final decisions',()=>{
  const prog=AuditEngine.buildPrismaCountsJson([
    decision('a','title_abstract','include',{source:'rule',reviewerId:'system_rule'}),
    decision('b','title_abstract','include'),
    decision('c','title_abstract','exclude',{source:'rule',reviewerId:'system_rule',exclusionReason:'other',metadata:{automationExcluded:true}}),
    decision('d','title_abstract','exclude',{exclusionReason:'wrong_population'}),
    decision('d','full_text','include'),
  ],[],opts);
  assert.equal(prog.counts.reportsIncluded,0);
  assert.equal(prog.counts.pendingTitleAbstract,1);
  assert.equal(prog.counts.pendingFullTextReview,1);
  assert.equal(prog.counts.automationExcluded,1);
  assert.equal(prog.counts.titleAbstractExcluded,1);
  assert.equal(prog.counts.reportsNotRetrieved,0);
  assert.equal(prog.reconciled,true);
});
test('no report→study inference from a decision-only legacy snapshot; mappings also usable on imported record rows',()=>{
  const ft=decisions.slice(4,6);
  const sparse=AuditEngine.calculatePrismaCountsFromDecisions(ft,[]);
  assert.equal(sparse.reportsIncluded,2);
  assert.equal(sparse.studiesIncluded,null);
  const explicit=AuditEngine.calculatePrismaCountsFromDecisions(ft.map(x=>({...x,study_id:'S1'})),[]);
  assert.equal(explicit.studiesIncluded,1);
  const m=AuditEngine.buildPrismaCountsJson(decisions,[],{...opts,intakeRecords:rows.map(x=>({...x,study_id:'S1'}))});
  assert.equal(m.counts.studiesIncluded,1);
  assert.equal(m.counts.reportsIncluded,2);
  const duplicateReport=AuditEngine.buildPrismaCountsJson(decisions,[],{...opts,intakeRecords:rows.map(x=>({...x,report_id:'same'}))});
  assert.equal(duplicateReport.reconciled,false,'colliding report IDs must be explicitly resolved');
  assert.equal(duplicateReport.counts.studiesIncluded,null);
});

test('active backup rows follow current metadata holds, cleared mappings, and explicit finalization',()=>{
  const intake=[{record_id:'a',title:'Review me',studyId:'Old',acquisition_route:'database','dc:identifier':'PMID:987654'}];
  const state=ctx.performScreening(intake,rules);
  Object.assign(ctx,{screeningResults:state,uploadedData:intake,getRecordAuditId:r=>r.record_id,
    isDualReviewMode:false,currentProjectId:'p',screeningDecisions:[],auditEvents:[],canExportFinalResults:()=>!!state.reviewFinalization});
  ctx.refreshPrismaLedger();
  assert.equal(state.pending.length,1);
  ctx.screeningDecisions=[decision('a','title_abstract','include'),decision('a','full_text','include')];
  state.studyMappings={a:'S'};
  ctx.refreshPrismaLedger();
  assert.equal(state.pending.length,0);
  assert.equal(state.counts.studiesIncluded,1);
  assert.equal(state.counts.draft,true);
  assert.equal(ctx.getValue(state.included[0],'doi'),'','never serialize a PMID from a generic identifier as a DOI');
  assert.equal(state.included[0].pmid,'987654');
  state.reviewFinalization='finalized';
  ctx.refreshPrismaLedger();
  assert.equal(state.counts.draft,false);
  state.studyMappings.a='';
  ctx.refreshPrismaLedger();
  assert.equal(state.included[0].study_id || state.included[0].studyId || '','');
  assert.equal(state.counts.studiesIncluded,null);
  ctx.screeningDecisions=[];
  ctx.refreshPrismaLedger();
  assert.equal(state.pending[0]._pending_reason,'missing_year');
  assert.equal(state.included.length,0);
  assert.equal(intake[0].studyId,'Old','raw source not changed');
});

test('source mismatch blocks finalization and never binds an approval by row position',()=>{
  const raw=[{...a,abstract:'Original result',study_id:'S'},{...d,abstract:'Different result',acquisition_route:'database'}];
  Object.assign(ctx,{screeningResults:null,uploadedData:raw,getRecordAuditId:r=>r.record_id,
    isDualReviewMode:false,currentProjectId:'p',screeningDecisions:[],auditEvents:[],canExportFinalResults:()=>!!ctx.screeningResults.reviewFinalization});
  const baseline=ctx.performScreening(raw,rules);
  baseline.reviewFinalization='finalized';
  ctx.screeningDecisions=decisions.filter(d=>d.recordId==='a' || d.recordId==='d');
  ctx.screeningResults=structuredClone(baseline);
  ctx.uploadedData=raw.slice().reverse();
  assert.equal(ctx.refreshPrismaLedger().reconciled,true);
  assert.equal(ctx.screeningResults.included[0].title,a.title);
  for(const changes of [
    {raw:raw.slice(1)}, {raw:[raw[0],raw[0]]},
    {raw:[{...raw[0],title:'Changed title'},raw[1]]},
    {raw:[{...raw[0],doi:'10.1234/changed'},raw[1]]},
    {raw:[{...raw[0],abstract:'Changed result'},raw[1]]},
    {intake:baseline.intakeRecords.slice(0,1)},
  ]){
    ctx.screeningResults=structuredClone(baseline);
    if(changes.intake) ctx.screeningResults.intakeRecords=changes.intake;
    ctx.uploadedData=changes.raw || raw;
    const output=ctx.refreshPrismaLedger();
    assert.equal(output.reconciled,false);
    assert.ok(output.issues.some(i=>i.startsWith('source_')));
    assert.equal(output.counts.reportsIncluded,0);
    assert.equal(output.counts.studiesIncluded,null);
    assert.equal(ctx.screeningResults.included.length,0);
    assert.equal(ctx.screeningResults.reviewFinalization,null);
    assert.equal(ctx.screeningResults.counts.draft,true);
    assert.equal(ctx.screeningDecisions.length,3);
  }
});

test('compact intake cannot supply replacement source fields; legal route and mapping remain editable',()=>{
  const data=[{...a,abstract:'Keep this abstract',_sourceFile:'input.csv',source_database:'Synthetic',report_id:'r1',study_id:'s1'}];
  Object.assign(ctx,{screeningResults:null,uploadedData:data,getRecordAuditId:r=>r.record_id,
    isDualReviewMode:false,currentProjectId:'p',screeningDecisions:[],auditEvents:[],canExportFinalResults:()=>true});
  const base=ctx.performScreening(data,rules);
  base.intakeRecords[0].acquisition_route='register';
  base.studyMappings.a='s2';
  base.reportMappings.a='r2';
  ctx.screeningDecisions=decisions.filter(d=>d.recordId==='a');
  ctx.screeningResults=structuredClone(base);
  assert.equal(ctx.refreshPrismaLedger().reconciled,true);
  const accepted=ctx.screeningResults.included[0];
  assert.equal(accepted.title,a.title);
  assert.equal(accepted.study_id,'s2');
  assert.equal(accepted.report_id,'r2');
  assert.equal(accepted.acquisition_route,'register');
  assert.equal(accepted._sourceFile,'input.csv');
  for (const field of ['title','abstract','doi','pmid','fulltext_url','extra_column']) {
    ctx.screeningResults=structuredClone(base);
    ctx.screeningResults.intakeRecords[0][field]='INCORRECT INTAKE TITLE';
    const result=ctx.refreshPrismaLedger();
    assert.equal(result.reconciled,false,field);
    assert.ok(result.issues.includes('source_inventory_field_mismatch'));
    assert.equal(ctx.screeningResults.included.length,0);
    assert.equal(ctx.screeningResults.fulltextRecords.length,0);
    assert.equal(data[0].title,a.title);
  }
});
