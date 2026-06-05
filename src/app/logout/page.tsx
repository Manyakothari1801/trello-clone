"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const atlassianAccountUrl =
  "https://support.atlassian.com/atlassian-account/docs/what-is-an-atlassian-account/";
const privacyPolicyUrl = "https://www.atlassian.com/legal/privacy-policy";
const userNoticeUrl = "https://www.atlassian.com/legal/user-notice";

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export default function LogoutPage() {
  const router = useRouter();
  const { signOut } = useClerk();
  const { user } = useUser();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const displayName = user?.fullName || user?.username || "Trello member";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const initials = getInitials(displayName) || "TM";

  const handleLogout = async () => {
    setIsSigningOut(true);

    await signOut({
      redirectUrl: "/sign-in",
    });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F2F4] px-4 py-6 text-[#172B4D]">
      <section className="w-full max-w-[560px] rounded-lg bg-white px-8 py-8 text-center shadow-[0_1px_6px_rgba(9,30,66,0.25)]">
        <div className="mb-7 flex items-center justify-center gap-3">
          <div className="flex h-[46px] w-[46px] items-center justify-center rounded-lg bg-[#0C66E4]">
            <span className="h-6 w-2.5 rounded-sm bg-white" />
            <span className="ml-1.5 h-6 w-2.5 rounded-sm bg-white" />
          </div>
          <span className="text-[40px] font-normal tracking-tight text-[#172B4D]">
            Trello
          </span>
        </div>

        <h1 className="mb-6 text-[22px] font-semibold">
          Log out of your Atlassian account
        </h1>

        <div className="mb-7 flex items-center justify-center gap-6 text-left">
          {user?.imageUrl ? (
            <img
              src={user.imageUrl}
              alt={displayName}
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#0C66E4] text-2xl font-bold text-white">
              {initials}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-[22px] font-semibold leading-tight text-[#091E42]">
              {displayName}
            </p>
            <p className="mt-1 break-words text-base leading-snug text-[#091E42]">
              {email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isSigningOut}
          className="mb-7 h-12 w-full rounded bg-[#0C66E4] text-base font-bold text-white transition hover:bg-[#0052CC] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSigningOut ? "Logging out..." : "Log out"}
        </button>

        <Link
          href="/sign-in"
          className="mb-6 inline-block text-base text-[#0052CC] hover:underline"
        >
          Log in to another account
        </Link>

        <div className="mb-6 h-px bg-[#C1C7D0]" />

        <div className="mb-2 text-[30px] font-bold tracking-wide text-[#6B778C]">
          ATLASSIAN
        </div>

        <p className="mb-4 text-sm text-[#091E42]">
          <a
            href={atlassianAccountUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0052CC] underline"
          >
            One account
          </a>{" "}
          for Trello, Jira, Confluence and more.
        </p>

        <p className="text-sm text-[#091E42]">
          <a
            href={privacyPolicyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0052CC] underline"
          >
            Privacy Policy
          </a>
          <span className="mx-3">•</span>
          <a
            href={userNoticeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0052CC] underline"
          >
            User Notice
          </a>
        </p>
      </section>
    </main>
  );
}
