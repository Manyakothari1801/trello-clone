"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { api } from "~/trpc/react";

type SortOption = "recent" | "az" | "za";
type FilterOption = "all" | "starred" | "mine";

const boardBackgrounds = [
  "linear-gradient(135deg,#4c1d95,#7c3aed,#2563eb)",
  "linear-gradient(135deg,#0f766e,#14b8a6,#38bdf8)",
  "linear-gradient(135deg,#7f1d1d,#dc2626,#f97316)",
  "linear-gradient(135deg,#14532d,#16a34a,#84cc16)",
];

const workspaceNav = [
  { label: "Boards", href: "/workspace/boards", icon: "B" },
  { label: "Members", href: "/workspace/members", icon: "M" },
  { label: "Settings", href: "/settings", icon: "*" },
  { label: "Upgrade workspace", href: "https://trello.com/premium", icon: "P" },
];

const personalNav = [
  { label: "Profile and Visibility", href: "/profile-and-visibility", icon: "O" },
  { label: "Activity", href: "/activity", icon: "R" },
  { label: "Cards", href: "/cards", icon: "C" },
  { label: "Settings", href: "/settings", icon: "*" },
];

const getBoardBackground = (id: string) => {
  const index = id
    .split("")
    .reduce((total, char) => total + char.charCodeAt(0), 0);
  return boardBackgrounds[index % boardBackgrounds.length];
};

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

      <span className="absolute bottom-5 left-9 rounded border border-[#AEB0B6] px-1.5 py-0.5 text-xs font-bold">
        FREE
      </span>
    </aside>
  );
}

