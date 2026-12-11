import { beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/buildApp.js";
import type { Role, UserStatus } from "../../src/domain/user.js";
import { makeTestContainer, weekWindow } from "../support/inMemory.js";

let app: FastifyInstance;
let adapters: ReturnType<typeof makeTestContainer>["adapters"];
const tokens: Record<string, string> = {};
const ids: Record<string, string> = {};

async function addUser(key: string, opts: { roles?: Role[]; status?: UserStatus } = {}) {
  const email = `${key}@psjb.org.br`;
  const u = await adapters.users.create({
    name: key[0].toUpperCase() + key.slice(1),
    email,
    passwordHash: await adapters.hasher.hash("senha1234"),
    phone: null,
    movementIds: [],
    status: opts.status ?? "active",
    roles: opts.roles ?? ["musico"],
  });
  ids[key] = u.id;
  if ((opts.status ?? "active") === "active") {
    const res = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "senha1234" } });
    tokens[key] = res.json().accessToken;
  }
}

const as = (key: string) => ({ authorization: `Bearer ${tokens[key]}` });
const req = (key: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url: `/api${url}`, headers: as(key), payload });

const MASS = {
  name: "Domingo — Missa das 19h",
  date: "2026-10-11",
  time: "19:00",
  season: "tempo-comum",
  year: "A",
  slots: [
    { id: "s1", moment: "entrada", label: "Entrada", items: [{ songId: 1, transpose: 2 }] },
    { id: "s2", moment: "extra", label: "Ação de graças", items: [] },
  ],
};

beforeEach(async () => {
  const t = makeTestContainer();
  adapters = t.adapters;
  app = await buildApp({ container: t.container, logger: false });
  await addUser("admin", { roles: ["admin", "musico"] });
  await addUser("ana");
  await addUser("bruno");
  await addUser("pendente", { status: "pending" });
  // Cantos usados nas missas de teste (songId 1, 2, ...).
  for (const title of ["Entrada A", "Entrada B"])
    await adapters.songs.create({ number: null, slug: title.toLowerCase().replace(" ", "-"), title, composer: null, key: null, lyrics: "", media: { audio: null, audiomack: null, cifraPdf: null, partituraPdf: null }, flagIds: [], active: true });
});

async function createMass(owner = "ana") {
  const res = await req(owner, "POST", "/masses", MASS);
  expect(res.statusCode).toBe(201);
  return res.json().mass as { id: string; access: string; slots: unknown[] };
}

describe("CRUD de missas", () => {
  it("cria, lê, lista, edita (PUT e PATCH) e exclui", async () => {
    const mass = await createMass();
    expect(mass).toMatchObject({ access: "owner", name: MASS.name, date: "2026-10-11", owner: { id: ids.ana } });

    expect((await req("ana", "GET", `/masses/${mass.id}`)).json().mass.slots).toEqual(MASS.slots);
    expect((await req("ana", "GET", "/masses")).json().masses).toHaveLength(1);

    const put = await req("ana", "PUT", `/masses/${mass.id}`, { name: "Novo nome" });
    // PUT substitui: o que não veio volta ao padrão.
    expect(put.json().mass).toMatchObject({ name: "Novo nome", date: null, slots: [] });

    const patch = await req("ana", "PATCH", `/masses/${mass.id}`, { date: "2026-12-25", season: "natal" });
    expect(patch.json().mass).toMatchObject({ name: "Novo nome", date: "2026-12-25", season: "natal" });

    expect((await req("ana", "DELETE", `/masses/${mass.id}`)).statusCode).toBe(204);
    expect((await req("ana", "GET", `/masses/${mass.id}`)).statusCode).toBe(404);
  });

  it("valida a entrada: tom fora de −6..+5, data, momento e PATCH vazio", async () => {
    const bad = await req("ana", "POST", "/masses", {
      date: "11/10/2026",
      slots: [{ id: "x", moment: "abertura", label: "X", items: [{ songId: 1, transpose: 9 }] }],
    });
    expect(bad.statusCode).toBe(400);
    expect(Object.keys(bad.json().error.details.fields)).toEqual(expect.arrayContaining(["date", "slots.0.moment", "slots.0.items.0.transpose"]));

    const mass = await createMass();
    expect((await req("ana", "PATCH", `/masses/${mass.id}`, {})).statusCode).toBe(400);
  });

  it("sem login: 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api/masses" })).statusCode).toBe(401);
  });
});

