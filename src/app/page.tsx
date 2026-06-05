import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { migrateLegacyBoardsToUser } from "~/server/boards/legacyMigration";
import { prisma } from "~/server/db/prisma";
import { ensurePrismaUserForClerk } from "~/server/users/clerkUser";

const demoBoardId = "localhost-demo-board";

const defaultLists = [
  { title: "Today", position: 1 },
  { title: "This Week", position: 2 },
  { title: "Later", position: 3 },
];

type ClerkUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

const hasVisibleList = (board: {
  lists: Array<{
    title: string;
    cards: Array<{ id: string }>;
  }>;
}) =>
  board.lists.some(
    (list) => list.title.toLowerCase() !== "inbox"
  );

const getPrimaryEmail = (user: ClerkUser) => {
  const primaryEmail =
    user.emailAddresses.find(
      (email) => email.id === user.primaryEmailAddressId
    ) ?? user.emailAddresses[0];

  return primaryEmail?.emailAddress ?? `${user.id}@clerk.local`;
};

const getDisplayName = (user: ClerkUser) => {
  const fullName = [user.firstName, user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return fullName || user.username || null;
};

async function ensurePrismaUser(user: ClerkUser) {
  return ensurePrismaUserForClerk({
    id: user.id,
    email: getPrimaryEmail(user),
    name: getDisplayName(user),
    imageUrl: user.imageUrl,
  });
}

async function ensureDemoBoard(user: ClerkUser) {
  const owner = await ensurePrismaUser(user);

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
  } else {
    await prisma.board.update({
      where: { id: board.id },
      data: { ownerId: owner.id },
    });

    await prisma.boardMember.upsert({
      where: {
        boardId_userId: {
          boardId: board.id,
          userId: owner.id,
        },
      },
      update: { role: "admin" },
      create: {
        boardId: board.id,
        userId: owner.id,
        role: "admin",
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

  return board.id;
}

export default async function Page() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const prismaUser = await ensurePrismaUser(user);
  await migrateLegacyBoardsToUser(prismaUser.id);

  const boards = await prisma.board.findMany({
    where: {
      members: {
        some: { userId: user.id },
      },
    },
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
  const boardId = populatedBoard?.id ?? (await ensureDemoBoard(user));

  redirect(`/board/${boardId}`);
}
