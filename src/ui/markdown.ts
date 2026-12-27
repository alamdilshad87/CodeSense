export function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Tiny markdown subset: headings, lists, rules, `code`, **bold**, _italic_, ``` blocks. */
export function mdToHtml(md: string): string {
  const out: string[] = [];
  let inCode = false;
  let list: 'ul' | 'ol' | undefined;
  const setList = (next: typeof list) => {
    if (next === list) { return; }
    if (list) { out.push(`</${list}>`); }
    if (next) { out.push(`<${next}>`); }
    list = next;
  };

  for (const raw of md.split('\n')) {
    if (raw.trim().startsWith('```')) {
      setList(undefined);
      out.push(inCode ? '</code></pre>' : '<pre><code>');
      inCode = !inCode;
      continue;
    }
    if (inCode) { out.push(escape(raw)); continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(raw)) { setList(undefined); out.push('<hr>'); continue; }

    const line = escape(raw)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\s)_([^_]+)_/g, '$1<em>$2</em>');

    const bullet = /^\s*[-*]\s+(.*)/.exec(line);
    if (bullet) {
      setList('ul');
      out.push(`<li>${bullet[1]}</li>`);
      continue;
    }
    const numbered = /^\s*(\d+)[.)]\s+(.*)/.exec(line);
    if (numbered) {
      setList('ol');
      // Explicit value: numbering survives bullets or paragraphs between items.
      out.push(`<li value="${numbered[1]}">${numbered[2]}</li>`);
      continue;
    }
    setList(undefined);

    const h = /^(#{1,6})\s+(.*)/.exec(line);
    if (h) {
      const level = Math.min(h[1].length + 1, 6);
      out.push(`<h${level}>${h[2]}</h${level}>`);
      continue;
    }
    out.push(line.trim() ? `<p>${line}</p>` : '');
  }
  setList(undefined);
  if (inCode) { out.push('</code></pre>'); }
  return out.join('\n');
}
