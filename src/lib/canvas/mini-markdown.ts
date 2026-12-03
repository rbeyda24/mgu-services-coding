// Tiny, safe subset of Markdown for AI answers: headings, bullet/numbered lists,
// paragraphs and **bold**. Produces data, never HTML, so nothing can be injected.

export type Inline = { text: string; bold: boolean };
export type Block =
  | { type: "heading"; inline: Inline[] }
  | { type: "paragraph"; inline: Inline[] }
  | { type: "ul"; items: Inline[][] }
  | { type: "ol"; items: Inline[][] };

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), bold: false });
    out.push({ text: m[1]!, bold: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  // Drop unmatched "**" the model might leave behind.
  return out
    .map((p) => (p.bold ? p : { ...p, text: p.text.replace(/\*\*/g, "") }))
    .filter((p) => p.text.length > 0);
}

export function parseMiniMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "paragraph", inline: parseInline(para.join(" ")) });
    para = [];
  };
  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ type: "heading", inline: parseInline(heading[1]!.replace(/\*\*/g, "")) });
    } else if (bullet || numbered) {
      flush();
      const type = bullet ? "ul" : "ol";
      const content = parseInline((bullet ?? numbered)![1]!);
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === type) prev.items.push(content);
      else blocks.push({ type, items: [content] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}