describe("Permissões e compartilhamento", () => {
  it("quem não é dono, convidado nem admin recebe 403", async () => {
    const mass = await createMass();
    expect((await req("bruno", "GET", `/masses/${mass.id}`)).statusCode).toBe(403);
    expect((await req("bruno", "PATCH", `/masses/${mass.id}`, { name: "x" })).statusCode).toBe(403);
    expect((await req("bruno", "POST", `/masses/${mass.id}/duplicate`)).statusCode).toBe(403);
  });

  it("dono: canEdit; convidado só vê (não edita, não compartilha, não exclui) e pode sair", async () => {
    const mass = await createMass();
    expect(mass).toMatchObject({ canEdit: true });
    const shared = await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno, ids.ana] });
    // O próprio dono é ignorado na lista.
    expect(shared.json().mass.sharedWith.map((p: { id: string }) => p.id)).toEqual([ids.bruno]);

    const seen = await req("bruno", "GET", "/masses");
    expect(seen.json().masses[0]).toMatchObject({ id: mass.id, access: "shared", canEdit: false, shareToken: null });
    const patch = await req("bruno", "PATCH", `/masses/${mass.id}`, { name: "Editado pelo Bruno" });
    expect(patch.statusCode).toBe(403);
    expect(patch.json().error.message).toMatch(/Só quem criou a missa ou um administrador/);
    expect((await req("bruno", "PUT", `/masses/${mass.id}`, MASS)).statusCode).toBe(403);

    expect((await req("bruno", "DELETE", `/masses/${mass.id}`)).statusCode).toBe(403);
    expect((await req("bruno", "PUT", `/masses/${mass.id}/shares`, { userIds: [] })).statusCode).toBe(403);
    // Ver e duplicar (a cópia é dele) continuam valendo.
    expect((await req("bruno", "GET", `/masses/${mass.id}`)).statusCode).toBe(200);
    expect((await req("bruno", "POST", `/masses/${mass.id}/duplicate`)).statusCode).toBe(201);

    expect((await req("bruno", "DELETE", `/masses/${mass.id}/shares/me`)).statusCode).toBe(204);
    expect((await req("bruno", "GET", "/masses")).json().masses.filter((m: { id: string }) => m.id === mass.id)).toHaveLength(0);
    expect((await req("ana", "GET", `/masses/${mass.id}`)).json().mass.name).toBe(MASS.name);
  });

  it("administrador vê, edita e compartilha qualquer missa, mas não exclui a dos outros", async () => {
    const mass = await createMass();
    const got = await req("admin", "GET", `/masses/${mass.id}`);
    expect(got.statusCode).toBe(200);
    expect(got.json().mass).toMatchObject({ canEdit: true, access: "shared" });
    // Não entra em "Minhas Missas" do admin: ele só não é barrado.
    expect((await req("admin", "GET", "/masses")).json().masses).toHaveLength(0);

    expect((await req("admin", "PATCH", `/masses/${mass.id}`, { name: "Ajustada pela coordenação" })).json().mass.name).toBe("Ajustada pela coordenação");
    const shared = await req("admin", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno] });
    expect(shared.statusCode).toBe(200);
    expect(adapters.email.last("bruno@psjb.org.br")!.subject).toMatch(/Admin compartilhou uma missa/);
    expect((await req("admin", "POST", `/masses/${mass.id}/share-link`)).statusCode).toBe(200);
    expect((await req("admin", "DELETE", `/masses/${mass.id}`)).statusCode).toBe(403);
  });

  it("admin convidado que compartilha não sai da lista; ao perder o papel, vira só leitura", async () => {
    const mass = await createMass();
    await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.admin] });
    const res = await req("admin", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.admin, ids.bruno, ids.ana] });
    expect(res.json().mass.sharedWith.map((p: { id: string }) => p.id).sort()).toEqual([ids.admin, ids.bruno].sort());

    // O papel é lido do banco: vale na hora, sem esperar o refresh do token.
    await adapters.users.adminUpdate(ids.admin, { roles: ["musico"] });
    expect((await req("admin", "PATCH", `/masses/${mass.id}`, { name: "x" })).statusCode).toBe(403);
    expect((await req("admin", "GET", `/masses/${mass.id}`)).json().mass.canEdit).toBe(false);
  });

  it("quem entra na lista recebe o e-mail \"compartilhou uma missa\"; quem já estava não recebe de novo", async () => {
    const mass = await createMass();
    await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno] });
    const mail = adapters.email.last("bruno@psjb.org.br")!;
    expect(mail.subject).toMatch(/Ana compartilhou uma missa/);
    expect(mail.text).toContain("domingo, 11 de outubro de 2026, 19h");
    expect(mail.text).toContain(`/painel/missas/editar?id=${mass.id}`);

    adapters.email.sent = [];
    await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno, ids.admin] });
    expect(adapters.email.sent.map((m) => m.to)).toEqual(["admin@psjb.org.br"]);

    // Falha no envio não desfaz o compartilhamento.
    adapters.email.fail = true;
    const res = await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.admin] });
    expect(res.statusCode).toBe(200);
  });

  it("só compartilha com contas ativas", async () => {
    const mass = await createMass();
    const res = await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno, ids.pendente] });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.details.invalidUserIds).toEqual([ids.pendente]);
  });

  it("dono não pode 'sair' da própria missa", async () => {
    const mass = await createMass();
    expect((await req("ana", "DELETE", `/masses/${mass.id}/shares/me`)).statusCode).toBe(403);
  });

  it("duplicar: a cópia é de quem duplicou, sem data e sem compartilhamento", async () => {
    const mass = await createMass();
    await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno] });
    const copy = (await req("bruno", "POST", `/masses/${mass.id}/duplicate`)).json().mass;
    expect(copy).toMatchObject({ name: `Cópia de ${MASS.name}`, date: null, sharedWith: [], access: "owner", owner: { id: ids.bruno } });
    expect(copy.slots).toEqual(MASS.slots);
  });

  it("busca de pessoas para compartilhar: só ativas e sem a própria pessoa", async () => {
    const res = await req("ana", "GET", "/users/search?q=");
    const names = res.json().users.map((u: { name: string }) => u.name);
    expect(names).toEqual(expect.arrayContaining(["Admin", "Bruno"]));
    expect(names).not.toContain("Ana");
    expect(names).not.toContain("Pendente");
  });
});

