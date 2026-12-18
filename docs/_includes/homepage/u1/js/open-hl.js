// u1 · shared syntax highlighter for build-time code blocks (assets/open/gen.mjs) and runtime dynamic swaps (js/open.js).
// Never alters a single character: wraps tokens in semantic .tk-* spans mapped to ADK's consolidated dark palette.
//   .tk-k  keywords & booleans     .tk-s  string literals & text blocks     .tk-t  types, classes & constructors
//   .tk-f  functions & commands    .tk-n  numeric literals                  .tk-a  named params, keys, fields & CLI args
//   .tk-v  identifiers & modules   .tk-p  punctuation & operators           .tk-c  comments
//   lex(lines, lang) → per line, a list of { t: text, c: class or '' }. State (a """ text block) carries across lines.
//   html(tokens, from, to) → the HTML of characters [from, to) of one lexed line (so a line can be split anywhere).

const KW = {
  py: ['from', 'import', 'async', 'for', 'in', 'if', 'elif', 'else', 'return', 'def', 'await', 'True', 'False', 'None', 'as', 'with', 'class', 'pass', 'lambda', 'and', 'or', 'not'],
  ts: ['export', 'const', 'let', 'var', 'new', 'return', 'import', 'from', 'async', 'await', 'function', 'true', 'false', 'null', 'undefined', 'class', 'this'],
  go: ['func', 'return', 'var', 'const', 'type', 'struct', 'interface', 'package', 'import', 'if', 'else', 'for', 'range', 'true', 'false', 'nil', 'defer', 'go'],
  java: ['return', 'new', 'class', 'public', 'private', 'static', 'final', 'void', 'import', 'package', 'true', 'false', 'null', 'this'],
  kt: ['val', 'var', 'return', 'fun', 'class', 'object', 'import', 'package', 'this', 'true', 'false', 'null'],
  sh: [],
  plain: [],
};

const TYPES = {
  py: ['str', 'int', 'float', 'bool', 'dict', 'list', 'tuple', 'set', 'bytes', 'Any'],
  ts: ['string', 'number', 'boolean', 'void', 'any', 'unknown', 'Record', 'Promise'],
  go: ['string', 'int', 'bool', 'error', 'byte', 'any'],
  java: ['String', 'Integer', 'Boolean', 'List', 'Map'],
  kt: ['String', 'Int', 'Boolean', 'List', 'Map'],
};

