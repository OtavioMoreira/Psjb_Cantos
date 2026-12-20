import { beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/buildApp.js";
import { makeTestContainer } from "../support/inMemory.js";

let app: FastifyInstance;
let adapters: ReturnType<typeof makeTestContainer>["adapters"];
const tokens: Record<string, string> = {};

beforeEach(async () => {
  const t = makeTestContainer();
  adapters = t.adapters;
  app = await buildApp({ container: t.container, logger: false });
  for (const [key, roles] of [["admin", ["admin", "musico"]], ["ana", ["musico"]]] as const) {
    await adapters.users.create({
      name: key,
      email: `${key}@psjb.org.br`,
      passwordHash: await adapters.hasher.hash("senha1234"),
      phone: null,
      movementIds: [],
      status: "active",
      roles: [...roles],
    });
    tokens[key] = (await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: `${key}@psjb.org.br`, password: "senha1234" } })).json().accessToken;
  }
});

const req = (key: string | null, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: object) =>
  app.inject({ method, url: `/api${url}`, headers: key ? { authorization: `Bearer ${tokens[key]}` } : {}, payload });

const PDF = Buffer.from("%PDF-1.4\n% folheto\n");

function upload(id: number, data: Buffer, key = "admin") {
  const boundary = "----psjb";
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="folheto.pdf"\r\nContent-Type: application/pdf\r\n\r\n`),
    data,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return app.inject({
    method: "PUT",
    url: `/api/admin/gospels/${id}/pdf`,
    headers: { authorization: `Bearer ${tokens[key]}`, "content-type": `multipart/form-data; boundary=${boundary}` },
    payload,
  });
}

async function gospel(title: string, date: string, withPdf = true) {
  const id = (await req("admin", "POST", "/admin/gospels", { title, date })).json().gospel.id as number;
  if (withPdf) expect((await upload(id, PDF)).statusCode).toBe(200);
  return id;
}

describe("Evangelhos: cadastro (admin)", () => {
  it("admin cria, edita, envia o PDF e exclui; músico recebe 403", async () => {
    const res = await req("admin", "POST", "/admin/gospels", { title: "3º Domingo do Advento", date: "2026-12-13" });
    expect(res.statusCode).toBe(201);
    const id = res.json().gospel.id;
    expect(res.json().gospel).toMatchObject({ title: "3º Domingo do Advento", date: "2026-12-13", pdfUrl: null });
    expect((await req("ana", "POST", "/admin/gospels", { title: "X", date: "2026-12-13" })).statusCode).toBe(403);
    expect((await req("admin", "PATCH", `/admin/gospels/${id}`, { title: "3º Dom. do Advento" })).json().gospel.title).toBe("3º Dom. do Advento");

    const up = await upload(id, PDF);
    expect(up.statusCode).toBe(200);
    const first = up.json().gospel.pdfUrl as string;
    expect(first).toMatch(/gospels\/\d+\/folheto-[0-9a-f-]{36}\.pdf$/);
    // Trocar o PDF apaga o anterior do storage.
    const second = (await upload(id, PDF)).json().gospel.pdfUrl as string;
    expect(second).not.toBe(first);
    expect(adapters.storage.files.has(first)).toBe(false);

    expect((await req("admin", "DELETE", `/admin/gospels/${id}`)).statusCode).toBe(204);
    expect(adapters.storage.files.has(second)).toBe(false);
    expect((await req("admin", "GET", `/admin/gospels`)).json().total).toBe(0);
  });

  it("recusa arquivo que não é PDF (pelos bytes) e data inválida", async () => {
    const id = await gospel("Natal", "2026-12-25", false);
    expect((await upload(id, Buffer.from("ID3 não é pdf"))).statusCode).toBe(415);
    expect((await req("admin", "POST", "/admin/gospels", { title: "Natal", date: "25/12/2026" })).statusCode).toBe(400);
    expect((await req("admin", "POST", "/admin/gospels", { title: "  ", date: "2026-12-25" })).statusCode).toBe(400);
  });

  it("vai para a auditoria com o título", async () => {
    await gospel("Sagrada Família", "2026-12-27");
    const actions = adapters.audit.rows.map((e) => [e.action, e.targetType, e.targetLabel]);
    expect(actions).toEqual([
      ["gospel.create", "gospel", "Sagrada Família"],
      ["gospel.upload-pdf", "gospel", "Sagrada Família"],
    ]);
  });
});

describe("Evangelhos: leitura (logado)", () => {
  it("quem está logado lista só os que têm PDF, os mais próximos da data primeiro; sem login, 401", async () => {
    await gospel("2º Domingo do Advento", "2026-12-06");
    await gospel("3º Domingo do Advento", "2026-12-13");
    await gospel("4º Domingo do Advento", "2026-12-20");
    await gospel("Sem PDF ainda", "2026-12-14", false);
    const near = (await req("ana", "GET", "/gospels?around=2026-12-14")).json();
    expect(near.gospels.map((g: { title: string }) => g.title)).toEqual(["3º Domingo do Advento", "4º Domingo do Advento", "2º Domingo do Advento"]);
    expect(near.total).toBe(3);
    expect((await req("ana", "GET", "/gospels?q=advento 4")).json().gospels).toHaveLength(0);
    expect((await req("ana", "GET", "/gospels?q=4º")).json().gospels).toHaveLength(1);
    expect((await req("admin", "GET", "/admin/gospels")).json().total).toBe(4);
    expect((await req(null, "GET", "/gospels")).statusCode).toBe(401);
    const id = near.gospels[0].id;
    expect((await req("ana", "GET", `/gospels/${id}`)).json().gospel.title).toBe("3º Domingo do Advento");
    expect((await req("ana", "GET", "/gospels/999")).statusCode).toBe(404);
  });
});

describe("Evangelho na missa", () => {
  const slots = (gospelId: number | null, items: object[] = []) => [{ id: "e", moment: "evangelho", label: "Evangelho", items, gospelId }];

  it("o momento Evangelho guarda o folheto; evangelho inexistente dá 400", async () => {
    const id = await gospel("4º Domingo do Advento", "2026-12-20");
    const res = await req("ana", "POST", "/masses", { name: "Domingo", slots: slots(id) });
    expect(res.statusCode).toBe(201);
    expect(res.json().mass.slots[0]).toMatchObject({ moment: "evangelho", gospelId: id, items: [] });
    const bad = await req("ana", "POST", "/masses", { slots: slots(999) });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.details.unknownGospelIds).toEqual([999]);
  });

  it("no Evangelho não entram cantos, e o folheto não entra em outro momento", async () => {
    const id = await gospel("Natal", "2026-12-25");
    expect((await req("ana", "POST", "/masses", { slots: slots(null, [{ songId: 1, transpose: 0 }]) })).statusCode).toBe(400);
    expect((await req("ana", "POST", "/masses", { slots: [{ id: "x", moment: "entrada", label: "Entrada", items: [], gospelId: id }] })).statusCode).toBe(400);
  });

  it("evangelho que está numa missa não é excluído (409 GOSPEL_IN_USE)", async () => {
    const id = await gospel("Epifania", "2027-01-03");
    await req("ana", "POST", "/masses", { slots: slots(id) });
    const res = await req("admin", "DELETE", `/admin/gospels/${id}`);
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("GOSPEL_IN_USE");
  });
});
