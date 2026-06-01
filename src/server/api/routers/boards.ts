import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

const mapBoard = (board: {
  id: string;
  title: string;
  ownerId: string;
  isStarred: boolean;
  createdAt: Date;
}) => ({
  id: board.id,
  title: board.title,
  ownerId: board.ownerId,
  isStarred: board.isStarred,
  createdAt: board.createdAt.toISOString(),
});

const mapBoardMember = (member: {
  userId: string;
  role: "admin" | "member";
  user: {
    id: string;
    email: string;
    name: string | null;
    imageUrl: string | null;
  };
}) => ({
  userId: member.userId,
  role: member.role,
  user: {
    id: member.user.id,
    email: member.user.email,
    name: member.user.name,
    imageUrl: member.user.imageUrl,
  },
});

const mapCard = (card: {
  id: string;
  title: string;
  position: number;
  dueDate: Date | null;
  description: string | null;
  coverColor: string | null;
  isArchived: boolean;
  assigneeId: string | null;
  assignee: {
    id: string;
    email: string;
    name: string | null;
    imageUrl: string | null;
  } | null;
  label: {
    id: string;
    color: string;
  } | null;
  labelId: string | null;
}) => ({
  id: card.id,
  title: card.title,
  position: card.position,
  dueDate: card.dueDate ? card.dueDate.toISOString() : undefined,
  description: card.description ?? undefined,
  coverColor: card.coverColor ?? undefined,
  isArchived: card.isArchived,
  assigneeId: card.assigneeId ?? undefined,
  assignee: card.assignee
    ? {
        id: card.assignee.id,
        email: card.assignee.email,
        name: card.assignee.name,
        imageUrl: card.assignee.imageUrl,
      }
    : undefined,
  label: card.label?.color ?? "",
  labelId: card.labelId ?? undefined,
});

const mapBoardDetails = (board: {
  id: string;
  title: string;
  ownerId: string;
  isStarred: boolean;
  owner: {
    id: string;
    email: string;
    name: string | null;
  };
  members: Array<{
    userId: string;
    role: "admin" | "member";
    user: {
      id: string;
      email: string;
      name: string | null;
      imageUrl: string | null;
    };
  }>;
  labels: Array<{
    id: string;
    boardId: string;
    name: string | null;
    color: string;
  }>;
  lists: Array<{
    id: string;
    title: string;
    position: number;
    cards: Array<{
      id: string;
      title: string;
      position: number;
      dueDate: Date | null;
      description: string | null;
      coverColor: string | null;
      isArchived: boolean;
      assigneeId: string | null;
      assignee: {
        id: string;
        email: string;
        name: string | null;
        imageUrl: string | null;
      } | null;
      label: {
        id: string;
        color: string;
      } | null;
      labelId: string | null;
    }>;
  }>;
}) => ({
  id: board.id,
  title: board.title,
  ownerId: board.ownerId,
  isStarred: board.isStarred,
  owner: {
    id: board.owner.id,
    email: board.owner.email,
    name: board.owner.name,
  },
  members: board.members.map(mapBoardMember),
  labels: board.labels.map((label) => ({
    id: label.id,
    boardId: label.boardId,
    name: label.name,
    color: label.color,
  })),
  lists: board.lists
    .filter((list) => list.title.toLowerCase() !== "inbox")
    .map((list) => ({
      id: list.id,
      title: list.title,
      position: list.position,
      cards: list.cards.map(mapCard),
    })),
});

