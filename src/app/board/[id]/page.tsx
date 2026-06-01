import { notFound } from "next/navigation";
import { prisma } from "../../../server/db/prisma";
import BoardClientWrapper from "../../../components/BoardClientWrapper";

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

export default async function BoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Load board with lists and cards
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

  if (!board) return notFound();

  const boardWithLists = board as BoardWithLists;

  // TEMP LOGS: audit board payload returned from Prisma
  try {
    // Print board and lists/cards summary to server console for debugging
    console.log("[board-page] board id:", boardWithLists.id);
    console.log("[board-page] board title:", boardWithLists.title);
    console.log(
      "[board-page] lists:",
      boardWithLists.lists.map((list) => ({
        id: list.id,
        title: list.title,
        cards: list.cards
          .map((card) => ({ id: card.id, title: card.title })),
      }))
    );
  } catch (err) {
    console.error("[board-page] failed to log board payload:", err);
  }

  // Map to client Column/Card shapes used by HomePage
  const initialBoardData = boardWithLists.lists
    .filter((list) => list.title.toLowerCase() !== "inbox")
    .map((list) => ({
      id: list.id,
      title: list.title,
      icon: "",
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
        priority: "medium",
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
    // Render client wrapper that dynamically loads the homepage client
    <BoardClientWrapper
      initialBoardData={initialBoardData}
      initialBoardTitle={boardWithLists.title}
      boardId={boardWithLists.id}
    />
  );
}
