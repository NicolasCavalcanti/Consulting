import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { getArticles, getProducts, getServices } from "@/lib/catalog";

export const revalidate = 86400;
/** Titles come from the database, never from the address, so nobody can print arbitrary text under the brand. */
async function lookup(kind: string, key: string, l: Locale) {
  if (kind === "service") { const s = (await getServices()).find((x) => x.key === key)?.content[l]; return s && { label: s.name, title: s.headline }; }
  if (kind === "product") { const s = (await getProducts()).find((x) => x.key === key)?.content[l]; return s && { label: s.name, title: s.headline }; }
  if (kind === "article") { const a = (await getArticles(l)).find((x) => x.translationKey === key); return a && { label: "Insights", title: a.title }; }
  if (kind === "site") return { label: t(l).footer.tagline, title: t(l).home.h1 };
}
export async function GET(_: Request, { params }: { params: Promise<{ kind: string; key: string; locale: string }> }) {
  const { kind, key, locale } = await params;
  const x = locale === "pt" || locale === "en" ? await lookup(kind, key, locale) : undefined;
  if (!x) return new Response("Not found", { status: 404 });
  const root = process.cwd();
  const [bold, black, logo, symbol] = await Promise.all([...[700, 900].map((w) => readFile(path.join(root, `src/assets/fonts/lato-latin-${w}-normal.woff`))), readFile(path.join(root, "public/brand/logo-horizontal.png")), readFile(path.join(root, "public/brand/symbol-white.png"))]);
  const uri = (b: Buffer) => `data:image/png;base64,${b.toString("base64")}`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#FBF7F2", fontFamily: "Lato" }}>
      <div style={{ width: 16, background: "#A21019" }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "64px 56px", justifyContent: "space-between" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={uri(logo)} width={331} height={100} />
        <div style={{ display: "flex", flexDirection: "column" }}><div style={{ fontSize: 28, color: "#A21019", fontWeight: 700 }}>{x.label}</div><div style={{ fontSize: x.title.length > 60 ? 52 : 62, lineHeight: 1.1, color: "#02294F", fontWeight: 900, marginTop: 14, letterSpacing: -1 }}>{x.title}</div></div>
        <div style={{ fontSize: 24, color: "#526777", fontWeight: 700 }}>cavalcanticonsulting.com</div>
      </div>
      <div style={{ width: 280, background: "#02294F", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={uri(symbol)} width={170} height={290} />
      </div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: "Lato", data: bold, weight: 700 }, { name: "Lato", data: black, weight: 900 }], headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