describe("Concorrência na edição (If-Match)", () => {
  const put = (key: string, id: string, version: number | string | null, payload: object) =>
    app.inject({ method: "PUT", url: `/api/masses/${id}`, headers: { ...as(key), ...(version === null ? {} : { "if-match": String(version) }) }, payload });

  it("a versão sobe a cada gravação; versão antiga recebe 409 com a missa atual e quem salvou", async () => {
    const mass = await createMass();
    const v1 = (await req("ana", "GET", `/masses/${mass.id}`)).json().mass.version;
    expect(v1).toBe(1);

    // O admin salva primeiro, com a versão certa.
    const admin = await put("admin", mass.id, v1, { ...MASS, name: "Do admin" });
    expect(admin.statusCode).toBe(200);
    expect(admin.json().mass).toMatchObject({ version: 2, updatedBy: { id: ids.admin, name: "Admin" } });

    // Ana ainda estava na versão 1.
    const ana = await put("ana", mass.id, v1, { ...MASS, name: "Da Ana" });
    expect(ana.statusCode).toBe(409);
    expect(ana.json().error).toMatchObject({ code: "MASS_CONFLICT", details: { mass: { name: "Do admin", version: 2 } } });
    expect(ana.json().error.message).toMatch(/Admin alterou/);

    // Com a versão nova (ETag entre aspas também vale), grava.
    expect((await put("ana", mass.id, '"2"', { ...MASS, name: "Juntas" })).json().mass.version).toBe(3);
  });

  it("sem If-Match grava sem conferir (vale o último); If-Match inválido é 400", async () => {
    const mass = await createMass();
    expect((await put("ana", mass.id, null, { ...MASS, name: "A" })).statusCode).toBe(200);
    expect((await put("ana", mass.id, "abc", { ...MASS, name: "B" })).statusCode).toBe(400);
    // Compartilhar não muda a versão (não é conteúdo).
    await req("ana", "PUT", `/masses/${mass.id}/shares`, { userIds: [ids.bruno] });
    expect((await req("ana", "GET", `/masses/${mass.id}`)).json().mass.version).toBe(2);
  });

  it("quem não tem acesso continua recebendo 403, mesmo com If-Match", async () => {
    const mass = await createMass();
    expect((await put("bruno", mass.id, 1, MASS)).statusCode).toBe(403);
  });
});

