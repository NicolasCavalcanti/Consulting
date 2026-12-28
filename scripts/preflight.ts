import "dotenv/config";

/** Runs before a production build, so a wrong setting stops the deploy with a clear message instead of a broken site. */
const problems: string[] = [];
const context = process.env.CONTEXT;
const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

if (context && context !== "production") problems.push(`O contexto "${context}" não pode migrar o banco de produção. Publique apenas a branch main.`);
if (!databaseUrl) problems.push("Falta DATABASE_URL.");
else if (!/^postgres(ql)?:\/\/[^\s'"]+$/.test(databaseUrl)) problems.push("DATABASE_URL precisa conter só o endereço, começando com postgresql://.");
else if (databaseUrl.includes("***")) problems.push("DATABASE_URL foi copiado com a senha escondida. Use o botão de copiar do Neon.");
if ((process.env.APP_SECRET?.trim().length ?? 0) < 32) problems.push("APP_SECRET precisa ter pelo menos 32 caracteres.");

if (problems.length) {
  console.error(`Configuração incompleta:\n- ${problems.join("\n- ")}\nVeja docs/DEPLOYMENT.md.`);
  process.exit(1);
}
console.log("Configuração conferida.");
