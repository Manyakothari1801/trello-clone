"use client";

import dynamic from "next/dynamic";
import "react-quill-new/dist/quill.snow.css";
import { useState, type ReactNode } from "react";
import {
  DndContext,
  type DragEndEvent,
  closestCenter,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";

const ReactQuill = dynamic(
  () => import("react-quill-new"),
  { ssr: false }
);
interface Card {
  title: string;
  completed: boolean;
  priority?: "high" | "medium" | "low";
  dueDate?: string;
  label: string;
  coverColor?: string;
}

type Column = {
  title: string;
  color: string;
  cards: Card[];
};

type DraggableCardProps = {
  card: Card;
  columnIndex: number;
  cardIndex: number;
  children: ReactNode;
};

const initialData: Column[] = [
  {
    title: "Today",
    color: "bg-[#2B313A]",
    cards: [
      {
        title: "Start using Trello",
        completed: false,
        priority: "medium",
        label: "",
      },
    ],
  },
  {
    title: "This Week",
    color: "bg-[#146C43]",
    cards: [],
  },
  {
    title: "Later",
    color: "bg-black",
    cards: [],
  },
];
function DraggableCard({
  card,
  columnIndex,
  cardIndex,
  children,
}: DraggableCardProps) {

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
  } = useDraggable({
    id: `${columnIndex}-${cardIndex}`,
    data: {
      card,
      columnIndex,
      cardIndex,
    },
  });
  const style = transform
    ? {
      transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    }
    : undefined;
  return (
    <div
      ref={setNodeRef}
      style={style}
      suppressHydrationWarning
      {...listeners}
      {...attributes}
    >
      {children}
    </div>
  );
}
function DroppableColumn({
  id,
  children,
}: {
  id: number;
  children: ReactNode;
}) {
  const { setNodeRef } = useDroppable({
    id,
  });

  return <div ref={setNodeRef}>{children}</div>;
}
export default function HomePage() {
  const [inboxCards, setInboxCards] = useState<Card[]>([]);

  const [showInboxCardInput, setShowInboxCardInput] = useState(false);

  const [showConsolidatePanel, setShowConsolidatePanel] = useState(false);

  const [inboxTitle, setInboxTitle] = useState("");

  const [darkMode, setDarkMode] = useState(true);

  const [activeView, setActiveView] = useState<"inbox" | "planner" | "board" | "switch">("board");

  const [isBoardStarred, setIsBoardStarred] = useState(false);

  const [showCover, setShowCover] = useState(false);

  const [showMembers, setShowMembers] = useState(false);

  const [showFilter, setShowFilter] = useState(false);

  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [showSupportMenu, setShowSupportMenu] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);

  const [onlyUnreadNotifications, setOnlyUnreadNotifications] = useState(true);

  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const [showSearchMenu, setShowSearchMenu] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");

  const [showCreateMenu, setShowCreateMenu] = useState(false);

  const [createPanel, setCreatePanel] = useState<
    "board" | "workspace" | "template" | null
  >(null);

  const [newBoardTitle, setNewBoardTitle] = useState("");

  const [newWorkspaceViewTitle, setNewWorkspaceViewTitle] = useState("");

  const [filterKeyword, setFilterKeyword] = useState("");

  const [searchLabel, setSearchLabel] = useState("");

  const [colorBlindMode, setColorBlindMode] = useState(false);

  const [showCreateLabel, setShowCreateLabel] = useState(false);

  const [newLabelTitle, setNewLabelTitle] = useState("");

  const [selectedLabelColor, setSelectedLabelColor] = useState("#3498DB");

  const [showLabels, setShowLabels] = useState(false);

  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);

  const [selectedColumnIndex, setSelectedColumnIndex] = useState<number | null>(null);

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);

  const [selectedColumn, setSelectedColumn] = useState("");

  const [description, setDescription] = useState("");

  const [savedDescription, setSavedDescription] = useState("");

  const [boardData, setBoardData] = useState<Column[]>(initialData);

  const [collapsedColumns, setCollapsedColumns] = useState<number[]>([]);

  const [showAddListInput, setShowAddListInput] = useState(false);

  const [newListTitle, setNewListTitle] = useState("");

  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const [activeColumn, setActiveColumn] = useState<number | null>(null);

  const [cardTitle, setCardTitle] = useState("");

  const [priority, setPriority] = useState<
    "high" | "medium" | "low"
  >("medium");

  const [dueDate, setDueDate] = useState("");

  const toggleColumnCollapse = (columnIndex: number) => {
    setCollapsedColumns((currentColumns) =>
      currentColumns.includes(columnIndex)
        ? currentColumns.filter((index) => index !== columnIndex)
        : [...currentColumns, columnIndex]
    );
    setActiveColumn(null);
    setActiveMenu(null);
  };

  const addNewList = () => {
    const title = newListTitle.trim();

    if (!title) return;

    setBoardData([
      ...boardData,
      {
        title,
        color: "bg-black",
        cards: [],
      },
    ]);
    setNewListTitle("");
    setShowAddListInput(false);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || !active.data.current) return;

    const { columnIndex: fromColumnIndex, cardIndex: fromCardIndex } =
      active.data.current as {
        columnIndex: number;
        cardIndex: number;
      };

    const toColumnIndex = Number(over.id);

    if (Number.isNaN(toColumnIndex)) return;

    if (fromColumnIndex === toColumnIndex) return;

    const updatedBoards = [...boardData];

    const movedCard = updatedBoards[fromColumnIndex]!.cards.splice(
      fromCardIndex,
      1
    )[0];

    if (movedCard) {
      updatedBoards[toColumnIndex]!.cards.push(movedCard);
    }
    setBoardData(updatedBoards);
  };
  return (
    <main
      className={`

              min-h-screen
              transition-all
              duration-300

              ${darkMode
          ? "bg-black text-white"
          : "bg-[#E4E6EA] text-black"
        }

            `}
    >
      {/* Top Navbar */}
      <div
        className={`

                h-14
                border-b
                flex
                items-center
                justify-between
                px-4
                transition-all
                duration-300

                ${darkMode
            ? "bg-[#1D1F24] border-[#2A2D34]"
            : "bg-white border-gray-300"
          }

              `}
      >

        {/* Left */}
        <div className="flex items-center gap-4">

          <span className="text-gray-400 text-xl">
            ⠿
          </span>

          <div className="w-10 h-8 bg-[#0C66E4] rounded-sm flex items-center justify-center text-white font-bold text-xs">
            ▌▌
          </div>

        </div>

        {/* Search */}
        <div className="relative flex-1 mx-6">
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl text-gray-300">
              ⌕
            </span>
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowSearchMenu(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchMenu(true);
              }}
              placeholder="Search Trello"
              className="w-full bg-[#22272B] border border-[#85B8FF] rounded-lg px-12 py-2 text-white placeholder:text-gray-400 outline-none"
            />
          </div>

          {showSearchMenu && (
            <div className="absolute left-0 right-0 top-12 z-[750] overflow-hidden rounded-b-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
              <div className="px-6 py-4">
                <h2 className="mb-5 text-base font-bold uppercase text-[#A6A8AD]">
                  Recent boards
                </h2>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView("board");
                    setShowSearchMenu(false);
                  }}
                  className="mb-4 flex w-full items-center gap-4 text-left hover:text-white"
                >
                  <span className="h-9 w-9 rounded bg-gradient-to-br from-[#7D4E98] to-[#D770B7]" />
                  <span>
                    <span className="block text-xl font-semibold">
                      My Trello board
                    </span>
                    <span className="block text-base text-[#AEB0B6]">
                      Trello Workspace
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSearchMenu(false)}
                  className="flex w-full items-center gap-4 text-left hover:text-white"
                >
                  <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded bg-black text-xl">
                    🌙
                  </span>
                  <span>
                    <span className="block text-xl font-semibold">
                      my first board
                    </span>
                    <span className="block text-base text-[#AEB0B6]">
                      Trello Workspace
                    </span>
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSearchMenu(false)}
                className="flex w-full items-center justify-between border-t border-[#45484F] px-6 py-4 text-left text-xl hover:bg-[#33363C]"
              >
                <span className="flex items-center gap-5">
                  <span className="text-2xl">⌕</span>
                  <span>Advanced search</span>
                </span>
                <span className="rounded bg-[#3A3D44] px-2 py-1 text-sm">↵</span>
              </button>
            </div>
          )}
        </div>

        {/* Right */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="
                    px-4
                    py-2
                    rounded-xl
                    bg-[#2C333A]
                    hover:bg-[#3B444D]
                    transition
                  "
          >
            {darkMode ? "☀️ Light" : "🌙 Dark"}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCreateMenu(!showCreateMenu)}
              className="bg-[#579DFF] text-black px-6 py-3 rounded-xl font-medium"
            >
              Create
            </button>

            {showCreateMenu && (
              <div className="absolute right-0 top-14 z-[850] w-[420px] overflow-hidden rounded-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setCreatePanel("board");
                    setShowCreateMenu(false);
                  }}
                  className="flex w-full gap-5 border border-[#85B8FF] px-6 py-3 text-left hover:bg-[#33363C]"
                >
                  <span className="text-2xl">▥</span>
                  <span>
                    <span className="block text-xl font-semibold">
                      Create board
                    </span>
                    <span className="mt-1 block text-base leading-6 text-[#AEB0B6]">
                      A board is made up of cards ordered on lists. Use it to
                      manage projects, track information, or organize anything.
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreatePanel("workspace");
                    setShowCreateMenu(false);
                  }}
                  className="flex w-full gap-5 border-b border-[#45484F] px-6 py-3 text-left hover:bg-[#33363C]"
                >
                  <span className="text-2xl">▦</span>
                  <span>
                    <span className="block text-xl font-semibold">
                      Create workspace view
                    </span>
                    <span className="mt-1 block text-base leading-6 text-[#AEB0B6]">
                      Get perspective across multiple boards within your
                      workspace.
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreatePanel("template");
                    setShowCreateMenu(false);
                  }}
                  className="flex w-full gap-5 px-6 py-3 text-left hover:bg-[#33363C]"
                >
                  <span className="text-2xl">□</span>
                  <span>
                    <span className="block text-xl font-semibold">
                      Start with a template
                    </span>
                    <span className="mt-1 block text-base leading-6 text-[#AEB0B6]">
                      Get started faster with a board template.
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>

          <button className="bg-[#C97CFF] text-black px-5 py-2 rounded-xl font-medium">
            ✨ 11 days left
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSupportMenu(!showSupportMenu)}
              className="rounded-lg bg-[#173B6D] px-3 py-2 text-xl text-[#579DFF] ring-1 ring-[#579DFF] hover:bg-[#214B82]"
              aria-label="Open support menu"
            >
              📢
            </button>

            {showSupportMenu && (
              <div className="absolute right-0 top-11 z-[700] w-[340px] overflow-hidden rounded-lg bg-[#2C2F36] text-base text-[#D8D9DD] shadow-2xl">
                <button className="w-full border border-[#85B8FF] px-4 py-3 text-left hover:bg-[#3B444D]">
                  Share your thoughts on Trello
                </button>
                <a
                  href="https://support.atlassian.com/trello/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowSupportMenu(false)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-[#3B444D]"
                >
                  <span>Contact support</span>
                  <span className="text-2xl leading-none">↗</span>
                </a>
              </div>
            )}
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              className="rounded-lg bg-[#173B6D] px-3 py-2 text-xl text-[#579DFF] ring-1 ring-[#579DFF] hover:bg-[#214B82]"
              aria-label="Open notifications"
            >
              🔔
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-11 z-[700] w-[420px] rounded-xl bg-[#282A2E] px-5 py-4 text-[#D5D6DA] shadow-2xl">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-bold">Notifications</h2>

                  <div className="flex items-center gap-3 text-sm text-[#AEB0B6]">
                    <span>Only show unread</span>
                    <button
                      type="button"
                      onClick={() =>
                        setOnlyUnreadNotifications(!onlyUnreadNotifications)
                      }
                      className={`flex h-6 w-11 items-center rounded-full px-1 transition ${
                        onlyUnreadNotifications
                          ? "justify-end bg-[#9BD54A]"
                          : "justify-start bg-[#50535A]"
                      }`}
                      aria-label="Toggle unread notifications"
                    >
                      <span className="h-4 w-4 rounded-full bg-[#1D2125]" />
                    </button>
                    <button
                      type="button"
                      className="text-2xl leading-none text-[#AEB0B6] hover:text-white"
                      aria-label="Notifications menu"
                    >
                      ⋮
                    </button>
                  </div>
                </div>

                <div className="my-5 h-px bg-[#45484F]" />

                <div className="flex min-h-[260px] flex-col items-center justify-center gap-5 text-center">
                  <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-[#E8DFF7] text-[#36424B]">
                    <span className="text-5xl">☾</span>
                    <span className="absolute -top-3 left-7 text-3xl text-[#D8B5EE]">
                      ✦
                    </span>
                    <span className="absolute right-5 top-2 text-2xl text-[#D8B5EE]">
                      ✦
                    </span>
                    <span className="absolute bottom-5 left-6 h-2 w-12 rounded-full bg-[#579DFF]" />
                  </div>

                  <p className="text-2xl font-bold text-[#D5D6DA]">
                    No unread notifications
                  </p>
                </div>
              </div>
            )}
          </div>
          <span className="text-gray-300 text-xl">❔</span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAccountMenu(!showAccountMenu)}
              className="rounded-full focus:outline-none focus:ring-2 focus:ring-[#85B8FF]"
              aria-label="Open account menu"
            >
              <img
                src="https://i.pravatar.cc/150?img=32"
                alt="Manya Kothari account"
                className="w-10 h-10 rounded-full"
              />
            </button>

            {showAccountMenu && (
              <div className="absolute right-0 top-12 z-[800] max-h-[calc(100vh-72px)] w-[430px] overflow-y-auto rounded-xl bg-[#282A2E] px-5 py-5 text-[#D5D6DA] shadow-2xl">
                <section>
                  <h2 className="mb-5 text-sm font-bold uppercase text-[#A6A8AD]">
                    Account
                  </h2>

                  <div className="mb-6 flex items-center gap-4">
                    <img
                      src="https://i.pravatar.cc/150?img=32"
                      alt="Manya Kothari"
                      className="h-14 w-14 rounded-full"
                    />
                    <div>
                      <p className="text-xl font-semibold">Manya Kothari</p>
                      <p className="text-base text-[#AEB0B6]">
                        kotharimanya09@gmail.com
                      </p>
                    </div>
                  </div>

                  <button className="mb-6 block w-full text-left text-xl hover:text-white">
                    Switch accounts
                  </button>

                  <a
                    href="https://id.atlassian.com/manage-profile/profile-and-visibility"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mb-6 flex w-full items-center justify-between text-xl hover:text-white"
                  >
                    <span>Manage account</span>
                    <span className="text-2xl">↗</span>
                  </a>
                </section>

                <div className="mb-6 h-px bg-[#45484F]" />

                <section>
                  <h2 className="mb-5 text-sm font-bold uppercase text-[#A6A8AD]">
                    Trello
                  </h2>

                  {["Profile and visibility", "Activity", "Cards", "Settings"].map(
                    (item) => (
                      <button
                        key={item}
                        className="mb-6 block w-full text-left text-xl hover:text-white"
                      >
                        {item}
                      </button>
                    )
                  )}

                  <div className="mb-6 flex items-center justify-between">
                    <button className="text-xl hover:text-white">Labs</button>
                    <span className="rounded-md bg-[#F7B500] px-2 py-1 text-base text-black">
                      ▣ Labs
                    </span>
                  </div>

                  <button className="mb-6 flex w-full items-center justify-between text-xl hover:text-white">
                    <span>Theme</span>
                    <span className="text-3xl leading-none">›</span>
                  </button>
                </section>

                <div className="mb-6 h-px bg-[#45484F]" />

                <button className="mb-6 flex w-full items-center gap-5 text-left text-xl hover:text-white">
                  <span className="text-2xl">♧</span>
                  <span>Create Workspace</span>
                </button>

                <div className="mb-6 h-px bg-[#45484F]" />

                <button className="mb-6 block w-full text-left text-xl hover:text-white">
                  Help
                </button>
                <button className="mb-6 block w-full text-left text-xl hover:text-white">
                  Shortcuts
                </button>

                <div className="mb-6 h-px bg-[#45484F]" />

                <button className="block w-full text-left text-xl hover:text-white">
                  Log out
                </button>
              </div>
            )}
          </div>

        </div>
      </div>

      {createPanel && (
        <div className="fixed inset-0 z-[900] flex items-start justify-center bg-black/20 pt-16">
          <div className="max-h-[calc(100vh-80px)] w-[460px] overflow-y-auto rounded-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between bg-[#282A2E] px-5 py-4">
              <button
                type="button"
                onClick={() => setCreatePanel(null)}
                className="text-3xl leading-none hover:text-white"
                aria-label="Back"
              >
                ‹
              </button>
              <h2 className="text-xl font-bold">
                {createPanel === "board"
                  ? "Create board"
                  : createPanel === "workspace"
                    ? "Create workspace view"
                    : "Create from template"}
              </h2>
              <button
                type="button"
                onClick={() => setCreatePanel(null)}
                className="text-3xl leading-none hover:text-white"
                aria-label="Close create panel"
              >
                ×
              </button>
            </div>

            {createPanel === "board" && (
              <div className="px-5 pb-6">
                <div className="mx-auto mb-5 flex h-[180px] w-[300px] items-center justify-center rounded-md bg-gradient-to-br from-[#E8D7C6] to-[#A89B91]">
                  <div className="flex gap-3">
                    {[0, 1, 2].map((item) => (
                      <div
                        key={item}
                        className="h-28 w-20 rounded bg-white/90 p-2 shadow"
                      >
                        <div className="mb-2 h-4 rounded bg-gray-200" />
                        <div className="mb-2 h-3 rounded bg-gray-200" />
                        <div className="h-12 rounded bg-gray-100" />
                      </div>
                    ))}
                  </div>
                </div>

                <h3 className="mb-2 text-base font-bold text-[#AEB0B6]">
                  Background
                </h3>
                <div className="mb-3 grid grid-cols-4 gap-2">
                  {["#D8C4AD", "#AA350C", "#7DB4D8", "#101725"].map(
                    (color, index) => (
                      <button
                        key={color}
                        type="button"
                        className="h-14 rounded-md"
                        style={{ backgroundColor: color }}
                      >
                        {index === 0 ? "✓" : ""}
                      </button>
                    )
                  )}
                </div>
                <div className="mb-5 grid grid-cols-6 gap-2">
                  {[
                    "#173B6D",
                    "#2EAADC",
                    "#0C66E4",
                    "#8E44AD",
                    "#C97CFF",
                  ].map((color) => (
                    <button
                      key={color}
                      type="button"
                      className="h-12 rounded-md"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <button
                    type="button"
                    className="h-12 rounded-md border border-[#45484F]"
                  >
                    ...
                  </button>
                </div>

                <label className="mb-2 block text-base font-bold text-[#AEB0B6]">
                  Board title <span className="text-red-500">*</span>
                </label>
                <input
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  className={`mb-2 h-14 w-full rounded-lg border bg-[#222428] px-4 text-xl text-white outline-none ${
                    newBoardTitle.trim()
                      ? "border-[#85B8FF]"
                      : "border-red-500"
                  }`}
                />
                {!newBoardTitle.trim() && (
                  <p className="mb-6 text-xl">👋 Board title is required</p>
                )}

                <label className="mb-2 block text-base font-bold text-[#AEB0B6]">
                  Visibility
                </label>
                <button className="mb-5 flex h-14 w-full items-center justify-between rounded-lg border border-[#666A73] px-4 text-xl">
                  <span>Workspace</span>
                  <span>⌄</span>
                </button>

                <button
                  type="button"
                  disabled={!newBoardTitle.trim()}
                  className="mb-3 h-12 w-full rounded-lg border border-[#45484F] text-xl font-semibold disabled:text-[#686B72]"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setCreatePanel("template")}
                  className="mb-5 h-12 w-full rounded-lg border border-[#45484F] text-xl font-semibold"
                >
                  Start with a template
                </button>

                <div className="rounded-lg bg-[#3B184B] p-4">
                  <span className="rounded border border-[#9F8CFF] px-2 py-1 text-sm text-[#CDBDFF]">
                    PREMIUM
                  </span>
                  <h3 className="mt-3 text-xl font-bold">
                    Create unlimited boards in Premium
                  </h3>
                </div>
              </div>
            )}

            {createPanel === "workspace" && (
              <div className="px-5 pb-6">
                <div className="mx-auto mb-6 flex h-[178px] w-[300px] items-center justify-center rounded bg-white">
                  <div className="w-[250px] space-y-3">
                    {[0, 1, 2, 3, 4].map((row) => (
                      <div
                        key={row}
                        className="grid grid-cols-5 gap-4 rounded bg-[#E7F2F7] p-2"
                      >
                        <span className="h-2 rounded bg-[#B8DAEA]" />
                        <span className="h-2 rounded bg-[#B8DAEA]" />
                        <span className="h-2 rounded bg-orange-400" />
                        <span className="h-2 rounded bg-[#0C86C6]" />
                        <span className="h-2 rounded bg-green-500" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mb-5 rounded-lg bg-[#3B184B] p-4">
                  <span className="rounded border border-[#9F8CFF] px-2 py-1 text-sm text-[#CDBDFF]">
                    PREMIUM
                  </span>
                  <h3 className="mt-3 text-xl font-bold">
                    Keep track of work across boards
                  </h3>
                  <p className="mt-1 text-base">
                    Create custom views with cards from multiple boards with
                    Workspace views.
                  </p>
                </div>

                <label className="mb-2 block text-base font-bold">Title</label>
                <input
                  value={newWorkspaceViewTitle}
                  onChange={(e) => setNewWorkspaceViewTitle(e.target.value)}
                  placeholder="e.g. Team Health"
                  className="mb-5 h-14 w-full rounded-lg border-2 border-[#85B8FF] bg-[#222428] px-4 text-xl text-white outline-none"
                />

                <h3 className="mb-3 text-base font-bold">View as</h3>
                <div className="mb-5 grid grid-cols-2 gap-3">
                  <button className="rounded-lg border-2 border-[#85B8FF] py-4 text-xl">
                    ▤
                    <span className="mt-2 block text-[#85B8FF]">Table</span>
                  </button>
                  <button className="rounded-lg border border-[#666A73] py-4 text-xl">
                    ▦
                    <span className="mt-2 block">Calendar</span>
                  </button>
                </div>

                <h3 className="mb-2 text-base font-bold">Visibility</h3>
                <button className="mb-5 flex h-14 w-full items-center justify-between rounded-lg border border-[#666A73] px-4 text-xl">
                  <span>Private</span>
                  <span>⌄</span>
                </button>

                <h3 className="mb-3 text-base font-bold">Boards</h3>
                <label className="flex items-center gap-4 text-xl">
                  <input type="checkbox" className="h-6 w-6" />
                  <span>Recent boards</span>
                  <span className="rounded bg-[#D5D6DA] px-2 text-black">0</span>
                  <span className="ml-auto">⌄</span>
                </label>
              </div>
            )}

            {createPanel === "template" && (
              <div className="px-5 pb-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#AEB0B6]">
                    Top templates
                  </h3>
                  <span className="text-2xl">⌃</span>
                </div>
                {[
                  "1-on-1 Meeting Agenda",
                  "Agile Board Template | Trello",
                  "Company Overview",
                  "Design Huddle",
                  "Go To Market Strategy Temp...",
                  "Mise-En-Place Personal Pro...",
                  "Project Management",
                  "Remote Team Meetings",
                  "Simple Project Board",
                  "Teaching: Weekly Planning",
                ].map((template, index) => (
                  <button
                    key={template}
                    className="mb-3 flex w-full items-center gap-3 text-left text-xl font-semibold hover:text-white"
                  >
                    <span
                      className="h-12 w-16 rounded"
                      style={{
                        background:
                          index % 3 === 0
                            ? "linear-gradient(135deg,#7D4E98,#D770B7)"
                            : index % 3 === 1
                              ? "linear-gradient(135deg,#F1948A,#F4D03F)"
                              : "linear-gradient(135deg,#6FA8FF,#173B6D)",
                      }}
                    />
                    <span>{template}</span>
                  </button>
                ))}

                <div className="mt-4 border-t border-[#45484F] pt-5">
                  <div className="mb-4 flex gap-5 text-xl text-[#AEB0B6]">
                    <span className="text-[#579DFF]">□</span>
                    <span>See hundreds of templates from the Trello community</span>
                  </div>
                  <button className="h-12 w-full rounded bg-[#33363C] text-xl font-semibold">
                    Explore templates
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex gap-3 p-2 h-[calc(100vh-56px)] overflow-hidden">
        {/* Sidebar */}
        <div
          className={`relative h-[calc(100vh-90px)] bg-[#183153] rounded-[28px] overflow-hidden flex-col justify-between ${
            activeView === "board" ? "hidden" : "flex"
          } ${
            activeView === "inbox" ? "min-w-0 flex-1" : "min-w-[390px] w-[390px]"
          }`}
        >

          <div>

            {/* Header */}
            <div className="bg-[#102B52] px-5 py-2 border-b border-blue-900">
              <div className="flex items-center justify-between">

                <h1 className="text-[22px] font-bold flex items-center gap-3">
                  Inbox
                </h1>

                <div className="flex gap-4 text-xl text-gray-200">
                  <span>☰</span>
                  <span>⋯</span>
                </div>

              </div>
            </div>

            {/* Body */}
            <div className="p-3 pb-28">

              {/* Add Card */}
              {showInboxCardInput ? (
                <div className="bg-[#1F232B] rounded-2xl p-4 mb-4">

                  <textarea
                    placeholder="Enter a title"
                    value={inboxTitle}
                    onChange={(e) => setInboxTitle(e.target.value)}
                    className="
        w-full
        bg-[#22272B]
        border
        border-blue-400
        rounded-lg
        px-4
        py-3
        text-white
        resize-none
        outline-none
      "
                    rows={2}
                  />

                  <div className="flex items-center gap-4 mt-3">

                    <button
                      onClick={() => {
                        if (!inboxTitle.trim()) return;

                        setInboxCards([
                          ...inboxCards,
                          {
                            title: inboxTitle,
                            completed: false,
                            priority: "medium",
                            dueDate: "",
                            label: "",
                            coverColor: "",
                          },
                        ]);

                        setInboxTitle("");
                        setShowInboxCardInput(false);
                      }}
                      className="
    bg-[#579DFF]
    hover:bg-[#85B8FF]
    text-black
    px-5
    py-2
    rounded-xl
  "
                    >
                      Add card
                    </button>

                    <button
                      onClick={() => {
                        setShowInboxCardInput(false);
                        setInboxTitle("");
                      }}
                      className="text-gray-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>

                </div>
              ) : (
                <div
                  onClick={() => setShowInboxCardInput(true)}
                  className="
                bg-[#1F2A44]
                border
                border-gray-600
                rounded-2xl
                py-3
                px-4
                text-gray-400
                mb-2
                cursor-pointer
              "
                >
                  Add a card
                </div>
              )}

              {/* Preview Card */}
              <div className="bg-[#1F2A44] rounded-2xl py-4 px-4 overflow-visible">

                {inboxCards.map((card, index) => (

                  <div
                    key={index}
                    className={`
        relative
        bg-[#1F232B]
        rounded-2xl
        overflow-visible
        mb-3
        ${activeMenu === `inbox-${index}` ? "z-[9999]" : "z-0"}
      `}
                  >

                    {/* Cover */}
                    {card.coverColor && (
                      <div
                        className="w-full h-14"
                        style={{
                          background: card.coverColor,
                        }}
                      />
                    )}

                    {/* Content */}
                    <div className="p-4 relative">

                      {/* Label */}
                      {card.label && (
                        <div
                          className="w-2 h-10 rounded-full mb-3"
                          style={{
                            background: card.label,
                          }}
                        />
                      )}

                      {/* Title */}
                      <p className="text-xl font-medium text-white">
                        {card.title}
                      </p>

                      {/* Pencil Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();

                          const menuId = `inbox-${index}`;

                          setActiveMenu(
                            activeMenu === menuId
                              ? null
                              : menuId
                          );
                        }}
                        className="
            absolute
            bottom-4
            right-4
            w-10
            h-10
            rounded-full
            bg-[#2C333A]
            hover:bg-[#3B444D]
            flex
            items-center
            justify-center
            text-white
            z-50
          "
                      >
                        ✎
                      </button>

                      {/* Menu */}
                      {activeMenu === `inbox-${index}` && (
                        <div
                          className="
              absolute
              right-0
              top-14
              bg-[#2C2F36]
              rounded-xl
              p-2
              w-[240px]
              shadow-2xl
              z-[9999]
              flex
              flex-col
              gap-2
            "
                        >

                          {[
                            "Open card",
                            "Edit labels",
                            "Change members",
                            "Change cover",
                            "Copy card",
                            "Copy link",
                            "Archive",
                          ].map((item) => (

                            <button
                              key={item}
                              onClick={() => {

                                if (item === "Open card") {

                                  setSelectedCard(card);
                                  setSelectedColumn("Inbox");
                                  setActiveMenu(null);

                                }

                                else if (item === "Edit labels") {

                                  setShowLabels(true);
                                  setSelectedCardIndex(index);
                                  setSelectedColumnIndex(-1);
                                  setActiveMenu(null);

                                }

                                else if (item === "Change members") {

                                  setShowMembers(true);
                                  setActiveMenu(null);

                                }

                                else if (item === "Change cover") {

                                  setSelectedCardIndex(index);
                                  setSelectedColumnIndex(-1);
                                  setShowCover(true);
                                  setActiveMenu(null);

                                }

                                else if (item === "Copy card") {

                                  if (!inboxCards[index]) return;

                                  const copiedCard: Card = {
                                    ...inboxCards[index],
                                  };

                                  const updatedInbox = [...inboxCards];

                                  updatedInbox.splice(
                                    index + 1,
                                    0,
                                    copiedCard
                                  );

                                  setInboxCards(updatedInbox);
                                  setActiveMenu(null);

                                }

                                else if (item === "Copy link") {

                                  void navigator.clipboard.writeText(
                                    `Inbox Card: ${card.title}`
                                  );

                                  alert("Card link copied!");

                                  setActiveMenu(null);

                                }

                                else if (item === "Archive") {

                                  const updatedInbox = [...inboxCards];

                                  updatedInbox.splice(index, 1);

                                  setInboxCards(updatedInbox);

                                  setActiveMenu(null);

                                }

                              }}
                              className="
                  text-left
                  px-4
                  py-3
                  rounded-lg
                  hover:bg-[#3B444D]
                  text-gray-200
                "
                            >
                              {item}
                            </button>

                          ))}

                        </div>
                      )}

                    </div>

                  </div>

                ))}

                <p className="text-[16px] leading-7 text-gray-200 mb-5">
                  See it, send it, save it for later
                </p>

                <div className="flex gap-5 text-xl text-gray-300">
                  <span>✉️</span>
                  <span>☰</span>
                </div>

              </div>
              {/* Footer */}
              <button
                type="button"
                onClick={() => setShowConsolidatePanel(true)}
                className="absolute bottom-5 left-8 right-8 bg-[#1F2A44] rounded-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#263653]"
              >

                <div className="flex gap-2">
                  <div className="w-6 h-6 bg-yellow-400 rounded-full"></div>
                  <div className="w-6 h-6 bg-pink-400 rounded-full"></div>
                  <div className="w-6 h-6 bg-green-400 rounded-full"></div>
                </div>

                <p className="text-[16px] text-gray-300">
                  Consolidate your todos
                </p>

                <span className="text-gray-300">
                  ⌃
                </span>

              </button>
            </div>
          </div>

          {showConsolidatePanel && (
            <div className="absolute inset-x-0 bottom-0 top-16 z-[250] rounded-t-[28px] border border-[#2F4256] bg-gradient-to-b from-[#1F342F] to-[#1B2535] px-8 py-6 shadow-2xl">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowConsolidatePanel(false)}
                  className="flex items-center gap-4 text-lg font-semibold text-gray-400 hover:text-white"
                >
                  <span>Minimize</span>
                  <span className="text-2xl">⌄</span>
                </button>
              </div>

              <div className="mt-16 flex flex-col items-center">
                <h2 className="text-2xl font-bold text-gray-200">
                  Consolidate your to-dos
                </h2>

                <div className="relative mt-10 h-[270px] w-[280px]">
                  <div className="absolute left-4 top-0 flex h-24 w-24 items-center justify-center rounded-full border border-[#579DFF] bg-[#172236] text-5xl text-[#579DFF]">
                    ✉
                  </div>

                  <div className="absolute left-20 top-24 flex h-18 w-18 items-center justify-center rounded-full border border-[#F7C600] bg-[#172236] text-4xl text-[#F7C600]">
                    ▯
                  </div>

                  <div className="absolute right-2 top-10 flex h-24 w-24 items-center justify-center rounded-full border border-[#B08B00] bg-[#172236] text-4xl">
                    <span className="rounded-full bg-white px-2 py-1 text-lg text-[#4285F4]">
                      G
                    </span>
                  </div>

                  <span className="absolute right-8 top-[-4px] rounded-md bg-[#24262B] px-5 py-2 text-sm font-bold text-[#85B8FF] shadow-lg">
                    NEW
                  </span>

                  <div className="absolute left-0 top-36 flex h-20 w-20 items-center justify-center rounded-full border border-[#00C781] bg-[#172236] text-3xl">
                    🌈
                  </div>

                  <div className="absolute bottom-4 right-8 flex h-20 w-20 items-center justify-center rounded-full border border-[#C97CFF] bg-[#172236] text-3xl">
                    T
                  </div>
                </div>
              </div>

              <div className="absolute bottom-10 left-0 right-0 flex items-center justify-center gap-4 text-lg font-semibold text-gray-400">
                <span className="text-3xl">▣</span>
                <span>Inbox is only visible to you</span>
              </div>
            </div>
          )}
        </div>
            <div
              className={`
                flex-1
                h-full
                rounded-[28px]
                overflow-hidden
                relative
                transition-all
                duration-300
                ${activeView === "inbox" ? "hidden" : ""}

                ${darkMode
                  ? "bg-[#7D4E98]"
                  : "bg-[#CDB4DB]"
                }

              `}
            >

              {/* Board Header */}
              <div className="h-16 bg-[#69428A] flex items-center justify-between px-8">

                <div className="flex items-center gap-4">

                  <h1 className="text-[22px] font-bold">
                    My Trello board
                  </h1>
                  <span className="text-xl">⋮</span>
                </div>

                <div className="flex items-center gap-5">

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowProfileMenu(!showProfileMenu)}
                      className="block rounded-full focus:outline-none focus:ring-2 focus:ring-[#85B8FF]"
                      aria-label="Open profile menu"
                    >
                      <img
                        src="https://i.pravatar.cc/150?img=32"
                        alt="Manya Kothari profile"
                        className="w-10 h-10 rounded-full"
                      />
                    </button>

                    {showProfileMenu && (
                      <div className="absolute right-[-80px] top-12 z-[600] w-[460px] overflow-hidden rounded-lg bg-[#282A2E] text-[#C7C9CE] shadow-2xl">
                        <div className="relative bg-[#6FA8FF] px-5 py-8 text-[#092957]">
                          <button
                            type="button"
                            onClick={() => setShowProfileMenu(false)}
                            className="absolute right-5 top-4 text-3xl leading-none text-[#092957] hover:text-black"
                            aria-label="Close profile menu"
                          >
                            ×
                          </button>

                          <div className="flex items-center gap-5">
                            <img
                              src="https://i.pravatar.cc/180?img=32"
                              alt="Manya Kothari"
                              className="h-32 w-32 rounded-full border border-black/20"
                            />

                            <div>
                              <h2 className="text-3xl font-semibold text-[#071C34]">
                                Manya Kothari
                              </h2>
                              <p className="text-xl text-[#071C34]">
                                @manyakothari
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="px-5 py-6">
                          <button className="w-full text-left text-2xl text-[#D5D6DA] hover:text-white">
                            Edit profile info
                          </button>

                          <div className="my-8 h-px bg-[#45484F]" />

                          <button className="w-full text-left text-2xl text-[#D5D6DA] hover:text-white">
                            View member&apos;s board activity
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowFilter(true)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-xl hover:bg-white/20"
                    aria-label="Open filter"
                  >
                    ☰
                  </button>
                  <div className="group relative">
                    <button
                      type="button"
                      onClick={() => setIsBoardStarred(!isBoardStarred)}
                      className={`flex h-12 w-12 items-center justify-center rounded-lg text-3xl transition ${
                        isBoardStarred
                          ? "bg-[#F5CD47] text-[#172B4D]"
                          : "bg-white/10 text-white hover:bg-white/20"
                      }`}
                      aria-label={
                        isBoardStarred ? "Unstar board" : "Star board"
                      }
                    >
                      {isBoardStarred ? "★" : "☆"}
                    </button>
                    <div className="pointer-events-none absolute right-[-160px] top-14 z-[500] w-[360px] rounded-md bg-[#D9D9DE] px-3 py-2 text-left text-base leading-6 text-black opacity-0 shadow-xl transition group-hover:opacity-100">
                      Click to star or unstar this board.
                      <br />
                      Starred boards show up at the top of your boards list.
                    </div>
                  </div>
                  <span className="text-xl">⌘</span>

                  <button className="bg-white text-[#17325C] px-5 py-2 rounded-xl font-semibold">
                    Share
                  </button>

                  <span className="text-xl">⋯</span>

                </div>

              </div>

              {showFilter && (
                <div className="absolute right-0 top-16 z-[200] h-[calc(100%-64px)] w-[420px] max-w-[calc(100vw-24px)] rounded-l-xl border border-[#3A3D44] bg-[#282A2E] text-[#B8BAC0] shadow-2xl">
                  <div className="sticky top-0 z-10 flex items-center justify-center border-b border-[#34373D] bg-[#282A2E] px-5 py-3">
                    <h2 className="text-lg font-bold text-[#C7C9CE]">
                      Filter
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowFilter(false)}
                      className="absolute right-5 text-2xl leading-none text-[#D4D5DA] hover:text-white"
                      aria-label="Close filter"
                    >
                      ×
                    </button>
                  </div>

                  <div className="h-[calc(100%-53px)] overflow-y-auto px-5 py-4">
                    <section className="mb-5">
                      <h3 className="mb-2 text-base font-bold text-[#B8BAC0]">
                        Keyword
                      </h3>
                      <input
                        value={filterKeyword}
                        onChange={(e) => setFilterKeyword(e.target.value)}
                        placeholder="Enter a keyword..."
                        className="h-11 w-full rounded-lg border-2 border-[#7DB4FF] bg-[#222428] px-3 text-lg text-white outline-none placeholder:text-[#AEB0B6]"
                      />
                      <p className="mt-2 text-sm text-[#AEB0B6]">
                        Search cards, members, labels, and more.
                      </p>
                    </section>

                    <section className="mb-5">
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Members
                      </h3>
                      <label className="mb-4 flex items-center gap-4 text-base font-semibold">
                        <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3A3D44] text-lg">
                          ♙
                        </span>
                        <span>No members</span>
                      </label>
                      <label className="flex items-center gap-4 text-base font-semibold">
                        <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                        <img
                          src="https://i.pravatar.cc/80?img=32"
                          alt="member"
                          className="h-8 w-8 rounded-full"
                        />
                        <span>Cards assigned to me</span>
                      </label>
                    </section>

                    <section className="mb-5">
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Card status
                      </h3>
                      {["Marked as complete", "Not marked as complete"].map(
                        (item) => (
                          <label
                            key={item}
                            className="mb-4 flex items-center gap-6 text-lg text-[#D0D1D5]"
                          >
                            <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                            <span>{item}</span>
                          </label>
                        )
                      )}
                    </section>

                    <section className="mb-5">
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Due date
                      </h3>
                      {[
                        { label: "No dates", color: "bg-[#3A3D44]", icon: "□" },
                        { label: "Overdue", color: "bg-[#FF6B66]", icon: "!" },
                        { label: "Due in the next day", color: "bg-[#F7C600]", icon: "!" },
                        { label: "Due in the next week", color: "bg-[#3A3D44]", icon: "◷" },
                        { label: "Due in the next month", color: "bg-[#3A3D44]", icon: "◷" },
                      ].map((item) => (
                        <label
                          key={item.label}
                          className="mb-4 flex items-center gap-4 text-lg text-[#D0D1D5]"
                        >
                          <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                          <span
                            className={`${item.color} flex h-8 w-8 items-center justify-center rounded-full text-sm text-black`}
                          >
                            {item.icon}
                          </span>
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </section>

                    <section className="mb-5">
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Labels
                      </h3>
                      <label className="mb-3 flex items-center gap-4 text-base font-semibold">
                        <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3A3D44] text-lg">
                          ◇
                        </span>
                        <span>No labels</span>
                      </label>
                      {["#287C52", "#8A6900", "#B65300"].map((color) => (
                        <label key={color} className="mb-2 flex items-center gap-5">
                          <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                          <span
                            className="h-9 flex-1 rounded-md"
                            style={{ backgroundColor: color }}
                          />
                        </label>
                      ))}
                      <label className="mb-5 flex items-center gap-5 text-lg text-[#AEB0B6]">
                        <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                        <span className="flex-1">Select labels</span>
                        <span>⌄</span>
                      </label>
                    </section>

                    <section>
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Activity
                      </h3>
                      {[
                        "Active in the last week",
                        "Active in the last two weeks",
                        "Active in the last four weeks",
                        "Without activity in the last four weeks",
                      ].map((item) => (
                        <label
                          key={item}
                          className="mb-4 flex items-center gap-5 text-lg text-[#D0D1D5]"
                        >
                          <input type="checkbox" className="h-5 w-5 accent-[#579DFF]" />
                          <span>{item}</span>
                        </label>
                      ))}
                    </section>
                  </div>
                </div>
              )}

              {/* Board Area */}
              <div className="h-[calc(100vh-140px)] overflow-x-auto overflow-y-hidden p-3">
                <DndContext
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <div className="flex gap-4 items-start min-w-max">

                    {boardData.map((column, index) => {
                      const isCollapsed = collapsedColumns.includes(index);

                      return (

                      <DroppableColumn
                        id={index}
                        key={column.title}
                      >

                        {isCollapsed ? (
                          <button
                            type="button"
                            onClick={() => toggleColumnCollapse(index)}
                            className={`${column.color} h-[175px] w-[62px] rounded-xl px-2 py-4 shadow-lg flex-shrink-0 flex flex-col items-center gap-3 text-white transition hover:brightness-110`}
                          >
                            <span className="text-xl leading-none">↔</span>
                            <span className="[writing-mode:vertical-rl] text-2xl font-bold leading-none">
                              {column.title}
                            </span>
                            <span className="[writing-mode:vertical-rl] text-xl text-white/70 leading-none">
                              {column.cards.length}
                            </span>
                          </button>
                        ) : (
                        <div
                          className={`${column.color} rounded-xl p-2 w-[400px] min-h-[230px] flex-shrink-0`}
                        >

                          {/* Column Header */}
                          <div className="flex items-center justify-between mb-6">

                            <h2 className="text-2xl font-bold text-white">
                              {column.title}
                            </h2>

                            <div className="flex gap-2">

                              {/* Collapse */}
                              <div className="relative group">

                                <button
                                  type="button"
                                  onClick={() => toggleColumnCollapse(index)}
                                  className="bg-white/10 hover:bg-white/20 rounded-xl px-3 py-2 transition"
                                >
                                  ⇄
                                </button>

                                <div className="absolute top-12 right-0 opacity-0 group-hover:opacity-100 transition bg-white text-black text-sm rounded-lg px-4 py-2 whitespace-nowrap z-50">
                                  Collapse list
                                </div>

                              </div>

                              {/* Menu */}
                              <div className="relative group">

                                <button className="hover:bg-white/10 rounded-xl px-3 py-2 transition">
                                  ⋯
                                </button>

                                <div className="absolute top-12 right-0 opacity-0 group-hover:opacity-100 transition bg-white text-black text-sm rounded-lg px-4 py-2 whitespace-nowrap z-50">
                                  List actions
                                </div>

                              </div>

                            </div>

                          </div>

                          {/* Cards */}
                          <div className="space-y-2">
                            {column.cards.map((card, cardIndex) => (
                              <DraggableCard
                                key={`${index}-${cardIndex}`}
                                card={card}
                                columnIndex={index}
                                cardIndex={cardIndex}
                              >
                                <div
                                  key={cardIndex}
                                  className="
                              bg-[#22272B]
                              rounded-lg
                              px-2
                              py-2
                              min-h-[60px]
                            "
                                >
                                  {card.coverColor && (
                                    <div
                                      className="w-full h-16 rounded-md mb-2"
                                      style={{
                                        background: card.coverColor,
                                      }}
                                    />
                                  )}
                                  <div
                                    onDoubleClick={() => {

                                      setSelectedCard(card);
                                      setSelectedColumn(column.title);

                                    }}
                                    className="
                                relative
                                bg-[#22272B]
                                rounded-xl
                                p-0.05
                                mt-0.5
                                hover:bg-[#2C333A]
                                transition
                                cursor-pointer
                              "
                                  >
                                    <div className="flex items-center justify-between w-full">

                                      <div className="flex p-2 gap-3">
                                        <div
                                          onPointerDown={(e) => e.stopPropagation()}
                                          onClick={(e) => {
                                            e.stopPropagation();

                                            const updatedBoards = [...boardData];

                                            updatedBoards[index]!.cards[cardIndex]!.completed =
                                              !updatedBoards[index]!.cards[cardIndex]!.completed;

                                            setBoardData(updatedBoards);
                                          }}
                                          className={`
                                    w-7
                                    h-7
                                    rounded-full
                                    flex
                                    items-center
                                    justify-center
                                    text-black
                                    font-bold
                                    text-sm
                                    cursor-pointer
                                    transition
                                    ${card.completed
                                              ? "bg-[#8BC53F]"
                                              : "border-2 border-gray-400"
                                            }
                                  `}
                                        >
                                          {card.completed && "✓"}
                                        </div>
                                        {card.label && (
                                          <div
                                            className="w-1 h-12 rounded-full mt-1"
                                            style={{ backgroundColor: card.label }}
                                          />
                                        )}
                                        <p className="text-[18px] text-gray-200">
                                          {card.title}
                                        </p>
                                        <div className="flex flex-col gap-2 min-w-[95px]">
                                          <div
                                            className={`
                                  px-2
                                  py-[2px]
                                  rounded-full
                                  text-[10px]
                                  font-bold
                                  whitespace-nowrap
                                  ${card.priority === "high"
                                                ? "bg-red-500 text-white"
                                                : card.priority === "low"
                                                  ? "bg-green-500 text-white"
                                                  : "bg-yellow-400 text-black"
                                              }
                                `}
                                          >
                                            {card.priority?.toUpperCase()}
                                          </div>
                                          {card.dueDate && (
                                            <div
                                              className={`
                                      text-[11px]
                                      mt-1
                                      px-2
                                      py-[2px]
                                      rounded-md
                                      w-fit
                                      ${new Date(card.dueDate) < new Date()
                                                  ? "bg-red-900 text-red-200"
                                                  : "bg-green-900 text-green-200"
                                                }
                                    `}
                                            >
                                              📅 {card.dueDate}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      <button
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();

                                          const menuId = `${index}-${cardIndex}`;

                                          setActiveMenu(
                                            activeMenu === menuId ? null : menuId
                                          );
                                        }}
                                        className="
                                  w-10
                                  h-10
                                  rounded-full
                                  bg-[#2C333A]
                                  hover:bg-[#3B444D]
                                  flex
                                  items-center
                                  justify-center
                                  text-xl
                                  relative
                                  z-50
                                  cursor-pointer
                                "
                                      >
                                        ✎
                                      </button>
                                    </div>

                                    {activeMenu === `${index}-${cardIndex}` && (
                                      <div
                                        className="
                                absolute
                                left-[105%]
                                top-0
                                bg-[#2C2F36]
                                rounded-xl
                                p-2
                                w-[240px]
                                shadow-2xl
                                z-50
                                flex
                                flex-col
                                gap-2
                              "
                                      >
                                        {[
                                          "Open card",
                                          "Edit labels",
                                          "Change members",
                                          "Change cover",
                                          "Copy card",
                                          "Copy link",
                                          "Archive",
                                        ].map((item) => (
                                          <button
                                            key={item}
                                            onPointerDown={(e) => e.stopPropagation()}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (item === "Open card") {

                                                setSelectedCard(card);
                                                setSelectedColumn(column.title);
                                                setActiveMenu(null);

                                              }
                                              else if (item === "Archive") {

                                                const updatedBoards = [...boardData];

                                                updatedBoards[index]!.cards.splice(cardIndex, 1);

                                                setBoardData(updatedBoards);
                                                setActiveMenu(null);

                                              }
                                              else if (item === "Edit labels") {

                                                setShowLabels(true);

                                                setSelectedCardIndex(cardIndex);

                                                setSelectedColumnIndex(index);

                                                setActiveMenu(null);

                                              }
                                              else if (item === "Change members") {

                                                setShowMembers(true);

                                                setActiveMenu(null);

                                              }
                                              else if (item === "Change cover") {

                                                setSelectedCardIndex(cardIndex);

                                                setSelectedColumnIndex(index);

                                                setShowCover(true);

                                                setActiveMenu(null);

                                              }
                                              else if (item === "Copy card") {
                                                const updatedBoards = [...boardData];

                                                const copiedCard = {
                                                  ...updatedBoards[index]!.cards[cardIndex]!,
                                                };

                                                updatedBoards[index]!.cards.splice(
                                                  cardIndex + 1,
                                                  0,
                                                  copiedCard
                                                );

                                                setBoardData(updatedBoards);

                                                setActiveMenu(null);

                                              }
                                              else if (item === "Copy link") {
                                                void navigator.clipboard.writeText(
                                                  `Card: ${card.title}`
                                                );

                                                alert("Card link copied!");

                                                setActiveMenu(null);

                                              }
                                            }}
                                            className="
                                    w-full
                                    text-left
                                    px-4
                                    py-3
                                    rounded-lg
                                    hover:bg-[#3B444D]
                                    text-gray-200
                                  "
                                          >
                                            {item}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </DraggableCard>
                            ))}

                            {activeColumn === index ? (
                              <div className="mt-3">

                                <textarea
                                  placeholder="Enter a title or paste a link"
                                  value={cardTitle}
                                  onChange={(e) => setCardTitle(e.target.value)}
                                  className="
                        w-full
                        bg-[#22272B]
                        text-white
                        placeholder:text-gray-400
                        rounded-xl
                        px-4
                        py-3
                        outline-none
                        resize-none
                        border
                        border-blue-400
                      "
                                  rows={2}
                                />
                                <select
                                  value={priority}
                                  onChange={(e) =>
                                    setPriority(e.target.value as "high" | "medium" | "low")
                                  }
                                  className="
                          bg-[#1F232B]
                          text-white
                          px-3
                          py-2
                          rounded-lg
                          border
                          border-gray-600
                          outline-none
                          mt-3
                          w-full
                        "
                                >
                                  <option value="high">High Priority</option>
                                  <option value="medium">Medium Priority</option>
                                  <option value="low">Low Priority</option>
                                </select>
                                <input
                                  type="date"
                                  value={dueDate}
                                  onChange={(e) => setDueDate(e.target.value)}
                                  className="
                            bg-[#1F232B]
                            text-white
                            px-3
                            py-2
                            rounded-lg
                            border
                            border-gray-600
                            outline-none
                            mt-3
                            w-full
                          "
                                />
                                <div className="flex items-center gap-2 mt-3">

                                  <button
                                    onClick={() => {
                                      if (!cardTitle) return;
                                      const updatedBoards = [...boardData];
                                      updatedBoards[index]!.cards.push({
                                        title: cardTitle,
                                        completed: false,
                                        priority,
                                        dueDate,
                                        label: "",
                                      });
                                      setBoardData(updatedBoards);
                                      setCardTitle("");
                                      setActiveColumn(null);
                                      setDueDate("");
                                    }}
                                    className="
                            bg-[#579DFF]
                            hover:bg-[#85B8FF]
                            text-black
                            px-5
                            py-2
                            rounded-xl
                            font-medium
                            transition
                          "
                                  >
                                    Add card
                                  </button>

                                  <button
                                    onClick={() => setActiveColumn(null)}
                                    className="
                            text-gray-300
                            hover:text-white
                            text-lg
                          "
                                  >
                                    Cancel
                                  </button>

                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => setActiveColumn(index)}
                                className="mt-6 flex items-center justify-between w-full text-lg text-white px-2"
                              >

                                <span>＋ Add a card</span>

                                <span>□</span>

                              </button>
                            )}
                          </div>
                        </div>
                        )}
                      </DroppableColumn>
                      );
                    })}

                    {/* Add Another List */}
                    {showAddListInput ? (
                      <div className="w-[300px] flex-shrink-0 rounded-xl bg-black p-3">
                        <input
                          value={newListTitle}
                          onChange={(e) => setNewListTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              addNewList();
                            }
                          }}
                          autoFocus
                          placeholder="Enter list name..."
                          className="h-12 w-full rounded-md border-2 border-[#7DB4FF] bg-[#22272B] px-4 text-xl text-white outline-none placeholder:text-gray-400"
                        />

                        <div className="mt-3 flex items-center gap-4">
                          <button
                            type="button"
                            onClick={addNewList}
                            className="rounded-lg bg-[#579DFF] px-5 py-3 text-xl font-medium text-[#172B4D] hover:bg-[#85B8FF]"
                          >
                            Add list
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowAddListInput(false);
                              setNewListTitle("");
                            }}
                            className="text-4xl leading-none text-gray-300 hover:text-white"
                            aria-label="Cancel adding list"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowAddListInput(true)}
                        className="w-[300px] flex-shrink-0 rounded-xl bg-[#C18BD2] px-5 py-3 text-left text-lg font-semibold text-white hover:bg-[#D0A5DF]"
                      >
                        <span className="mr-3 text-2xl">＋</span>
                        <span>Add another list</span>
                      </button>
                    )}
                  </div>
                </DndContext>
              </div>
            </div>

            {/* Bottom Navbar */}
            <div className="fixed bottom-4 left-1/2 z-[300] -translate-x-1/2 bg-black rounded-lg px-3 py-3 flex gap-6 text-sm text-center shadow-2xl">

              <button
                type="button"
                onClick={() => setActiveView("inbox")}
                className={`${activeView === "inbox" ? "bg-[#1D4E9E]" : "text-white"} px-3 py-3 rounded-lg`}
              >
                📥 Inbox
              </button>

              <button
                type="button"
                onClick={() => setActiveView("planner")}
                className={`${activeView === "planner" ? "bg-[#1D4E9E]" : "text-white"} px-3 py-3 rounded-lg`}
              >
                🗓️ Planner
              </button>
              <button
                type="button"
                onClick={() => setActiveView("board")}
                className={`${activeView === "board" ? "bg-[#1D4E9E]" : "text-white"} px-3 py-3 rounded-lg`}
              >
                📋 Board
              </button>
              <button
                type="button"
                onClick={() => setActiveView("switch")}
                className={`${activeView === "switch" ? "bg-[#1D4E9E]" : "text-white"} px-3 py-3 rounded-lg`}
              >
                🗂️ Switch boards
              </button>

            </div>
          </div>
          {selectedCard && (
            <div className="fixed inset-0 bg-black/70 z-[999] flex items-center justify-center">

              <div className="w-[95%] max-w-[1400px] h-[85vh] bg-[#1D2125] rounded-3xl overflow-hidden flex">

                {/* LEFT */}
                <div className="w-[68%] p-8 overflow-y-auto">

                  <div className="bg-[#7F5F01] text-yellow-200 px-4 py-2 rounded-lg inline-block mb-6">
                    {selectedColumn}
                  </div>

                  <h1 className="text-5xl font-semibold">
                    {selectedCard.title}
                  </h1>

                  <div className="flex gap-4 mb-6 mt-8">

                    {["Add", "Labels", "Dates", "Checklist", "Members"].map((btn) => (
                      <button
                        key={btn}
                        className="px-5 py-3 rounded-2xl bg-[#2C333A] hover:bg-[#3B444D] transition"
                      >
                        {btn}
                      </button>
                    ))}

                  </div>

                  <div>
                    <h2 className="text-2xl font-semibold mb-4">
                      Description
                    </h2>

                    <ReactQuill
                      theme="snow"
                      value={description}
                      onChange={setDescription}
                      placeholder="Add a more detailed description..."
                      modules={{
                        toolbar: [
                          [{ header: [1, 2, false] }],
                          ["bold", "italic", "underline"],
                          [{ list: "ordered" }, { list: "bullet" }],
                          ["link"],
                        ],
                      }}
                      className="bg-[#1F232B] text-white rounded-xl w-[780px]"
                    />
                    <div className="flex items-center justify-between mt-4">

                      <div className="flex gap-4">
                        <button
                          onPointerUp={() => {
                            setSavedDescription(description);
                            console.log("Saved:", description);
                            alert("Description Saved!");
                          }}
                          className="
                          bg-[#579DFF]
                          hover:bg-[#85B8FF]
                          text-black
                          font-medium
                          px-6
                          py-3
                          rounded-xl
                          transition
                        "
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setDescription(savedDescription)}
                          className="
                          text-gray-300
                          hover:text-white
                          transition
                          text-lg
                        "
                        >
                          Cancel
                        </button>
                      </div>

                      <a
                        href="https://support.atlassian.com/trello/docs/how-to-format-your-text-in-trello/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="
                        border
                        border-[#3B4252]
                        px-5
                        py-3
                        rounded-xl
                        text-gray-300
                        hover:bg-[#2C3440]
                        transition
                      "
                      >
                        Formatting help
                      </a>

                    </div>
                  </div>
                </div>

                {/* RIGHT */}
                <div className="w-[32%] min-w-[420px]">

                  <h2 className="text-2xl font-bold mt-8 mb-6">
                    Comments and activity
                  </h2>

                  <input
                    placeholder="Write a comment..."
                    className="
                    w-full
                    bg-[#22272B]
                    rounded-xl
                    px-5
                    py-4
                    outline-none
                    "
                  />

                </div>

                {/* CLOSE */}
                <button
                  onClick={() => setSelectedCard(null)}
                  className="
                  absolute
                  top-6
                  right-6
                  text-4xl
                  text-white
                  "
                >
                  ×
                </button>

              </div>
            </div>
          )}
          {showLabels && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[999]">

              <div className="w-[380px] bg-[#2B2D33] rounded-2xl p-5">

                <div className="flex items-center justify-center relative mb-4">

                  <h2 className="text-lg font-semibold text-white">
                    Labels
                  </h2>

                  <button
                    onClick={() => setShowLabels(false)}
                    className="absolute right-0 text-3xl text-gray-300"
                  >
                    ×
                  </button>

                </div>
                <input
                  type="text"
                  placeholder="Search labels..."
                  value={searchLabel}
                  onChange={(e) => setSearchLabel(e.target.value)}
                  className="
            w-full
            bg-[#1D2125]
            border
            border-blue-400
            rounded-lg
            px-4
            py-2.5
            text-white
            placeholder:text-gray-400
            outline-none
            mb-4
          "
                />
                <p className="text-gray-400 text-sm mb-3 font-medium">
                  Labels
                </p>

                <div className="space-y-4">
                  {[
                    {
                      name: "Green",
                      color: "#2E8B57",
                      symbol: "▧",
                    },
                    {
                      name: "Yellow",
                      color: "#B8860B",
                      symbol: "≈",
                    },
                    {
                      name: "Orange",
                      color: "#CC5500",
                      symbol: "|||",
                    },
                    {
                      name: "Red",
                      color: "#D32F2F",
                      symbol: "●",
                    },
                    {
                      name: "Purple",
                      color: "#8E44AD",
                      symbol: "≈",
                    },
                    {
                      name: "Blue",
                      color: "#1565C0",
                      symbol: "☰",
                    },
                  ].filter((item) =>
                    item.name
                      .toLowerCase()
                      .includes(searchLabel.toLowerCase())
                  ).map((item) => (

                    <div
                      key={item.color}
                      className="flex items-center gap-3"
                    >

                      <div
                        className="
            w-6
            h-6
            border
            border-gray-400
            rounded
            flex
            items-center
            justify-center
            text-sm
            text-white
          "
                      >
                        {selectedColumnIndex === -1
                          ? inboxCards[selectedCardIndex!]?.label === item.color
                            ? "✓"
                            : ""
                          : selectedColumnIndex !== null
                            ? boardData[selectedColumnIndex]?.cards[selectedCardIndex!]?.label === item.color
                              ? "✓"
                              : ""
                            : ""}

                      </div>

                      <div
                        onClick={() => {

                          if (
                            selectedColumnIndex !== null &&
                            selectedCardIndex !== null
                          ) {

                            if (selectedColumnIndex === -1) {

                              const updatedInbox = [...inboxCards];

                              updatedInbox[selectedCardIndex] = {
                                ...updatedInbox[selectedCardIndex]!,
                                label: item.color,
                              };

                              setInboxCards(updatedInbox);

                            } else {

                              const updatedBoards = [...boardData];

                              updatedBoards[selectedColumnIndex]!
                                .cards[selectedCardIndex]!
                                .label = item.color;

                              setBoardData(updatedBoards);
                            }
                          }
                        }}
                        className="
              flex-1
              h-10
              rounded-md
              cursor-pointer
              flex
              items-center
            "
                        style={{ backgroundColor: item.color }}
                      >

                        {colorBlindMode && (
                          <span className="text-white text-2xl font-bold px-3">
                            {item.symbol}
                          </span>
                        )}

                      </div>
                      <button
                        onClick={() => {

                          setSelectedLabelColor(item.color);

                          setShowCreateLabel(true);

                        }}
                        className="text-gray-300 text-xl"
                      >
                        ✎
                      </button>

                    </div>

                  ))}

                  <button
                    onClick={() => {
                      setShowCreateLabel(true);
                    }}
                    className="
    w-full
    h-12
    border
    border-gray-600
    rounded-lg
    text-gray-300
    mt-4
  "
                  >
                    Create a new label
                  </button>

                  <button
                    onClick={() => setColorBlindMode(!colorBlindMode)}
                    className="
    w-full
    h-12
    border
    border-gray-600
    rounded-lg
    text-gray-300
    mt-2
  "
                  >
                    {colorBlindMode
                      ? "Disable colorblind friendly mode"
                      : "Enable colorblind friendly mode"}
                  </button>

                </div>
              </div>

            </div>
          )}
          {showCreateLabel && (

            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[1000]">

              <div className="w-[460px] max-h-[90vh] overflow-y-auto scrollbar-hide bg-[#2B2D33] rounded-2xl">

                {/* HEADER */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-[#3B4252]">

                  <button
                    onClick={() => setShowCreateLabel(false)}
                    className="text-3xl text-gray-300"
                  >
                    ‹
                  </button>

                  <h2 className="text-2xl font-semibold text-white">
                    Create label
                  </h2>

                  <button
                    onClick={() => setShowCreateLabel(false)}
                    className="text-3xl text-gray-300"
                  >
                    ×
                  </button>

                </div>

                {/* BODY */}
                <div className="p-5">

                  {/* Preview */}
                  <div className="bg-[#1D2125] rounded-xl h-[140px] flex items-center justify-center mb-6">

                    <div
                      className="w-[85%] h-12 rounded-lg"
                      style={{ backgroundColor: selectedLabelColor }}
                    />

                  </div>

                  {/* Title */}
                  <p className="text-gray-300 text-lg mb-2">
                    Title
                  </p>

                  <input
                    value={newLabelTitle}
                    onChange={(e) => setNewLabelTitle(e.target.value)}
                    className="
            w-full
            h-14
            rounded-xl
            bg-transparent
            border
            border-gray-500
            px-4
            text-white
            outline-none
            mb-6
          "
                  />

                  {/* Colors */}
                  <p className="text-gray-300 text-lg mb-4">
                    Select a color
                  </p>

                  <div className="grid grid-cols-5 gap-3">

                    {[
                      "#146C43",
                      "#B8860B",
                      "#CC5500",
                      "#C0392B",
                      "#6C3483",

                      "#2E8B57",
                      "#D4AC0D",
                      "#E67E22",
                      "#E74C3C",
                      "#8E44AD",

                      "#58D68D",
                      "#F4D03F",
                      "#F5B041",
                      "#F1948A",
                      "#BB8FCE",

                      "#1B4F72",
                      "#154360",
                      "#4A6C1D",
                      "#5B2C6F",
                      "#626567",

                      "#1565C0",
                      "#2E86AB",
                      "#5D8C1F",
                      "#A04080",
                      "#7B7D7D",

                      "#6FA8FF",
                      "#73C6E6",
                      "#9CCC4A",
                      "#D770B7",
                      "#BFC3C9",
                    ].map((color) => (

                      <div
                        key={color}
                        onClick={() => setSelectedLabelColor(color)}
                        className={`
                h-12
                rounded-lg
                cursor-pointer
                flex
                items-center
                justify-center
                text-black
                text-3xl
                transition
                ${selectedLabelColor === color
                            ? "ring-4 ring-white"
                            : ""
                          }
              `}
                        style={{ backgroundColor: color }}
                      >
                        {selectedLabelColor === color ? "✓" : ""}
                      </div>

                    ))}

                  </div>

                  {/* Remove */}
                  <button
                    onClick={() => {
                      setSelectedLabelColor("transparent");
                    }}
                    className="
              w-full
              h-14
              border
              border-gray-600
              rounded-xl
              text-gray-300
              text-xl
              mt-8
            "
                  >
                    ✕ Remove color
                  </button>

                  {/* Create */}
                  <button
                    onClick={() => {

                      if (
                        selectedColumnIndex !== null &&
                        selectedCardIndex !== null
                      ) {

                        if (selectedColumnIndex === -1) {

                          const updatedInbox = [...inboxCards];

                          if (updatedInbox[selectedCardIndex]) {

                            updatedInbox[selectedCardIndex] = {
                              ...updatedInbox[selectedCardIndex],
                              label: selectedLabelColor,
                            };

                            setInboxCards(updatedInbox);
                          }

                        } else {

                          const updatedBoards = [...boardData];

                          updatedBoards[selectedColumnIndex]!
                            .cards[selectedCardIndex]!
                            .label = selectedLabelColor;

                          setBoardData(updatedBoards);
                        }
                      }

                      setShowCreateLabel(false);
                      setShowLabels(false);

                    }}
                    className="
            mt-8
            bg-[#579DFF]
            hover:bg-[#85B8FF]
            text-black
            px-8
            py-3
            rounded-xl
            font-semibold
          "
                  >
                    Create
                  </button>
                </div>

              </div>

            </div>
          )}
          {showMembers && (

            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[999]">

              <div className="w-[430px] bg-[#2B2D33] rounded-2xl p-4">

                {/* HEADER */}
                <div className="flex items-center justify-center relative mb-5">

                  <h2 className="text-2xl font-semibold text-gray-300">
                    Change members
                  </h2>

                  <button
                    onClick={() => setShowMembers(false)}
                    className="absolute right-0 text-3xl text-gray-300"
                  >
                    ×
                  </button>

                </div>

                {/* SEARCH */}
                <input
                  type="text"
                  placeholder="Search members"
                  className="
          w-full
          bg-[#1D2125]
          border
          border-blue-400
          rounded-lg
          px-4
          py-3
          text-white
          placeholder:text-gray-400
          outline-none
          mb-6
        "
                />

                {/* HEADING */}
                <p className="text-gray-300 text-lg font-semibold mb-4">
                  Board members
                </p>

                {/* MEMBER CARD */}
                <div
                  className="
          bg-[#3A3D44]
          rounded-lg
          px-3
          py-2
          flex
          items-center
          gap-3
          hover:bg-[#4A4D55]
          transition
          cursor-pointer
        "
                >

                  <img
                    src="https://i.pravatar.cc/150?img=32"
                    alt="member"
                    className="w-14 h-14 rounded-full"
                  />

                  <p className="text-lg text-gray-200">
                    Manya Kothari
                  </p>

                </div>

              </div>

            </div>
          )}
          {showCover && (

            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[999]">

              <div className="w-[430px] max-h-[90vh] overflow-y-auto bg-[#2B2D33] rounded-2xl p-5">

                {/* HEADER */}
                <div className="flex items-center justify-center relative mb-6">

                  <h2 className="text-2xl font-semibold text-gray-300">
                    Cover
                  </h2>

                  <button
                    onClick={() => setShowCover(false)}
                    className="absolute right-0 text-3xl text-gray-300"
                  >
                    ×
                  </button>

                </div>

                {/* SIZE */}
                <p className="text-gray-300 text-xl font-semibold mb-4">
                  Size
                </p>

                <div className="flex gap-3 mb-8">

                  {/* HALF */}
                  <div
                    className="
            flex-1
            bg-[#3B3E45]
            rounded-lg
            p-2
            border
            border-gray-600
          "
                  >

                    <div className="bg-[#5A5D63] h-10 rounded-t-md mb-2" />

                    <div className="space-y-2 p-2">

                      <div className="h-2 bg-[#5A5D63] rounded w-[80%]" />

                      <div className="h-2 bg-[#5A5D63] rounded w-[60%]" />

                    </div>

                  </div>

                  {/* FULL */}
                  <div
                    className="
            flex-1
            bg-[#5A5D63]
            rounded-lg
            p-2
            border
            border-gray-600
            flex
            flex-col
            justify-end
          "
                  >

                    <div className="space-y-2 p-2 pb-3">

                      <div className="h-2 bg-[#2B2D33] rounded w-[80%]" />

                      <div className="h-2 bg-[#2B2D33] rounded w-[60%]" />

                    </div>

                  </div>

                </div>

                {/* COLORS */}
                <p className="text-gray-300 text-xl font-semibold mb-4">
                  Colors
                </p>

                <div className="grid grid-cols-5 gap-3">

                  {[
                    "#2E8B57",
                    "#B8860B",
                    "#CC5500",
                    "#C0392B",
                    "#8E44AD",

                    "#1565C0",
                    "#2E86AB",
                    "#5D8C1F",
                    "#A04080",
                    "#7B7D7D",
                  ].map((cover) => (

                    <div
                      key={cover}
                      onClick={() => {

                        if (
                          selectedColumnIndex !== null &&
                          selectedCardIndex !== null
                        ) if (selectedColumnIndex === -1) {
                          const updatedInbox = [...inboxCards];

                          const selectedInboxCard =
                            updatedInbox[selectedCardIndex];

                          if (!selectedInboxCard) return;

                          updatedInbox[selectedCardIndex] = {
                            ...selectedInboxCard,
                            coverColor: cover,
                          };

                          setInboxCards(updatedInbox);

                        } else {

                            const updatedBoards = [...boardData];

                            updatedBoards[selectedColumnIndex]!
                              .cards[selectedCardIndex]!
                              .coverColor = cover;

                            setBoardData(updatedBoards);
                          }

                        setShowCover(false);
                      }}
                      className="
              h-20
              rounded-lg
              cursor-pointer
              hover:scale-105
              transition
            "
                      style={{
                        background: cover,
                      }}
                    />

                  ))}

                </div>

              </div>

            </div>
          )}
        </main>
        );
}