describe("Link de convite", () => {
  it("dono gera o link (sempre o mesmo); quem entra pelo link vira convidado", async () => {
    const mass = await createMass();
    const link = (await req("ana", "POST", `/masses/${mass.id}/share-link`)).json();
    expect(link.path).toBe(`/convite?token=${link.token}`);
    expect((await req("ana", "POST", `/masses/${mass.id}/share-link`)).json().token).toBe(link.token);
    expect((await req("ana", "GET", `/masses/${mass.id}`)).json().mass.shareToken).toBe(link.token);

    const joined = await req("bruno", "POST", "/masses/join", { token: link.token });
    expect(joined.json().mass).toMatchObject({ id: mass.id, access: "shared", shareToken: null });
    // Entrar de novo não duplica.
    await req("bruno", "POST", "/masses/join", { token: link.token });
    expect((await req("ana", "GET", `/masses/${mass.id}`)).json().mass.sharedWith).toHaveLength(1);
    // O dono abrindo o próprio link só recebe a missa.
    expect((await req("ana", "POST", "/masses/join", { token: link.token })).json().mass.access).toBe("owner");
  });

  it("convidado não gera nem desativa; link desativado deixa de funcionar, mas quem entrou continua", async () => {
    const mass = await createMass();
    const { token } = (await req("ana", "POST", `/masses/${mass.id}/share-link`)).json();
    await req("bruno", "POST", "/masses/join", { token });
    expect((await req("bruno", "POST", `/masses/${mass.id}/share-link`)).statusCode).toBe(403);
    expect((await req("bruno", "DELETE", `/masses/${mass.id}/share-link`)).statusCode).toBe(403);

    expect((await req("ana", "DELETE", `/masses/${mass.id}/share-link`)).statusCode).toBe(204);
    expect((await req("admin", "POST", "/masses/join", { token })).statusCode).toBe(404);
    expect((await req("bruno", "GET", `/masses/${mass.id}`)).statusCode).toBe(200);
    // Um novo link é outro token.
    expect((await req("ana", "POST", `/masses/${mass.id}/share-link`)).json().token).not.toBe(token);
  });

  it("entrar pelo link exige login", async () => {
    expect((await app.inject({ method: "POST", url: "/api/masses/join", payload: { token: "x".repeat(32) } })).statusCode).toBe(401);
  });

  it("missa com id do front (UUID) e canto inexistente", async () => {
    const id = "6f1c2b8e-4c5d-4e7f-9a1b-2c3d4e5f6a7b";
    expect((await req("ana", "POST", "/masses", { id, name: "Do front" })).json().mass.id).toBe(id);
    expect((await req("ana", "POST", "/masses", { id })).statusCode).toBe(409);
    const bad = await req("ana", "POST", "/masses", { slots: [{ id: "s", moment: "entrada", label: "Entrada", items: [{ songId: 999 }] }] });
    expect(bad.json().error.details.unknownSongIds).toEqual([999]);
  });
});

describe("Movimentos", () => {
  it("lista pública; criar, renomear e excluir só para admin", async () => {
    const create = await req("admin", "POST", "/admin/movements", { name: "Pastoral da Juventude" });
    expect(create.statusCode).toBe(201);
    const { id } = create.json().movement;

    expect((await app.inject({ method: "GET", url: "/api/movements" })).json().movements).toHaveLength(1);
    expect((await req("ana", "POST", "/admin/movements", { name: "Outro" })).statusCode).toBe(403);
    expect((await req("admin", "POST", "/admin/movements", { name: "pastoral da juventude" })).statusCode).toBe(409);

    expect((await req("admin", "PATCH", `/admin/movements/${id}`, { name: "PJ" })).json().movement.name).toBe("PJ");
    expect((await req("admin", "DELETE", `/admin/movements/${id}`)).statusCode).toBe(204);
  });

  it("cadastro com movimento existente; inexistente dá 400", async () => {
    const { id } = (await req("admin", "POST", "/admin/movements", { name: "Catequese" })).json().movement;
    const base = { name: "Carla Souza", password: "senha1234" };
    const ok = await app.inject({ method: "POST", url: "/api/users", payload: { ...base, email: "carla@x.com", movementIds: [id] } });
    expect(ok.json().user.movements).toEqual([{ id, name: "Catequese" }]);
    const bad = await app.inject({ method: "POST", url: "/api/users", payload: { ...base, email: "c2@x.com", movementIds: [999] } });
    expect(bad.json().error.details.fields.movementIds).toBe("Movimento não encontrado.");
  });
});

