import { currentUser } from "@clerk/nextjs/server";
import { migrateLegacyBoardsToUser } from "../../../server/boards/legacyMigration";
import { prisma } from "../../../server/db/prisma";
import { ensurePrismaUserForClerk } from "../../../server/users/clerkUser";
import BoardClientWrapper from "../../../components/BoardClientWrapper";
import type { Column } from "../../../components/HomePage";

const demoBoardId = "localhost-demo-board";

type ClerkUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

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

async function ensureCurrentUserBoardAccess(boardId: string) {
  console.log("Loading session/user...");
  const user = await currentUser();
  console.log("Session:", user ? { id: user.id } : null);

  if (!user) return;

  await ensurePrismaUserForClerk({
    id: user.id,
    email: getPrimaryEmail(user),
    name: getDisplayName(user),
    imageUrl: user.imageUrl,
  });

  await migrateLegacyBoardsToUser(user.id);

  if (boardId !== demoBoardId) return;

  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { id: true },
  });

  console.log("Board found before access update:", board);

  if (!board) return;

  await prisma.board.update({
    where: { id: boardId },
    data: { ownerId: user.id },
  });

  await prisma.boardMember.upsert({
    where: {
      boardId_userId: {
        boardId,
        userId: user.id,
      },
    },
    update: { role: "admin" },
    create: {
      boardId,
      userId: user.id,
      role: "admin",
    },
  });
}

type BoardPageCard = {
  id: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  coverColor: string | null;
  isArchived?: boolean;
  label: {
    id: string;
    color: string;
  } | null;
  assigneeId: string | null;
  assignee: {
    id: string;
    email: string;
    name: string | null;
    imageUrl: string | null;
  } | null;
};

type BoardPageList = {
  id: string;
  title: string;
  cards: BoardPageCard[];
};

type BoardWithLists = {
  id: string;
  title: string;
  lists: BoardPageList[];
};

type InviteResult =
  | { status: "none" }
  | { status: "joined" }
  | { status: "invalid"; message: string };

function InviteLinkErrorPage({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#101204] px-4 text-[#D5D6DA]">
      <section className="w-full max-w-md rounded-xl border border-[#3A3D44] bg-[#1D2125] p-6 text-center shadow-2xl">
        <h1 className="text-2xl font-semibold">Invite link invalid</h1>
        <p className="mt-3 text-sm text-[#AEB0B6]">{message}</p>
      </section>
    </main>
  );
}

function BoardRouteErrorPage({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#101204] px-4 text-[#D5D6DA]">
      <section className="w-full max-w-md rounded-xl border border-[#3A3D44] bg-[#1D2125] p-6 text-center shadow-2xl">
        <h1 className="text-2xl font-semibold">{message}</h1>
        <p className="mt-3 text-sm text-[#AEB0B6]">
          Please check the board link or return to your boards.
        </p>
      </section>
    </main>
  );
}

const getInviteToken = (
  invite: string | string[] | undefined
): string | null => {
  if (Array.isArray(invite)) return invite[0] ?? null;
  return invite ?? null;
};

