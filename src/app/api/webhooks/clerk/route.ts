import type { UserDeletedJSON, UserJSON, WebhookEvent } from "@clerk/backend";
import { NextResponse } from "next/server";
import { Webhook } from "svix";

import { prisma } from "~/server/db/prisma";
import { ensurePrismaUserForClerk } from "~/server/users/clerkUser";

const getPrimaryEmail = (user: UserJSON) => {
  const primaryEmail =
    user.email_addresses.find(
      (email) => email.id === user.primary_email_address_id
    ) ?? user.email_addresses[0];

  return primaryEmail?.email_address ?? `${user.id}@clerk.local`;
};

const getFullName = (user: UserJSON) => {
  const fullName = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return fullName || user.username || null;
};

const syncUser = async (user: UserJSON) => {
  return ensurePrismaUserForClerk({
    id: user.id,
    email: getPrimaryEmail(user),
    name: getFullName(user),
    imageUrl: user.image_url,
  });
};

const deactivateUser = async (user: UserDeletedJSON) => {
  if (!user.id) {
    throw new Error("Missing Clerk user id in user.deleted event.");
  }

  return prisma.user.updateMany({
    where: { id: user.id },
    data: {
      email: `deleted:${user.id}@clerk.local`,
      name: "Deleted User",
      imageUrl: null,
      isDeleted: true,
      deletedAt: new Date(),
    },
  });
};

export async function POST(request: Request) {
  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return NextResponse.json(
      { error: "CLERK_WEBHOOK_SECRET is not configured." },
      { status: 500 }
    );
  }

  const svixId = request.headers.get("svix-id");
  const svixTimestamp = request.headers.get("svix-timestamp");
  const svixSignature = request.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: "Missing Svix signature headers." },
      { status: 400 }
    );
  }

  const payload = await request.text();
  const webhook = new Webhook(webhookSecret);

  let event: WebhookEvent;

  try {
    event = webhook.verify(payload, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as WebhookEvent;
  } catch (error) {
    console.error("[clerk-webhook] signature verification failed:", error);

    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  switch (event.type) {
    case "user.created":
    case "user.updated": {
      await syncUser(event.data);
      break;
    }

    case "user.deleted": {
      await deactivateUser(event.data);
      break;
    }

    default:
      return NextResponse.json({ received: true, ignored: event.type });
  }

  return NextResponse.json({ received: true });
}