const COMMENT = { py: '#', sh: '#', ts: '//', go: '//', java: '//', kt: '//', plain: null };
const PUNCT = /^[()[\]{}.,:=+;<>/*&|!?-]$/;

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function lexShellLine(line) {
  const out = [];
  const push = (t, c = '') => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last && last.c === c) last.t += t;
    else out.push({ t, c });
  };
  let i = 0;
  let cmdSeen = false;
  const word = /[A-Za-z0-9_./:@-]+/y;
  while (i < line.length) {
    const ch = line[i];
    if (/\s/.test(ch)) { push(ch, ''); i += 1; continue; }
    if (ch === '#') { push(line.slice(i), 'tk-c'); break; }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j += line[j] === '\\' ? 2 : 1;
      push(line.slice(i, j + 1), 'tk-s');
      i = j + 1;
      cmdSeen = true;
      continue;
    }
    word.lastIndex = i;
    const m = word.exec(line);
    if (m) {
      const w = m[0];
      if (!cmdSeen) { push(w, 'tk-f'); cmdSeen = true; }
      else if (w.startsWith('-')) push(w, 'tk-k');
      else push(w, 'tk-a');
      i += w.length;
      continue;
    }
    push(ch, PUNCT.test(ch) ? 'tk-p' : '');
    i += 1;
  }
  return out;
}

export function lex(lines, lang = 'py') {
  if (lang === 'sh') return lines.map(lexShellLine);
  const kw = new Set(KW[lang] || []);
  const types = new Set(TYPES[lang] || []);
  const cm = lang in COMMENT ? COMMENT[lang] : '#';
  const plain = lang === 'plain';
  let block = false;
  return lines.map((line) => {
    const out = [];
    const push = (t, c = '') => {
      if (!t) return;
      const last = out[out.length - 1];
      if (last && last.c === c) last.t += t;
      else out.push({ t, c });
    };
    if (plain) { push(line); return out; }
    let i = 0;
    const word = /[A-Za-z_][A-Za-z0-9_]*/y;
    const num = /\d+(?:\.\d+)?/y;
    while (i < line.length) {
      if (block) {
        const end = line.indexOf('"""', i);
        if (end < 0) { push(line.slice(i), 'tk-s'); break; }
        push(line.slice(i, end + 3), 'tk-s'); i = end + 3; block = false; continue;
      }
      const rest = line.slice(i);
      if (rest.startsWith('"""')) {
        const end = line.indexOf('"""', i + 3);
        if (end < 0) { push(rest, 'tk-s'); block = true; break; }
        push(line.slice(i, end + 3), 'tk-s'); i = end + 3; continue;
      }
      if (cm && rest.startsWith(cm)) { push(rest, 'tk-c'); break; }
      const ch = line[i];
      if (/\s/.test(ch)) { push(ch, ''); i += 1; continue; }
      if (ch === '"' || ch === "'" || (lang === 'ts' && ch === '`')) {
        let j = i + 1;
        while (j < line.length && line[j] !== ch) j += line[j] === '\\' ? 2 : 1;
        push(line.slice(i, j + 1), 'tk-s'); i = j + 1; continue;
      }
      if (rest.startsWith('...')) { push('...', 'tk-p'); i += 3; continue; }
      num.lastIndex = i;
      const nm = num.exec(line);
      if (nm) { push(nm[0], 'tk-n'); i += nm[0].length; continue; }
      word.lastIndex = i;
      const m = word.exec(line);
      if (m) {
        const w = m[0];
        const after = i + w.length;
        const nextCh = line[after] || '';
        const before = line.slice(0, i);
        let cls = 'tk-v';
        if (kw.has(w)) {
          cls = 'tk-k';
        } else if (types.has(w)) {
          cls = 'tk-t';
        } else if (lang === 'go') {
          if (nextCh === '(') cls = 'tk-f';
          else if (nextCh === ':' && line[after + 1] !== '=') cls = 'tk-a';
          else if (nextCh === '{' || /^[A-Z]/.test(w)) cls = 'tk-t';
        } else if (/^[A-Z][A-Za-z0-9_]*$/.test(w)) {
          cls = 'tk-t';
        } else if (nextCh === '(') {
          cls = 'tk-f';
        } else if (lang === 'ts' && nextCh === ':') {
          cls = 'tk-a';
        } else if (lang === 'py' && ((nextCh === '=' && line[after + 1] !== '=' && i > 0) || (nextCh === ':' && before.includes('(')))) {
          cls = 'tk-a';
        } else if (lang === 'kt' && /^\s*=(?!=)/.test(line.slice(after)) && (/^\s+$/.test(before) || /[(,]\s*$/.test(before))) {
          cls = 'tk-a';
        }
        push(w, cls);
        i = after;
        continue;
      }
      push(ch, PUNCT.test(ch) ? 'tk-p' : '');
      i += 1;
    }
    return out;
  });
}

export function html(tokens, from = 0, to = Infinity) {
  let pos = 0; let s = '';
  for (const { t, c } of tokens) {
    const a = Math.max(from, pos); const b = Math.min(to, pos + t.length);
    if (b > a) { const piece = esc(t.slice(a - pos, b - pos)); s += c ? `<span class="${c}">${piece}</span>` : piece; }
    pos += t.length;
  }
  return s;
}

/** Length of the shared start of two lines, moved back to a token edge (after . ( = " ' / space , [ :) so a
 *  word is never split. 0 when nothing sensible is shared. */
export function sharedStart(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  if (n === a.length && n === b.length) return n;
  while (n > 0 && !/[.(="'/ ,[:]/.test(a[n - 1])) n--;
  return n;
}
