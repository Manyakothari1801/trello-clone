import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { boardsRouter } from "~/server/api/routers/boards";
import { cardsRouter } from "~/server/api/routers/cards";
import { commentsRouter } from "~/server/api/routers/comments";
import { labelsRouter } from "~/server/api/routers/labels";
import { listsRouter } from "~/server/api/routers/lists";
import { usersRouter } from "~/server/api/routers/users";
import { notificationsRouter } from "~/server/api/routers/notifications";
import { integrationsRouter } from "~/server/api/routers/integrations";
import { workspacesRouter } from "~/server/api/routers/workspaces";

export const appRouter = createTRPCRouter({
  boards: boardsRouter,
  cards: cardsRouter,
  comments: commentsRouter,
  labels: labelsRouter,
  lists: listsRouter,
  users: usersRouter,
  notifications: notificationsRouter,
  integrations: integrationsRouter,
  workspaces: workspacesRouter,
  hello: createTRPCRouter({
    greeting: publicProcedure.query(() => {
      return {
        text: "Hello from tRPC",
      };
    }),
  }),
});

export type AppRouter = typeof appRouter;
