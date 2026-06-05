import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  requireBoardMember,
} from "~/server/api/trpc";

const mapComment = (comment: {
  id: string;
  body: string;
  cardId: string;
  userId: string;
  createdAt: Date;
  user: {
    id: string;
    email: string;
    name: string | null;
  };
}) => ({
  id: comment.id,
  body: comment.body,
  cardId: comment.cardId,
  userId: comment.userId,
  user: {
    id: comment.user.id,
    email: comment.user.email,
    name: comment.user.name,
  },
  createdAt: comment.createdAt.toISOString(),
});

export const commentsRouter = createTRPCRouter({
  byCard: protectedProcedure
    .input(z.object({ cardId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const card = await ctx.prisma.card.findUnique({
        where: { id: input.cardId },
        select: {
          list: { select: { boardId: true } },
        },
      });

      if (!card) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Card not found",
        });
      }

      await requireBoardMember(ctx, card.list.boardId);

      const comments = await ctx.prisma.comment.findMany({
        where: { cardId: input.cardId },
        orderBy: { createdAt: "asc" },
        include: { user: true },
      });

      return comments.map(mapComment);
    }),

  create: protectedProcedure
    .input(
      z.object({
        cardId: z.string().min(1),
        userId: z.string().min(1),
        commentBody: z.string().trim().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const card = await ctx.prisma.card.findUnique({
        where: { id: input.cardId },
        select: {
          list: { select: { boardId: true } },
        },
      });

      if (!card) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Card not found",
        });
      }

      await requireBoardMember(ctx, card.list.boardId);

      const comment = await ctx.prisma.comment.create({
        data: {
          cardId: input.cardId,
          userId: input.userId,
          body: input.commentBody,
        },
        include: { user: true },
      });

      return mapComment(comment);
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().min(1),
        commentBody: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existingComment = await ctx.prisma.comment.findUnique({
        where: { id: input.id },
        select: {
          card: {
            select: {
              list: { select: { boardId: true } },
            },
          },
        },
      });

      if (!existingComment) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Comment not found",
        });
      }

      await requireBoardMember(ctx, existingComment.card.list.boardId);

      const updatedComment = await ctx.prisma.comment.update({
        where: { id: input.id },
        data: { body: input.commentBody },
        include: { user: true },
      });

      return mapComment(updatedComment);
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const existingComment = await ctx.prisma.comment.findUnique({
        where: { id: input.id },
        select: {
          card: {
            select: {
              list: { select: { boardId: true } },
            },
          },
        },
      });

      if (!existingComment) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Comment not found",
        });
      }

      await requireBoardMember(ctx, existingComment.card.list.boardId);

      await ctx.prisma.comment.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),
});
