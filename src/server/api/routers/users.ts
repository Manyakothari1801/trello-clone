import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

export const usersRouter = createTRPCRouter({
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
