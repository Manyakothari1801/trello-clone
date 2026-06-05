import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";

const mapWorkspace = (workspace: {
  id: string;
  ownerId: string;
  name: string;
  type: string;
  description: string | null;
  createdAt: Date;
  boards?: Array<{
    id: string;
    title: string;
    ownerId: string;
    isStarred: boolean;
    createdAt: Date;
  }>;
}) => ({
  id: workspace.id,
  ownerId: workspace.ownerId,
  name: workspace.name,
  type: workspace.type,
  description: workspace.description,
  createdAt: workspace.createdAt.toISOString(),
  boards:
    workspace.boards?.map((board) => ({
      id: board.id,
      title: board.title,
      ownerId: board.ownerId,
      isStarred: board.isStarred,
      createdAt: board.createdAt.toISOString(),
    })) ?? [],
});

const requireWorkspaceMember = async (
  ctx: { prisma: any; userId: string },
  workspaceId: string
) => {
  const membership = await ctx.prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId: ctx.userId,
      },
    },
    select: { workspaceId: true },
  });

  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You are not a member of this workspace.",
    });
  }
};

export const workspacesRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    const workspaces = await ctx.prisma.workspace.findMany({
      where: {
        members: {
          some: { userId: ctx.userId },
        },
      },
      orderBy: { createdAt: "desc" },
      include: {
        boards: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            ownerId: true,
            isStarred: true,
            createdAt: true,
          },
        },
      },
    });

    return workspaces.map(mapWorkspace);
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const workspace = await ctx.prisma.workspace.findFirst({
        where: {
          id: input.id,
          members: {
            some: { userId: ctx.userId },
          },
        },
        include: {
        boards: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            ownerId: true,
            isStarred: true,
            createdAt: true,
          },
        },
      },
    });

      if (!workspace) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Workspace not found",
        });
      }

      return mapWorkspace(workspace);
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1),
        type: z.string().trim().min(1),
        description: z.string().trim().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.prisma.user.upsert({
        where: { id: ctx.userId },
        update: {},
        create: {
          id: ctx.userId,
          email: `${ctx.userId}@clerk.local`,
        },
      });

      const workspace = await ctx.prisma.workspace.create({
        data: {
          name: input.name,
          type: input.type,
          description: input.description || null,
          ownerId: ctx.userId,
          members: {
            create: {
              userId: ctx.userId,
              role: "admin",
            },
          },
        },
        include: {
          boards: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              title: true,
              ownerId: true,
              isStarred: true,
              createdAt: true,
            },
          },
        },
      });

      return mapWorkspace(workspace);
    }),

  members: protectedProcedure
    .input(z.object({ workspaceId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      await requireWorkspaceMember(ctx, input.workspaceId);

      const members = await ctx.prisma.workspaceMember.findMany({
        where: { workspaceId: input.workspaceId },
        orderBy: { role: "asc" },
        include: { user: true },
      });

      return Promise.all(
        members.map(async (member) => {
          const boards = await ctx.prisma.board.findMany({
            where: {
              workspaceId: input.workspaceId,
              members: {
                some: { userId: member.userId },
              },
            },
            orderBy: { createdAt: "desc" },
            select: { id: true, title: true },
          });

          return {
            userId: member.userId,
            role: member.role,
            user: {
              id: member.user.id,
              email: member.user.email,
              name: member.user.name,
              imageUrl: member.user.imageUrl,
            },
            boards,
            lastActivity: member.user.createdAt.toISOString(),
          };
        })
      );
    }),

  updateMemberRole: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().min(1),
        userId: z.string().min(1),
        role: z.enum(["admin", "member"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await requireWorkspaceMember(ctx, input.workspaceId);

      const member = await ctx.prisma.workspaceMember.update({
        where: {
          workspaceId_userId: {
            workspaceId: input.workspaceId,
            userId: input.userId,
          },
        },
        data: { role: input.role },
        include: { user: true },
      });

      return {
        userId: member.userId,
        role: member.role,
        user: {
          id: member.user.id,
          email: member.user.email,
          name: member.user.name,
          imageUrl: member.user.imageUrl,
        },
      };
    }),

  removeMember: protectedProcedure
    .input(
      z.object({
        workspaceId: z.string().min(1),
        userId: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await requireWorkspaceMember(ctx, input.workspaceId);

      await ctx.prisma.workspaceMember.delete({
        where: {
          workspaceId_userId: {
            workspaceId: input.workspaceId,
            userId: input.userId,
          },
        },
      });

      return { success: true };
    }),
});
