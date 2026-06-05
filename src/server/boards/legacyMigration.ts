import { prisma } from "~/server/db/prisma";

const legacyUserId = "user_1";

export async function migrateLegacyBoardsToUser(userId: string) {
  const legacyBoards = await prisma.board.findMany({
    where: { ownerId: legacyUserId },
    select: { id: true },
  });

  if (legacyBoards.length === 0) return;

  await prisma.$transaction([
    prisma.board.updateMany({
      where: { ownerId: legacyUserId },
      data: { ownerId: userId },
    }),
    ...legacyBoards.map((board) =>
      prisma.boardMember.upsert({
        where: {
          boardId_userId: {
            boardId: board.id,
            userId,
          },
        },
        update: {},
        create: {
          boardId: board.id,
          userId,
          role: "admin",
        },
      })
    ),
  ]);
}
