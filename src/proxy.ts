import { NextResponse, type NextRequest } from "next/server";
import { ptToInternal, toPublic, SEGMENTS_PT } from "@/lib/routes";

const canonicalHost = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : undefined;
const aliasHosts = new Set((process.env.REDIRECT_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean));

/**
 * No page address has a dot. Scanners ask for files such as /.env and /wp-login.php all day,
 * and an answer given here does not start the server, which is what uses the hosting quota.
 */
const isScan = (path: string) => path.includes(".") || /\/wp-(admin|content|includes|json|login)/.test(path);
const NO_FILE = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Página não encontrada</title><p>Página não encontrada. <a href="/">Ir para o início</a></p></html>';

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (isScan(pathname)) return new NextResponse(NO_FILE, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
  const host = req.headers.get("host") ?? req.nextUrl.host;

  // .com.br and apex consolidate all authority into the canonical host.
  if (canonicalHost && aliasHosts.has(host)) {
    return NextResponse.redirect(new URL(pathname + search, `https://${canonicalHost}`), 301);
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return NextResponse.next();
  if (pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next();

  const go = (path: string) => NextResponse.redirect(new URL(path + search, req.url), 308);
  if (pathname === "/pt" || pathname.startsWith("/pt/") || pathname === "/pt-br" || pathname.startsWith("/pt-br/")) {
    return go(toPublic("pt", pathname.replace(/^\/pt(-br)?/, "") || "/"));
  }
  // English route names without a locale (as in the PRD) go to the Portuguese page.
  const first = pathname.split("/")[1];
  if (first in SEGMENTS_PT && SEGMENTS_PT[first] !== first) return go(toPublic("pt", pathname));

  const internal = ptToInternal(pathname);
  const url = req.nextUrl.clone();
  url.pathname = internal === "/" ? "/pt" : `/pt${internal}`;
  return NextResponse.rewrite(url);
}

/** Every real file must be excluded here, or it is answered as missing. tests/unit/proxy.test.ts checks the public folder. */
export const config = {
  matcher: ["/((?!api/|_next/|\\.netlify/|brand/|og/|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$|manifest\\.webmanifest$).*)"],
};