async function handleBoardInvite(
  boardId: string,
  token: string | null
): Promise<InviteResult> {
  if (!token) return { status: "none" };

  console.log("[board-invite:validate] request", { boardId, token });

  try {
    const inviteLink = await prisma.boardInviteLink.findUnique({
      where: { token },
      include: {
        board: {
          select: { id: true, title: true },
        },
      },
    });

    console.log("[board-invite:validate] token lookup", {
      boardId,
      token,
      found: Boolean(inviteLink),
      active: inviteLink?.isActive,
      inviteBoardId: inviteLink?.boardId,
    });

    if (
      !inviteLink ||
      !inviteLink.isActive ||
      inviteLink.boardId !== boardId ||
      !inviteLink.board
    ) {
      return {
        status: "invalid",
        message: "This invite link is invalid or has been revoked.",
      };
    }

    const user = await currentUser();

    if (!user) {
      console.log("[board-invite:validate] unauthenticated user", { boardId });
      return {
        status: "invalid",
        message: "Please sign in before using this invite link.",
      };
    }

    await ensurePrismaUserForClerk({
      id: user.id,
      email: getPrimaryEmail(user),
      name: getDisplayName(user),
      imageUrl: user.imageUrl,
    });

    console.log("[board-invite:member-create] upsert request", {
      boardId,
      userId: user.id,
      requestedRole: inviteLink.role,
    });

    const memberRole = inviteLink.role === "admin" ? "admin" : "member";

    await prisma.boardMember.upsert({
      where: {
        boardId_userId: {
          boardId,
          userId: user.id,
        },
      },
      update: {},
      create: {
        boardId,
        userId: user.id,
        role: memberRole,
      },
    });

    console.log("[board-invite:member-create] success", {
      boardId,
      userId: user.id,
      role: memberRole,
    });
    console.log("[board-invite:join-request-create] skipped", {
      boardId,
      userId: user.id,
      reason: "Valid invite links join the board directly.",
    });

    return { status: "joined" };
  } catch (error) {
    console.error("[board-invite:validate] failed", {
      boardId,
      token,
      error,
    });

    return {
      status: "invalid",
      message: "This invite link could not be validated.",
    };
  }
}

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ invite?: string | string[] }>;
}) {
  try {
    const resolvedParams = await params;
    const id = resolvedParams.id;
    console.log("Board route param:", id);

    const resolvedSearchParams = await searchParams;
    const inviteToken = getInviteToken(resolvedSearchParams?.invite);
    console.log("Invite token:", inviteToken);

    const inviteResult = await handleBoardInvite(id, inviteToken);

    if (inviteResult.status === "invalid") {
      return <InviteLinkErrorPage message={inviteResult.message} />;
    }

    await ensureCurrentUserBoardAccess(id);

    console.log("Loading board...");
    console.log("Loading lists...");
    console.log("Loading members...");

    const board = await prisma.board.findUnique({
      where: { id },
      include: {
        lists: {
          orderBy: { position: "asc" },
          include: {
            cards: {
              where: { isArchived: false },
              orderBy: { position: "asc" },
              include: { label: true, assignee: true },
            },
          },
        },
      },
    });

    console.log("Board query result:", board);

    if (!board) {
      console.log("Board not found for route param:", id);
      return <BoardRouteErrorPage message="Board not found" />;
    }

    if (!Array.isArray(board.lists)) {
      console.error("Board lists missing or invalid:", {
        boardId: board.id,
        lists: board.lists,
      });
      return <BoardRouteErrorPage message="Unable to load board" />;
    }

    const boardWithLists = board as BoardWithLists;

    console.log("[board-page] board id:", boardWithLists.id);
    console.log("[board-page] board title:", boardWithLists.title);
    console.log(
      "[board-page] lists:",
      boardWithLists.lists.map((list) => ({
        id: list.id,
        title: list.title,
        cards: list.cards.map((card) => ({ id: card.id, title: card.title })),
      }))
    );

    const initialBoardData: Column[] = boardWithLists.lists
      .filter((list) => list.title.toLowerCase() !== "inbox")
      .map((list) => ({
        id: list.id,
        title: list.title,
        color:
          list.title === "Today"
            ? "bg-[#2B313A]"
            : list.title === "This Week"
              ? "bg-[#146C43]"
              : "bg-black",
        cards: list.cards.map((card) => ({
          id: card.id,
          title: card.title,
          completed: false,
          priority: "medium" as const,
          dueDate: card.dueDate ? card.dueDate.toISOString() : undefined,
          coverColor: card.coverColor ?? undefined,
          label: card.label?.color ?? "",
          labelId: card.label?.id,
          assigneeId: card.assigneeId ?? undefined,
          assignee: card.assignee
            ? {
                id: card.assignee.id,
                email: card.assignee.email,
                name: card.assignee.name,
                imageUrl: card.assignee.imageUrl,
              }
            : undefined,
          description: card.description ?? "",
          isArchived: card.isArchived,
        })),
      }));

    return (
      <BoardClientWrapper
        initialBoardData={initialBoardData}
        initialBoardTitle={boardWithLists.title}
        boardId={boardWithLists.id}
      />
    );
  } catch (error) {
    console.error("INVITE FLOW ERROR:", error);
    console.error("BOARD ROUTE ERROR:", error);

    return <BoardRouteErrorPage message="Unable to load board" />;
  }
}
