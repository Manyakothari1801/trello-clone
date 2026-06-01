import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

const mapNotification = (notification: {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
}) => ({
  id: notification.id,
  userId: notification.userId,
  title: notification.title,
  message: notification.message,
  isRead: notification.isRead,
  createdAt: notification.createdAt.toISOString(),
});

export const notificationsRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ userId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const notifications = await ctx.prisma.notification.findMany({
        where: { userId: input.userId },
        orderBy: { createdAt: "desc" },
      });

      return notifications.map(mapNotification);
    }),

  create: publicProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        title: z.string().min(1),
        message: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const notification = await ctx.prisma.notification.create({
        data: {
          userId: input.userId,
          title: input.title.trim(),
          message: input.message.trim(),
        },
      });

      return mapNotification(notification);
    }),

  markRead: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const notification = await ctx.prisma.notification.update({
        where: { id: input.id },
        data: { isRead: true },
      });

      return mapNotification(notification);
    }),

  markAllRead: publicProcedure
    .input(z.object({ userId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.prisma.notification.updateMany({
        where: { userId: input.userId, isRead: false },
        data: { isRead: true },
      });

      return { count: result.count };
    }),

  delete: publicProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.prisma.notification.delete({
        where: { id: input.id },
      });

      return { success: true };
    }),
});
