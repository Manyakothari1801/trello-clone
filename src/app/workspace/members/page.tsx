"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { api } from "~/trpc/react";

type Role = "admin" | "member";
type TabId = "members" | "single" | "multi" | "requests";

const premiumUrl = "https://trello.com/premium";

const workspaceNav = [
  { label: "Boards", href: "/workspace/boards", icon: "B" },
  { label: "Members", href: "/workspace/members", icon: "M" },
  { label: "Settings", href: "/settings", icon: "*" },
  { label: "Upgrade workspace", href: premiumUrl, icon: "P" },
];

const personalNav = [
  { label: "Profile and Visibility", href: "/profile-and-visibility", icon: "O" },
  { label: "Activity", href: "/activity", icon: "R" },
  { label: "Cards", href: "/cards", icon: "C" },
  { label: "Settings", href: "/settings", icon: "*" },
];

const getInitials = (name?: string | null, email?: string | null) => {
  const source = name || email || "Member";
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
};

const getDisplayName = (name?: string | null, email?: string | null) =>
  name || email?.split("@")[0] || "Workspace member";

const getUsername = (name?: string | null, email?: string | null) => {
  if (email) return `@${email.split("@")[0]}`;
  return `@${(name || "member").toLowerCase().replace(/\s+/g, "")}`;
};

const formatLastActivity = (value: string) =>
  new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(new Date(value));

