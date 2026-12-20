-- Momento "Evangelho" (20/12/2026), logo depois da Aclamação, como flag do grupo momento.
-- Abre espaço na ordem (as Preces e os seguintes descem uma posição) e não repete se a flag já existir.

UPDATE flags SET position = position + 1
 WHERE group_name = 'momento'
   AND position > (SELECT position FROM flags WHERE group_name = 'momento' AND slug = 'aclamacao')
   AND NOT EXISTS (SELECT 1 FROM flags WHERE group_name = 'momento' AND slug = 'evangelho');

INSERT INTO flags (group_name, slug, name, position)
SELECT 'momento', 'evangelho', 'Evangelho',
       COALESCE((SELECT position + 1 FROM flags WHERE group_name = 'momento' AND slug = 'aclamacao'), 7)
ON CONFLICT (group_name, slug) DO NOTHING;
