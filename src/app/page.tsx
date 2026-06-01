import { redirect } from "next/navigation";

import { prisma } from "~/server/db/prisma";

const demoOwnerId = "user_1";
const demoBoardId = "localhost-demo-board";

const defaultLists = [
  { title: "Today", position: 1 },
  { title: "This Week", position: 2 },
  { title: "Later", position: 3 },
];

const hasVisibleList = (board: {
  lists: Array<{
    title: string;
    cards: Array<{ id: string }>;
  }>;
}) =>
  board.lists.some(
    (list) => list.title.toLowerCase() !== "inbox"
  );

async function ensureDemoOwner() {
  return prisma.user.upsert({
    where: { id: demoOwnerId },
    update: {
      email: "test@test.com",
      name: "Manya",
    },
    create: {
      id: demoOwnerId,
      email: "test@test.com",
      name: "Manya",
    },
  });
}

async function ensureDemoBoard() {
  const owner = await ensureDemoOwner();

  let board = await prisma.board.findUnique({
    where: { id: demoBoardId },
    include: {
      lists: {
        include: {
          cards: {
            where: { isArchived: false },
          },
        },
      },
    },
  });

  if (!board) {
    board = await prisma.board.create({
      data: {
        id: demoBoardId,
        title: "Demo Board",
        ownerId: owner.id,
        members: {
          create: {
            userId: owner.id,
            role: "admin",
          },
        },
        lists: {
          create: defaultLists,
        },
      },
      include: {
        lists: {
          include: {
            cards: {
              where: { isArchived: false },
            },
          },
        },
      },
    });
  }

  const existingTitles = new Set(board.lists.map((list) => list.title));

  for (const list of defaultLists) {
    if (!existingTitles.has(list.title)) {
      await prisma.list.create({
        data: {
          boardId: board.id,
          title: list.title,
          position: list.position,
        },
      });
    }
  }

  const refreshedBoard = await prisma.board.findUniqueOrThrow({
    where: { id: board.id },
    include: {
      lists: {
        orderBy: { position: "asc" },
        include: {
          cards: {
            where: { isArchived: false },
            orderBy: { position: "asc" },
          },
        },
      },
    },
  });

  return board.id;
}

export default async function Page() {
  const boards = await prisma.board.findMany({
    orderBy: [{ isStarred: "desc" }, { createdAt: "desc" }],
    include: {
      lists: {
        include: {
          cards: {
            where: { isArchived: false },
            select: { id: true },
          },
        },
      },
    },
  });

  const populatedBoard = boards.find(hasVisibleList);
  const boardId = populatedBoard?.id ?? (await ensureDemoBoard());

  redirect(`/board/${boardId}`);
}
