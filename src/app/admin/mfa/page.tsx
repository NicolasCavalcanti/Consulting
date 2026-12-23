import { notFound, redirect } from "next/navigation";
import { getAdmin, getSession } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { MfaForm } from "@/components/admin/mfa-form";
import { ensureTotpSecret } from "@/lib/mfa";

export default async function Page() {
  const s = await getSession();
  if (!s) redirect("/entrar?next=/admin");
  if (s.user.role !== "admin") notFound();
  if (await getAdmin()) redirect("/admin");
  // The secret is shown only until the first valid code confirms the enrolment.
  const secret = s.user.totpEnabledAt ? null : decrypt(await ensureTotpSecret(s.user.id));
  const uri = secret && `otpauth://totp/Cavalcanti%20Consulting:${encodeURIComponent(s.user.email)}?secret=${secret}&issuer=Cavalcanti%20Consulting`;
  return (
    <main className="mx-auto max-w-lg px-6 py-16"><h1 className="h-page">Verificação em duas etapas</h1>
      {secret ? <div className="mt-5 grid gap-4"><p>Adicione esta conta ao seu aplicativo autenticador (Google Authenticator, 1Password, Authy ou outro). No celular, abra o link. No computador, digite a chave manualmente.</p><p><a className="link" href={uri!}>Abrir no autenticador</a></p><p className="panel font-bold tracking-wider break-all" data-testid="totp-secret">{secret}</p></div> : <p className="mt-5">Informe o código de 6 dígitos do seu aplicativo autenticador.</p>}
      <MfaForm />
    </main>
  );
}
