"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { api } from "~/trpc/react";

const navItems = [
  { label: "Profile and Visibility", href: "/profile-and-visibility", icon: "O" },
  { label: "Activity", href: "/activity", icon: "R" },
  { label: "Cards", href: "/cards", icon: "C" },
  { label: "Settings", href: "/settings", icon: "*" },
];

const workspaceItems = [
  { label: "Boards", icon: "B", href: "/workspace/boards" },
  { label: "Members", icon: "M", href: "/workspace/members" },
  { label: "Settings", icon: "*", href: "/settings" },
  { label: "Upgrade workspace", icon: "U", href: "/settings" },
];

const atlassianProfileUrl =
  "https://id.atlassian.com/manage-profile/profile-and-visibility";
const termsUrl = "https://www.atlassian.com/legal/cloud-terms-of-service";
const privacyUrl = "https://www.atlassian.com/legal/privacy-policy";

const usernameFromEmail = (email?: string | null) =>
  email?.split("@")[0]?.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) ?? "";

const usernameFromName = (name?: string | null) =>
  name?.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32) ?? "";

function ProfileBanner() {
  return (
    <div className="relative h-[162px] w-full overflow-hidden bg-[#F3ECFA]">
      <div className="absolute left-1/2 top-[28px] h-[145px] w-[270px] -translate-x-1/2 rounded-t-[120px] bg-[#E0CBF4]" />
      <div className="absolute left-[31%] top-[65px] flex h-11 w-11 items-center justify-center rounded bg-[#0C66E4] text-2xl text-[#07326F]">
        <span className="h-5 w-5 rounded border-4 border-current" />
      </div>
      <div className="absolute left-[42%] top-[35px] flex h-11 w-11 items-center justify-center rounded bg-[#FF78C6] text-2xl text-[#9D206D]">
        <span className="h-6 w-6 rounded-full border-4 border-current" />
      </div>
      <div className="absolute right-[29%] top-[34px] flex h-11 w-11 items-center justify-center rounded bg-[#C97CFF] text-2xl text-[#7D3CB1]">
        <span className="h-5 w-5 rounded border-4 border-current" />
      </div>
      <div className="absolute right-[22%] top-[72px] flex h-11 w-11 items-center justify-center rounded bg-[#5AAC44] text-2xl text-[#2D6E24]">
        <span className="h-6 w-6 rounded-full border-4 border-current" />
      </div>
      <div className="absolute left-1/2 top-[28px] h-[175px] w-[130px] -translate-x-1/2 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[145px] w-[96px] -translate-x-1/2 rounded-t-full bg-[#607D8B]" />
        <div className="absolute left-[8px] top-[12px] h-[78px] w-[38px] rotate-[-12deg] rounded-t-full bg-[#DCE8EC]" />
        <div className="absolute right-[8px] top-[12px] h-[78px] w-[38px] rotate-[12deg] rounded-t-full bg-[#DCE8EC]" />
        <div className="absolute left-1/2 top-[78px] h-[86px] w-[118px] -translate-x-1/2 rounded-t-[60px] bg-[#F8FAFC]" />
        <div className="absolute left-[20px] top-[74px] h-[44px] w-[32px] rotate-[18deg] rounded-full bg-white" />
        <div className="absolute right-[20px] top-[74px] h-[44px] w-[32px] rotate-[-18deg] rounded-full bg-white" />
        <div className="absolute left-1/2 top-[116px] h-4 w-8 -translate-x-1/2 rounded-full bg-[#1D2125]" />
      </div>
    </div>
  );
}

function PublicHelperText() {
  return (
    <p className="mt-3 flex gap-2 text-[15px] font-semibold leading-6 text-[#AEB0B6]">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#AEB0B6] text-xs">
        G
      </span>
      <span>
        <strong className="text-[#C7C9CE]">Always public.</strong> Visible to
        anyone on the internet, including those that find you through search
        engines like Google.
      </span>
    </p>
  );
}

