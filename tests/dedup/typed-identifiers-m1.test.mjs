import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const engine = require('../../dedup-engine.js');
const parser = require('../../literature-screening-v2.2/streaming-parser.js');

function parse(format, body) {
  const s = parser.createStreamingSession({format});
  const records = [];
  for (let i=0; i<body.length; i+=7) records.push(...parser.pushChunk(s,body.slice(i,i+7)).records);
  return records.concat(parser.finishSession(s).records);
}
const row = { record_id:'a', title:'Title of the synthetic trial', year:'2024', doi:'10.9999/abc' };
const permutations = rows => rows.length < 2 ? [rows] :
  rows.flatMap((v,i)=>permutations(rows.filter((_,j)=>i!==j)).map(p=>[v,...p]));

test('NBIB PMID then PII then DOI retains typed raw provenance and matches DOI-only CSV + RIS', () => {
  const nbib = parse('nbib','PMID- 12345678\nTI  - Title of the synthetic trial\nAID - S1234 [pii]\nAID - 10.9999/ABC [doi]\n\n')[0];
  assert.equal(nbib.pmid, '12345678');
  assert.equal(nbib.doi, '10.9999/ABC');
  const csv = parse('csv','title,doi\nTitle of the synthetic trial,https://doi.org/10.9999%2Fabc')[0];
  const ris = parse('ris','TY  - JOUR\nTI  - Title of the synthetic trial\nDO  - 10.9999/ABC\nER  -\n')[0];
  const rows = [nbib,csv,ris].map((r,i)=>({...r,record_id:String(i),_sourceFile:['one.nbib','two.csv','three.ris'][i]}));
  for (const order of permutations(rows)) {
    const result = engine.run(order);
    assert.equal(result.hardDuplicates.length,2);
    assert.equal(result.candidateDuplicates.length,0);
    const sources = result.retainedRecords[0]._source_records;
    assert.equal(sources.length,3);
    const ids = sources.find(s=>s.sourceFile==='one.nbib').identifiers;
    assert.ok(ids.some(id=>id.type==='pmid' && id.canonical==='pmid:12345678' && id.raw==='12345678'));
    assert.ok(ids.some(id=>id.type==='doi' && id.canonical==='10.9999/abc' && id.raw==='10.9999/ABC [doi]'));
  }
  assert.equal(Object.hasOwn(nbib,'_source_records'),false,'do not mutate input');
});

test('PMID is not a DOI, unrelated bare accession numbers are not PubMed IDs', () => {
  const a = {record_id:'a', title:'Synthetic',pmid:'12345678',identifier_raw:'12345678'};
  assert.equal(engine.run([a,{record_id:'b',title:'Synthetic',url:'https://pubmed.ncbi.nlm.nih.gov/12345678/'}]).hardDuplicates.length,1);
  const [onlyPmid] = engine.run([a]).retainedRecords;
  assert.equal(onlyPmid._identifier_type,'pmid');
  assert.ok(!onlyPmid.doi);
  assert.equal(engine.run([a,{record_id:'b',title:'Synthetic',identifier_raw:'12345678'}]).hardDuplicates.length,0);
  assert.equal(engine.run([{...row,doi:'https://doi.org/invalid'},{...row,record_id:'b',doi:'https://doi.org/invalid'}]).hardDuplicates.length,0);
});

test('same DOI + serious contradiction stays in manual queue in both input orders', () => {
  for (const mismatch of [{title:'Unrelated surgery',year:'1994'}, {year:'2002'}, {pmid:'22222'}, {study_id:'S2'}, {report_id:'R2'}]) {
    const a = {...row,pmid:'11111',study_id:'S1',report_id:'R1'};
    for (const pair of permutations([a,{...a,record_id:'b',...mismatch}])) {
      const result=engine.run(pair);
      assert.equal(result.hardDuplicates.length,0);
      assert.equal(result.candidateDuplicates.length,1);
      assert.equal(result.candidateDuplicates[0].reason.code,'identifier_metadata_conflict');
    }
  }
});

test('reject ambiguous bridge without input-order dependence and never hide an existing human decision', () => {
  const b = {...row,record_id:'b',pmid:'100000'};
  const c = {...row,record_id:'c',pmid:'100000',doi:'10.9999/different'};
  for (const rows of permutations([row,b,c])) {
    const r=engine.run(rows);
    assert.equal(r.retainedRecords.length,3);
    assert.equal(r.hardDuplicates.length,0);
    assert.ok(r.candidateDuplicates.length>=2);
  }
  assert.equal(engine.run([row,b], {reviewedRecordIds:['b']}).hardDuplicates.length,0);
});

test('protocol, conference abstract, preprint and follow-up reports are never hard merged with journal article', () => {
  for (const publication_type of ['protocol','conference_abstract','preprint','editorial','letter','retraction']) {
    const r=engine.run([{...row,publication_type},{...row,record_id:'b',publication_type:'journal_article'}]);
    assert.equal(r.retainedRecords.length,2);
  }
  const [protocol] = parse('nbib','PMID- 12345678\nTI  - Title of the synthetic trial\nPT  - Clinical Trial Protocol\nLID - 10.9999/abc [doi]\n');
  assert.equal(protocol.doi,'10.9999/abc');
  assert.equal(engine.run([protocol,{...row,publication_type:'journal_article'}]).hardDuplicates.length,0);
  const r=engine.run([row,{...row,record_id:'b',title:row.title+' (follow-up report)'}]);
  assert.equal(r.hardDuplicates.length,0);
});

test('punctuation and near titles without decisive IDs remain manual, not automatic, evidence', () => {
  for (const [a,b] of [['随访研究：长期结果','随访研究，长期结果'],['Effects of acupuncture on chronic pain at follow up','Effects of acupuncture on chronic pains at follow up']]) {
    const r=engine.run([{record_id:'a',title:a,year:'2023',authors:'Lee K'}, {record_id:'b',title:b,year:'2023',authors:'Lee K'}]);
    assert.equal(r.hardDuplicates.length,0);
    assert.equal(r.candidateDuplicates.length,1);
  }
  assert.equal(engine.run([{...row,doi:'',year:''},{...row,doi:'',record_id:'b',year:''}]).candidateDuplicates.length,1);
});

test('scientific sign, journal and protection conflicts veto a shared DOI even with matching initials',()=>{
  for(const [first,second] of [
    [{title:'Outcomes in HIV+ adults'},{title:'Outcomes in HIV− adults'}],
    [{journal:'Orthopedic surgery'},{journal:'Journal of language'}],
    [{authors:'Zhang XY'},{authors:'Miller XY'}],
    [{title:'Trial protocol',publication_type:'protocol'},{title:'Trial protocol',publication_type:'journal_article'}],
  ]){
    const result=engine.run([{...row,...first},{...row,record_id:'b',...second}]);
    assert.equal(result.hardDuplicates.length,0);
    assert.equal(result.candidateDuplicates.length,1);
  }
});
