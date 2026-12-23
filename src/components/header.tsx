import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { toPublic } from "@/lib/routes";
import { MobileMenu, LanguageLink } from "./client";

export function Header({ locale }: { locale: Locale }) {
  const d = t(locale).nav;
  const items = [["/solutions", d.solutions], ["/lab", d.lab], ["/store", d.store], ["/insights", d.insights], ["/about", d.about]].map(([p, label]) => ({ href: toPublic(locale, p), label }));
  return (
    <header className="relative border-b border-line bg-cream">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">{d.skip}</a>
      <div className="wrap flex h-[84px] items-center justify-between gap-6">
        <Link href={toPublic(locale, "/")} className="flex shrink-0 items-center gap-3" aria-label={`Cavalcanti Consulting, ${d.home}`}>
          <Image src="/brand/logo-horizontal.png" alt="" width={220} height={67} priority className="hidden h-auto w-[220px] sm:block" />
          <Image src="/brand/symbol.png" alt="" width={40} height={68} priority className="h-[62px] w-auto sm:hidden" />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-x-6 xl:flex">
          {items.map((i) => <Link key={i.href} href={i.href} className="font-bold text-navy decoration-red decoration-2 underline-offset-[7px] hover:underline">{i.label}</Link>)}
        </nav>
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-5 xl:flex">
            <LanguageLink locale={locale} label={d.language} />
            <Link href={toPublic(locale, "/login")} className="text-slate hover:text-navy">{d.login}</Link>
            <Link href={toPublic(locale, "/contact")} className="btn btn-sm">{d.contact}</Link>
          </div>
          <MobileMenu open={d.menu} close={d.close}>
            <nav aria-label="Principal" className="wrap grid py-3">
              {[...items, { href: toPublic(locale, "/contact"), label: d.contact }, { href: toPublic(locale, "/login"), label: d.login }].map((i) => <Link key={i.href} href={i.href} className="flex min-h-12 items-center border-b border-line text-lg font-bold text-navy">{i.label}</Link>)}
              <div className="flex min-h-12 items-center"><LanguageLink locale={locale} label={d.language} /></div>
            </nav>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
