-- CreateTable
CREATE TABLE "board_invite_links" (
    "id" TEXT NOT NULL,
    "boardId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "board_invite_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "board_invite_links_token_key" ON "board_invite_links"("token");

-- CreateIndex
CREATE INDEX "board_invite_links_boardId_idx" ON "board_invite_links"("boardId");

-- CreateIndex
CREATE INDEX "board_invite_links_token_idx" ON "board_invite_links"("token");

-- AddForeignKey
ALTER TABLE "board_invite_links" ADD CONSTRAINT "board_invite_links_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