function WorkspaceSidebar({
  active,
  workspaceName,
  workspaces,
  selectedWorkspaceId,
  onWorkspaceChange,
}: {
  active: "boards" | "members";
  workspaceName: string;
  workspaces?: Array<{ id: string; name: string }>;
  selectedWorkspaceId?: string;
  onWorkspaceChange?: (id: string) => void;
}) {
  return (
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
        {personalNav.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="flex h-10 items-center gap-3 rounded-lg px-3 text-xl font-semibold text-[#D5D6DA] hover:bg-[#22272B]"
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
      {workspaces && workspaces.length > 1 && onWorkspaceChange ? (
        <label className="mb-6 flex items-center gap-3 rounded-lg border border-[#34373D] px-3 py-2">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-[#4BC27B] font-bold text-[#092957]">
            T
          </span>
          <select
            value={selectedWorkspaceId}
            onChange={(event) => onWorkspaceChange(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xl font-semibold outline-none"
          >
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-[#34373D] px-3 py-2">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-[#4BC27B] font-bold text-[#092957]">
            T
          </span>
          <span className="truncate text-xl font-semibold">
            {workspaceName || "Trello Workspace"}
          </span>
          <span className="ml-auto text-xl">v</span>
        </div>
      )}

      <nav className="space-y-3">
        {workspaceNav.map((item) =>
          item.href.startsWith("http") ? (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center gap-4 rounded-lg px-3 py-2 text-left text-xl font-semibold hover:bg-[#22272B]"
            >
              <span className="flex h-6 w-6 items-center justify-center text-sm">
                {item.icon}
              </span>
              {item.label}
            </a>
          ) : (
            <Link
              key={item.label}
              href={item.href}
              className={`flex w-full items-center gap-4 rounded-lg px-3 py-2 text-left text-xl font-semibold hover:bg-[#22272B] ${
                active === "boards" && item.label === "Boards"
                  ? "border border-[#579DFF] bg-[#173B6D] text-[#DDEBFF]"
                  : active === "members" && item.label === "Members"
                    ? "border border-[#579DFF] bg-[#173B6D] text-[#DDEBFF]"
                    : ""
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center text-sm">
                {item.icon}
              </span>
              {item.label}
            </Link>
          )
        )}
      </nav>
    </aside>
  );
}

export default function WorkspaceMembersPage() {
  const { user } = useUser();
  const trpcUtils = api.useUtils();
  const workspacesQuery = api.workspaces.list.useQuery();
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("members");
  const [memberSearch, setMemberSearch] = useState("");
  const [openBoardsFor, setOpenBoardsFor] = useState<string | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("member");
  const [invitations, setInvitations] = useState<
    Array<{ email: string; role: Role }>
  >([]);

  useEffect(() => {
    if (!selectedWorkspaceId && workspacesQuery.data?.[0]) {
      setSelectedWorkspaceId(workspacesQuery.data[0].id);
    }
  }, [selectedWorkspaceId, workspacesQuery.data]);

  const selectedWorkspace =
    workspacesQuery.data?.find((workspace) => workspace.id === selectedWorkspaceId) ??
    workspacesQuery.data?.[0];

  const membersQuery = api.workspaces.members.useQuery(
    { workspaceId: selectedWorkspace?.id ?? "" },
    { enabled: Boolean(selectedWorkspace?.id) }
  );
  const updateRoleMutation = api.workspaces.updateMemberRole.useMutation();
  const removeMemberMutation = api.workspaces.removeMember.useMutation();

  const members = membersQuery.data ?? [];
  const filteredMembers = members.filter((member) => {
    const name = getDisplayName(member.user.name, member.user.email);
    return name.toLowerCase().includes(memberSearch.toLowerCase());
  });

  const updateRole = async (userId: string, role: Role) => {
    if (!selectedWorkspace) return;

    await updateRoleMutation.mutateAsync({
      workspaceId: selectedWorkspace.id,
      userId,
      role,
    });
    await trpcUtils.workspaces.members.invalidate({
      workspaceId: selectedWorkspace.id,
    });
  };

  const leaveWorkspace = async (userId: string) => {
    if (!selectedWorkspace) return;
    if (!window.confirm("Leave this workspace?")) return;

    await removeMemberMutation.mutateAsync({
      workspaceId: selectedWorkspace.id,
      userId,
    });
    if (userId === user?.id) {
      setSelectedWorkspaceId("");
    }
    await trpcUtils.workspaces.members.invalidate({
      workspaceId: selectedWorkspace.id,
    });
    await trpcUtils.workspaces.list.invalidate();
  };

  const inviteMember = () => {
    if (!inviteEmail.trim()) return;
    setInvitations((current) => [
      ...current,
      { email: inviteEmail.trim(), role: inviteRole },
    ]);
    setInviteEmail("");
    setInviteRole("member");
    setShowInviteModal(false);
  };

  const workspaceLimit = 10;

  return (
    <main className="min-h-screen overflow-hidden bg-[#1D1F24] text-[#D5D6DA]">
      <div className="flex min-h-screen">
        <WorkspaceSidebar
          active="members"
          workspaceName={selectedWorkspace?.name ?? "Trello Workspace"}
          workspaces={workspacesQuery.data}
          selectedWorkspaceId={selectedWorkspace?.id}
          onWorkspaceChange={setSelectedWorkspaceId}
        />

        <section className="flex-1 overflow-auto px-[74px] py-[54px]">
          <div className="mx-auto max-w-[1180px]">
            <div className="mb-8 flex items-start justify-between">
              <div>
                <h1 className="text-[34px] font-bold tracking-tight">
                  Collaborators
                </h1>
                <span className="mt-3 inline-flex rounded-full bg-[#34373D] px-3 py-1 text-base font-bold">
                  {members.length} / {workspaceLimit}
                </span>
              </div>
              {workspacesQuery.data && workspacesQuery.data.length > 1 && (
                <select
                  value={selectedWorkspace?.id ?? ""}
                  onChange={(event) => setSelectedWorkspaceId(event.target.value)}
                  className="h-11 rounded-md border border-[#59616E] bg-[#22272B] px-3 text-base outline-none"
                >
                  {workspacesQuery.data.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mb-8 flex items-center justify-between rounded-lg bg-[#3B174D] px-6 py-5">
              <div>
                <p className="text-xl font-bold">
                  Upgrade for more permissions controls
                </p>
                <p className="mt-1 text-base text-[#D5D6DA]">
                  Manage guests, permissions, and workspace access with Premium.
                </p>
              </div>
              <a
                href={premiumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md bg-[#579DFF] px-4 py-2 font-semibold text-[#092957]"
              >
                Learn More
              </a>
            </div>

            <div className="mb-8 flex border-b border-[#34373D]">
              {[
                ["members", "Members"],
                ["single", "Single-board guests"],
                ["multi", "Multi-board guests"],
                ["requests", "Join requests"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id as TabId)}
                  className={`border-b-2 px-5 py-3 text-base font-semibold ${
                    activeTab === id
                      ? "border-[#579DFF] text-[#85B8FF]"
                      : "border-transparent text-[#AEB0B6] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === "members" ? (
              <>
                <div className="mb-7 flex items-end justify-between gap-6">
                  <label>
                    <span className="mb-2 block text-base font-bold">
                      Filter by name
                    </span>
                    <input
                      value={memberSearch}
                      onChange={(event) => setMemberSearch(event.target.value)}
                      placeholder="Search members"
                      className="h-11 w-[360px] rounded-md border border-[#59616E] bg-[#22272B] px-4 text-base outline-none placeholder:text-[#8C929C] focus:border-[#85B8FF]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(true)}
                    className="h-11 rounded-md bg-[#579DFF] px-4 font-semibold text-[#092957]"
                  >
                    Invite Workspace Members
                  </button>
                </div>

                <div className="space-y-3">
                  {filteredMembers.map((member) => {
                    const name = getDisplayName(member.user.name, member.user.email);
                    const username = getUsername(member.user.name, member.user.email);
                    const boardsOpen = openBoardsFor === member.userId;

                    return (
                      <div
                        key={member.userId}
                        className="rounded-lg border border-[#34373D] bg-[#22272B] px-5 py-4"
                      >
                        <div className="flex items-center gap-4">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#579DFF] font-bold text-[#092957]">
                            {getInitials(member.user.name, member.user.email)}
                          </span>
                          <div className="min-w-[220px] flex-1">
                            <p className="text-lg font-bold">{name}</p>
                            <p className="text-sm text-[#AEB0B6]">{username}</p>
                            <p className="mt-1 text-sm text-[#AEB0B6]">
                              Last active {formatLastActivity(member.lastActivity)}
                            </p>
                          </div>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenBoardsFor(boardsOpen ? null : member.userId)
                              }
                              className="rounded-md border border-[#3B3D44] px-3 py-2 text-sm font-semibold hover:bg-[#2C333A]"
                            >
                              Boards ({member.boards.length})
                            </button>
                            {boardsOpen && (
                              <div className="absolute right-0 top-11 z-20 w-64 rounded-lg bg-[#282A2E] p-3 shadow-2xl">
                                {member.boards.length > 0 ? (
                                  member.boards.map((board) => (
                                    <Link
                                      key={board.id}
                                      href={`/board/${board.id}`}
                                      className="block rounded px-3 py-2 text-sm hover:bg-[#34373D]"
                                    >
                                      {board.title}
                                    </Link>
                                  ))
                                ) : (
                                  <p className="px-3 py-2 text-sm text-[#AEB0B6]">
                                    No boards
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          <select
                            value={member.role}
                            onChange={(event) =>
                              updateRole(member.userId, event.target.value as Role)
                            }
                            className="h-10 rounded-md border border-[#3B3D44] bg-[#1D2125] px-3 text-sm capitalize outline-none"
                          >
                            <option value="admin">Admin</option>
                            <option value="member">Member</option>
                          </select>

                          {member.userId === user?.id && (
                            <button
                              type="button"
                              onClick={() => leaveWorkspace(member.userId)}
                              className="rounded-md border border-[#3B3D44] px-3 py-2 text-sm font-semibold text-[#FCA5A5] hover:bg-[#3A1F25]"
                            >
                              Leave Workspace
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {invitations.map((invite) => (
                    <div
                      key={`${invite.email}-${invite.role}`}
                      className="rounded-lg border border-dashed border-[#59616E] bg-[#22272B] px-5 py-4 text-[#AEB0B6]"
                    >
                      Pending invite: {invite.email} ({invite.role})
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="rounded-lg bg-[#2A2C31] px-6 py-10 text-center text-[#AEB0B6]">
                No items to show.
              </div>
            )}
          </div>
        </section>
      </div>

      {showInviteModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
          <div className="w-[420px] rounded-xl bg-[#282A2E] p-5 shadow-2xl">
            <h2 className="mb-5 text-xl font-bold">Invite Workspace Members</h2>
            <label className="mb-2 block text-sm font-bold text-[#BFC3C9]">
              Email
            </label>
            <input
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              className="mb-4 h-11 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 outline-none focus:border-[#85B8FF]"
            />
            <label className="mb-2 block text-sm font-bold text-[#BFC3C9]">
              Role
            </label>
            <select
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as Role)}
              className="mb-5 h-11 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 outline-none"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="rounded-md border border-[#3B3D44] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={inviteMember}
                className="rounded-md bg-[#579DFF] px-4 py-2 font-semibold text-[#092957]"
              >
                Invite
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
