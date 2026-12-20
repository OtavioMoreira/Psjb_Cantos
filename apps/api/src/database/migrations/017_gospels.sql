-- Evangelhos (20/12/2026): o folheto da missa em PDF, cadastrado pelo admin. Não é canto: fica numa
-- tabela própria e só entra no momento "Evangelho" da missa (slots[].gospelId).

CREATE TABLE gospels (
    id          serial        PRIMARY KEY,
    title       varchar(200)  NOT NULL CHECK (btrim(title) <> ''),
    gospel_date date          NOT NULL,
    pdf_url     varchar(500),
    created_by  uuid          REFERENCES users (id) ON DELETE SET NULL,
    updated_by  uuid          REFERENCES users (id) ON DELETE SET NULL,
    created_at  timestamptz   NOT NULL DEFAULT now(),
    updated_at  timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX gospels_date_idx ON gospels (gospel_date DESC);

-- A auditoria passa a registrar também os evangelhos.
ALTER TABLE audit_log DROP CONSTRAINT audit_log_target_type_check;
ALTER TABLE audit_log ADD CONSTRAINT audit_log_target_type_check
    CHECK (target_type IN ('user', 'movement', 'song', 'flag', 'site', 'import', 'gospel'));