describe("Missa sugerida (a missa do padre)", () => {
  const { today, sunday } = weekWindow();
  const plusDays = (iso: string, n: number) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };

  it("só admin sugere, e precisa de data; músico recebe 403", async () => {
    expect((await req("ana", "POST", "/masses", { ...MASS, suggested: true })).statusCode).toBe(403);
    const semData = await req("admin", "POST", "/masses", { ...MASS, date: null, suggested: true });
    expect(semData.json().error.details.fields.date).toMatch(/Informe a data/);
    const ok = await req("admin", "POST", "/masses", { ...MASS, date: sunday, suggested: true });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().mass).toMatchObject({ suggested: true, access: "owner" });

    // Tirar a data de uma sugestão também é recusado.
    expect((await req("admin", "PATCH", `/masses/${ok.json().mass.id}`, { date: null })).statusCode).toBe(400);
  });

  it("aparece para todos só na semana da data (de hoje até domingo), em ordem, sem a lista de convidados", async () => {
    const make = async (date: string, time: string, suggested = true) =>
      (await req("admin", "POST", "/masses", { ...MASS, name: `Missa ${date} ${time}`, date, time, suggested })).json().mass.id as string;
    const domingo19 = await make(sunday, "19:00");
    const domingo10 = await make(sunday, "10:00");
    await make(plusDays(sunday, 7), "10:00"); // próxima semana: ainda não aparece
    await make(plusDays(today, -1), "10:00"); // ontem: já passou
    await make(sunday, "08:00", false); // missa comum do admin
    await req("admin", "PUT", `/masses/${domingo19}/shares`, { userIds: [ids.bruno] });

    const res = await req("ana", "GET", "/masses/suggestions");
    expect(res.statusCode).toBe(200);
    const list = res.json().masses as { id: string; access: string; sharedWith: unknown[]; owner: { name: string } }[];
    expect(list.map((m) => m.id)).toEqual([domingo10, domingo19]);
    expect(list[1]).toMatchObject({ access: "suggestion", sharedWith: [], owner: { name: "Admin" } });

    // Ver a sugestão não dá acesso de edição à missa do admin.
    expect((await req("ana", "PUT", `/masses/${domingo10}`, MASS)).statusCode).toBe(403);
    expect((await req("ana", "GET", `/masses/${domingo10}`)).statusCode).toBe(403);
    // E não entra em "Minhas Missas" de quem só vê a sugestão.
    expect((await req("ana", "GET", "/masses")).json().masses).toEqual([]);
  });

  it("convidado não edita; outro admin edita os cantos, mas não liga nem desliga a sugestão", async () => {
    await addUser("admin2", { roles: ["admin", "musico"] });
    const id = (await req("admin", "POST", "/masses", { ...MASS, date: sunday, suggested: true })).json().mass.id;
    await req("admin", "PUT", `/masses/${id}/shares`, { userIds: [ids.ana] });
    expect((await req("ana", "PUT", `/masses/${id}`, { ...MASS, date: sunday, suggested: true })).statusCode).toBe(403);
    // O editor manda a missa inteira (com suggested igual): passa.
    expect((await req("admin2", "PUT", `/masses/${id}`, { ...MASS, date: sunday, suggested: true })).statusCode).toBe(200);
    expect((await req("admin2", "PATCH", `/masses/${id}`, { suggested: false })).statusCode).toBe(403);
    expect((await req("admin", "PATCH", `/masses/${id}`, { suggested: false })).json().mass.suggested).toBe(false);
  });

  it("duplicar uma sugestão gera uma missa comum, com o roteiro junto (para reaproveitar na semana seguinte)", async () => {
    const script = { title: "1º Domingo do Advento", notes: "Cor litúrgica: ROXA", items: [{ id: "i1", title: "Preces", kind: "texto", text: "R.: Vinde, Senhor Jesus!", boxed: true }] };
    const id = (await req("admin", "POST", "/masses", { ...MASS, date: sunday, suggested: true, script })).json().mass.id;
    const copy = (await req("admin", "POST", `/masses/${id}/duplicate`)).json().mass;
    expect(copy.suggested).toBe(false);
    expect(copy.script).toEqual({ ...script, items: [{ ...script.items[0], slotIds: [] }] });
    // A sugestão da semana leva o roteiro, para todos baixarem o PDF.
    expect((await req("ana", "GET", "/masses/suggestions")).json().masses[0].script.title).toBe("1º Domingo do Advento");
  });

  it("roteiro inválido → 400 (tipo de item, texto longo demais)", async () => {
    const bad = (script: object) => req("admin", "POST", "/masses", { ...MASS, script });
    expect((await bad({ items: [{ id: "x", kind: "video" }] })).statusCode).toBe(400);
    expect((await bad({ items: [{ id: "x", kind: "texto", text: "a".repeat(4001) }] })).statusCode).toBe(400);
    expect((await bad({ title: "Ok", items: [] })).statusCode).toBe(201);
  });

  it("sem login: 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api/masses/suggestions" })).statusCode).toBe(401);
  });
});
