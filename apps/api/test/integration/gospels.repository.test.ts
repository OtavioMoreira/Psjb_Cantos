import { describe, expect, it } from "vitest";
import { dbUrl, useTestDb } from "../support/db.js";

describe.skipIf(!dbUrl)("PgGospelRepository", () => {
  const { repos, factory, pool } = useTestDb();

  it("cria, edita, troca o PDF e exclui; a data volta como texto (sem erro de fuso)", async () => {
    const admin = await factory.user({ roles: ["admin", "musico"] });
    const g = await repos.gospels.create({ title: "Natal do Senhor", date: "2026-12-25" }, admin.id);
    expect(g).toMatchObject({ title: "Natal do Senhor", date: "2026-12-25", pdfUrl: null });
    expect((await repos.gospels.update(g.id, { title: "Natal", date: "2026-12-24" }, admin.id))?.date).toBe("2026-12-24");
    expect((await repos.gospels.setPdf(g.id, "https://blob/gospels/1/folheto.pdf", admin.id))?.pdfUrl).toBe("https://blob/gospels/1/folheto.pdf");
    expect(await repos.gospels.update(999, { title: "x", date: "2026-01-01" }, admin.id)).toBeNull();
    expect(await repos.gospels.existingIds([g.id, 999])).toEqual([g.id]);
    expect(await repos.gospels.delete(g.id)).toBe(true);
    expect(await repos.gospels.findById(g.id)).toBeNull();
  });

  it("lista: só com PDF, busca sem acento e mais próximos da data primeiro", async () => {
    for (const [title, date, pdf] of [
      ["2º Domingo do Advento", "2026-12-06", true],
      ["3º Domingo do Advento", "2026-12-13", true],
      ["4º Domingo do Advento", "2026-12-20", true],
      ["Imaculada Conceição", "2026-12-08", false],
    ] as const) {
      const g = await repos.gospels.create({ title, date }, null);
      if (pdf) await repos.gospels.setPdf(g.id, `https://blob/gospels/${g.id}/f.pdf`, null);
    }
    const near = await repos.gospels.list({ around: "2026-12-14", withPdfOnly: true, page: 1, pageSize: 10 });
    expect(near.total).toBe(3);
    expect(near.gospels.map((g) => g.title)).toEqual(["3º Domingo do Advento", "4º Domingo do Advento", "2º Domingo do Advento"]);
    const all = await repos.gospels.list({ withPdfOnly: false, page: 1, pageSize: 2 });
    expect(all.total).toBe(4);
    expect(all.gospels.map((g) => g.date)).toEqual(["2026-12-20", "2026-12-13"]);
    expect((await repos.gospels.list({ q: "conceicao", withPdfOnly: false, page: 1, pageSize: 10 })).gospels).toHaveLength(1);
  });

  it("conta as missas que usam o evangelho e a auditoria aceita o alvo gospel", async () => {
    const owner = await factory.user();
    const g = await repos.gospels.create({ title: "Epifania", date: "2027-01-03" }, null);
    const slot = (gospelId: number | null) => [{ id: "e", moment: "evangelho" as const, label: "Evangelho", items: [], gospelId }];
    const base = { name: "Missa", date: null, time: null, season: null, year: null, suggested: false, script: null };
    await repos.masses.create(owner.id, { ...base, slots: slot(g.id) });
    await repos.masses.create(owner.id, { ...base, slots: slot(null) });
    expect(await repos.masses.countGospelUsage(g.id)).toBe(1);
    await repos.audit.record({ actorId: owner.id, actorName: "x", action: "gospel.create", targetType: "gospel", targetId: String(g.id), targetLabel: "Epifania", details: {} });
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM audit_log WHERE target_type = 'gospel'");
    expect(rows[0].n).toBe(1);
  });
});
