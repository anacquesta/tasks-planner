import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const owner = process.env.GITHUB_OWNER || "anacquesta";
const repo = process.env.GITHUB_REPO || "tasks-planner";
const branch = process.env.GITHUB_BRANCH || "main";
const path = "data/sprints.json";
const api = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;

function headers() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN não configurado na Vercel.");
  return { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
}

export async function GET() {
  try {
    const response = await fetch(`${api}?ref=${branch}`, { headers: headers(), cache: "no-store" });
    if (!response.ok) throw new Error(`GitHub respondeu ${response.status}`);
    const file = await response.json();
    const decoded = Buffer.from(file.content.replace(/\\n/g, ""), "base64").toString("utf8");
    return NextResponse.json(JSON.parse(decoded), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao carregar dados." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (!body || !Array.isArray(body.sprints)) return NextResponse.json({ error: "Formato de dados inválido." }, { status: 400 });
    if (JSON.stringify(body).length > 900_000) return NextResponse.json({ error: "Dados excedem o limite permitido." }, { status: 413 });

    const current = await fetch(`${api}?ref=${branch}`, { headers: headers(), cache: "no-store" });
    if (!current.ok) throw new Error(`Não foi possível ler o arquivo no GitHub (${current.status}).`);
    const file = await current.json();

    const update = await fetch(api, {
      method: "PUT",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "chore: atualizar dados do Sprint Manager",
        branch,
        sha: file.sha,
        content: Buffer.from(JSON.stringify(body, null, 2), "utf8").toString("base64")
      })
    });
    if (update.status === 409 || update.status === 422) {
      return NextResponse.json({ error: "Os dados foram alterados por outra pessoa. Atualize a página e tente novamente." }, { status: 409 });
    }
    if (!update.ok) throw new Error(`Falha ao salvar no GitHub (${update.status}).`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao salvar dados." }, { status: 500 });
  }
}