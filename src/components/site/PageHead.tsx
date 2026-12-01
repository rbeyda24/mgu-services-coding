export function PageHead({ code, title, sub }: { code: string; title: string; sub: string }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-10 pt-14 md:pt-20">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">{code}</p>
      <h1 className="mt-3 max-w-3xl animate-rise text-4xl font-bold md:text-6xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{sub}</p>
    </section>
  );
}

export function meta(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
