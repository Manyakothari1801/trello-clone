import { z } from "zod";

import { boardMemberProcedure, createTRPCRouter } from "~/server/api/trpc";

const mapList = (list: {
  id: string;
  boardId: string;
  title: string;
  position: number;
}) => ({
  id: list.id,
  boardId: list.boardId,
  title: list.title,
  position: list.position,
});

export const listsRouter = createTRPCRouter({
  create: boardMemberProcedure
    .input(
      z.object({
        title: z.string().trim().min(1),
        boardId: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const maxPosition = await ctx.prisma.list.findFirst({
        where: { boardId: input.boardId },
        orderBy: { position: "desc" },
        select: { position: true },
      });

      const list = await ctx.prisma.list.create({
        data: {
          title: input.title,
          boardId: input.boardId,
          position: (maxPosition?.position ?? 0) + 1,
        },
      });

      return mapList(list);
    }),
});
