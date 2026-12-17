// The worker and local-file fallback must parse the same exchange subset.
// Text only: never interpret TeX macros or parsed strings as executable markup.
(function (root) {
  'use strict';
  const escapes = new Map([
    ['\\', '\\textbackslash{}'], ['{', '\\textbraceleft{}'], ['}', '\\textbraceright{}'],
    ['~', '\\textasciitilde{}'], ['^', '\\textasciicircum{}'],
    ...Array.from('%&$#_', (ch) => [ch, '\\' + ch]),
  ]);
  const originals = new Map(Array.from(escapes, ([key, value]) => [value, key]));
  function encodeBibtex(value) {
    return String(value ?? '').replace(/\r\n?/g, '\n').trim()
      .replace(/[\\{}~^%&$#_]/g, (ch) => escapes.get(ch));
  }
  function decodeBibtex(value) {
    // One pass only: a literal backslash followed by a macro name stays literal.
    return value.replace(/\\(?:text(?:backslash|braceleft|braceright|asciitilde|asciicircum)\{\}|[%&$#_{}])/g,
      (token) => originals.get(token) ?? token.slice(1));
  }
  function parseBibtex(input) {
    const text = String(input ?? '').replace(/\r\n?/g, '\n');
    const records = [];
    const start = /@([\w-]+)\s*([{(])/g;
    let entry;
    while ((entry = start.exec(text))) {
      const kind = entry[1].toLowerCase();
      const end = entry[2] === '(' ? ')' : '}';
      let i = start.lastIndex;
      const invalid = () => { throw new Error('BibTeX: invalid or unsupported entry at offset ' + entry.index); };
      function whitespace() {
        while (i < text.length) {
          if (/\s/.test(text[i])) i++;
          else if (text[i] === '%') { while (i < text.length && text[i] !== '\n') i++; }
          else break;
        }
      }
      function delimited(close) {
        const from = ++i;
        let depth = 0;
        for (; i < text.length; i++) {
          const char = text[i];
          if (char === '\\') { i++; continue; }
          if (char === close && !depth) return text.slice(from, i++);
          if (char === '{') depth++;
          else if (char === '}' && depth) depth--;
        }
        invalid();
      }
      if (['comment', 'string', 'preamble'].includes(kind)) {
        i--;
        delimited(end);
        start.lastIndex = i;
        continue;
      }
      const keyStart = i;
      while (i < text.length && text[i] !== ',' && text[i] !== end) i++;
      if (text[i] !== ',') invalid();
      const key = text.slice(keyStart, i++).trim();
      const record = { key, entryKey: key, entryType: kind };
      whitespace();
      while (i < text.length && text[i] !== end) {
        const name = /^[\w:-]+/.exec(text.slice(i))?.[0];
        if (!name) invalid();
        const field = name.toLowerCase();
        i += name.length;
        whitespace();
        if (text[i++] !== '=') invalid();
        let raw = '';
        do {
          whitespace();
          if (text[i] === '{') raw += delimited('}');
          else if (text[i] === '"') raw += delimited('"');
          else {
            const from = i;
            while (i < text.length && text[i] !== end && !/[\s,#]/.test(text[i])) i++;
            if (i === from) invalid();
            raw += text.slice(from, i);
          }
          whitespace();
          if (text[i] !== '#') break;
          i++;
        } while (i < text.length);
        if (field !== '__proto__' && field !== 'constructor' && field !== 'prototype') {
          record[field] = decodeBibtex(raw);
          if (field === 'author') record.authors = record.author.split(/\s+and\s+/i).join('; ');
          if (field === 'number') record.issue = record.number;
        }
        if (text[i] !== ',') break;
        i++;
        whitespace();
      }
      if (text[i] !== end) invalid();
      start.lastIndex = i + 1;
      records.push(record);
    }
    return records;
  }
  root.BibliographyCodec = Object.freeze({ parseBibtex, encodeBibtex });
})(globalThis);
