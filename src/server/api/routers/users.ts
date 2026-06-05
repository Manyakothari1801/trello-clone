import { z } from "zod";
import { TRPCError } from "@trpc/server";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";

export const usersRouter = createTRPCRouter({
  getProfile: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findUnique({
      where: { id: ctx.userId },
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        bio: true,
        imageUrl: true,
      },
    });
  }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        username: z
          .string()
          .trim()
          .min(3, "Username must be at least 3 characters.")
          .max(32, "Username must be 32 characters or fewer."),
        bio: z.string().max(500, "Bio must be 500 characters or fewer."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existingUsername = await ctx.prisma.user.findFirst({
        where: {
          username: input.username,
          id: { not: ctx.userId },
        },
        select: { id: true },
      });

      if (existingUsername) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Username is already taken.",
        });
      }

      return ctx.prisma.user.update({
        where: { id: ctx.userId },
        data: {
          username: input.username,
          bio: input.bio.trim() || null,
        },
        select: {
          id: true,
          email: true,
          name: true,
          username: true,
          bio: true,
          imageUrl: true,
        },
      });
    }),

  searchByName: publicProcedure
    .input(z.object({ name: z.string() }))
    .query(async ({ ctx, input }) => {
      const name = input.name.trim();

      if (!name) {
        return [];
      }

      return ctx.prisma.user.findMany({
        where: {
          name: {
            contains: name,
            mode: "insensitive",
          },
        },
        orderBy: { name: "asc" },
        take: 8,
        select: {
          id: true,
          email: true,
          name: true,
          imageUrl: true,
        },
      });
    }),
});
