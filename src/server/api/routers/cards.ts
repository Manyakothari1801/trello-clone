import { TRPCError } from "@trpc/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  requireBoardMember,
} from "~/server/api/trpc";

const mapCard = (card: {
  id: string;
  listId: string;
  assigneeId: string | null;
  labelId: string | null;
  title: string;
  description: string | null;
  position: number;
  dueDate: Date | null;
  coverColor: string | null;
  isArchived: boolean;
  createdAt: Date;
  label?: {
    id: string;
    color: string;
  } | null;
  assignee?: {
    id: string;
    email: string;
    name: string | null;
    imageUrl: string | null;
  } | null;
  comments?: Array<{
    id: string;
    cardId: string;
    userId: string;
    body: string;
    createdAt: Date;
  }>;
}) => ({
  id: card.id,
  title: card.title,
  description: card.description ?? undefined,
  dueDate: card.dueDate ? card.dueDate.toISOString() : undefined,
  coverColor: card.coverColor ?? undefined,
  labelId: card.labelId ?? undefined,
  label: card.label?.color ?? undefined,
  assigneeId: card.assigneeId ?? undefined,
  assignee: card.assignee
    ? {
        id: card.assignee.id,
        email: card.assignee.email,
        name: card.assignee.name,
        imageUrl: card.assignee.imageUrl,
      }
    : undefined,
  isArchived: card.isArchived,
  listId: card.listId,
  position: card.position,
  createdAt: card.createdAt.toISOString(),
  comments:
    card.comments?.map((comment) => ({
      id: comment.id,
      cardId: comment.cardId,
      userId: comment.userId,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
    })) ?? [],
});

export const cardsRouter = createTRPCRouter({
  getById: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const card = await ctx.prisma.card.findUnique({
        where: { id: input.id },
        include: {
          list: { select: { boardId: true } },
          label: true,
          assignee: true,
          comments: { orderBy: { createdAt: "asc" } },
        },
      });

      if (!card) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Card not found",
        });
      }

      await requireBoardMember(ctx, card.list.boardId);

      return mapCard(card);
    }),

  create: protectedProcedure
    .input(
      z.object({
        title: z.string().trim().min(1),
        listId: z.string().trim().min(1),
        dueDate: z.string().optional(),
        description: z.string().optional(),
        coverColor: z.string().optional(),
        labelId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const list = await ctx.prisma.list.findUnique({
        where: { id: input.listId },
        select: { boardId: true },
      });

      if (!list) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "List not found",
        });
      }

      await requireBoardMember(ctx, list.boardId);

      const maxPosition = await ctx.prisma.card.findFirst({
        where: { listId: input.listId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const card = await ctx.prisma.card.create({
        data: {
          title: input.title,
          listId: input.listId,
          position: (maxPosition?.position ?? 0) + 1,
          dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
          description: input.description || undefined,
          coverColor: input.coverColor || undefined,
          labelId: input.labelId || undefined,
        },
      });

      return mapCard(card);
    }),

  update: protectedProcedure
    .input(
      z
        .object({
          id: z.string().min(1),
          title: z.string().optional(),
          description: z.string().nullable().optional(),
          dueDate: z.string().nullable().optional(),
          coverColor: z.string().nullable().optional(),
          labelId: z.string().nullable().optional(),
          assigneeId: z.string().nullable().optional(),
          isArchived: z.boolean().optional(),
        })
        .refine(
          ({ id: _id, ...updates }) =>
            Object.values(updates).some((value) => value !== undefined),
          { message: "Nothing to update" }
        )
    )
    .mutation(async ({ ctx, input }) => {
      const existingCard = await ctx.prisma.card.findUnique({
        where: { id: input.id },
        select: {
          list: { select: { boardId: true } },
        },
      });

      if (!existingCard) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Card not found",
        });
      }

      await requireBoardMember(ctx, existingCard.list.boardId);

      const data: Prisma.CardUncheckedUpdateInput = {};

      if (input.title !== undefined) data.title = input.title;
      if (input.description !== undefined) data.description = input.description;
      if (input.dueDate !== undefined) {
        data.dueDate = input.dueDate ? new Date(input.dueDate) : null;
      }
      if (input.coverColor !== undefined) data.coverColor = input.coverColor || null;
      if (input.labelId !== undefined) data.labelId = input.labelId || null;
      if (input.assigneeId !== undefined) data.assigneeId = input.assigneeId || null;
      if (input.isArchived !== undefined) data.isArchived = input.isArchived;

      const card = await ctx.prisma.card.update({
        where: { id: input.id },
        data,
        include: {
          label: true,
          assignee: true,
          comments: { orderBy: { createdAt: "asc" } },
        },
      });

      return mapCard(card);
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const existingCard = await ctx.prisma.card.findUnique({
        where: { id: input.id },
        select: {
          list: { select: { boardId: true } },
        },
      });

      if (!existingCard) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Card not found",
        });
      }

      await requireBoardMember(ctx, existingCard.list.boardId);

      const card = await ctx.prisma.card.delete({
        where: { id: input.id },
      });

      return {
        success: true,
        card: mapCard(card),
      };
    }),

  reorder: protectedProcedure
    .input(
      z.object({
        cards: z.array(
          z.object({
            id: z.string().min(1),
            listId: z.string().min(1),
            position: z.number(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const cardIds = input.cards.map((card) => card.id);
      const listIds = input.cards.map((card) => card.listId);

      const [existingCards, targetLists] = await Promise.all([
        ctx.prisma.card.findMany({
          where: { id: { in: cardIds } },
          select: {
            id: true,
            list: { select: { boardId: true } },
          },
        }),
        ctx.prisma.list.findMany({
          where: { id: { in: listIds } },
          select: { id: true, boardId: true },
        }),
      ]);

      if (
        existingCards.length !== new Set(cardIds).size ||
        targetLists.length !== new Set(listIds).size
      ) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Card or list not found",
        });
      }

      const boardIds = new Set([
        ...existingCards.map((card) => card.list.boardId),
        ...targetLists.map((list) => list.boardId),
      ]);

      for (const boardId of boardIds) {
        await requireBoardMember(ctx, boardId);
      }

      await ctx.prisma.$transaction(
        input.cards.map((card) =>
          ctx.prisma.card.update({
            where: { id: card.id },
            data: {
              listId: card.listId,
              position: card.position,
            },
          })
        )
      );

      return { success: true };
    }),
});
