import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { encode } from "uqr";
import { getSession } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { MfaForm } from "@/components/admin/mfa-form";
import { ensureTotpSecret } from "@/lib/mfa";

/** The empty border of four modules is part of the QR standard: cameras use it to find the code. */
function QrCode({ text, label }: { text: string; label: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 4 });
  const path = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
  return <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="w-60 bg-white"><path d={path} /></svg>;
}

export default async function Page() {
  const s = await getSession();
  if (!s) redirect("/entrar?next=/admin");
  if (s.user.role !== "admin") notFound();
  if (s.user.totpEnabledAt && s.session.mfaVerifiedAt) redirect("/admin");
  // The secret is shown only until the first valid code turns the second factor on.
  const secret = s.user.totpEnabledAt ? null : decrypt(await ensureTotpSecret(s.user.id));
  const uri = secret && `otpauth://totp/Cavalcanti%20Consulting:${encodeURIComponent(s.user.email)}?secret=${secret}&issuer=Cavalcanti%20Consulting`;
  return (
    <main className="mx-auto max-w-lg px-6 py-16"><h1 className="h-page">Verificação em duas etapas</h1>
      {uri ? <div className="mt-5 grid gap-4">
        <p>Opcional. Depois de ativar, cada acesso ao painel pede também um código do seu celular.</p>
        <p>No celular, abra um aplicativo autenticador, como o Google Authenticator, adicione uma conta e leia este QR code. Depois digite abaixo o código de 6 dígitos que ele mostrar.</p>
        <QrCode text={uri} label="QR code para o aplicativo autenticador" />
        <p>Está no celular? <a className="link" href={uri}>Abrir no autenticador</a></p>
        <p>Se preferir, digite esta chave no aplicativo:</p>
        <p className="panel font-bold tracking-wider break-all" data-testid="totp-secret">{secret}</p>
      </div> : <p className="mt-5">Informe o código de 6 dígitos do seu aplicativo autenticador.</p>}
      <MfaForm />
      {uri && <p className="mt-8"><Link className="link" href="/admin">Agora não, voltar ao painel</Link></p>}
    </main>
  );
}
