INSERT INTO "board_members" ("boardId", "userId", "role")
SELECT "id", "ownerId", 'admin'::"Role"
FROM "boards"
ON CONFLICT ("boardId", "userId") DO NOTHING;
