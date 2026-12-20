import type { Pool } from "../database/pool.js";
import type { Gospel } from "../domain/gospel.js";
import type { GospelData, GospelFilters, GospelRepository } from "../interfaces/index.js";

interface GospelRow {
  id: number;
  title: string;
  date: string;
  pdf_url: string | null;
  created_at: Date;
  updated_at: Date;
}

// A data sai como texto: o driver converteria date em Date no fuso do servidor e erraria o dia.
const SELECT = `SELECT id, title, to_char(gospel_date, 'YYYY-MM-DD') AS date, pdf_url, created_at, updated_at FROM gospels`;

const toGospel = (r: GospelRow): Gospel => ({ id: r.id, title: r.title, date: r.date, pdfUrl: r.pdf_url, createdAt: r.created_at, updatedAt: r.updated_at });

export class PgGospelRepository implements GospelRepository {
  constructor(private readonly pool: Pool) {}

  async list(f: GospelFilters) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (f.withPdfOnly) where.push("pdf_url IS NOT NULL");
    if (f.q) {
      params.push(`%${f.q}%`);
      where.push(`unaccent(title) ILIKE unaccent($${params.length})`);
    }
    const clause = where.length ? ` WHERE ${where.join(" AND ")}` : "";
    const count = await this.pool.query<{ n: string }>(`SELECT count(*) AS n FROM gospels${clause}`, params);
    let order = "gospel_date DESC, id DESC";
    if (f.around) {
      params.push(f.around);
      order = `abs(gospel_date - $${params.length}::date), gospel_date DESC, id DESC`;
    }
    params.push(f.pageSize, (f.page - 1) * f.pageSize);
    const { rows } = await this.pool.query<GospelRow>(
      `${SELECT}${clause} ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return { gospels: rows.map(toGospel), total: Number(count.rows[0].n) };
  }

  async findById(id: number) {
    const { rows } = await this.pool.query<GospelRow>(`${SELECT} WHERE id = $1`, [id]);
    return rows[0] ? toGospel(rows[0]) : null;
  }

  async existingIds(ids: number[]) {
    if (!ids.length) return [];
    const { rows } = await this.pool.query<{ id: number }>("SELECT id FROM gospels WHERE id = ANY($1::int[])", [ids]);
    return rows.map((r) => r.id);
  }

  async create(d: GospelData, userId: string | null) {
    const { rows } = await this.pool.query<{ id: number }>(
      "INSERT INTO gospels (title, gospel_date, created_by, updated_by) VALUES ($1, $2, $3, $3) RETURNING id",
      [d.title, d.date, userId],
    );
    return (await this.findById(rows[0].id))!;
  }

  async update(id: number, d: GospelData, userId: string | null) {
    const { rowCount } = await this.pool.query(
      "UPDATE gospels SET title = $2, gospel_date = $3, updated_by = $4, updated_at = now() WHERE id = $1",
      [id, d.title, d.date, userId],
    );
    return rowCount ? this.findById(id) : null;
  }

  async setPdf(id: number, url: string | null, userId: string | null) {
    const { rowCount } = await this.pool.query("UPDATE gospels SET pdf_url = $2, updated_by = $3, updated_at = now() WHERE id = $1", [id, url, userId]);
    return rowCount ? this.findById(id) : null;
  }

  async delete(id: number) {
    const { rowCount } = await this.pool.query("DELETE FROM gospels WHERE id = $1", [id]);
    return Boolean(rowCount);
  }
}
