import { useMemo } from "react";

import { parseMiniMarkdown, type Inline } from "@/lib/canvas/mini-markdown";

function Inlines({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.bold ? (
          <strong key={i} className="font-semibold">
            {p.text}
          </strong>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** Renders an AI answer as React elements (no HTML injection possible). */
export function CoachText({ text }: { text: string }) {
  const blocks = useMemo(() => parseMiniMarkdown(text), [text]);
  return (
    <div className="space-y-2 text-[15px] leading-relaxed">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "heading":
            return (
              <p key={i} className="pt-1 text-[15px] font-semibold">
                <Inlines parts={b.inline} />
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-1 pl-5 marker:text-muted-foreground">
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Inlines parts={item} />
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="list-decimal space-y-1 pl-5 marker:text-muted-foreground">
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Inlines parts={item} />
                  </li>
                ))}
              </ol>
            );
          default:
            return (
              <p key={i}>
                <Inlines parts={b.inline} />
              </p>
            );
        }
      })}
    </div>
  );
}
