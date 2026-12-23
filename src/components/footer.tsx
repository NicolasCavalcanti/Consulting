import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/content/types";
import { t } from "@/content/ui";
import { getServices, slugOf } from "@/lib/catalog";
import { toPublic } from "@/lib/routes";
import { getSetting } from "@/lib/settings";

export async function Footer({ locale }: { locale: Locale }) {
  const d = t(locale);
  const [services, company] = await Promise.all([getServices(), getSetting("company")]);
  const u = (p: string) => toPublic(locale, p);
  const cols = [
    { title: d.footer.offer, links: services.map((s) => [u(`/solutions/${slugOf(s, locale)}`), s.content[locale].name]) },
    { title: d.footer.resources, links: [[u("/lab"), d.nav.lab], [u("/store"), d.nav.store], [u("/insights"), d.nav.insights], [u("/support"), d.footer.support]] },
    { title: d.footer.company, links: [[u("/about"), d.nav.about], [u("/contact"), d.nav.contact], [u("/professional-inquiries"), d.footer.careers], [u("/privacy"), d.footer.privacy], [u("/terms"), d.footer.terms], [u("/refund-policy"), d.footer.refund]] },
  ];
  return (
    <footer className="on-navy bg-navy text-mist">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Image src="/brand/logo-horizontal-white.png" alt="Cavalcanti Consulting" width={240} height={73} className="h-auto w-[240px]" />
          <p className="mt-6">{d.footer.tagline}</p>
          <p className="mt-4"><a className="font-bold text-white underline underline-offset-4" href={`mailto:${company.email}`}>{company.email}</a></p>
          {company.linkedin && <p className="mt-2"><a className="text-white underline underline-offset-4" href={company.linkedin} rel="noopener">LinkedIn</a></p>}
        </div>
        {cols.map((c) => (
          <div key={c.title}><h2 className="font-bold text-white">{c.title}</h2><ul className="mt-4 grid gap-2.5">{c.links.map(([href, label]) => <li key={href}><Link href={href} className="underline-offset-4 hover:text-white hover:underline">{label}</Link></li>)}</ul></div>
        ))}
      </div>
      <div className="border-t border-white/20"><p className="wrap py-5 text-[0.9375rem]">© {new Date().getFullYear()} {company.legalName || "Cavalcanti Consulting"}{company.taxId ? `, CNPJ ${company.taxId}` : ""}. {d.footer.rights}</p></div>
    </footer>
  );
}
