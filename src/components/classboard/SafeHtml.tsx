import DOMPurify from "dompurify";
import { useMemo } from "react";

/** Renders teacher-authored HTML (assignment descriptions) after sanitizing it. Client-only. */
export function SafeHtml({ html, baseUrl }: { html: string; baseUrl: string }) {
  const clean = useMemo(() => {
    if (typeof window === "undefined" || !DOMPurify.isSupported) return "";
    const sanitized = DOMPurify.sanitize(html, {
      FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"],
      FORBID_ATTR: ["style"],
      ADD_ATTR: ["target"],
    });
    const doc = new DOMParser().parseFromString(sanitized, "text/html");
    doc.querySelectorAll("a[href]").forEach((a) => {
      try {
        a.setAttribute("href", new URL(a.getAttribute("href") ?? "", baseUrl).toString());
      } catch {
        a.removeAttribute("href");
      }
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
    doc.querySelectorAll("img[src], iframe[src]").forEach((el) => {
      try {
        el.setAttribute("src", new URL(el.getAttribute("src") ?? "", baseUrl).toString());
      } catch {
        el.remove();
      }
      el.setAttribute("loading", "lazy");
    });
    return doc.body.innerHTML;
  }, [html, baseUrl]);

  if (!clean) return null;
  return <div className="cb-prose text-[15px]" dangerouslySetInnerHTML={{ __html: clean }} />;
}
