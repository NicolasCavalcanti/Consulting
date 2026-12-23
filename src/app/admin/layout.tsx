import type { Metadata } from "next";
import { lato } from "../fonts";
import "../globals.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel | Cavalcanti Consulting", robots: { index: false, follow: false }, icons: { icon: "/favicon.ico" } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR" className={lato.variable}><body className="min-h-dvh">{children}</body></html>;
}
