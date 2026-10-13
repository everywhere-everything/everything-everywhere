// The small part of Markdown the gamekeeper writes: paragraphs, lists, headings, code blocks, and inside them
// bold, italics, code and links. It returns a tree, never HTML, so a model's answer cannot add markup or
// scripts to the page; links only go to http and https addresses.
export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong' | 'em'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'link'; href: string; children: Inline[] };
export type Block =
  | { kind: 'paragraph'; children: Inline[] }
  | { kind: 'heading'; children: Inline[] }
  | { kind: 'list'; ordered: boolean; items: Inline[][] }
  | { kind: 'code'; text: string };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: 'paragraph', children: parseInline(paragraph.join('\n')) });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      flush();
      const code: string[] = [];
      // An unfinished fence, as while an answer streams in, runs to the end.
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      blocks.push({ kind: 'code', text: code.join('\n') });
      continue;
    }
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (heading) { flush(); blocks.push({ kind: 'heading', children: parseInline(heading[1]) }); continue; }
    const listMatch = BULLET.exec(line) ?? NUMBERED.exec(line);
    if (listMatch) {
      flush();
      const ordered = !BULLET.test(line);
      const pattern = ordered ? NUMBERED : BULLET;
      const items: Inline[][] = [];
      for (; i < lines.length; i++) {
        const item = pattern.exec(lines[i]);
        if (item) items.push(parseInline(item[1]));
        // A wrapped line belongs to the item above it.
        else if (lines[i].trim() && /^\s+/.test(lines[i]) && items.length) items[items.length - 1].push({ kind: 'text', text: ` ${lines[i].trim()}` });
        else { i--; break; }
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }
    if (!line.trim()) { flush(); continue; }
    paragraph.push(line);
  }
  flush();
  return blocks;
}

const SAFE_LINK = /^https?:\/\//i;

export function parseInline(source: string): Inline[] {
  const result: Inline[] = [];
  let text = '';
  const push = (node: Inline) => {
    if (text) result.push({ kind: 'text', text });
    text = '';
    result.push(node);
  };
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    let match: RegExpExecArray | null;
    if ((match = /^`([^`\n]+)`/.exec(rest))) { push({ kind: 'code', text: match[1] }); i += match[0].length; continue; }
    if ((match = /^\*\*(?=\S)([\s\S]+?)\*\*/.exec(rest)) || (match = /^__(?=\S)([\s\S]+?)__/.exec(rest))) {
      push({ kind: 'strong', children: parseInline(match[1]) }); i += match[0].length; continue;
    }
    if ((match = /^\*(?=\S)([^*\n]+?)\*/.exec(rest)) || (match = /^_(?=\S)([^_\n]+?)_(?![A-Za-z0-9])/.exec(rest))) {
      // Underscores inside words (snake_case) are not italics.
      if (!(rest[0] === '_' && /[A-Za-z0-9]$/.test(text))) { push({ kind: 'em', children: parseInline(match[1]) }); i += match[0].length; continue; }
    }
    if ((match = /^\[([^\]\n]+)\]\(([^)\s]+)\)/.exec(rest))) {
      if (SAFE_LINK.test(match[2])) push({ kind: 'link', href: match[2], children: parseInline(match[1]) });
      else text += match[1];
      i += match[0].length;
      continue;
    }
    text += source[i];
    i++;
  }
  if (text) result.push({ kind: 'text', text });
  return result;
}
