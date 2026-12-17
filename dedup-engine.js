(function (root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }

  if (root && typeof root === 'object') {
    root.DedupEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function canonicalizeIdentifier(identifier) {
    const parsed = parseIdentifier(identifier);
    return parsed.canonical;
  }

  function normalizeTitle(title) {
    return String(title || '')
      .toLowerCase()
      .normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizePages(pages) {
    return String(pages || '')
      .toLowerCase()
      .replace(/[–—−]/g, '-')
      .replace(/\bpp?\.?\s*/g, '')
      .replace(/\s+/g, '')
      .trim();
  }

  function normalizePublicationType(publicationType) {
    const value = String(publicationType || '').toLowerCase().replace(/[\s-]+/g, '_');

    if (!value) return 'unknown';
    if (value.includes('protocol') || /研究方案|试验方案/.test(value)) return 'protocol';
    if (['conf','cpaper','conference','会议摘要'].includes(value) || (value.includes('conference') && value.includes('abstract'))) return 'conference_abstract';
    if (value === 'abstract' || value.includes('meeting_abstract')) return 'conference_abstract';
    if (value.includes('editorial')) return 'editorial';
    if (value.includes('commentary') || value.includes('comment')) return 'commentary';
    if (value.includes('letter')) return 'letter';
    if (value.includes('preprint') || value.includes('预印本')) return 'preprint';
    if (value.includes('retract')) return 'retraction';
    if (/correction|erratum|corrigendum/.test(value)) return 'correction';
    if (value === 'jour' || value === 'journal' || value.includes('journalarticle') || value.includes('journal_article') || value === 'article' || value === 'article_journal') {
      return 'journal_article';
    }

    return value;
  }

  // DOI, PMID and PMCID have separate namespaces. A bare number is a PMID
  // only in a typed field, never because it was the first identifier seen.
  function parseIdentifier(identifier, field = '') {
    const raw = String(identifier || '').trim();
    if (!raw) return { type: 'none', canonical: '' };
    const lower = safelyDecodeURIComponent(raw.replace(/\u0000/g, '')).toLowerCase().trim();
    const pmid = lower.match(/^(?:pmid\s*:?\s*|(?:https?:\/\/)?(?:pubmed\.ncbi\.nlm\.nih\.gov\/|(?:www\.)?ncbi\.nlm\.nih\.gov\/pubmed\/))(\d+)\/?(?:[?#].*)?$/)
      || (field.toLowerCase() === 'pmid' && lower.match(/^(\d+)$/));
    if (pmid) return { type:'pmid', canonical:'pmid:' + pmid[1] };
    const pmc = lower.match(/^(?:(?:https?:\/\/)?(?:pmc\.ncbi\.nlm\.nih\.gov\/articles\/|(?:www\.)?ncbi\.nlm\.nih\.gov\/pmc\/articles\/|europepmc\.org\/articles\/)|pmcid\s*:?\s*)?(pmc\d+)\/?(?:[?#].*)?$/);
    if (pmc) return { type:'pmcid', canonical:pmc[1] };
    const doi = lower.replace(/\s*\[doi\]\s*$/,'').replace(/^doi\s*:?\s*/,'')
      .replace(/^(?:https?:\/\/)?(?:(?:dx\.)?doi\.org\/|link\.cnki\.net\/doi\/)/,'').split(/[?#]/,1)[0];
    const canonical = trimTrailingPunctuation(doi);
    if (/^10\.\d{4,9}\/[^\s<>]+$/.test(canonical)) return { type:'doi', canonical };
    return { type:'other', canonical:lower };
  }

  function collectIdentifiers(record) {
    const values = [];
    const add = (field, value) => {
      if (value == null || typeof value === 'object') return;
      const raw = String(value).trim();
      if (!raw || values.some(item=>item.field===field && item.raw===raw)) return;
      const parsed = parseIdentifier(raw,field);
      if (parsed.type==='other' && field==='url') return;
      values.push({field, raw, ...parsed});
    };
    for (const field of ['doi','DOI','DO','pmid','PMID','pmcid','PMCID','identifier_raw','url','URL','dc:identifier']) {
      add(field,record?.[field]);
    }
    if (Array.isArray(record?._identifier_sources)) {
      for (const value of record._identifier_sources) add(String(value?.field || ''),value?.raw);
    }
    return values;
  }

  function normalizeRecord(record, index) {
    const identifiers = collectIdentifiers(record);
    const keys = {};
    for (const {type,canonical} of identifiers) {
      if (!isDecisiveIdentifierType(type)) continue;
      if (!keys[type]) keys[type] = [];
      if (!keys[type].includes(canonical)) keys[type].push(canonical);
    }
    const preferred = ['doi','pmid','pmcid'].find(type=>keys[type]) || identifiers[0]?.type || 'none';
    const title = pickFirstNonEmpty(record?.title, record?.TI);
    const type = pickFirstNonEmpty(record?.publication_type,record?.PT,record?.type,record?.entryType);
    // Treat a protocol/preprint marker as protective, even if a RIS file
    // supplied the broad container type JOUR.
    const qualifier = title.match(/\b(?:protocol|preprint|erratum|corrigendum|retraction)\b|研究方案|试验方案|预印本/i)?.[0];
    return {
      ...record,
      _engine_record_id: pickFirstNonEmpty(record?.record_id, record?.id, 'record-'+(index+1)),
      _identifiers: identifiers,
      _identifier_keys: keys,
      _canonical_identifier: keys[preferred]?.[0] || identifiers[0]?.canonical || '',
      _identifier_type: preferred,
      _normalized_title: normalizeTitle(title),
      _title_signs: title.normalize('NFKC').replace(/[^+−<>≤≥±]/gu,''),
      _declared_publication_type: normalizePublicationType(type),
      _normalized_pages: normalizePages(record?.pages),
      _normalized_publication_type: normalizePublicationType(qualifier || type),
      _year: normalizeYear(record?.year),
      _normalized_authors: normalizeAuthorTokens(record?.authors),
    };
  }

  function commonIdentifier(a,b) {
    for (const type of ['doi','pmid','pmcid']) {
      const match = a._identifier_keys?.[type]?.find(id=>b._identifier_keys?.[type]?.includes(id));
      if (match) return { identifierType:type,identifier:match };
    }
    return null;
  }

  function metadataConflicts(a,b) {
    const conflicts=[];
    for (const type of ['doi','pmid','pmcid']) {
      const values=new Set([...(a._identifier_keys?.[type] || []), ...(b._identifier_keys?.[type] || [])]);
      if (values.size>1) conflicts.push(type);
    }
    const check = (field,left,right) => {
      if (left && right && left!==right) conflicts.push(field);
    };
    check('report_id',a.report_id||a.reportId,b.report_id||b.reportId);
    check('study_id',a.study_id||a.studyId,b.study_id||b.studyId);
    check('title',a._normalized_title,b._normalized_title);
    if (a._title_signs!==b._title_signs) conflicts.push('title_signs');
    check('journal',normalizeTitle(a.journal),normalizeTitle(b.journal));
    if (a._declared_publication_type!=='unknown' && b._declared_publication_type!=='unknown') {
      check('declared_publication_type',a._declared_publication_type,b._declared_publication_type);
    }
    check('year',a._year,b._year);
    check('pages',a._normalized_pages,b._normalized_pages);
    if (a._normalized_authors.length && b._normalized_authors.length && !hasStrongAuthorOverlap(a,b)) conflicts.push('authors');
    if (a._parse_error || b._parse_error) conflicts.push('parse_error');
    if (!hasCompatiblePublicationTypes(a,b) || isProtectedDistinctPair(a,b)) conflicts.push('publication_type');
    return conflicts;
  }

  function computeHardDuplicateDecision(left, right) {
    if (!left._normalized_title || left._normalized_title!==right._normalized_title) return null;
    if (metadataConflicts(left,right).length) return null;
    const shared = commonIdentifier(left,right);
    if (shared) return buildReason('canonical_identifier_exact','Matching typed identifier and compatible bibliography',shared);
    // No decisive identifier on either side: metadata must be strong, not
    // merely similar. A DOI and an unrelated PMID are not mutual proof.
    if (!Object.keys(left._identifier_keys || {}).length && !Object.keys(right._identifier_keys || {}).length &&
        left._normalized_pages && left._normalized_pages===right._normalized_pages &&
        left._year && left._year===right._year && hasStrongAuthorOverlap(left,right) &&
        normalizeTitle(left.journal) && normalizeTitle(left.journal)===normalizeTitle(right.journal)) {
      return buildReason('title_year_pages_authors_exact','Exact title, journal, year, pages and author overlap',
        {title:left._normalized_title,year:left._year,pages:left._normalized_pages});
    }
    return null;
  }

  function nearTitle(a,b) {
    // A high bigram overlap is a review hint only. Never use it for removal.
    if (Math.min(a.length,b.length)<12 || Math.min(a.length,b.length)/Math.max(a.length,b.length)<0.9) return false;
    const grams = t=>new Set(Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)));
    const aa=grams(a), bb=grams(b);
    let matches=0;
    for (const x of aa) if (bb.has(x)) matches++;
    return 2*matches/(aa.size+bb.size)>=0.90;
  }

  function computeCandidateDecision(left, right) {
    const shared=commonIdentifier(left,right);
    if (shared) {
      const conflicts=metadataConflicts(left,right);
      if (!left._normalized_title || !right._normalized_title) conflicts.push('missing_title');
      if (conflicts.length) return buildReason('identifier_metadata_conflict','Shared identifier but conflicting or incomplete metadata; review separately',{...shared,conflicts});
      return null;
    }
    if (isProtectedDistinctPair(left,right)) return null;
    const exactTitle=left._normalized_title && left._normalized_title===right._normalized_title;
    if (exactTitle) {
      if (left._year && left._year===right._year && hasStrongAuthorOverlap(left,right)) {
        if (left._normalized_pages && left._normalized_pages===right._normalized_pages && exactlyOneIdentifierPresent(left,right)) {
          return buildReason('title_year_pages_overlap','Matching metadata, but only one record has a decisive identifier',{title:left._normalized_title,year:left._year,pages:left._normalized_pages});
        }
        return buildReason('title_year_author_overlap','Same title, year and author overlap',{title:left._normalized_title,year:left._year});
      }
      return buildReason('title_only_review','Same normalized title without sufficient evidence to merge');
    }
    if (left._year && left._year===right._year && hasStrongAuthorOverlap(left,right)
        && !left._identifier_keys.doi && !right._identifier_keys.doi
        && nearTitle(left._normalized_title,right._normalized_title)) {
      return buildReason('near_title_review','Near title, year and author overlap; may be different reports');
    }
    return null;
  }

  function sourceRecord(r) {
    return {recordId:r._engine_record_id,sourceFile:r._sourceFile||r._source_file||r.source_file||'',
      acquisitionRoute:r.acquisition_route||'unspecified',source:r._source||'',identifiers:r._identifiers};
  }

  function run(records, options = {}) {
    const normalized = (Array.isArray(records)?records:[]).map(normalizeRecord);
    const reviewed = new Set(options?.reviewedRecordIds || []);
    // Components are formed before deletion. A-B-C cannot bridge incompatible
    // metadata or identifiers just because the middle row happened to arrive first.
    const parent=normalized.map((_,i)=>i);
    function find(i) {
      while (parent[i]!==i) { parent[i]=parent[parent[i]]; i=parent[i]; }
      return i;
    }
    const owners = new Map();
    normalized.forEach((r,i)=>{
      const ids=Object.values(r._identifier_keys).flat();
      if (!ids.length && r._normalized_title && r._year && r._normalized_pages) {
        ids.push(JSON.stringify([r._normalized_title,r._year,r._normalized_pages,normalizeTitle(r.journal)]));
      }
      for (const key of ids) {
        if (owners.has(key)) parent[find(i)]=find(owners.get(key));
        else owners.set(key,i);
      }
    });
    const components=new Map();
    normalized.forEach((r,i)=>{
      const key=find(i);
      if (!components.has(key)) components.set(key,[]);
      components.get(key).push(i);
    });
    const removed=new Set(), held=new Set(), hardDuplicates=[];
    const completeness = r=>[r._year,r.authors,r.journal,r.pages,r.abstract,r.study_id,r.report_id].filter(Boolean).length + Object.keys(r._identifier_keys).length;
    for (const indices of components.values()) {
      if (indices.length<2) continue;
      const compatible = indices.every((i,pos)=> !reviewed.has(normalized[i]._engine_record_id) &&
        indices.slice(0,pos).every(j=>computeHardDuplicateDecision(normalized[i],normalized[j])));
      if (!compatible) {
        for (const i of indices) held.add(i);
        continue;
      }
      const [keep,...rest]=indices.slice().sort((a,b)=>completeness(normalized[b])-completeness(normalized[a])
        || normalized[a]._engine_record_id.localeCompare(normalized[b]._engine_record_id));
      const keptRecord=normalized[keep];
      keptRecord._source_records=indices.map(i=>sourceRecord(normalized[i]));
      for (const i of rest) {
        const duplicateRecord=normalized[i];
        hardDuplicates.push({keptRecord,duplicateRecord,reason:computeHardDuplicateDecision(keptRecord,duplicateRecord)});
        removed.add(i);
      }
    }
    const retainedRecords=[], candidateDuplicates=[], blocks=new Map();
    normalized.forEach((right,i)=>{
      if (removed.has(i)) return;
      retainedRecords.push(right);
      const keys=Object.values(right._identifier_keys).flat();
      const t=right._normalized_title;
      if (t) keys.push('title:'+t);
      if (t.length>=12 && right._year && !right._identifier_keys.doi && right._normalized_authors.length) {
        keys.push('start:'+right._year+':'+t.slice(0,8),'end:'+right._year+':'+t.slice(-8));
      }
      const seen=new Set();
      for (const key of keys) {
        if (!blocks.has(key)) blocks.set(key,[]);
        const earlier=blocks.get(key);
        for (const j of earlier) {
          if (seen.has(j)) continue;
          seen.add(j);
          const left=normalized[j];
          const reason=computeCandidateDecision(left,right) ||
            (held.has(i) && find(i)===find(j) && computeHardDuplicateDecision(left,right)
              ? buildReason('ambiguous_group_review','Existing review or conflicting identifier group; both records retained') : null);
          if (reason) candidateDuplicates.push({leftRecord:left,rightRecord:right,reason});
        }
        earlier.push(i);
      }
    });
    return {
      retainedRecords, hardDuplicates, candidateDuplicates,
      stats:{inputRecords:normalized.length,retainedRecords:retainedRecords.length,
        hardDuplicateCount:hardDuplicates.length,candidateDuplicateCount:candidateDuplicates.length},
      reasons:{hard:countReasons(hardDuplicates.map(entry=>entry.reason.code)),candidate:countReasons(candidateDuplicates.map(entry=>entry.reason.code))},
      mode:options?.mode || 'default',
    };
  }

  function safelyDecodeURIComponent(value) {
    try {
      return decodeURIComponent(value);
    } catch (error) {
      return value;
    }
  }

  function trimTrailingPunctuation(value) {
    return String(value || '').replace(/[.,;:]+$/g, '').toLowerCase();
  }

  function normalizeYear(year) {
    const match = String(year || '').match(/\b(1[0-9]{3}|20[0-9]{2}|21[0-9]{2})\b/);
    return match ? match[1] : '';
  }

  function normalizeAuthorTokens(authors) {
    return String(authors||'').split(/[;；]/).flatMap(author=>
      normalizeTitle(author).split(/\s+/).filter(w=>w.length>1 || /[\u4e00-\u9fff]/.test(w)));
  }

  function hasStrongAuthorOverlap(left, right) {
    const leftAuthors = left._normalized_authors || [];
    const rightAuthors = right._normalized_authors || [];

    if (leftAuthors.length === 0 || rightAuthors.length === 0) {
      return false;
    }

    if (leftAuthors[0] && rightAuthors[0] && leftAuthors[0] === rightAuthors[0]) {
      return true;
    }

    const rightSet = new Set(rightAuthors);
    // Shared initials alone (e.g. Smith XY and Jones XY) do not confirm authorship.
    return leftAuthors.some((author) => (author.length>2 || /[\u4e00-\u9fff]/.test(author)) && rightSet.has(author));
  }

  function exactlyOneIdentifierPresent(left, right) {
    return Boolean(Object.keys(left._identifier_keys || {}).length) !== Boolean(Object.keys(right._identifier_keys || {}).length);
  }

  function hasCompatiblePublicationTypes(left, right) {
    if (left._normalized_publication_type === 'unknown' || right._normalized_publication_type === 'unknown') {
      return true;
    }

    return left._normalized_publication_type === right._normalized_publication_type;
  }

  function isDecisiveIdentifierType(identifierType) {
    return identifierType === 'doi' || identifierType === 'pmid' || identifierType === 'pmcid';
  }

  function isProtectedDistinctPair(left, right) {
    const a=left._normalized_publication_type, b=right._normalized_publication_type;
    const protectedTypes=['protocol','conference_abstract','editorial','commentary','letter','preprint','retraction','correction'];
    return a!==b && (protectedTypes.includes(a) || protectedTypes.includes(b));
  }

  function buildReason(code, message, evidence) {
    return {
      code,
      message,
      evidence: evidence || {},
    };
  }

  function countReasons(reasonCodes) {
    return reasonCodes.reduce((accumulator, code) => {
      accumulator[code] = (accumulator[code] || 0) + 1;
      return accumulator;
    }, {});
  }

  function pickFirstNonEmpty() {
    for (let index = 0; index < arguments.length; index += 1) {
      const value = String(arguments[index] || '').trim();
      if (value) {
        return value;
      }
    }

    return '';
  }

  return {
    run,
    canonicalizeIdentifier,
    collectIdentifiers,
    parseIdentifier,
    normalizeTitle,
    normalizePages,
    normalizePublicationType,
    computeHardDuplicateDecision,
    computeCandidateDecision,
  };
});