export default function WorkspaceBoardsPage() {
  const router = useRouter();
  const { user } = useUser();
  const trpcUtils = api.useUtils();
  const workspacesQuery = api.workspaces.list.useQuery();
  const createBoardMutation = api.boards.create.useMutation();
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [filterBy, setFilterBy] = useState<FilterOption>("all");
  const [search, setSearch] = useState("");
  const [showCreateBoard, setShowCreateBoard] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState("");

  useEffect(() => {
    if (!selectedWorkspaceId && workspacesQuery.data?.[0]) {
      setSelectedWorkspaceId(workspacesQuery.data[0].id);
    }
  }, [selectedWorkspaceId, workspacesQuery.data]);

  const selectedWorkspace =
    workspacesQuery.data?.find((workspace) => workspace.id === selectedWorkspaceId) ??
    workspacesQuery.data?.[0];

  const visibleBoards = useMemo(() => {
    const boards = [...(selectedWorkspace?.boards ?? [])];
    const searched = boards.filter((board) =>
      board.title.toLowerCase().includes(search.toLowerCase())
    );
    const filtered = searched.filter((board) => {
      if (filterBy === "starred") return board.isStarred;
      if (filterBy === "mine") return board.ownerId === user?.id;
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === "az") return a.title.localeCompare(b.title);
      if (sortBy === "za") return b.title.localeCompare(a.title);
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
  }, [filterBy, search, selectedWorkspace?.boards, sortBy, user?.id]);

  const createBoard = async () => {
    if (!newBoardTitle.trim() || !selectedWorkspace || !user?.id) return;

    const board = await createBoardMutation.mutateAsync({
      title: newBoardTitle.trim(),
      ownerId: user.id,
      workspaceId: selectedWorkspace.id,
    });

    await trpcUtils.workspaces.list.invalidate();
    setShowCreateBoard(false);
    setNewBoardTitle("");
    router.push(`/board/${board.id}`);
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#1D1F24] text-[#D5D6DA]">
      <div className="flex min-h-screen">
        <WorkspaceSidebar
          active="boards"
          workspaceName={selectedWorkspace?.name ?? "Trello Workspace"}
          workspaces={workspacesQuery.data}
          selectedWorkspaceId={selectedWorkspace?.id}
          onWorkspaceChange={setSelectedWorkspaceId}
        />

        <section className="flex-1 overflow-auto px-[74px] py-[54px]">
          <div className="mx-auto max-w-[1180px]">
            <h1 className="mb-8 text-[34px] font-bold tracking-tight">
              Boards
            </h1>

            <div className="mb-10 grid grid-cols-[300px_300px_1fr] gap-4">
              <label className="block">
                <span className="mb-2 block text-base font-bold text-[#BFC3C9]">
                  Sort by
                </span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as SortOption)}
                  className="h-12 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 text-lg outline-none focus:border-[#85B8FF]"
                >
                  <option value="recent">Most recently active</option>
                  <option value="az">Alphabetical A-Z</option>
                  <option value="za">Alphabetical Z-A</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-2 block text-base font-bold text-[#BFC3C9]">
                  Filter by
                </span>
                <select
                  value={filterBy}
                  onChange={(event) =>
                    setFilterBy(event.target.value as FilterOption)
                  }
                  className="h-12 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 text-lg outline-none focus:border-[#85B8FF]"
                >
                  <option value="all">All boards</option>
                  <option value="starred">Starred boards</option>
                  <option value="mine">My boards</option>
                </select>
              </label>

              <label className="block justify-self-end">
                <span className="mb-2 block text-base font-bold text-[#BFC3C9]">
                  Search
                </span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search boards"
                  className="h-12 w-[375px] rounded-md border border-[#59616E] bg-[#22272B] px-4 text-lg outline-none placeholder:text-[#8C929C] focus:border-[#85B8FF]"
                />
              </label>
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
              <button
                type="button"
                onClick={() => setShowCreateBoard(true)}
                className="flex h-[160px] items-center justify-center rounded-lg bg-[#2A2C31] text-lg font-semibold text-[#BFC3C9] shadow hover:bg-[#34373D]"
              >
                Create new board
              </button>

              {visibleBoards.map((board) => (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => router.push(`/board/${board.id}`)}
                  className="relative h-[160px] overflow-hidden rounded-lg p-4 text-left shadow transition hover:brightness-110"
                  style={{ backgroundImage: getBoardBackground(board.id) }}
                >
                  <span className="absolute inset-0 bg-black/20" />
                  <span className="relative text-xl font-bold text-white drop-shadow">
                    {board.title}
                  </span>
                  {board.isStarred && (
                    <span className="absolute bottom-3 right-4 text-2xl text-white">
                      *
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {showCreateBoard && (
        <div className="fixed inset-0 z-[1000] flex items-start justify-center bg-black/50 pt-14">
          <div className="w-[430px] rounded-xl bg-[#282A2E] p-5 text-[#D5D6DA] shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span />
              <h2 className="text-xl font-bold">Create board</h2>
              <button
                type="button"
                onClick={() => setShowCreateBoard(false)}
                className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
                aria-label="Close create board"
              >
                x
              </button>
            </div>

            <div
              className="mx-auto mb-5 h-[150px] w-[280px] rounded-md"
              style={{ backgroundImage: boardBackgrounds[0] }}
            />

            <label className="mb-2 block text-base font-bold text-[#BFC3C9]">
              Board title <span className="text-[#F87171]">*</span>
            </label>
            <input
              value={newBoardTitle}
              onChange={(event) => setNewBoardTitle(event.target.value)}
              className="mb-4 h-12 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 text-lg outline-none focus:border-[#85B8FF]"
            />

            <label className="mb-2 block text-base font-bold text-[#BFC3C9]">
              Workspace
            </label>
            <select
              value={selectedWorkspace?.id ?? ""}
              onChange={(event) => setSelectedWorkspaceId(event.target.value)}
              className="mb-4 h-12 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 text-lg outline-none focus:border-[#85B8FF]"
            >
              {workspacesQuery.data?.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>

            <label className="mb-2 block text-base font-bold text-[#BFC3C9]">
              Visibility
            </label>
            <select className="mb-5 h-12 w-full rounded-md border border-[#59616E] bg-[#22272B] px-3 text-lg outline-none">
              <option>Workspace</option>
            </select>

            <button
              type="button"
              disabled={!newBoardTitle.trim() || createBoardMutation.isPending}
              onClick={createBoard}
              className="mb-3 h-12 w-full rounded-md bg-[#579DFF] text-lg font-semibold text-[#092957] disabled:cursor-not-allowed disabled:bg-[#3A3D44] disabled:text-[#727780]"
            >
              Create
            </button>
            <button
              type="button"
              className="h-12 w-full rounded-md border border-[#45484F] text-lg font-semibold text-[#BFC3C9]"
            >
              Start with a template
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