export function ProfileAndVisibilityClient() {
  const { user } = useUser();
  const pathname = usePathname();
  const trpcUtils = api.useUtils();
  const profileQuery = api.users.getProfile.useQuery();
  const updateProfileMutation = api.users.updateProfile.useMutation();

  const clerkEmail = user?.primaryEmailAddress?.emailAddress ?? "";
  const clerkUsername =
    user?.username ||
    usernameFromName(user?.fullName) ||
    usernameFromEmail(clerkEmail);

  const [username, setUsername] = useState(clerkUsername);
  const [bio, setBio] = useState("");
  const [message, setMessage] = useState("");

  const persistedProfile = profileQuery.data;

  useEffect(() => {
    console.debug("[profile-navigation] component rendered", {
      pathname,
      userId: user?.id ?? null,
    });
  }, [pathname, user?.id]);

  useEffect(() => {
    if (!persistedProfile && !profileQuery.isSuccess) return;

    setUsername(
      persistedProfile?.username ||
        user?.username ||
        usernameFromName(user?.fullName) ||
        usernameFromEmail(clerkEmail)
    );
    setBio(persistedProfile?.bio ?? "");
  }, [
    clerkEmail,
    persistedProfile,
    profileQuery.isSuccess,
    user?.fullName,
    user?.username,
  ]);

  const usernameError = useMemo(() => {
    const trimmed = username.trim();

    if (trimmed.length < 3) return "Username must be at least 3 characters.";
    if (trimmed.length > 32) return "Username must be 32 characters or fewer.";
    return "";
  }, [username]);

  const bioError = bio.length > 500 ? "Bio must be 500 characters or fewer." : "";
  const canSave =
    !usernameError && !bioError && !updateProfileMutation.isPending;

  const saveProfile = async () => {
    if (!canSave) return;

    setMessage("");

    try {
      await updateProfileMutation.mutateAsync({
        username: username.trim(),
        bio,
      });
      await trpcUtils.users.getProfile.invalidate();
      setMessage("Profile saved.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Failed to save profile."
      );
    }
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#1D1F24] text-[#D5D6DA]">
      <div className="flex min-h-screen">
        <aside className="relative w-[390px] shrink-0 bg-[#161A1D] px-9 py-10">
          <Link
            href="/"
            className="absolute right-[-18px] top-[68px] flex h-9 w-9 items-center justify-center rounded-full bg-[#2C333A] text-xl text-[#AEB0B6] shadow-lg hover:text-white"
            aria-label="Back to board"
          >
            {"<"}
          </Link>

          <h2 className="mb-5 text-lg font-bold text-[#D5D6DA]">
            Personal Settings
          </h2>

          <nav className="space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => {
                  if (item.href === "/profile-and-visibility") {
                    console.debug(
                      "[profile-navigation] profile sidebar link clicked"
                    );
                    console.debug("[profile-navigation] active route state", {
                      currentPathname: pathname,
                      targetPathname: item.href,
                    });
                  }
                }}
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-xl font-semibold ${
                  pathname === item.href
                    ? "border border-[#579DFF] bg-[#173B6D] text-[#DDEBFF]"
                    : "text-[#D5D6DA] hover:bg-[#22272B]"
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center text-base">
                  {item.icon}
                </span>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="my-9 h-px bg-[#2F3338]" />

          <h2 className="mb-4 text-xl font-bold">Workspace</h2>
          <div className="mb-6 rounded-lg border border-[#33373D] px-3 py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 items-center justify-center rounded bg-[#4BC27B] font-bold text-[#092957]">
                T
              </span>
              <span className="text-xl font-semibold">Trello Workspace</span>
              <span className="ml-auto text-[#AEB0B6]">v</span>
            </div>
          </div>

          <nav className="space-y-4">
            {workspaceItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex w-full items-center gap-4 rounded-lg px-3 py-2 text-left text-xl font-semibold hover:bg-[#22272B]"
              >
                <span className="flex h-6 w-6 items-center justify-center text-sm">
                  {item.icon}
                </span>
                {item.label}
              </Link>
            ))}
          </nav>

          <span className="absolute bottom-5 left-9 rounded border border-[#AEB0B6] px-1.5 py-0.5 text-xs font-bold">
            FREE
          </span>
        </aside>

        <section className="flex-1 overflow-auto px-[96px] py-[96px]">
          <div className="mx-auto w-full max-w-[720px]">
            <h1 className="text-[34px] font-bold tracking-tight text-[#D5D6DA]">
              Profile and Visibility
            </h1>

            <div className="mt-12">
              <ProfileBanner />
            </div>

            <section className="mt-14">
              <h2 className="text-[34px] font-bold tracking-tight">
                Manage your personal information
              </h2>
              <div className="mt-4 bg-[#2B2D31] px-6 py-5 text-[21px] leading-8 text-[#AEB0B6]">
                <p>
                  This is an Atlassian account. Edit your personal information
                  and visibility settings through your{" "}
                  <a
                    href={atlassianProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#579DFF] underline"
                  >
                    Atlassian profile
                  </a>
                  .
                </p>
                <p className="mt-5">
                  To learn more, view our{" "}
                  <a
                    href={termsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#579DFF] underline"
                  >
                    Terms of Service
                  </a>{" "}
                  or{" "}
                  <a
                    href={privacyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#579DFF] underline"
                  >
                    Privacy Policy
                  </a>
                  .
                </p>
              </div>
            </section>

            <section className="mt-16">
              <h2 className="text-[30px] font-bold">About</h2>
              <p className="mt-4 text-[21px] text-[#C7C9CE]">
                Required fields are marked with an asterisk{" "}
                <span className="text-[#FF8F73]">*</span>
              </p>

              <div className="mt-9">
                <label
                  htmlFor="profile-username"
                  className="block text-[21px] font-bold"
                >
                  Username <span className="text-[#FF8F73]">*</span>
                </label>
                <input
                  id="profile-username"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    setMessage("");
                  }}
                  maxLength={32}
                  className="mt-3 h-12 w-full rounded-lg border border-[#7E8794] bg-transparent px-4 text-xl text-[#D5D6DA] outline-none focus:border-[#85B8FF] focus:ring-1 focus:ring-[#85B8FF]"
                />
                {usernameError && (
                  <p className="mt-2 text-sm font-semibold text-[#FF8F73]">
                    {usernameError}
                  </p>
                )}
                <PublicHelperText />
              </div>

              <div className="mt-10">
                <label
                  htmlFor="profile-bio"
                  className="block text-[21px] font-bold"
                >
                  Bio
                </label>
                <textarea
                  id="profile-bio"
                  value={bio}
                  onChange={(event) => {
                    setBio(event.target.value);
                    setMessage("");
                  }}
                  maxLength={500}
                  className="mt-3 h-[120px] w-full resize-y rounded-lg border border-[#7E8794] bg-transparent px-4 py-3 text-xl text-[#D5D6DA] outline-none focus:border-[#85B8FF] focus:ring-1 focus:ring-[#85B8FF]"
                />
                <div className="mt-2 flex items-center justify-between gap-4">
                  {bioError ? (
                    <p className="text-sm font-semibold text-[#FF8F73]">
                      {bioError}
                    </p>
                  ) : (
                    <span />
                  )}
                  <span className="text-sm text-[#AEB0B6]">
                    {bio.length}/500
                  </span>
                </div>
                <PublicHelperText />
              </div>

              <div className="mt-20 flex items-center justify-end gap-4">
                {message && (
                  <p
                    className={`text-base font-semibold ${
                      message === "Profile saved."
                        ? "text-[#9BD54A]"
                        : "text-[#FF8F73]"
                    }`}
                  >
                    {message}
                  </p>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await saveProfile();
                  }}
                  disabled={!canSave}
                  className="rounded-lg bg-[#579DFF] px-6 py-3 text-xl font-semibold text-[#092957] hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:bg-[#3B444D] disabled:text-[#AEB0B6]"
                >
                  {updateProfileMutation.isPending ? "Saving..." : "Save"}
                </button>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
