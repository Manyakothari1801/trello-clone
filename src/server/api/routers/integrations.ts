import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";

const providerSchema = z.enum(["gmail", "google", "slack", "microsoft"]);

const providers = providerSchema.options;

const mapIntegration = (integration: {
  id: string | null;
  userId: string;
  provider: (typeof providers)[number];
  isConnected: boolean;
  createdAt: Date | null;
}) => ({
  id: integration.id,
  userId: integration.userId,
  provider: integration.provider,
  isConnected: integration.isConnected,
  createdAt: integration.createdAt ? integration.createdAt.toISOString() : null,
});

export const integrationsRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ userId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const integrations = await ctx.prisma.integration.findMany({
        where: { userId: input.userId },
      });

      return providers.map((provider) => {
        const integration = integrations.find((item) => item.provider === provider);

        return mapIntegration(
          integration
            ? {
                id: integration.id,
                userId: integration.userId,
                provider,
                isConnected: integration.isConnected,
                createdAt: integration.createdAt,
              }
            : {
                id: null,
                userId: input.userId,
                provider,
                isConnected: false,
                createdAt: null,
              }
        );
      });
    }),

  connect: publicProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        provider: providerSchema,
      })
    )
    .mutation(async ({ ctx, input }) => {
      const integration = await ctx.prisma.integration.upsert({
        where: {
          userId_provider: {
            userId: input.userId,
            provider: input.provider,
          },
        },
        update: { isConnected: true },
        create: {
          userId: input.userId,
          provider: input.provider,
          isConnected: true,
        },
      });

      return mapIntegration(integration);
    }),

  disconnect: publicProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        provider: providerSchema,
      })
    )
    .mutation(async ({ ctx, input }) => {
      const integration = await ctx.prisma.integration.upsert({
        where: {
          userId_provider: {
            userId: input.userId,
            provider: input.provider,
          },
        },
        update: { isConnected: false },
        create: {
          userId: input.userId,
          provider: input.provider,
          isConnected: false,
        },
      });

      return mapIntegration(integration);
    }),
});
