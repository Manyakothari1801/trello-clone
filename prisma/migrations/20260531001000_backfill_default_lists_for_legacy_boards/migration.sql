WITH legacy_boards AS (
  SELECT b."id"
  FROM "boards" b
  WHERE NOT EXISTS (
    SELECT 1
    FROM "lists" l
    WHERE l."boardId" = b."id"
      AND lower(l."title") <> 'inbox'
  )
)
INSERT INTO "lists" ("id", "boardId", "title", "position")
SELECT 'default-' || lb."id" || '-today', lb."id", 'Today', 1
FROM legacy_boards lb
WHERE NOT EXISTS (
  SELECT 1 FROM "lists" l
  WHERE l."boardId" = lb."id" AND l."title" = 'Today'
)
UNION ALL
SELECT 'default-' || lb."id" || '-this-week', lb."id", 'This Week', 2
FROM legacy_boards lb
WHERE NOT EXISTS (
  SELECT 1 FROM "lists" l
  WHERE l."boardId" = lb."id" AND l."title" = 'This Week'
)
UNION ALL
SELECT 'default-' || lb."id" || '-later', lb."id", 'Later', 3
FROM legacy_boards lb
WHERE NOT EXISTS (
  SELECT 1 FROM "lists" l
  WHERE l."boardId" = lb."id" AND l."title" = 'Later'
)
ON CONFLICT ("id") DO NOTHING;
