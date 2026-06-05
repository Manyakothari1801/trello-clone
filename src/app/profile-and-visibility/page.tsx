import { currentUser } from "@clerk/nextjs/server";

import { ProfileAndVisibilityClient } from "./profile-and-visibility-client";
import { ensurePrismaUserForClerk } from "~/server/users/clerkUser";

const getDisplayName = (user: Awaited<ReturnType<typeof currentUser>>) => {
  if (!user) return null;

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ");
  return fullName || user.username || null;
};

export default async function ProfileAndVisibilityPage() {
  const user = await currentUser();

  if (user?.id) {
    await ensurePrismaUserForClerk({
      id: user.id,
      email: user.primaryEmailAddress?.emailAddress ?? `${user.id}@clerk.local`,
      name: getDisplayName(user),
      imageUrl: user.imageUrl ?? null,
    });
  }

  return <ProfileAndVisibilityClient />;
}
