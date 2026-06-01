import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

const mapLabel = (label: {
  id: string;
  boardId: string;
  name: string | null;
  color: string;
}) => ({
  id: label.id,
  boardId: label.boardId,
  name: label.name,
  color: label.color,
});

export const labelsRouter = createTRPCRouter({
  byBoard: publicProcedure
    .input(z.object({ boardId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const labels = await ctx.prisma.label.findMany({
        where: { boardId: input.boardId },
        orderBy: { name: "asc" },
      });

      return labels.map(mapLabel);
    }),

  getById: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const label = await ctx.prisma.label.findUnique({
        where: { id: input.id },
      });

      if (!label) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Label not found",
        });
      }

      return mapLabel(label);
    }),

  create: publicProcedure
    .input(
      z.object({
        boardId: z.string().min(1),
        name: z.string().nullable().optional(),
        color: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const label = await ctx.prisma.label.create({
        data: {
          boardId: input.boardId,
          name: input.name || null,
          color: input.color,
        },
      });

      return mapLabel(label);
    }),

  update: publicProcedure
    .input(
      z
        .object({
          id: z.string().min(1),
          name: z.string().nullable().optional(),
          color: z.string().optional(),
        })
        .refine(
          ({ id: _id, ...updates }) =>
            Object.values(updates).some((value) => value !== undefined),
          { message: "Nothing to update" }
        )
    )
    .mutation(async ({ ctx, input }) => {
      const label = await ctx.prisma.label.update({
        where: { id: input.id },
        data: {
          name: input.name !== undefined ? input.name : undefined,
          color: input.color !== undefined ? input.color : undefined,
        },
      });

      return mapLabel(label);
    }),

  delete: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.prisma.label.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),
});
