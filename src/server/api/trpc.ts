import { auth } from "@clerk/nextjs/server";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z } from "zod";

import { prisma } from "~/server/db/prisma";

export const createTRPCContext = async () => {
  const { userId } = await auth();

  return {
    prisma,
    userId,
  };
};

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
});

export const createCallerFactory = t.createCallerFactory;
export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be signed in to access this resource.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      userId: ctx.userId,
    },
  });
});

export const requireBoardMember = async (
  ctx: Awaited<ReturnType<typeof createTRPCContext>>,
  boardId: string
) => {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be signed in to access this resource.",
    });
  }

  const membership = await ctx.prisma.boardMember.findUnique({
    where: {
      boardId_userId: {
        boardId,
        userId: ctx.userId,
      },
    },
    select: { boardId: true },
  });

  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You are not a member of this board.",
    });
  }

  return membership;
};

export const boardMemberProcedure = protectedProcedure
  .input(z.object({ boardId: z.string().min(1) }))
  .use(async ({ ctx, input, next }) => {
    await requireBoardMember(ctx, input.boardId);

    return next({
      ctx: {
        ...ctx,
        boardId: input.boardId,
      },
    });
  });