export const boardsRouter = createTRPCRouter({
  list: publicProcedure.query(async ({ ctx }) => {
    const boards = await ctx.prisma.board.findMany({
      orderBy: [{ isStarred: "desc" }, { createdAt: "desc" }],
    });

    return boards.map(mapBoard);
  }),

  starredBoards: publicProcedure.query(async ({ ctx }) => {
    const boards = await ctx.prisma.board.findMany({
      where: { isStarred: true },
      orderBy: { createdAt: "desc" },
    });

    return boards.map(mapBoard);
  }),

  getById: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const board = await ctx.prisma.board.findUnique({
        where: { id: input.id },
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
          labels: true,
          members: {
            include: {
              user: true,
            },
          },
          owner: true,
        },
      });

      if (!board) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Board not found",
        });
      }

      return mapBoardDetails(board);
    }),

  create: publicProcedure
    .input(
      z.object({
        title: z.string().trim().min(1),
        ownerId: z.string().trim().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const board = await ctx.prisma.board.create({
        data: {
          title: input.title,
          ownerId: input.ownerId,
          members: {
            create: {
              userId: input.ownerId,
              role: "admin",
            },
          },
          lists: {
            create: [
              { title: "Today", position: 1 },
              { title: "This Week", position: 2 },
              { title: "Later", position: 3 },
            ],
          },
        },
        include: {
          members: true,
          lists: true,
        },
      });

      return {
        id: board.id,
        title: board.title,
        ownerId: board.ownerId,
        isStarred: board.isStarred,
        createdAt: board.createdAt.toISOString(),
        members: board.members,
        lists: board.lists,
      };
    }),

  rename: publicProcedure
    .input(
      z.object({
        id: z.string().min(1),
        title: z.string().trim().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const board = await ctx.prisma.board.update({
        where: { id: input.id },
        data: { title: input.title },
      });

      return mapBoard(board);
    }),

  toggleStar: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const currentBoard = await ctx.prisma.board.findUnique({
        where: { id: input.id },
        select: { isStarred: true },
      });

      if (!currentBoard) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Board not found",
        });
      }

      const board = await ctx.prisma.board.update({
        where: { id: input.id },
        data: { isStarred: !currentBoard.isStarred },
      });

      return mapBoard(board);
    }),

  delete: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const board = await ctx.prisma.board.delete({
        where: { id: input.id },
      });

      return {
        success: true,
        board: mapBoard(board),
      };
    }),

  getMembers: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const members = await ctx.prisma.boardMember.findMany({
        where: { boardId: input.id },
        orderBy: { role: "asc" },
        include: { user: true },
      });

      return members.map(mapBoardMember);
    }),

  addMember: publicProcedure
    .input(
      z.object({
        id: z.string().min(1),
        userId: z.string().trim().min(1).optional(),
        name: z.string().trim().min(1).optional(),
        role: z.enum(["admin", "member"]).default("member"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!input.userId && !input.name) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Missing user name",
        });
      }

      const board = await ctx.prisma.board.findUnique({
        where: { id: input.id },
        select: { id: true },
      });

      if (!board) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Board not found",
        });
      }

      const name = input.name ?? "";
      const nameTerms = name.split(/\s+/).filter(Boolean);

      const matchingUsers = input.userId
        ? await ctx.prisma.user.findMany({
            where: { id: input.userId },
            take: 3,
          })
        : await ctx.prisma.user.findMany({
            where: {
              OR: [
                {
                  name: {
                    contains: name,
                    mode: "insensitive",
                  },
                },
                ...nameTerms.map((term) => ({
                  name: {
                    contains: term,
                    mode: "insensitive" as const,
                  },
                })),
              ],
            },
            take: 3,
          });

      if (matchingUsers.length > 1) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Multiple users found. Please enter a more specific name.",
        });
      }

      const user = matchingUsers[0];

      if (!user) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        });
      }

      const member = await ctx.prisma.boardMember.upsert({
        where: {
          boardId_userId: {
            boardId: input.id,
            userId: user.id,
          },
        },
        update: {},
        create: {
          boardId: input.id,
          userId: user.id,
          role: input.role,
        },
        include: { user: true },
      });

      return mapBoardMember(member);
    }),

  removeMember: publicProcedure
    .input(
      z.object({
        id: z.string().min(1),
        userId: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const deletedMember = await ctx.prisma.boardMember.delete({
        where: {
          boardId_userId: {
            boardId: input.id,
            userId: input.userId,
          },
        },
        include: { user: true },
      });

      return {
        success: true,
        member: mapBoardMember(deletedMember),
      };
    }),

  getInbox: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      let inbox = await ctx.prisma.list.findFirst({
        where: { boardId: input.id, title: "Inbox" },
      });

      if (!inbox) {
        const maxPosition = await ctx.prisma.list.findFirst({
          where: { boardId: input.id },
          orderBy: { position: "desc" },
          select: { position: true },
        });

        inbox = await ctx.prisma.list.create({
          data: {
            boardId: input.id,
            title: "Inbox",
            position: (maxPosition?.position ?? 0) + 1,
          },
        });
      }

      const cards = await ctx.prisma.card.findMany({
        where: { listId: inbox.id, isArchived: false },
        orderBy: { position: "asc" },
        include: { label: true, assignee: true },
      });

      return {
        id: inbox.id,
        title: inbox.title,
        cards: cards.map(mapCard),
      };
    }),
});
