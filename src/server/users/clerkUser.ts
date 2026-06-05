import type { Prisma } from "@prisma/client";

import { prisma } from "~/server/db/prisma";

type PrismaTransaction = Prisma.TransactionClient;

export type ClerkUserIdentity = {
  id: string;
  email: string;
  name: string | null;
  imageUrl: string | null;
};

const userUpdateData = (user: ClerkUserIdentity) => ({
  email: user.email,
  name: user.name,
  imageUrl: user.imageUrl,
  isDeleted: false,
  deletedAt: null,
});

const mergeUserReferences = async (
  tx: PrismaTransaction,
  fromUserId: string,
  toUserId: string
) => {
  const boardMemberships = await tx.boardMember.findMany({
    where: { userId: fromUserId },
  });

  for (const membership of boardMemberships) {
    await tx.boardMember.upsert({
      where: {
        boardId_userId: {
          boardId: membership.boardId,
          userId: toUserId,
        },
      },
      update: { role: membership.role },
      create: {
        boardId: membership.boardId,
        userId: toUserId,
        role: membership.role,
      },
    });
  }

  await tx.boardMember.deleteMany({ where: { userId: fromUserId } });

  const workspaceMemberships = await tx.workspaceMember.findMany({
    where: { userId: fromUserId },
  });

  for (const membership of workspaceMemberships) {
    await tx.workspaceMember.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: membership.workspaceId,
          userId: toUserId,
        },
      },
      update: { role: membership.role },
      create: {
        workspaceId: membership.workspaceId,
        userId: toUserId,
        role: membership.role,
      },
    });
  }

  await tx.workspaceMember.deleteMany({ where: { userId: fromUserId } });

  const integrations = await tx.integration.findMany({
    where: { userId: fromUserId },
  });

  for (const integration of integrations) {
    await tx.integration.upsert({
      where: {
        userId_provider: {
          userId: toUserId,
          provider: integration.provider,
        },
      },
      update: { isConnected: integration.isConnected },
      create: {
        userId: toUserId,
        provider: integration.provider,
        isConnected: integration.isConnected,
      },
    });
  }

  await tx.integration.deleteMany({ where: { userId: fromUserId } });

  await tx.board.updateMany({
    where: { ownerId: fromUserId },
    data: { ownerId: toUserId },
  });
  await tx.workspace.updateMany({
    where: { ownerId: fromUserId },
    data: { ownerId: toUserId },
  });
  await tx.card.updateMany({
    where: { assigneeId: fromUserId },
    data: { assigneeId: toUserId },
  });
  await tx.comment.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });
  await tx.notification.updateMany({
    where: { userId: fromUserId },
    data: { userId: toUserId },
  });

  await tx.user.delete({ where: { id: fromUserId } });
};

export const ensurePrismaUserForClerk = async (user: ClerkUserIdentity) => {
  return prisma.$transaction(async (tx) => {
    const existingById = await tx.user.findUnique({
      where: { id: user.id },
    });

    const existingByEmail = await tx.user.findUnique({
      where: { email: user.email },
    });

    if (existingById) {
      if (existingByEmail && existingByEmail.id !== user.id) {
        await mergeUserReferences(tx, existingByEmail.id, user.id);
      }

      return tx.user.update({
        where: { id: user.id },
        data: userUpdateData(user),
      });
    }

    if (existingByEmail) {
      return tx.user.update({
        where: { id: existingByEmail.id },
        data: {
          id: user.id,
          ...userUpdateData(user),
        },
      });
    }

    return tx.user.create({
      data: {
        id: user.id,
        ...userUpdateData(user),
      },
    });
  });
};
