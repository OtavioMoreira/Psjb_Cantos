-- Momento "Prece Eucarística" (19/12/2026), logo antes do Santo, como flag do grupo momento.
-- Abre espaço na ordem (o Santo e os seguintes descem uma posição) e não repete se a flag já existir.

UPDATE flags SET position = position + 1
 WHERE group_name = 'momento'
   AND position >= (SELECT position FROM flags WHERE group_name = 'momento' AND slug = 'santo')
   AND NOT EXISTS (SELECT 1 FROM flags WHERE group_name = 'momento' AND slug = 'prece-eucaristica');

INSERT INTO flags (group_name, slug, name, position)
SELECT 'momento', 'prece-eucaristica', 'Prece Eucarística',
       COALESCE((SELECT position - 1 FROM flags WHERE group_name = 'momento' AND slug = 'santo'), 9)
ON CONFLICT (group_name, slug) DO NOTHING;
