"use client";

import dynamic from "next/dynamic";
import "react-quill-new/dist/quill.snow.css";
import type { inferRouterOutputs } from "@trpc/server";
import {
  useState,
  useRef,
  type CSSProperties,
  type ReactNode,
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
} from "react";
import { useClerk, useSessionList, useUser } from "@clerk/nextjs";
import { useParams, useRouter } from "next/navigation";
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
} from "@hello-pangea/dnd";
import type { AppRouter } from "~/server/api/root";
import { api } from "~/trpc/react";

const ReactQuill = dynamic(
  () => import("react-quill-new"),
  { ssr: false }
);
export interface Card {
  id: string;
  title: string;
  completed: boolean;
  priority?: "high" | "medium" | "low";
  dueDate?: string;
  label: string;
  labelId?: string;
  description?: string;
  isArchived?: boolean;
  coverColor?: string;
  assigneeId?: string;
  assignee?: {
    id: string;
    email: string;
    name?: string | null;
    imageUrl?: string | null;
  };
  createdAt?: string;
  comments?: Array<{ body?: string | null; text?: string | null }>;
  labels?: Array<{ color?: string | null; name?: string | null }>;
  members?: Array<{ id?: string | null }>;
  lastActivity?: string;
}

export type Column = {
  id: string;
  title: string;
  color: string;
  cards: Card[];
};

type FilterState = {
  keyword: string;
  members: string[];
  status: string[];
  dueDate: string[];
  labels: string[];
  activity: string[];
  matchMode: "any" | "exact";
};

type ShareRole = "admin" | "member" | "observer";

type ShareBoardMember = {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  role: ShareRole;
  isCurrentUser?: boolean;
  subtitle?: string;
};

type ShareJoinRequest = {
  id: string;
  name: string;
  username: string;
};

type ShareSettings = {
  boardId: string;
  inviteToken: string | null;
  permission: ShareRole;
  members: ShareBoardMember[];
  joinRequests: ShareJoinRequest[];
};

const initialFilters: FilterState = {
  keyword: "",
  members: [],
  status: [],
  dueDate: [],
  labels: [],
  activity: [],
  matchMode: "any",
};

type CommentResponse = {
  id: string;
  body: string;
  cardId: string;
  userId: string;
  user?: {
    id: string;
    email: string;
    name?: string | null;
  };
  createdAt: string;
};

type RouterOutputs = inferRouterOutputs<AppRouter>;

type CardResponse = RouterOutputs["cards"]["getById"];

type BoardSummaryResponse = RouterOutputs["boards"]["list"][number];

type BoardDetailsResponse = RouterOutputs["boards"]["getById"];

type BoardMemberResponse = RouterOutputs["boards"]["getMembers"][number];

type BoardInboxResponse = RouterOutputs["boards"]["getInbox"];

type BoardLabel = RouterOutputs["labels"]["byBoard"][number];

type UserSearchResponse = RouterOutputs["users"]["searchByName"][number];

type NotificationResponse = RouterOutputs["notifications"]["list"][number];

type IntegrationResponse = RouterOutputs["integrations"]["list"][number];

type IntegrationProvider = IntegrationResponse["provider"];
type TodoProvider = IntegrationProvider | "mobile";

type WorkspaceResponse = RouterOutputs["workspaces"]["list"][number];
type WorkspaceBoard = NonNullable<WorkspaceResponse["boards"]>[number];

type AccountSwitcherAccount = {
  userId: string;
  sessionId?: string;
  name: string;
  email: string;
  imageUrl?: string;
};

type ClerkUserMinimal = {
  id?: string;
  primaryEmailAddress?: { emailAddress?: string } | null;
  imageUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  username?: string | null;
};

const accountHistoryStorageKey = "trelloAccountSwitcherHistory";

const readAccountHistory = (): AccountSwitcherAccount[] => {
  if (typeof window === "undefined") return [];

  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(accountHistoryStorageKey) ?? "[]"
    );

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (account): account is AccountSwitcherAccount =>
        typeof account?.userId === "string" &&
        typeof account?.name === "string" &&
        typeof account?.email === "string"
    );
  } catch {
    return [];
  }
};

const writeAccountHistory = (accounts: AccountSwitcherAccount[]) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(accountHistoryStorageKey, JSON.stringify(accounts));
};

const upsertAccountHistory = (
  accounts: AccountSwitcherAccount[],
  account: AccountSwitcherAccount
) => {
  const withoutDuplicate = accounts.filter(
    (existing) => existing.userId !== account.userId
  );
  return [account, ...withoutDuplicate].slice(0, 6);
};

const integrationDisplay: Record<
  TodoProvider,
  {
    label: string;
    shortLabel: string;
    border: string;
    text: string;
    className: string;
    description: string;
  }
> = {
  gmail: {
    label: "Gmail",
    shortLabel: "M",
    border: "border-[#579DFF]",
    text: "text-[#579DFF]",
    className: "left-4 top-0 h-24 w-24 text-4xl",
    description: "Capture starred emails and follow-ups as Inbox cards.",
  },
  google: {
    label: "Chrome extension",
    shortLabel: "C",
    border: "border-[#B08B00]",
    text: "text-[#4285F4]",
    className: "right-2 top-10 h-24 w-24 text-4xl",
    description: "Send links and page notes into Trello while browsing.",
  },
  slack: {
    label: "Slack",
    shortLabel: "S",
    border: "border-[#00C781]",
    text: "text-[#00C781]",
    className: "left-0 top-36 h-20 w-20 text-3xl",
    description: "Turn important messages into cards from your workspace.",
  },
  microsoft: {
    label: "Microsoft Teams",
    shortLabel: "T",
    border: "border-[#C97CFF]",
    text: "text-[#C97CFF]",
    className: "bottom-4 right-8 h-20 w-20 text-3xl",
    description: "Collect assigned Teams action items in your private Inbox.",
  },
  mobile: {
    label: "Mobile app",
    shortLabel: "P",
    border: "border-[#F7C600]",
    text: "text-[#F7C600]",
    className: "left-20 top-24 h-20 w-20 text-4xl",
    description: "Add tasks from your phone and keep them synced here.",
  },
};

const labelOptions = [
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
];
// Returns a stable droppable id for a column. If the column has a real id
// use `list-<id>` so server-backed lists map cleanly to droppables. If the
// column is a local fallback (no id) fall back to `local-<index>`.
const getColumnDropId = (column: Column, index: number) =>
  column?.id ? `list-${column.id}` : `local-${index}`;

const formatDueDate = (dueDate: string) => {
  const parsedDate = new Date(dueDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return dueDate;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsedDate);
};

const getMemberInitials = (fullName?: string | null) => {
  const nameParts = (fullName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (nameParts.length === 0) return "?";

  return nameParts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
};

const getUserDisplayName = (user?: {
  fullName?: string | null;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
} | null) => {
  if (!user) return "Trello member";

  const name =
    user.fullName ||
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username;

  return name || "Trello member";
};

const getUserHandle = (user?: {
  username?: string | null;
  primaryEmailAddress?: { emailAddress?: string | null } | null;
} | null) => {
  if (user?.username) return `@${user.username}`;

  const emailName = user?.primaryEmailAddress?.emailAddress?.split("@")[0];
  return emailName ? `@${emailName}` : "@trellomember";
};

type ShortcutSection = {
  title: string;
  description: ReactNode;
  keys: string[];
  showHelp?: boolean;
};

const shortcutSections: ShortcutSection[] = [
  {
    title: "Bulk select cards",
    keys: ["Shift", "Click"],
    description: (
      <>
        <p>
          When hovering over a card, pressing Shift + click will allow you to
          start bulk selecting cards in your Inbox and the current board
          displayed. Pressing Shift + click on a second card allows you to
          select a range of cards in a single list.
        </p>
        <p>
          Right clicking on any selected card or pressing "e" will display a
          bulk actions menu.
        </p>
      </>
    ),
  },
  {
    title: "Navigate cards",
    keys: ["<-", "down / J", "up / K", "->"],
    description:
      'Pressing the arrow keys will select adjacent cards on a board. Pressing "j" will select the card below the current card. Pressing "k" will select the card above the current card.',
  },
  {
    title: "Navigate card backs",
    keys: ["<- / K", "-> / J"],
    description:
      'Pressing the left and right arrow keys will open adjacent cards in a list. Pressing "j" or the right arrow will open the card below the current card. Pressing "k" or the left arrow will open the card above the current card.',
  },
  {
    title: "Copy card",
    keys: ["Command/Control", "C / V"],
    description:
      "When hovering over a card, pressing Control + C (Windows) or Command + C (Mac) will copy the card to your clipboard. Pasting by pressing Control + V (Windows) or Command + V (Mac) while hovering over a list will copy the card to the list. This will work between different boards.",
  },
  {
    title: "Move card",
    keys: ["Command/Control", "X / V"],
    description:
      "When hovering over a card, pressing Control + X (Windows) or Command + X (Mac) will copy card to your clipboard. Pasting by pressing Control + V (Windows) or Command + V (Mac) while hovering over a list will move the card to the list. This will work between different boards.",
  },
  {
    title: "Create new card with text",
    keys: ["Command/Control", "V"],
    description:
      'When on a board, create a new card with a copied link or text with "Control/Command + V".',
  },
  {
    title: "Attach link",
    keys: ["Command/Control", "V"],
    description:
      'When viewing a card, attach a copied link with "Control/Command + V".',
  },
  {
    title: "Toggle board menu",
    keys: ["]"],
    description:
      'Pressing "]" will collapse or expand the board menu, the sidebar on the right.',
  },
  {
    title: "Open header boards menu",
    keys: ["B"],
    description:
      'Pressing "b" lets you quickly search for boards. Navigate search results with the up and down arrows. Pressing enter with a board selected will open it.',
  },
  {
    title: "Focus search box",
    keys: ["/"],
    description:
      'Pressing "/" puts the cursor in the search box in the header.',
  },
  {
    title: "Archive card",
    keys: ["C"],
    description: 'Pressing "c" will archive a card.',
  },
  {
    title: "Due date",
    keys: ["D"],
    description: 'Pressing "d" will open the due date picker for a card.',
  },
  {
    title: "Add checklist",
    keys: ["-"],
    description: 'Pressing "-" will add a checklist to a card.',
  },
  {
    title: "Quick edit mode",
    keys: ["E"],
    description:
      'If hovering over a card, pressing "e" will open quick edit mode, which lets you quickly edit the title and other card attributes.',
  },
  {
    title: "Close menu / Cancel editing",
    keys: ["Esc"],
    description:
      'Pressing "esc" will close an open dialog window or pop-over or cancel edits and comments you are composing.',
  },
  {
    title: "Save text",
    keys: ["Command/Control", "Enter"],
    description:
      "Pressing Control + Enter (Windows) or Command + Enter (Mac) will save any text you are writing. This works when writing or editing comments, editing the card title, list title, description, and other things.",
  },
  {
    title: "Open card",
    keys: ["Enter"],
    description:
      'Pressing "enter" will open the currently selected card. Pressing "shift + enter" while submitting a card will open it immediately after creating it.',
  },
  {
    title: "Open card filter menu",
    keys: ["F"],
    description:
      'Use "f" to open the card filter menu. The search by title input is automatically focused.',
  },
  {
    title: "Label",
    keys: ["L"],
    description: (
      <>
        <p>
          Pressing "l" opens a pop-over of the available labels. Clicking a
          label will add or remove it from the card.
        </p>
        <p>
          Pressing one of the following number keys, will apply or remove that
          label.
        </p>
      </>
    ),
  },
  {
    title: "Toggle label names",
    keys: [";"],
    description:
      'Pressing the semicolon key ";" shows or hides the names of labels on a board. You can also click any label on a board to toggle this.',
  },
  {
    title: "Add / remove members",
    keys: ["M"],
    description:
      "Pressing \"m\" opens the add / remove members menu. Clicking a member's avatar will assign or unassign that person.",
  },
  {
    title: "Insert new card",
    keys: ["N"],
    description:
      'Pressing "n" opens a pop-over that allows you to add a card after the currently selected card, or in an empty list.',
  },
  {
    title: "Move card to adjacent list",
    keys: [",", ".", "<", ">"],
    description:
      'Pressing "," or "." will move a card to the bottom of the adjacent left or right list. Pressing the left or right angle brackets (< and >) will move a card to the top of the adjacent left or right list.',
  },
  {
    title: "My cards filter",
    keys: ["Q"],
    description: 'Pressing the "q" key toggles the "cards assigned to me" filter.',
  },
  {
    title: "Watch",
    keys: ["S"],
    description:
      'Pressing "s" will allow you to watch or unwatch a card. Watching a card will notify you of actions related to the card.',
  },
  {
    title: "Assign self",
    keys: ["Space"],
    description: 'Pressing "space" will assign (or unassign) yourself to a card.',
  },
  {
    title: "Undo action",
    keys: ["Z"],
    showHelp: true,
    description: 'Pressing "Z" will undo your last action on a card.',
  },
  {
    title: "Redo action",
    keys: ["Shift", "Z"],
    showHelp: true,
    description:
      'After undoing an action, pressing "Shift + Z" will redo the last action that was undone.',
  },
  {
    title: "Repeat action",
    keys: ["R"],
    showHelp: true,
    description:
      'When viewing or hovering over a card, pressing "R" will repeat your last action from a different card.',
  },
  {
    title: "Scroll sideways",
    keys: ["Shift", "Scroll"],
    description:
      'Hold "Shift" while scrolling with your mouse to scroll left and right on a board.',
  },
];

const labelShortcutRows = [
  ["1", "Green"],
  ["2", "Yellow"],
  ["3", "Orange"],
  ["4", "Red"],
  ["5", "Purple"],
  ["6", "Blue"],
  ["7", "Sky"],
  ["8", "Lime"],
  ["9", "Pink"],
  ["0", "Black"],
];

const workspaceTypes = [
  "Education",
  "Human Resources",
  "Engineering-IT",
  "Sales CRM",
  "Small Business",
  "Marketing",
  "Operations",
  "Other",
];

const educationTemplates = [
  "Teaching: Weekly Planning",
  "Lesson Planning",
  "Learn A Language",
  "Syllabus Template",
];

const boardBackgrounds = [
  "bg-[linear-gradient(135deg,#1d4ed8,#38bdf8)]",
  "bg-[linear-gradient(135deg,#0f172a,#475569)]",
  "bg-[linear-gradient(135deg,#92400e,#f97316)]",
  "bg-[linear-gradient(135deg,#581c87,#ec4899)]",
];

const boardColors = [
  "#173B6D",
  "#2E86AB",
  "#0C66E4",
  "#7D4E98",
  "#C97CFF",
];

const BOARD_BACKGROUND_STORAGE_KEY = "boardBackground";

const DEFAULT_BOARD_BACKGROUND =
  "linear-gradient(135deg,#4c1d95 0%,#7c3aed 50%,#2563eb 100%)";

type BoardBackgroundSelection =
  | { kind: "default" }
  | { kind: "color"; value: string }
  | { kind: "image"; value: string; label?: string };

const soothingBoardColors = [
  "#F5F7FA",
  "#E8F0FE",
  "#DCECFB",
  "#F8EDEB",
  "#FFF3B0",
  "#D8F3DC",
  "#E0FBFC",
  "#CDB4DB",
  "#A8DADC",
  "#BDE0FE",
  "#E9EDC9",
  "#CCD5AE",
];

const boardPhotoBackgrounds = [
  {
    label: "Nature landscape",
    url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Mountains",
    url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Beach",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Forest",
    url: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Waterfall",
    url: "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Lake",
    url: "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Sunset",
    url: "https://images.unsplash.com/photo-1501973801540-537f08ccae7b?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Historical monument",
    url: "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Architecture",
    url: "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=900&q=80",
  },
  {
    label: "Minimal wallpaper",
    url: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=80",
  },
];

function ShortcutKey({ value }: { value: string }) {
  return (
    <span className="inline-flex min-h-10 min-w-12 items-center justify-center rounded-md border border-[#1E2228] bg-[#2F3136] px-3 text-lg font-bold text-[#D5D6DA] shadow-[inset_0_-1px_0_rgba(0,0,0,0.5)]">
      {value}
    </span>
  );
}

function KeyboardShortcutsModal({
  shortcutsEnabled,
  onClose,
  onToggleShortcuts,
}: {
  shortcutsEnabled: boolean;
  onClose: () => void;
  onToggleShortcuts: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[1200] flex items-start justify-center bg-black/60 px-4 py-2">
      <div className="max-h-[94vh] w-[760px] overflow-y-auto rounded-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
        <div className="sticky top-0 z-10 border-b border-[#45484F] bg-[#282A2E] px-8 py-6">
          <div className="flex items-center justify-between gap-6">
            <h2 className="text-2xl font-bold tracking-tight">
              Keyboard shortcuts
            </h2>

            <div className="flex items-center gap-4">
              <span className="text-lg font-semibold">
                Shortcuts {shortcutsEnabled ? "enabled" : "disabled"}
              </span>
              <button
                type="button"
                onClick={onToggleShortcuts}
                className={`flex h-6 w-12 items-center rounded-full px-1 transition ${
                  shortcutsEnabled
                    ? "justify-end bg-[#9BD54A]"
                    : "justify-start bg-[#6D7179]"
                }`}
                aria-pressed={shortcutsEnabled}
                aria-label={
                  shortcutsEnabled
                    ? "Disable keyboard shortcuts"
                    : "Enable keyboard shortcuts"
                }
              >
                {shortcutsEnabled && (
                  <span className="mr-1 text-sm font-bold text-[#1D2125]">
                    v
                  </span>
                )}
                <span className="h-4 w-4 rounded-full bg-[#1D2125]" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-4xl leading-none text-[#AEB0B6] hover:text-white"
                aria-label="Close keyboard shortcuts"
              >
                x
              </button>
            </div>
          </div>
        </div>

        <div className="px-8 pb-6">
          {shortcutSections.map((section) => (
            <section
              key={section.title}
              className="border-b border-[#3E424A] py-5"
            >
              <div className="mb-3 flex items-start justify-between gap-5">
                <h3 className="text-xl font-bold">
                  {section.title}
                  {section.showHelp && (
                    <span className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#579DFF] text-sm text-[#579DFF]">
                      ?
                    </span>
                  )}
                </h3>
                <div className="flex flex-wrap justify-end gap-3">
                  {section.keys.map((key) => (
                    <ShortcutKey key={`${section.title}-${key}`} value={key} />
                  ))}
                </div>
              </div>

              <div className="space-y-3 text-lg leading-7 text-[#C7C9CE]">
                {typeof section.description === "string" ? (
                  <p>{section.description}</p>
                ) : (
                  section.description
                )}
              </div>

              {section.title === "Label" && (
                <table className="mt-4 w-full border-collapse text-lg">
                  <thead>
                    <tr className="bg-[#36383D]">
                      <th className="border border-[#45484F] px-4 py-3 text-center font-bold">
                        Key
                      </th>
                      <th className="border border-[#45484F] px-4 py-3 text-center font-bold">
                        Label color
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {labelShortcutRows.map(([key, color]) => (
                      <tr key={key}>
                        <td className="w-[35%] border border-[#33363C] px-4 py-2">
                          {key}
                        </td>
                        <td className="border border-[#33363C] px-4 py-2">
                          {color}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}




const getBoardBackgroundStyle = (
  selection: BoardBackgroundSelection
): CSSProperties => {
  if (selection.kind === "image") {
    return {
      backgroundImage: `linear-gradient(rgba(8,10,14,0.12),rgba(8,10,14,0.12)), url("${selection.value}")`,
      backgroundPosition: "center",
      backgroundSize: "cover",
      backgroundRepeat: "no-repeat",
    };
  }

  if (selection.kind === "color") {
    return {
      backgroundColor: selection.value,
    };
  }

  return {
    backgroundImage: DEFAULT_BOARD_BACKGROUND,
  };
};

function BackgroundPreview({
  selection,
}: {
  selection: BoardBackgroundSelection;
}) {
  const label =
    selection.kind === "image"
      ? selection.label ?? "Custom image"
      : selection.kind === "color"
        ? selection.value
        : "Default gradient";

  return (
    <div className="rounded-xl border border-[#45484F] bg-[#202329] p-2">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#9FA3AA]">
        Current background
      </p>
      <div
        className="h-20 rounded-lg bg-cover bg-center transition-all duration-300"
        style={getBoardBackgroundStyle(selection)}
      />
      <p className="mt-2 truncate text-xs text-[#BFC3C9]">{label}</p>
    </div>
  );
}

function PhotosTab({
  selected,
  onSelect,
}: {
  selected: BoardBackgroundSelection;
  onSelect: (selection: BoardBackgroundSelection) => void;
}) {
  const [loadedCount, setLoadedCount] = useState(0);
  const isLoading = loadedCount < Math.min(3, boardPhotoBackgrounds.length);

  return (
    <div className="space-y-3">
      {isLoading && (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-lg bg-[#3A3D44]"
            />
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {boardPhotoBackgrounds.map((photo) => {
          const isSelected =
            selected.kind === "image" && selected.value === photo.url;

          return (
            <button
              key={photo.url}
              type="button"
              onClick={() =>
                onSelect({
                  kind: "image",
                  value: photo.url,
                  label: photo.label,
                })
              }
              className={`group relative h-20 overflow-hidden rounded-lg border-2 bg-[#34373C] transition duration-150 hover:scale-[1.015] hover:brightness-110 ${
                isSelected ? "border-[#85B8FF]" : "border-transparent"
              }`}
              aria-label={`Use ${photo.label} background`}
            >
              <img
                src={photo.url}
                alt=""
                loading="lazy"
                onLoad={() => setLoadedCount((count) => count + 1)}
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 bg-black/45 px-2 py-1 text-left text-[11px] font-semibold text-white opacity-0 transition duration-150 group-hover:opacity-100">
                {photo.label}
              </span>
              {isSelected && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#85B8FF] text-xs font-bold text-black">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ColorsTab({
  selected,
  onSelect,
}: {
  selected: BoardBackgroundSelection;
  onSelect: (selection: BoardBackgroundSelection) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {soothingBoardColors.map((color) => {
        const isSelected = selected.kind === "color" && selected.value === color;

        return (
          <button
            key={color}
            type="button"
            onClick={() => onSelect({ kind: "color", value: color })}
            className={`flex h-14 items-center justify-center rounded-lg border-2 text-sm font-bold text-[#172B4D] transition duration-150 hover:scale-[1.03] ${
              isSelected ? "border-[#85B8FF]" : "border-transparent"
            }`}
            style={{ backgroundColor: color }}
            aria-label={`Use ${color} background`}
          >
            {isSelected ? "✓" : ""}
          </button>
        );
      })}
    </div>
  );
}

function CustomUploadTab({
  selected,
  onSelect,
}: {
  selected: BoardBackgroundSelection;
  onSelect: (selection: BoardBackgroundSelection) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;

      onSelect({
        kind: "image",
        value: reader.result,
        label: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex h-24 w-full items-center justify-center rounded-xl border border-dashed border-[#62666F] bg-[#34373C] text-4xl font-light text-[#AEB0B6] transition duration-150 hover:border-[#85B8FF] hover:bg-[#3B3D42]"
      >
        +
      </button>
      {selected.kind === "image" && selected.value.startsWith("data:") && (
        <div
          className="h-28 rounded-xl bg-cover bg-center"
          style={{ backgroundImage: `url("${selected.value}")` }}
        />
      )}
      <p className="text-xs leading-5 text-[#AEB0B6]">
        Choose an image from your Desktop, Downloads, Documents, or any local
        folder.
      </p>
    </div>
  );
}

function ChangeBackgroundPanel({
  selection,
  onSelect,
  onClose,
}: {
  selection: BoardBackgroundSelection;
  onSelect: (selection: BoardBackgroundSelection) => void;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<"photos" | "colors" | "custom" | null>(
    null
  );

  const title =
    activeTab === "photos"
      ? "Photos"
      : activeTab === "colors"
        ? "Colors"
        : activeTab === "custom"
          ? "Custom"
          : "Change background";

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 px-3">
      <div className="max-h-[84vh] w-full max-w-[420px] overflow-y-auto rounded-xl bg-[#282A2E] p-4 text-[#D5D6DA] shadow-2xl ring-1 ring-black/30">
        <div className="mb-4 flex h-8 items-center justify-between">
          <button
            type="button"
            onClick={() => (activeTab ? setActiveTab(null) : onClose())}
            className="flex h-7 w-7 items-center justify-center rounded text-lg text-[#C7C9CE] transition-colors duration-150 hover:bg-[#3B3D42]"
            aria-label={activeTab ? "Back" : "Close background picker"}
          >
            {"<"}
          </button>
          <h2 className="text-[17px] font-bold text-[#C7C9CE]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-xl leading-none text-[#C7C9CE] transition-colors duration-150 hover:bg-[#3B3D42] hover:text-white"
            aria-label="Close background picker"
          >
            ×
          </button>
        </div>

        {!activeTab ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("photos")}
                className="group text-left"
              >
                <div className="grid h-[104px] grid-cols-2 gap-1 overflow-hidden rounded-xl bg-[#34373C] p-1 transition duration-150 group-hover:brightness-110">
                  {boardPhotoBackgrounds.slice(0, 4).map((photo) => (
                    <img
                      key={photo.url}
                      src={photo.url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full rounded-md object-cover"
                    />
                  ))}
                </div>
                <p className="mt-2 text-center text-[15px] font-semibold text-[#BFC3C9]">
                  Photos
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("colors")}
                className="group text-left"
              >
                <div className="flex h-[104px] flex-col justify-center gap-3 rounded-xl bg-[#145F91] p-3 transition duration-150 group-hover:brightness-110">
                  <div className="h-8 rounded bg-[linear-gradient(135deg,#CDB4DB,#7C3AED)]" />
                  <div className="h-8 rounded bg-[linear-gradient(135deg,#E83E8C,#FF7A70)]" />
                </div>
                <p className="mt-2 text-center text-[15px] font-semibold text-[#BFC3C9]">
                  Colors
                </p>
              </button>
            </div>

            <div className="h-px bg-[#45484F]" />

            <div>
              <h3 className="mb-2 text-[16px] font-bold text-[#D5D6DA]">
                Custom
              </h3>
              <CustomUploadTab selected={selection} onSelect={onSelect} />
            </div>

            <BackgroundPreview selection={selection} />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSelect({ kind: "color", value: "#1F2937" })}
                className="flex-1 rounded-lg border border-[#45484F] px-3 py-2 text-xs font-semibold text-[#C7C9CE] transition duration-150 hover:bg-[#34373C]"
              >
                Remove Background
              </button>
              <button
                type="button"
                onClick={() => onSelect({ kind: "default" })}
                className="flex-1 rounded-lg bg-[#579DFF] px-3 py-2 text-xs font-semibold text-black transition duration-150 hover:bg-[#85B8FF]"
              >
                Reset to Default
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {activeTab === "photos" && (
              <PhotosTab selected={selection} onSelect={onSelect} />
            )}
            {activeTab === "colors" && (
              <ColorsTab selected={selection} onSelect={onSelect} />
            )}
            {activeTab === "custom" && (
              <CustomUploadTab selected={selection} onSelect={onSelect} />
            )}
            <BackgroundPreview selection={selection} />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSelect({ kind: "color", value: "#1F2937" })}
                className="flex-1 rounded-lg border border-[#45484F] px-3 py-2 text-xs font-semibold text-[#C7C9CE] transition duration-150 hover:bg-[#34373C]"
              >
                Remove Background
              </button>
              <button
                type="button"
                onClick={() => onSelect({ kind: "default" })}
                className="flex-1 rounded-lg bg-[#579DFF] px-3 py-2 text-xs font-semibold text-black transition duration-150 hover:bg-[#85B8FF]"
              >
                Reset to Default
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ChangeBackgroundDrawer({
  selection,
  onSelect,
  onClose,
}: {
  selection: BoardBackgroundSelection;
  onSelect: (selection: BoardBackgroundSelection) => void;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<"photos" | "colors" | "custom">(
    "photos"
  );

  return (
    <div className="fixed inset-0 z-[1500] bg-black/30">
      <style>{`
        @keyframes boardBackgroundDrawerIn {
          from { opacity: 0; transform: translateX(24px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        aria-label="Close background drawer overlay"
      />
      <aside className="absolute right-3 top-3 z-[1510] h-[calc(100%-24px)] w-[min(320px,calc(100vw-24px))] overflow-hidden rounded-2xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl ring-1 ring-black/40 [animation:boardBackgroundDrawerIn_0.18s_ease-out]">
        <div className="flex h-12 items-center justify-between border-b border-[#3B3D42] px-4">
          <h2 className="text-[16px] font-bold text-[#D5D6DA]">
            Change Background
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-xl leading-none text-[#BFC3C9] transition-colors duration-150 hover:bg-[#3B3D42] hover:text-white"
            aria-label="Close Change Background"
          >
            ×
          </button>
        </div>

        <div className="flex gap-1 border-b border-[#3B3D42] px-3 py-2">
          {[
            { key: "photos", label: "Photos" },
            { key: "colors", label: "Colors" },
            { key: "custom", label: "Custom" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setActiveTab(tab.key as "photos" | "colors" | "custom")
              }
              className={`flex-1 rounded-md px-2 py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
                activeTab === tab.key
                  ? "bg-[#1D4E9E] text-[#85B8FF]"
                  : "text-[#BFC3C9] hover:bg-[#3B3D42]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="h-[calc(100%-96px)] space-y-4 overflow-y-auto p-3">
          <BackgroundPreview selection={selection} />

          {activeTab === "photos" && (
            <PhotosTab selected={selection} onSelect={onSelect} />
          )}
          {activeTab === "colors" && (
            <ColorsTab selected={selection} onSelect={onSelect} />
          )}
          {activeTab === "custom" && (
            <CustomUploadTab selected={selection} onSelect={onSelect} />
          )}

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => onSelect({ kind: "color", value: "#1F2937" })}
              className="rounded-lg border border-[#45484F] px-3 py-2 text-xs font-semibold text-[#C7C9CE] transition duration-150 hover:bg-[#34373C]"
            >
              Remove Background
            </button>
            <button
              type="button"
              onClick={() => onSelect({ kind: "default" })}
              className="rounded-lg bg-[#579DFF] px-3 py-2 text-xs font-semibold text-black transition duration-150 hover:bg-[#85B8FF]"
            >
              Reset to Default Background
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

const toggleFilterValue = (values: string[], value: string) =>
  values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];

const getCardLabelValues = (card: Card) => {
  const labels = card.labels?.flatMap((label) =>
    [label.color, label.name].filter((value): value is string => Boolean(value))
  ) ?? [];

  return [...labels, card.label, card.labelId].filter(
    (value): value is string => Boolean(value)
  );
};

const getCardMemberValues = (card: Card) => {
  const members = card.members?.map((member) => member.id).filter(
    (value): value is string => Boolean(value)
  ) ?? [];

  return [...members, card.assigneeId].filter(
    (value): value is string => Boolean(value)
  );
};

const isWithinDays = (dateValue: string | undefined, days: number) => {
  if (!dateValue) return false;

  const dueDate = new Date(dateValue);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const limit = new Date(today);
  limit.setDate(today.getDate() + days);

  return dueDate >= today && dueDate <= limit;
};

const isOverdue = (dateValue: string | undefined) => {
  if (!dateValue) return false;

  const dueDate = new Date(dateValue);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return dueDate < today;
};

const isActiveWithinDays = (
  dateValue: string | undefined,
  days: number
) => {
  if (!dateValue) return false;

  const activityDate = new Date(dateValue);
  const today = new Date();
  const limit = new Date(today);
  limit.setDate(today.getDate() - days);

  return activityDate >= limit;
};

const cardMatchesFilters = (
  card: Card,
  filters: FilterState,
  currentUserId: string
) => {
  const keyword = filters.keyword.trim().toLowerCase();

  if (keyword) {
    const searchableText = [
      card.title,
      card.description,
      card.label,
      card.labelId,
      ...getCardLabelValues(card),
      ...(card.comments ?? []).map(
        (comment) => comment.body ?? comment.text ?? ""
      ),
    ]
      .join(" ")
      .toLowerCase();

    if (!searchableText.includes(keyword)) return false;
  }

  if (filters.members.length > 0) {
    const cardMembers = getCardMemberValues(card);
    const checks = filters.members.map((memberFilter) => {
      if (memberFilter === "none") return cardMembers.length === 0;
      if (memberFilter === "me") return Boolean(currentUserId) && cardMembers.includes(currentUserId);
      return cardMembers.includes(memberFilter);
    });

    if (filters.matchMode === "exact" ? !checks.every(Boolean) : !checks.some(Boolean)) {
      return false;
    }
  }

  if (filters.status.length > 0) {
    const checks = filters.status.map((statusFilter) =>
      statusFilter === "complete" ? card.completed : !card.completed
    );

    if (!checks.some(Boolean)) return false;
  }

  if (filters.dueDate.length > 0) {
    const checks = filters.dueDate.map((dueFilter) => {
      if (dueFilter === "none") return !card.dueDate;
      if (dueFilter === "overdue") return isOverdue(card.dueDate);
      if (dueFilter === "day") return isWithinDays(card.dueDate, 1);
      if (dueFilter === "week") return isWithinDays(card.dueDate, 7);
      if (dueFilter === "month") return isWithinDays(card.dueDate, 30);
      return false;
    });

    if (!checks.some(Boolean)) return false;
  }

  if (filters.labels.length > 0) {
    const cardLabels = getCardLabelValues(card).map((label) =>
      label.toLowerCase()
    );
    const checks = filters.labels.map((labelFilter) => {
      if (labelFilter === "none") return cardLabels.length === 0;

      return cardLabels.includes(labelFilter.toLowerCase());
    });

    if (filters.matchMode === "exact" ? !checks.every(Boolean) : !checks.some(Boolean)) {
      return false;
    }
  }

  if (filters.activity.length > 0) {
    const activityDate = card.lastActivity ?? card.createdAt;
    const checks = filters.activity.map((activityFilter) => {
      if (activityFilter === "week") return isActiveWithinDays(activityDate, 7);
      if (activityFilter === "two-weeks") return isActiveWithinDays(activityDate, 14);
      if (activityFilter === "four-weeks") return isActiveWithinDays(activityDate, 28);
      if (activityFilter === "without-four-weeks") {
        return !activityDate || !isActiveWithinDays(activityDate, 28);
      }
      return false;
    });

    if (!checks.some(Boolean)) return false;
  }

  return true;
};

const getActiveFilterCount = (filters: FilterState) =>
  (filters.keyword.trim() ? 1 : 0) +
  filters.members.length +
  filters.status.length +
  filters.dueDate.length +
  filters.labels.length +
  filters.activity.length;

const mapBoardDetailsToColumns = (board: BoardDetailsResponse): Column[] => {
  const palette = ["bg-[#2B313A]", "bg-[#146C43]", "bg-black"];

  return board.lists.map((list, listIndex) => ({
    id: list.id,
    title: list.title,
    color: palette[listIndex % palette.length] ?? "bg-[#2B313A]",
    cards: list.cards.map((card) => ({
      id: card.id,
      title: card.title,
      completed: false,
      priority: "medium",
      dueDate: card.dueDate,
      coverColor: card.coverColor ?? "",
      label: card.label ?? "",
      labelId: card.labelId,
      assigneeId: card.assigneeId,
      assignee: card.assignee,
      description: card.description ?? "",
      isArchived: card.isArchived,
      createdAt: card.createdAt,
    })),
  }));
};

const mapInboxCards = (inbox: BoardInboxResponse): Card[] =>
  inbox.cards.map((card) => ({
    id: card.id,
    title: card.title,
    completed: false,
    priority: "medium",
    dueDate: card.dueDate,
    coverColor: card.coverColor ?? "",
    label: card.label ?? "",
    labelId: card.labelId,
    assigneeId: card.assigneeId,
    assignee: card.assignee,
    description: card.description ?? "",
    isArchived: card.isArchived,
    createdAt: card.createdAt,
  }));

export default function HomePage({
  initialBoardData,
  initialBoardTitle,
  boardId: propBoardId,
}: {
  initialBoardData?: Column[];
  initialBoardTitle?: string;
  boardId?: string;
}) {
  const params = useParams();
  const router = useRouter();
  const { user } = useUser();
  const clerkUser = user as ClerkUserMinimal | undefined;
  const clerk = useClerk();
  const sessionList = useSessionList();
  const currentUserId = clerkUser?.id ?? "";
  const currentUserName = getUserDisplayName(clerkUser);
  const currentUserEmail =
    clerkUser?.primaryEmailAddress?.emailAddress ??
    `${currentUserId || "user"}@clerk.local`;
  const currentUserHandle = getUserHandle(clerkUser);
  const currentUserInitials = getMemberInitials(currentUserName);
  const currentAccount: AccountSwitcherAccount | null = user
    ? {
        userId: user.id,
        sessionId: clerk.session?.id,
        name: currentUserName,
        email: currentUserEmail,
        imageUrl: user.imageUrl,
      }
    : null;
  const boardId = propBoardId || (params?.id as string) || "";
  const trpcUtils = api.useUtils();
  const recentBoardsQuery = api.boards.list.useQuery();
  const boardDetailsQuery = api.boards.getById.useQuery(
    { id: boardId },
    { enabled: Boolean(boardId) }
  );
  const boardMembersQuery = api.boards.getMembers.useQuery(
    { id: boardId },
    { enabled: Boolean(boardId) }
  );
  const inboxQuery = api.boards.getInbox.useQuery(
    { id: boardId },
    { enabled: Boolean(boardId) }
  );
  const archivedInboxQuery = api.boards.getArchivedInbox.useQuery(
    { id: boardId },
    { enabled: Boolean(boardId) }
  );
  const createBoardMutation = api.boards.create.useMutation();
  const renameBoardMutation = api.boards.rename.useMutation();
  const deleteBoardMutation = api.boards.delete.useMutation();
  const toggleBoardStarMutation = api.boards.toggleStar.useMutation();
  const addBoardMemberMutation = api.boards.addMember.useMutation();
  const removeBoardMemberMutation = api.boards.removeMember.useMutation();
  const createBoardInviteLinkMutation = api.boards.createInviteLink.useMutation();
  const revokeBoardInviteLinkMutation = api.boards.revokeInviteLink.useMutation();
  const createCardMutation = api.cards.create.useMutation();
  const updateCardMutation = api.cards.update.useMutation();
  const deleteCardMutation = api.cards.delete.useMutation();
  const reorderCardsMutation = api.cards.reorder.useMutation();
  const createCommentMutation = api.comments.create.useMutation();
  const updateCommentMutation = api.comments.update.useMutation();
  const deleteCommentMutation = api.comments.delete.useMutation();
  const createLabelMutation = api.labels.create.useMutation();
  const updateLabelMutation = api.labels.update.useMutation();
  const deleteLabelMutation = api.labels.delete.useMutation();
  const createListMutation = api.lists.create.useMutation();
  const notificationsQuery = api.notifications.list.useQuery({
    userId: currentUserId,
  }, { enabled: Boolean(currentUserId) });
  const createNotificationMutation = api.notifications.create.useMutation();
  const markNotificationReadMutation = api.notifications.markRead.useMutation();
  const markAllNotificationsReadMutation =
    api.notifications.markAllRead.useMutation();
  const deleteNotificationMutation = api.notifications.delete.useMutation();
  const integrationsQuery = api.integrations.list.useQuery({
    userId: currentUserId,
  }, { enabled: Boolean(currentUserId) });
  const connectIntegrationMutation = api.integrations.connect.useMutation();
  const disconnectIntegrationMutation =
    api.integrations.disconnect.useMutation();
  const workspacesQuery = api.workspaces.list.useQuery();
  const createWorkspaceMutation = api.workspaces.create.useMutation();
  
  const [inboxCards, setInboxCards] = useState<Card[]>([]);
  const [inboxListId, setInboxListId] = useState<string | null>(null);

  const [showInboxCardInput, setShowInboxCardInput] = useState(false);

  const [showInboxMenu, setShowInboxMenu] = useState(false);

  const [activeInboxSubmenu, setActiveInboxSubmenu] = useState<
    "sort" | "addFrom" | null
  >(null);

  const [showArchivedInbox, setShowArchivedInbox] = useState(false);

  const [showInboxBackgroundPicker, setShowInboxBackgroundPicker] =
    useState(false);

  const [showInboxSettings, setShowInboxSettings] = useState(false);

  const [activeInboxAddFromDialog, setActiveInboxAddFromDialog] = useState<
    "email" | "webpages" | "slack" | "teams" | null
  >(null);

  const [archivedInboxSearch, setArchivedInboxSearch] = useState("");

  const [inboxBackgroundColor, setInboxBackgroundColor] = useState("#183153");

  const [boardBackgroundSelection, setBoardBackgroundSelection] =
    useState<BoardBackgroundSelection>({ kind: "default" });

  const inboxMenuRef = useRef<HTMLDivElement | null>(null);

  const inboxMenuButtonRef = useRef<HTMLButtonElement | null>(null);

  const [showConsolidatePanel, setShowConsolidatePanel] = useState(false);

  const [hasRestoredConsolidatePanel, setHasRestoredConsolidatePanel] =
    useState(false);

  const [inboxTitle, setInboxTitle] = useState(initialBoardTitle || "");

  const [boardTitle, setBoardTitle] = useState(initialBoardTitle || "My Trello board");

  const [showBoardActions, setShowBoardActions] = useState(false);

  const [showBoardBackgroundDrawer, setShowBoardBackgroundDrawer] =
    useState(false);

  const [showRenameBoard, setShowRenameBoard] = useState(false);

  const [renameBoardTitle, setRenameBoardTitle] = useState(initialBoardTitle || "");

  const [isRenamingBoard, setIsRenamingBoard] = useState(false);

  const [isDeletingBoard, setIsDeletingBoard] = useState(false);

  const [darkMode, setDarkMode] = useState(true);

  const [themePreference, setThemePreference] = useState<
    "light" | "dark" | "system"
  >("dark");

  const [activeView, setActiveView] = useState<"inbox" | "planner" | "board" | "switch">("planner");

  const [hasRestoredActiveView, setHasRestoredActiveView] = useState(false);

  const [isBoardStarred, setIsBoardStarred] = useState(false);

  const [showCover, setShowCover] = useState(false);

  const [showMembers, setShowMembers] = useState(false);

  const [showBoardMembers, setShowBoardMembers] = useState(false);

  const [showShareModal, setShowShareModal] = useState(false);

  const [newBoardMemberName, setNewBoardMemberName] = useState("");

  const [boardMemberError, setBoardMemberError] = useState("");

  const [shareMemberName, setShareMemberName] = useState("");

  const [shareInviteRole, setShareInviteRole] = useState<ShareRole>("member");

  const [shareLinkPermission, setShareLinkPermission] =
    useState<ShareRole>("member");

  const [shareInviteToken, setShareInviteToken] = useState<string | null>(null);

  const [shareMembers, setShareMembers] = useState<ShareBoardMember[]>([]);

  const [shareJoinRequests, setShareJoinRequests] = useState<ShareJoinRequest[]>([]);

  const [shareActiveTab, setShareActiveTab] = useState<"members" | "requests">(
    "members"
  );

  const [shareToast, setShareToast] = useState("");

  const [shareSearchResults, setShareSearchResults] = useState<UserSearchResponse[]>([]);

  const [shareError, setShareError] = useState("");

  const [isSearchingShareMembers, setIsSearchingShareMembers] = useState(false);

  const [addingShareMemberId, setAddingShareMemberId] = useState<string | null>(null);

  const [isAddingBoardMember, setIsAddingBoardMember] = useState(false);

  const [removingBoardMemberId, setRemovingBoardMemberId] = useState<string | null>(null);

  const [showRenameCard, setShowRenameCard] = useState(false);

  const [renameCardTitle, setRenameCardTitle] = useState("");

  const [isRenamingCard, setIsRenamingCard] = useState(false);

  useEffect(() => {
    const storedView = window.localStorage.getItem("activeView");

    if (
      storedView === "inbox" ||
      storedView === "planner" ||
      storedView === "board" ||
      storedView === "switch"
    ) {
      setActiveView(storedView);
    }

    setHasRestoredActiveView(true);
  }, []);

  useEffect(() => {
    if (!hasRestoredActiveView) return;
    window.localStorage.setItem("activeView", activeView);
  }, [activeView, hasRestoredActiveView]);

  useEffect(() => {
    const storedBackground = window.localStorage.getItem(
      BOARD_BACKGROUND_STORAGE_KEY
    ) ?? window.localStorage.getItem("trello-board-background");

    if (!storedBackground) return;

    try {
      const parsed = JSON.parse(storedBackground) as BoardBackgroundSelection;

      if (
        parsed.kind === "default" ||
        (parsed.kind === "color" && typeof parsed.value === "string") ||
        (parsed.kind === "image" && typeof parsed.value === "string")
      ) {
        setBoardBackgroundSelection(parsed);
      }
    } catch {
      window.localStorage.removeItem(BOARD_BACKGROUND_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    const storedCollapsed = window.localStorage.getItem(
      "trello-inbox-collapsed"
    );

    setShowConsolidatePanel(storedCollapsed === "false");
    setHasRestoredConsolidatePanel(true);
  }, []);

  useEffect(() => {
    if (!hasRestoredConsolidatePanel) return;
    window.localStorage.setItem(
      "trello-inbox-collapsed",
      String(!showConsolidatePanel)
    );
  }, [hasRestoredConsolidatePanel, showConsolidatePanel]);

  useEffect(() => {
    if (!showInboxMenu) return;

    const closeOnOutsideClick = (event: globalThis.MouseEvent) => {
      const target = event.target as Node;

      if (
        inboxMenuRef.current?.contains(target) ||
        inboxMenuButtonRef.current?.contains(target)
      ) {
        return;
      }

      setShowInboxMenu(false);
      setActiveInboxSubmenu(null);
    };

    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;

      setShowInboxMenu(false);
      setActiveInboxSubmenu(null);
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showInboxMenu]);

  const [boardLabels, setBoardLabels] = useState<BoardLabel[]>([]);

  const [boardMembers, setBoardMembers] = useState<BoardMemberResponse[]>([]);

  const shareStorageKey = boardId ? `trello-share-settings:${boardId}` : "";

  const appBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    "http://localhost:3000";

  const shareLink =
    boardId && shareInviteToken
      ? `${appBaseUrl}/board/${boardId}?invite=${shareInviteToken}`
      : "";

  const showShareToast = (message: string) => {
    setShareToast(message);
    window.setTimeout(() => setShareToast(""), 2200);
  };

  const normalizeShareRole = (role?: string | null): ShareRole => {
    if (role === "admin" || role === "observer") return role;
    return "member";
  };

  const getUsernameFromText = (name: string, fallback: string) =>
    (name || fallback)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 24) || "member";

  const realBoardMembersAsShareMembers = boardMembers.map((member) => ({
    id: member.userId,
    name: member.user.name ?? member.user.email ?? "Unnamed member",
    username: getUsernameFromText(
      member.user.name ?? "",
      member.user.email ?? member.userId
    ),
    role: normalizeShareRole(member.role),
    isCurrentUser: member.userId === currentUserId,
    subtitle:
      member.userId === currentUserId
        ? "Workspace admin"
        : member.role === "admin"
          ? "Workspace admin"
          : "Board member",
  }));

  useEffect(() => {
    if (!boardId) return;

    const storedShareSettings = window.localStorage.getItem(shareStorageKey);

    if (storedShareSettings) {
      try {
        const parsed = JSON.parse(storedShareSettings) as ShareSettings;

        setShareInviteToken(parsed.inviteToken);
        setShareLinkPermission(parsed.permission ?? "member");
        setShareMembers(parsed.members ?? []);
        setShareJoinRequests(parsed.joinRequests ?? []);
        return;
      } catch {
        window.localStorage.removeItem(shareStorageKey);
      }
    }

    setShareInviteToken(null);
    setShareLinkPermission("member");
    setShareMembers(realBoardMembersAsShareMembers);
    setShareJoinRequests([
      {
        id: "sample-join-request",
        name: "Rahul Jain",
        username: "rahuljain",
      },
    ]);
  }, [boardId]);

  useEffect(() => {
    if (!boardId || shareMembers.length > 0 || boardMembers.length === 0) return;
    setShareMembers(realBoardMembersAsShareMembers);
  }, [boardId, boardMembers, shareMembers.length]);

  useEffect(() => {
    if (!boardId || !shareStorageKey) return;

    const settings: ShareSettings = {
      boardId,
      inviteToken: shareInviteToken,
      permission: shareLinkPermission,
      members: shareMembers,
      joinRequests: shareJoinRequests,
    };

    window.localStorage.setItem(shareStorageKey, JSON.stringify(settings));
  }, [
    boardId,
    shareStorageKey,
    shareInviteToken,
    shareLinkPermission,
    shareMembers,
    shareJoinRequests,
  ]);

  const [showFilter, setShowFilter] = useState(false);

  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [showThemeSelector, setShowThemeSelector] = useState(false);

  const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false);

  const [keyboardShortcutsEnabled, setKeyboardShortcutsEnabled] =
    useState(true);

  const [activeProfileModal, setActiveProfileModal] = useState<
    "edit" | "activity" | null
  >(null);

  const [profileDraftName, setProfileDraftName] = useState("");

  const [profileDraftBio, setProfileDraftBio] = useState("");

  const [activeTodoProvider, setActiveTodoProvider] =
    useState<TodoProvider | null>(null);

  const [showSupportMenu, setShowSupportMenu] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);

  const [onlyUnreadNotifications, setOnlyUnreadNotifications] = useState(true);

  const notifications: NotificationResponse[] = notificationsQuery.data ?? [];

  const unreadNotificationsCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  const displayedNotifications = onlyUnreadNotifications
    ? notifications.filter((notification) => !notification.isRead)
    : notifications;

  const integrations = integrationsQuery.data ?? [];

  const connectedIntegrationCount = integrations.filter(
    (integration) => integration.isConnected
  ).length;

  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const [showAccountSwitcher, setShowAccountSwitcher] = useState(false);

  const [accountHistory, setAccountHistory] = useState<
    AccountSwitcherAccount[]
  >([]);

  const [showSearchMenu, setShowSearchMenu] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");

  const [recentBoards, setRecentBoards] = useState<BoardSummaryResponse[]>([]);

  const [showCreateMenu, setShowCreateMenu] = useState(false);

  const [createPanel, setCreatePanel] = useState<
    "board" | "template" | null
  >(null);

  const [newBoardTitle, setNewBoardTitle] = useState("");

  const [isCreatingBoard, setIsCreatingBoard] = useState(false);

  const [workspaceFlowStep, setWorkspaceFlowStep] = useState<
    "create" | "dashboard" | null
  >(null);

  const [workspaceName, setWorkspaceName] = useState("");

  const [workspaceType, setWorkspaceType] = useState("");

  const [workspaceDescription, setWorkspaceDescription] = useState("");

  const [selectedWorkspace, setSelectedWorkspace] =
    useState<WorkspaceResponse | null>(null);

  const [showWorkspaceTypeOptions, setShowWorkspaceTypeOptions] =
    useState(false);

  const [workspaceBoardTitle, setWorkspaceBoardTitle] = useState("");

  const [showWorkspaceBoardModal, setShowWorkspaceBoardModal] = useState(false);

  const [workspaceSearch, setWorkspaceSearch] = useState("");

  const workspaceOptions: WorkspaceResponse[] =
    workspacesQuery.data ?? (selectedWorkspace ? [selectedWorkspace] : []);

  const workspaceBoards: WorkspaceBoard[] = selectedWorkspace?.boards ?? [];

  const [workspaceSort, setWorkspaceSort] = useState("Most recently active");

  const [filters, setFilters] = useState<FilterState>(initialFilters);

  const [searchLabel, setSearchLabel] = useState("");

  const [colorBlindMode, setColorBlindMode] = useState(false);

  const [showCreateLabel, setShowCreateLabel] = useState(false);

  const [newLabelTitle, setNewLabelTitle] = useState("");

  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);

  const [selectedLabelColor, setSelectedLabelColor] = useState("#3498DB");

  const [showLabels, setShowLabels] = useState(false);

  const [memberSearch, setMemberSearch] = useState("");

  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);

  const [selectedColumnIndex, setSelectedColumnIndex] = useState<number | null>(null);

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);

  const cardDetailsQuery = api.cards.getById.useQuery(
    { id: selectedCard?.id ?? "" },
    { enabled: false }
  );

  const commentsByCardQuery = api.comments.byCard.useQuery(
    { cardId: selectedCard?.id ?? "" },
    { enabled: false }
  );
  const labelsByBoardQuery = api.labels.byBoard.useQuery(
    { boardId },
    { enabled: Boolean(boardId) }
  );
  const shareUserSearchQuery = api.users.searchByName.useQuery(
    { name: shareMemberName.trim() },
    { enabled: false }
  );

  const refreshNotifications = async () => {
    if (!currentUserId) return;
    await trpcUtils.notifications.list.invalidate({ userId: currentUserId });
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await markNotificationReadMutation.mutateAsync({ id: notificationId });
      await refreshNotifications();
    } catch (error) {
      console.error("[notification-mark-read] failed", error);
      alert("Failed to mark notification as read");
    }
  };

  const markAllNotificationsRead = async () => {
    if (!currentUserId) return;

    try {
      await markAllNotificationsReadMutation.mutateAsync({
        userId: currentUserId,
      });
      await refreshNotifications();
    } catch (error) {
      console.error("[notification-mark-all-read] failed", error);
      alert("Failed to mark notifications as read");
    }
  };

  const removeNotification = async (notificationId: string) => {
    try {
      await deleteNotificationMutation.mutateAsync({ id: notificationId });
      await refreshNotifications();
    } catch (error) {
      console.error("[notification-delete] failed", error);
      alert("Failed to delete notification");
    }
  };

  const toggleIntegrationConnection = async (
    integration: IntegrationResponse
  ) => {
    if (!currentUserId) return;

    try {
      if (integration.isConnected) {
        await disconnectIntegrationMutation.mutateAsync({
          userId: currentUserId,
          provider: integration.provider,
        });
      } else {
        await connectIntegrationMutation.mutateAsync({
          userId: currentUserId,
          provider: integration.provider,
        });
      }

      await trpcUtils.integrations.list.invalidate({ userId: currentUserId });
    } catch (error) {
      console.error("[integration-toggle] failed", error);
      alert("Failed to update integration");
    }
  };

  const activeIntegration =
    activeTodoProvider && activeTodoProvider !== "mobile"
      ? integrations.find(
          (integration) => integration.provider === activeTodoProvider
        )
      : null;

  const handleConsolidateProviderClick = (provider: IntegrationProvider) => {
    if (provider === "gmail") {
      window.open("https://mail.google.com", "_blank", "noopener,noreferrer");
      return;
    }

    if (provider === "microsoft") {
      window.open(
        "https://teams.microsoft.com",
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }

    setActiveTodoProvider(provider);
  };

  const handleBoardBackgroundSelect = (
    selection: BoardBackgroundSelection
  ) => {
    setBoardBackgroundSelection(selection);

    try {
      if (selection.kind === "default") {
        window.localStorage.removeItem(BOARD_BACKGROUND_STORAGE_KEY);
      } else {
        window.localStorage.setItem(
          BOARD_BACKGROUND_STORAGE_KEY,
          JSON.stringify(selection)
        );
      }
    } catch {
      alert(
        "That image is too large to save in this browser. The background was applied for now, but it may not persist after refresh."
      );
    }
  };

  const boardBackgroundStyle = getBoardBackgroundStyle(
    boardBackgroundSelection
  );

  const closeInboxMenu = () => {
    setShowInboxMenu(false);
    setActiveInboxSubmenu(null);
  };

  const sortInboxCards = (
    sortKey: "newest" | "oldest" | "alphabetical"
  ) => {
    setInboxCards((currentCards) => {
      const sortedCards = [...currentCards];

      if (sortKey === "newest" || sortKey === "oldest") {
        sortedCards.sort((firstCard, secondCard) => {
          const firstTime = firstCard.createdAt
            ? new Date(firstCard.createdAt).getTime()
            : 0;
          const secondTime = secondCard.createdAt
            ? new Date(secondCard.createdAt).getTime()
            : 0;

          return sortKey === "newest"
            ? secondTime - firstTime
            : firstTime - secondTime;
        });
      }

      if (sortKey === "alphabetical") {
        sortedCards.sort((firstCard, secondCard) =>
          firstCard.title.localeCompare(secondCard.title)
        );
      }

      return sortedCards;
    });

    closeInboxMenu();
  };

  const openInboxAddFrom = (provider: "slack" | "chrome" | "email" | "teams") => {
    closeInboxMenu();

    if (provider === "slack") {
      setActiveInboxAddFromDialog("slack");
      return;
    }

    if (provider === "chrome") {
      setActiveInboxAddFromDialog("webpages");
      return;
    }

    if (provider === "email") {
      setActiveInboxAddFromDialog("email");
      return;
    }

    setActiveInboxAddFromDialog("teams");
  };

  const restoreArchivedInboxCard = async (cardId: string) => {
    try {
      await updateCardMutation.mutateAsync({ id: cardId, isArchived: false });
      await Promise.all([
        fetchInbox(boardId),
        archivedInboxQuery.refetch(),
      ]);
    } catch (error) {
      console.error("Failed to restore archived Inbox card:", error);
      alert("Failed to restore card. Please try again.");
    }
  };

  const deleteArchivedInboxCard = async (cardId: string) => {
    if (!confirm("Delete this archived card permanently?")) return;

    try {
      await deleteCardMutation.mutateAsync({ id: cardId });
      await archivedInboxQuery.refetch();
    } catch (error) {
      console.error("Failed to delete archived Inbox card:", error);
      alert("Failed to delete card. Please try again.");
    }
  };

  useEffect(() => {
    setAccountHistory(readAccountHistory());
  }, []);

  useEffect(() => {
    if (!currentAccount) return;

    setAccountHistory((current) => {
      const next = upsertAccountHistory(current, currentAccount);
      writeAccountHistory(next);
      return next;
    });
  }, [
    currentAccount?.email,
    currentAccount?.imageUrl,
    currentAccount?.name,
    currentAccount?.sessionId,
    currentAccount?.userId,
  ]);

  const clerkSessionAccounts: AccountSwitcherAccount[] = sessionList.isLoaded
    ? sessionList.sessions.reduce<AccountSwitcherAccount[]>((accounts, session) => {
          const sessionUser = session.user;
          if (!sessionUser) return accounts;

          accounts.push({
            userId: sessionUser.id,
            sessionId: session.id,
            name: getUserDisplayName(sessionUser),
            email:
              sessionUser.primaryEmailAddress?.emailAddress ??
              `${sessionUser.id}@clerk.local`,
            imageUrl: sessionUser.imageUrl,
          });

          return accounts;
        }, [])
    : [];

  const accountSwitcherAccounts = [
    ...clerkSessionAccounts,
    ...accountHistory.filter(
      (historyAccount) =>
        !clerkSessionAccounts.some(
          (sessionAccount) => sessionAccount.userId === historyAccount.userId
        )
    ),
  ];

  const openAddAnotherAccount = (email?: string) => {
    setShowAccountSwitcher(false);
    setShowAccountMenu(false);
    clerk.openSignIn({
      initialValues: email ? { emailAddress: email } : undefined,
    });
  };

  const selectAccount = async (account: AccountSwitcherAccount) => {
    if (account.userId === currentUserId) {
      setShowAccountSwitcher(false);
      setShowAccountMenu(false);
      return;
    }

    if (account.sessionId && sessionList.isLoaded) {
      await sessionList.setActive({
        session: account.sessionId,
        redirectUrl: typeof window !== "undefined" ? window.location.href : "/",
      });
      setShowAccountSwitcher(false);
      setShowAccountMenu(false);
      return;
    }

    openAddAnotherAccount(account.email);
  };

  const openProfileEditModal = () => {
    setProfileDraftName(currentUserName);
    setProfileDraftBio("Trello workspace member");
    setActiveProfileModal("edit");
    setShowProfileMenu(false);
  };

  const openMemberActivityModal = () => {
    setActiveProfileModal("activity");
    setShowProfileMenu(false);
  };

  const selectThemePreference = (preference: "light" | "dark" | "system") => {
    setThemePreference(preference);

    if (preference === "system") {
      const prefersDark =
        typeof window !== "undefined"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
          : true;
      setDarkMode(prefersDark);
      return;
    }

    setDarkMode(preference === "dark");
  };

  const [selectedColumn, setSelectedColumn] = useState("");

  const [description, setDescription] = useState("");

  const [savedDescription, setSavedDescription] = useState("");

  const [isSavingDescription, setIsSavingDescription] = useState(false);

  const [comments, setComments] = useState<CommentResponse[]>([]);

  const [commentText, setCommentText] = useState("");

  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);

  const [editingCommentText, setEditingCommentText] = useState("");

  const [isLoadingComments, setIsLoadingComments] = useState(false);

  const [isPostingComment, setIsPostingComment] = useState(false);

 const [boardData, setBoardData] = useState<Column[]>([]);

  const activeFilterCount = getActiveFilterCount(filters);

  const hasActiveFilters = activeFilterCount > 0;

  const labelFilterOptions = [
    { label: "Green", value: "#2E8B57", color: "#2E8B57" },
    { label: "Yellow", value: "#B8860B", color: "#B8860B" },
    { label: "Orange", value: "#CC5500", color: "#CC5500" },
  ];

  const visibleBoardData = hasActiveFilters
    ? boardData.map((column) => ({
        ...column,
        cards: column.cards.filter((card) =>
          cardMatchesFilters(card, filters, currentUserId)
        ),
      }))
    : boardData;

  const visibleCardCount = visibleBoardData.reduce(
    (total, column) => total + column.cards.length,
    0
  );

  const updateFilterKeyword = (keyword: string) => {
    setFilters((currentFilters) => ({ ...currentFilters, keyword }));
  };

  const toggleFilter = (
    group: "members" | "status" | "dueDate" | "labels" | "activity",
    value: string
  ) => {
    setFilters((currentFilters) => ({
      ...currentFilters,
      [group]: toggleFilterValue(currentFilters[group], value),
    }));
  };

  const [collapsedColumns, setCollapsedColumns] = useState<number[]>([]);

  const [showAddListInput, setShowAddListInput] = useState(false);

  const [newListTitle, setNewListTitle] = useState("");

  const [isCreatingList, setIsCreatingList] = useState(false);

  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const [activeMenuDirection, setActiveMenuDirection] = useState<"down" | "up">("down");

  const [activeColumn, setActiveColumn] = useState<number | null>(null);

  const [cardTitle, setCardTitle] = useState("");

  const [priority, setPriority] = useState<
    "high" | "medium" | "low"
  >("medium");

  const [dueDate, setDueDate] = useState("");

  const [deletingCardIds, setDeletingCardIds] = useState<Set<string>>(new Set());

  // Debug logging
  useEffect(() => {
    console.log("HomePage rendered/updated:", {
      boardId,
      propBoardId,
      initialBoardDataLength: initialBoardData?.length,
      boardDataLength: boardData.length,
      boardDataColumns: boardData.map((col) => ({
        title: col.title,
        id: col.id,
        cardsCount: col.cards.length,
      })),
    });
  }, [boardId, boardData]);

  const applyBoardDetails = (board: BoardDetailsResponse) => {
    try {
      console.log("[fetchBoard] fetched board through tRPC", {
        boardId: board.id,
        title: board.title,
        lists: board.lists.map((list) => ({
          id: list.id,
          title: list.title,
          cards: list.cards.map((card) => ({
            id: card.id,
            title: card.title,
            descriptionLength: (card.description ?? "").length,
            descriptionPreview: (card.description ?? "").slice(0, 80),
          })),
        })),
      });
    } catch (err) {
      console.error("[fetchBoard] failed to log fetched board:", err);
    }

    setBoardLabels(board.labels);
    setBoardMembers(board.members);
    setBoardData(mapBoardDetailsToColumns(board));
    setBoardTitle(board.title);
    setRenameBoardTitle(board.title);
    setIsBoardStarred(board.isStarred);
  };

  // Helper to refresh the current board through tRPC and set client state.
  const fetchBoard = async (id?: string) => {
    const bid = id || boardId;
    if (!bid) return;

    try {
      const board =
        bid === boardId
          ? (await boardDetailsQuery.refetch()).data
          : await trpcUtils.boards.getById.fetch({ id: bid });

      if (!board) {
        throw new Error("Failed to fetch board");
      }

      applyBoardDetails(board);
    } catch (err) {
      console.error("fetchBoard error:", err);
    }
  };

  const fetchLabels = async (id?: string) => {
    const bid = id || boardId;
    if (!bid) return;

    try {
      const labels =
        bid === boardId
          ? (await labelsByBoardQuery.refetch()).data
          : await trpcUtils.labels.byBoard.fetch({ boardId: bid });

      if (!labels) {
        throw new Error("Failed to fetch labels");
      }

      setBoardLabels(labels);
    } catch (error) {
      console.error("fetchLabels error:", error);
    }
  };

  const fetchBoardMembers = async (id?: string) => {
    const bid = id || boardId;
    if (!bid) return;

    try {
      const members =
        bid === boardId
          ? (await boardMembersQuery.refetch()).data
          : await trpcUtils.boards.getMembers.fetch({ id: bid });

      if (!members) {
        throw new Error("Failed to fetch board members");
      }

      setBoardMembers(members);
    } catch (error) {
      console.error("fetchBoardMembers error:", error);
      setBoardMembers([]);
    }
  };

  const addBoardMember = async () => {
    const name = newBoardMemberName.trim();

    if (!boardId || !name || isAddingBoardMember) return;

    setIsAddingBoardMember(true);
    setBoardMemberError("");

    try {
      const addedMember = await addBoardMemberMutation.mutateAsync({
        id: boardId,
        name,
        role: "member",
      });

      setBoardMembers((currentMembers) => {
        const existingMember = currentMembers.some(
          (member) => member.userId === addedMember.userId
        );

        return existingMember
          ? currentMembers.map((member) =>
              member.userId === addedMember.userId ? addedMember : member
            )
          : [...currentMembers, addedMember];
      });
      setNewBoardMemberName("");
      await trpcUtils.boards.getMembers.invalidate({ id: boardId });
    } catch (error) {
      setBoardMemberError(
        error instanceof Error
          ? error.message
          : "Failed to add board member. Please try again."
      );
    } finally {
      setIsAddingBoardMember(false);
    }
  };

  const removeBoardMember = async (userId: string) => {
    if (!boardId || removingBoardMemberId) return;

    setRemovingBoardMemberId(userId);

    try {
      await removeBoardMemberMutation.mutateAsync({
        id: boardId,
        userId,
      });

      setBoardMembers((currentMembers) =>
        currentMembers.filter((member) => member.userId !== userId)
      );
      await trpcUtils.boards.getMembers.invalidate({ id: boardId });
    } catch (error) {
      console.error("removeBoardMember error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to remove board member. Please try again."
      );
    } finally {
      setRemovingBoardMemberId(null);
    }
  };

  const searchShareMembers = async () => {
    const name = shareMemberName.trim();

    if (!name) {
      setShareSearchResults([]);
      setShareError("");
      return;
    }

    setIsSearchingShareMembers(true);
    setShareError("");

    try {
      const users = (await shareUserSearchQuery.refetch()).data ?? [];
      setShareSearchResults(users);

      if (users.length === 0) {
        setShareError("No users found.");
      }
    } catch (error) {
      setShareSearchResults([]);
      setShareError(
        error instanceof Error
          ? error.message
          : "Failed to search users. Please try again."
      );
    } finally {
      setIsSearchingShareMembers(false);
    }
  };

  const addShareMember = async (user: UserSearchResponse) => {
    if (!boardId || addingShareMemberId) return;

    setAddingShareMemberId(user.id);
    setShareError("");

    try {
      await addBoardMemberMutation.mutateAsync({
        id: boardId,
        userId: user.id,
        role: "member",
      });

      await trpcUtils.boards.getMembers.invalidate({ id: boardId });
      await fetchBoardMembers(boardId);
      setShareMemberName("");
      setShareSearchResults([]);
    } catch (error) {
      setShareError(
        error instanceof Error
          ? error.message
          : "Failed to add board member. Please try again."
      );
    } finally {
      setAddingShareMemberId(null);
    }
  };

  const addLocalShareMember = () => {
    const input = shareMemberName.trim();
    if (!input) return;

    const emailLike = input.includes("@");
    const name = emailLike ? input.split("@")[0] ?? input : input;
    const id = `local-${input.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

    setShareMembers((currentMembers) => {
      const alreadyExists = currentMembers.some(
        (member) =>
          member.id === id ||
          member.username.toLowerCase() === getUsernameFromText(name, input) ||
          member.name.toLowerCase() === input.toLowerCase()
      );

      if (alreadyExists) {
        showShareToast("User is already invited or a member");
        return currentMembers;
      }

      return [
        ...currentMembers,
        {
          id,
          name,
          username: getUsernameFromText(name, input),
          role: shareInviteRole,
          subtitle: "Board member",
        },
      ];
    });

    setShareMemberName("");
    showShareToast("Invite sent successfully");
  };

  const handleShareInvite = () => {
    if (!shareMemberName.trim()) return;
    addLocalShareMember();
  };

  const updateShareMemberRole = (memberId: string, role: ShareRole) => {
    setShareMembers((currentMembers) =>
      currentMembers.map((member) =>
        member.id === memberId ? { ...member, role } : member
      )
    );
  };

  const copyShareLink = async () => {
    if (!boardId) return;

    try {
      const inviteLink = await createBoardInviteLinkMutation.mutateAsync({
        id: boardId,
        role: shareLinkPermission,
      });
      const token = inviteLink.token;
      const link = `${appBaseUrl}/board/${boardId}?invite=${token}`;

      setShareInviteToken(token);
      await navigator.clipboard.writeText(link);
      showShareToast(
        appBaseUrl.includes("localhost")
          ? "Local invite link copied. It only works on this machine."
          : "Link copied to clipboard"
      );
    } catch (error) {
      console.error("copyShareLink error:", error);
      showShareToast("Could not copy link. Try again.");
    }
  };

  const deleteShareLink = async () => {
    if (boardId && shareInviteToken) {
      try {
        await revokeBoardInviteLinkMutation.mutateAsync({
          id: boardId,
          token: shareInviteToken,
        });
      } catch (error) {
        console.error("deleteShareLink error:", error);
      }
    }

    setShareInviteToken(null);
    showShareToast("Invite link revoked");
  };

  const approveJoinRequest = (request: ShareJoinRequest) => {
    setShareMembers((currentMembers) => [
      ...currentMembers,
      {
        id: request.id,
        name: request.name,
        username: request.username,
        role: shareLinkPermission,
        subtitle: "Joined by request",
      },
    ]);
    setShareJoinRequests((currentRequests) =>
      currentRequests.filter((item) => item.id !== request.id)
    );
    showShareToast("Join request approved");
  };

  const rejectJoinRequest = (requestId: string) => {
    setShareJoinRequests((currentRequests) =>
      currentRequests.filter((item) => item.id !== requestId)
    );
    showShareToast("Join request rejected");
  };

  const fetchRecentBoards = async () => {
    try {
      const result = await recentBoardsQuery.refetch();
      const boards = result.data ?? [];
      setRecentBoards(boards);
      return boards;
    } catch (error) {
      console.error("fetchRecentBoards error:", error);
      setRecentBoards([]);
      return [];
    }
  };

  const resolveCurrentUserId = async () => {
    if (boardDetailsQuery.data?.ownerId) {
      return boardDetailsQuery.data.ownerId;
    }

    const boards =
      recentBoardsQuery.data ?? recentBoards ?? (await fetchRecentBoards());
    const ownerId = boards[0]?.ownerId;

    if (ownerId) {
      return ownerId;
    }

    const refreshedBoards = await fetchRecentBoards();
    const refreshedOwnerId = refreshedBoards[0]?.ownerId;

    if (!refreshedOwnerId) {
      throw new Error("No current user found for board creation");
    }

    return refreshedOwnerId;
  };

  const createBoard = async (options?: {
    title?: string;
    workspaceId?: string;
    afterCreate?: () => void;
  }) => {
    const title = (options?.title ?? newBoardTitle).trim();

    if (!title || isCreatingBoard) return;

    setIsCreatingBoard(true);

    try {
      const ownerId = await resolveCurrentUserId();
      const createdBoard = await createBoardMutation.mutateAsync({
        title,
        ownerId,
        workspaceId: options?.workspaceId,
      });

      options?.afterCreate?.();
      setCreatePanel(null);
      setNewBoardTitle("");
      setWorkspaceBoardTitle("");
      setShowWorkspaceBoardModal(false);
      setWorkspaceFlowStep(null);
      setActiveView("planner");
      await trpcUtils.workspaces.list.invalidate();
      await trpcUtils.boards.list.invalidate();
      await fetchRecentBoards();
      router.refresh();
      router.push(`/board/${createdBoard.id}`);
    } catch (error) {
      console.error("createBoard error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to create board. Please try again."
      );
    } finally {
      setIsCreatingBoard(false);
    }
  };

  const createWorkspace = async () => {
    const name = workspaceName.trim();

    if (!name || createWorkspaceMutation.isPending) return;

    try {
      const workspace = await createWorkspaceMutation.mutateAsync({
        name,
        type: workspaceType || "Other",
        description: workspaceDescription.trim() || undefined,
      });

      setSelectedWorkspace(workspace);
      setWorkspaceFlowStep("dashboard");
      await trpcUtils.workspaces.list.invalidate();
    } catch (error) {
      console.error("createWorkspace error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to create workspace. Please try again."
      );
    }
  };

  const renameBoard = async () => {
    const title = renameBoardTitle.trim();

    if (!boardId || !title || isRenamingBoard) return;

    setIsRenamingBoard(true);

    try {
      const updatedBoard = await renameBoardMutation.mutateAsync({
        id: boardId,
        title,
      });

      setBoardTitle(updatedBoard.title);
      setRenameBoardTitle(updatedBoard.title);
      setRecentBoards((currentBoards) =>
        currentBoards.map((board) =>
          board.id === updatedBoard.id
            ? { ...board, title: updatedBoard.title }
            : board
        )
      );
      setShowRenameBoard(false);
      setShowBoardActions(false);
      await trpcUtils.boards.getById.invalidate({ id: boardId });
      await trpcUtils.boards.list.invalidate();
      await fetchRecentBoards();
      router.refresh();
    } catch (error) {
      console.error("renameBoard error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to rename board. Please try again."
      );
    } finally {
      setIsRenamingBoard(false);
    }
  };

  const toggleBoardStar = async () => {
    if (!boardId || toggleBoardStarMutation.isPending) return;

    const nextStarred = !isBoardStarred;
    setIsBoardStarred(nextStarred);
    setRecentBoards((currentBoards) =>
      currentBoards
        .map((board) =>
          board.id === boardId ? { ...board, isStarred: nextStarred } : board
        )
        .sort((firstBoard, secondBoard) => {
          if (firstBoard.isStarred !== secondBoard.isStarred) {
            return firstBoard.isStarred ? -1 : 1;
          }

          return (
            new Date(secondBoard.createdAt).getTime() -
            new Date(firstBoard.createdAt).getTime()
          );
        })
    );

    try {
      const updatedBoard = await toggleBoardStarMutation.mutateAsync({
        id: boardId,
      });

      setIsBoardStarred(updatedBoard.isStarred);
      setRecentBoards((currentBoards) =>
        currentBoards
          .map((board) =>
            board.id === updatedBoard.id
              ? { ...board, isStarred: updatedBoard.isStarred }
              : board
          )
          .sort((firstBoard, secondBoard) => {
            if (firstBoard.isStarred !== secondBoard.isStarred) {
              return firstBoard.isStarred ? -1 : 1;
            }

            return (
              new Date(secondBoard.createdAt).getTime() -
              new Date(firstBoard.createdAt).getTime()
            );
          })
      );
      await trpcUtils.boards.list.invalidate();
      await trpcUtils.boards.getById.invalidate({ id: boardId });
    } catch (error) {
      setIsBoardStarred(!nextStarred);
      setRecentBoards((currentBoards) =>
        currentBoards.map((board) =>
          board.id === boardId
            ? { ...board, isStarred: !nextStarred }
            : board
        )
      );
      console.error("toggleBoardStar error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to update board star. Please try again."
      );
    }
  };

  const deleteBoard = async () => {
    if (!boardId || isDeletingBoard) return;

    const shouldDelete = window.confirm(
      "Are you sure you want to delete this board?"
    );

    if (!shouldDelete) return;

    setIsDeletingBoard(true);

    try {
      await deleteBoardMutation.mutateAsync({ id: boardId });
      await trpcUtils.boards.getById.invalidate({ id: boardId });
      await trpcUtils.boards.list.invalidate();
      const remainingBoards = await fetchRecentBoards();

      setRecentBoards(remainingBoards);
      setShowBoardActions(false);
      setShowRenameBoard(false);

      const nextBoard = remainingBoards.find((board) => board.id !== boardId);

      if (nextBoard) {
        router.push(`/board/${nextBoard.id}`);
      } else {
        setBoardTitle("No boards");
        setBoardData([]);
        setInboxCards([]);
        setInboxListId(null);
        router.push("/");
      }

      router.refresh();
    } catch (error) {
      console.error("deleteBoard error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to delete board. Please try again."
      );
    } finally {
      setIsDeletingBoard(false);
    }
  };

  const fetchComments = async (cardId: string) => {
    setIsLoadingComments(true);

    try {
      const fetchedComments =
        cardId === selectedCard?.id
          ? (await commentsByCardQuery.refetch()).data
          : await trpcUtils.comments.byCard.fetch({ cardId });

      if (!fetchedComments) {
        throw new Error("Failed to fetch comments");
      }

      setComments(fetchedComments);
    } catch (error) {
      console.error("fetchComments error:", error);
      alert("Failed to load comments. Please try again.");
      setComments([]);
    } finally {
      setIsLoadingComments(false);
    }
  };

  const resolveCommentUserId = async () => {
    if (!boardId) {
      throw new Error("Board is not ready. Please try again.");
    }

    const board =
      boardDetailsQuery.data ??
      (await trpcUtils.boards.getById.fetch({ id: boardId }));
    const firstMemberId = board.members?.[0]?.userId;
    const userId = firstMemberId ?? board.ownerId;

    if (!userId) {
      throw new Error("No board user found for comments");
    }

    return userId;
  };

  const createComment = async () => {
    const commentBody = commentText.trim();

    if (!selectedCard?.id || !commentBody || isPostingComment) return;

    setIsPostingComment(true);

    try {
      const userId = await resolveCommentUserId();
      const createdComment = await createCommentMutation.mutateAsync({
        cardId: selectedCard.id,
        userId,
        commentBody,
      });
      setComments((currentComments) => [...currentComments, createdComment]);
      setCommentText("");
    } catch (error) {
      console.error("createComment error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to create comment. Please try again."
      );
    } finally {
      setIsPostingComment(false);
    }
  };

  const startEditingComment = (comment: CommentResponse) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.body);
  };

  const cancelEditingComment = () => {
    setEditingCommentId(null);
    setEditingCommentText("");
  };

  const updateComment = async (commentId: string) => {
    const commentBody = editingCommentText.trim();

    if (!commentBody) return;

    try {
      const updatedComment = await updateCommentMutation.mutateAsync({
        id: commentId,
        commentBody,
      });
      setComments((currentComments) =>
        currentComments.map((comment) =>
          comment.id === updatedComment.id ? updatedComment : comment
        )
      );
      cancelEditingComment();
    } catch (error) {
      console.error("updateComment error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to update comment. Please try again."
      );
    }
  };

  const deleteComment = async (commentId: string) => {
    if (!confirm("Delete this comment?")) return;

    try {
      await deleteCommentMutation.mutateAsync({ id: commentId });

      setComments((currentComments) =>
        currentComments.filter((comment) => comment.id !== commentId)
      );

      if (editingCommentId === commentId) {
        cancelEditingComment();
      }
    } catch (error) {
      console.error("deleteComment error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to delete comment. Please try again."
      );
    }
  };

  const filteredBoardMembers = boardMembers.filter((member) => {
    const fullName = member.user.name ?? "";
    const query = memberSearch.trim().toLowerCase();

    if (!query) return true;

    return fullName.toLowerCase().includes(query);
  });

  const assignMemberToSelectedCard = async (member: BoardMemberResponse) => {
    if (selectedColumnIndex === null || selectedCardIndex === null) {
      alert("Select a card before assigning a member.");
      return;
    }

    const targetCard =
      selectedColumnIndex === -1
        ? inboxCards[selectedCardIndex]
        : boardData[selectedColumnIndex]?.cards[selectedCardIndex];

    if (!targetCard?.id) {
      alert("Card is not ready. Please try again.");
      return;
    }

    try {
      await updateCardMutation.mutateAsync({
        id: targetCard.id,
        assigneeId: member.userId,
      });

      const assignedMember = {
        id: member.user.id,
        email: member.user.email,
        name: member.user.name,
        imageUrl: member.user.imageUrl,
      };

      if (selectedColumnIndex === -1) {
        setInboxCards((currentCards) =>
          currentCards.map((card) =>
            card.id === targetCard.id
              ? {
                  ...card,
                  assigneeId: member.userId,
                  assignee: assignedMember,
                }
              : card
          )
        );
        await fetchInbox(boardId);
      } else {
        setBoardData((currentBoardData) =>
          currentBoardData.map((column) => ({
            ...column,
            cards: column.cards.map((card) =>
              card.id === targetCard.id
                ? {
                    ...card,
                    assigneeId: member.userId,
                    assignee: assignedMember,
                  }
                : card
            ),
          }))
        );
        await fetchBoard(boardId);
      }

      setSelectedCard((currentCard) =>
        currentCard?.id === targetCard.id
          ? {
              ...currentCard,
              assigneeId: member.userId,
              assignee: assignedMember,
            }
          : currentCard
      );
      setShowMembers(false);
    } catch (error) {
      console.error("assignMemberToSelectedCard error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to assign member. Please try again."
      );
    }
  };

  useEffect(() => {
    if (recentBoardsQuery.data) {
      setRecentBoards(recentBoardsQuery.data);
    } else if (recentBoardsQuery.isError) {
      setRecentBoards([]);
    }
  }, [recentBoardsQuery.data, recentBoardsQuery.isError]);

  useEffect(() => {
    if (boardDetailsQuery.data) {
      applyBoardDetails(boardDetailsQuery.data);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardDetailsQuery.data]);

  // Populate board state from server-provided initial data while tRPC loads.
  useEffect(() => {
    setBoardTitle(initialBoardTitle || "My Trello board");
    setRenameBoardTitle(initialBoardTitle || "");

    if (
      initialBoardData &&
      initialBoardData.length > 0 &&
      boardData.length === 0 &&
      !boardDetailsQuery.data
    ) {
      try {
        console.log(
          "[HomePage] using server-provided initialBoardData:",
          initialBoardData.map((l) => ({
            id: l.id,
            title: l.title,
            cards: (l.cards || []).map((c: Card) => ({
              id: c.id,
              title: c.title,
              descriptionLength: (c.description ?? "").length,
              descriptionPreview: (c.description ?? "").slice(0, 80),
            })),
          }))
        );
      } catch (err: unknown) {
        console.error("[HomePage] failed to log initialBoardData:", err);
      }
      setBoardData(initialBoardData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId, initialBoardData, boardDetailsQuery.data]);

  // Fetch or create the board's Inbox list and its cards
  const fetchInbox = async (id?: string) => {
    const bid = id || boardId;
    if (!bid) return;
    try {
      const inbox =
        bid === boardId
          ? (await inboxQuery.refetch()).data
          : await trpcUtils.boards.getInbox.fetch({ id: bid });

      if (!inbox) {
        throw new Error("Failed to fetch inbox");
      }

      setInboxListId(inbox.id);
      setInboxCards(mapInboxCards(inbox));
    } catch (err) {
      console.error("fetchInbox error:", err);
    }
  };

  useEffect(() => {
    if (boardId) fetchInbox(boardId);
  }, [boardId]);

  useEffect(() => {
    if (boardId) fetchLabels(boardId);
  }, [boardId]);

  useEffect(() => {
    if (boardId) fetchBoardMembers(boardId);
  }, [boardId]);

  useEffect(() => {
    if (!selectedCard) return;

    const currentDescription = selectedCard.description ?? "";

    console.log("[card-modal] selectedCard changed:", {
      id: selectedCard.id,
      title: selectedCard.title,
      descriptionLength: currentDescription.length,
      descriptionPreview: currentDescription.slice(0, 80),
    });

    setDescription(currentDescription);
    setSavedDescription(currentDescription);
  }, [selectedCard?.id]);

  const toggleColumnCollapse = (columnIndex: number) => {
    setCollapsedColumns((currentColumns) =>
      currentColumns.includes(columnIndex)
        ? currentColumns.filter((index) => index !== columnIndex)
        : [...currentColumns, columnIndex]
    );
    setActiveColumn(null);
    setActiveMenu(null);
  };

  const addNewList = async () => {
    const title = newListTitle.trim();

    if (!title || !boardId || isCreatingList) return;

    setIsCreatingList(true);

    try {
      await createListMutation.mutateAsync({
        title,
        boardId,
      });

      await fetchBoard(boardId);
      setNewListTitle("");
      setShowAddListInput(false);
    } catch (error) {
      console.error("Error creating list:", error);
      alert("Failed to create list. Please try again.");
    } finally {
      setIsCreatingList(false);
    }
  };

  const deleteCard = async (cardId: string, columnIndex: number, cardIndex: number) => {
    if (deletingCardIds.has(cardId)) return;
    if (!confirm("Delete this card?")) return;

    setDeletingCardIds((prev) => new Set([...prev, cardId]));

    try {
      await deleteCardMutation.mutateAsync({ id: cardId });

      const updatedBoardData = [...boardData];
      updatedBoardData[columnIndex]?.cards.splice(cardIndex, 1);
      setBoardData(updatedBoardData);
    } catch (error) {
      console.error("Error deleting card:", error);
      alert("Failed to delete card. Please try again.");
    } finally {
      setDeletingCardIds((prev) => {
        const next = new Set(prev);
        next.delete(cardId);
        return next;
      });
    }
  };

  const openRenameCard = (
    card: Card,
    columnIndex: number,
    cardIndex: number
  ) => {
    setSelectedColumnIndex(columnIndex);
    setSelectedCardIndex(cardIndex);
    setRenameCardTitle(card.title);
    setShowRenameCard(true);
    setActiveMenu(null);
  };

  const renameCard = async () => {
    if (selectedColumnIndex === null || selectedCardIndex === null) return;

    const title = renameCardTitle.trim();

    if (!title || isRenamingCard) return;

    const targetCard =
      selectedColumnIndex === -1
        ? inboxCards[selectedCardIndex]
        : boardData[selectedColumnIndex]?.cards[selectedCardIndex];

    if (!targetCard?.id) {
      alert("Card is not ready. Please try again.");
      return;
    }

    setIsRenamingCard(true);

    try {
      const updatedCard = await updateCardMutation.mutateAsync({
        id: targetCard.id,
        title,
      });
      const updatedTitle = updatedCard.title ?? title;

      if (selectedColumnIndex === -1) {
        setInboxCards((currentCards) =>
          currentCards.map((card) =>
            card.id === targetCard.id ? { ...card, title: updatedTitle } : card
          )
        );
      } else {
        setBoardData((currentBoardData) =>
          currentBoardData.map((column) => ({
            ...column,
            cards: column.cards.map((card) =>
              card.id === targetCard.id
                ? { ...card, title: updatedTitle }
                : card
            ),
          }))
        );
      }

      setSelectedCard((currentCard) =>
        currentCard?.id === targetCard.id
          ? { ...currentCard, title: updatedTitle }
          : currentCard
      );

      setShowRenameCard(false);
      setRenameCardTitle("");
    } catch (error) {
      console.error("renameCard error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to rename card. Please try again."
      );
    } finally {
      setIsRenamingCard(false);
    }
  };

  const archiveCard = async (
    cardId: string,
    source: "inbox" | "board",
    columnIndex: number,
    cardIndex: number
  ) => {
    try {
      console.log("[archive-card] tRPC cards.update request:", {
        cardId,
        source,
        columnIndex,
        cardIndex,
        payload: { isArchived: true },
      });

      const updatedCard = await updateCardMutation.mutateAsync({
        id: cardId,
        isArchived: true,
      });

      console.log("[archive-card] tRPC cards.update response:", {
        cardId,
        isArchived: updatedCard.isArchived,
      });

      if (source === "inbox") {
        setInboxCards((currentCards) =>
          currentCards.filter((card) => card.id !== cardId)
        );
      } else {
        setBoardData((currentBoardData) =>
          currentBoardData.map((column, index) =>
            index === columnIndex
              ? {
                  ...column,
                  cards: column.cards.filter((_, index) => index !== cardIndex),
                }
              : column
          )
        );
      }

      const verifyCard = await trpcUtils.cards.getById.fetch({ id: cardId });

      console.log("[archive-card] verification tRPC cards.getById:", {
        cardId,
        isArchived: verifyCard?.isArchived,
      });
    } catch (error) {
      console.error("Error archiving card:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to archive card. Please try again."
      );
    }
  };

  const copyCard = async (
    card: Card,
    source: "inbox" | "board",
    columnIndex: number
  ) => {
    const listId = source === "inbox" ? inboxListId : boardData[columnIndex]?.id;

    if (!listId) {
      alert("List is not ready. Please try again.");
      return;
    }

    try {
      const copiedCard = await createCardMutation.mutateAsync({
        title: card.title,
        listId,
        dueDate: card.dueDate || undefined,
        description: card.description || undefined,
        coverColor: card.coverColor || undefined,
        labelId: card.labelId || undefined,
      });

      console.log("[copy-card] created copied card:", {
        originalId: card.id,
        copiedId: copiedCard.id,
      });

      if (source === "inbox") {
        await fetchInbox(boardId);
      } else {
        await fetchBoard(boardId);
      }
    } catch (error) {
      console.error("copyCard error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to copy card. Please try again."
      );
    }
  };

  const copyCardLink = async (cardId: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const cardUrl = `${origin}/board/${boardId}?card=${cardId}`;

    await navigator.clipboard.writeText(cardUrl);
  };

  const toggleCardMenu = (
    menuId: string,
    trigger: HTMLElement
  ) => {
    const menuHeight = 340;
    const bottomSpace = window.innerHeight - trigger.getBoundingClientRect().bottom;

    setActiveMenuDirection(bottomSpace < menuHeight ? "up" : "down");
    setActiveMenu(activeMenu === menuId ? null : menuId);
  };

  const openCardModal = async (card: Card, columnTitle: string) => {
    console.log("[card-modal] open requested:", {
      id: card.id,
      title: card.title,
      columnTitle,
      boardDataDescriptionLength: (card.description ?? "").length,
      boardDataDescriptionPreview: (card.description ?? "").slice(0, 80),
    });

    setSelectedColumn(columnTitle);

    if (!card.id) {
      console.warn("[card-modal] card has no id; using local card only.");
      setSelectedCard(card);
      setComments([]);
      setCommentText("");
      cancelEditingComment();
      return;
    }

    try {
      setComments([]);
      setCommentText("");
      cancelEditingComment();

      const fetchedCard: CardResponse = await trpcUtils.cards.getById.fetch({
        id: card.id,
      });
      const fetchedDescription = fetchedCard.description ?? "";

      console.log("[card-modal] tRPC cards.getById response:", {
        id: fetchedCard.id,
        title: fetchedCard.title,
        descriptionLength: fetchedDescription.length,
        descriptionPreview: fetchedDescription.slice(0, 80),
      });

      setSelectedCard({
        ...card,
        title: fetchedCard.title ?? card.title,
        description: fetchedDescription,
        coverColor: fetchedCard.coverColor ?? card.coverColor,
        label: fetchedCard.label ?? card.label,
        labelId: fetchedCard.labelId ?? card.labelId,
        assigneeId: fetchedCard.assigneeId ?? card.assigneeId,
        assignee: fetchedCard.assignee ?? card.assignee,
      });
      setDescription(fetchedDescription);
      setSavedDescription(fetchedDescription);
      await fetchComments(card.id);
    } catch (error) {
      console.error("[card-modal] failed to fetch card details:", error);
      setSelectedCard(card);
      await fetchComments(card.id);
    }
  };

  const saveCardDescription = async () => {
    if (!selectedCard?.id || isSavingDescription) return;

    setIsSavingDescription(true);

    try {
      console.log("[description-save] tRPC cards.update request:", {
        id: selectedCard.id,
        payload: { description },
        descriptionLength: description.length,
        descriptionPreview: description.slice(0, 80),
      });

      const updatedCard = await updateCardMutation.mutateAsync({
        id: selectedCard.id,
        description,
      });
      const updatedDescription = updatedCard.description ?? "";

      console.log("[description-save] tRPC cards.update response:", {
        id: updatedCard.id,
        descriptionLength: updatedDescription.length,
        descriptionPreview: updatedDescription.slice(0, 80),
      });

      const verifyCard = await trpcUtils.cards.getById.fetch({
        id: updatedCard.id,
      });
      const verifiedDescription = verifyCard?.description ?? "";

      console.log("[description-save] verification tRPC cards.getById:", {
        id: updatedCard.id,
        descriptionLength: verifiedDescription.length,
        descriptionPreview: verifiedDescription.slice(0, 80),
      });

      setSelectedCard((currentCard) => {
        if (!currentCard || currentCard.id !== updatedCard.id) {
          return currentCard;
        }

        return { ...currentCard, description: updatedDescription };
      });
      setBoardData((currentBoardData) =>
        currentBoardData.map((column) => ({
          ...column,
          cards: column.cards.map((card) =>
            card.id === updatedCard.id
              ? { ...card, description: updatedDescription }
              : card
          ),
        }))
      );
      setInboxCards((currentInboxCards) =>
        currentInboxCards.map((card) =>
          card.id === updatedCard.id
            ? { ...card, description: updatedDescription }
            : card
        )
      );
      setDescription(updatedDescription);
      setSavedDescription(updatedDescription);
      alert("Description Saved!");
    } catch (error) {
      console.error("Error saving description:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to save description. Please try again."
      );
    } finally {
      setIsSavingDescription(false);
    }
  };

  const updateCardCover = async (coverColor: string) => {
    if (selectedColumnIndex === null || selectedCardIndex === null) return;

    const targetCard =
      selectedColumnIndex === -1
        ? inboxCards[selectedCardIndex]
        : boardData[selectedColumnIndex]?.cards[selectedCardIndex];

    if (!targetCard?.id) {
      alert("Card is not ready. Please try again.");
      return;
    }

    try {
      const updatedCard = await updateCardMutation.mutateAsync({
        id: targetCard.id,
        coverColor,
      });
      const updatedCoverColor = updatedCard.coverColor ?? "";

      if (selectedColumnIndex === -1) {
        setInboxCards((currentCards) =>
          currentCards.map((card) =>
            card.id === targetCard.id
              ? { ...card, coverColor: updatedCoverColor }
              : card
          )
        );
      } else {
        setBoardData((currentBoardData) =>
          currentBoardData.map((column) => ({
            ...column,
            cards: column.cards.map((card) =>
              card.id === targetCard.id
                ? { ...card, coverColor: updatedCoverColor }
                : card
            ),
          }))
        );
      }

      setSelectedCard((currentCard) =>
        currentCard?.id === targetCard.id
          ? { ...currentCard, coverColor: updatedCoverColor }
          : currentCard
      );

      setShowCover(false);
    } catch (error) {
      console.error("updateCardCover error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to save cover. Please try again."
      );
    }
  };

  const ensureBoardLabel = async (color: string, name?: string) => {
    if (color === "transparent") return null;

    const existingLabel = boardLabels.find((label) => label.color === color);
    if (existingLabel) return existingLabel;

    if (!boardId) {
      throw new Error("Board is not ready. Please try again.");
    }

    const payload = { boardId, name: name || null, color };
    console.log("[label-save] tRPC labels.create request:", payload);

    const createdLabel = await createLabelMutation.mutateAsync({
      boardId,
      name: name || null,
      color,
    });

    console.log("[label-save] tRPC labels.create response:", {
      id: createdLabel.id,
      name: createdLabel.name,
      color: createdLabel.color,
    });

    setBoardLabels((currentLabels) => [...currentLabels, createdLabel]);
    await trpcUtils.labels.byBoard.invalidate({ boardId });
    return createdLabel;
  };

  const saveLabelDetails = async () => {
    if (!editingLabelId) {
      return saveSelectedCardLabel(selectedLabelColor, newLabelTitle);
    }

    const payload = {
      name: newLabelTitle.trim() || null,
      color: selectedLabelColor,
    };

    console.log("[label-edit] tRPC labels.update request:", {
      labelId: editingLabelId,
      payload,
    });

    try {
      const updatedLabel = await updateLabelMutation.mutateAsync({
        id: editingLabelId,
        ...payload,
      });

      console.log("[label-edit] tRPC labels.update response:", {
        labelId: editingLabelId,
        name: updatedLabel.name,
        color: updatedLabel.color,
      });

      setBoardLabels((currentLabels) =>
        currentLabels.map((label) =>
          label.id === updatedLabel.id ? updatedLabel : label
        )
      );

      setBoardData((currentBoardData) =>
        currentBoardData.map((column) => ({
          ...column,
          cards: column.cards.map((card) =>
            card.labelId === updatedLabel.id
              ? { ...card, label: updatedLabel.color, labelId: updatedLabel.id }
              : card
          ),
        }))
      );

      setInboxCards((currentInboxCards) =>
        currentInboxCards.map((card) =>
          card.labelId === updatedLabel.id
            ? { ...card, label: updatedLabel.color, labelId: updatedLabel.id }
            : card
        )
      );

      const verifyLabel = await trpcUtils.labels.getById.fetch({
        id: updatedLabel.id,
      });

      console.log("[label-edit] verification tRPC labels.getById:", {
        labelId: updatedLabel.id,
        name: verifyLabel?.name,
        color: verifyLabel?.color,
      });

      return true;
    } catch (error) {
      console.error("Error saving label details:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to save label. Please try again."
      );
      return false;
    }
  };

  const saveSelectedCardLabel = async (color: string, name?: string) => {
    if (selectedColumnIndex === null || selectedCardIndex === null) return false;

    const targetCard =
      selectedColumnIndex === -1
        ? inboxCards[selectedCardIndex]
        : boardData[selectedColumnIndex]?.cards[selectedCardIndex];

    if (!targetCard?.id) {
      alert("Card is not ready. Please try again.");
      return false;
    }

    try {
      const existingLabel = boardLabels.find((label) => label.color === color);
      const shouldRemoveLabel =
        color === "transparent" ||
        targetCard.label === color ||
        (!!existingLabel?.id && targetCard.labelId === existingLabel.id);
      const label = shouldRemoveLabel ? null : await ensureBoardLabel(color, name);
      const payload = { labelId: label?.id ?? null };

      console.log("[label-save] tRPC cards.update request:", {
        cardId: targetCard.id,
        payload,
        action: shouldRemoveLabel ? "remove" : "assign",
      });

      await updateCardMutation.mutateAsync({
        id: targetCard.id,
        labelId: payload.labelId,
      });

      const updatedColor = label?.color ?? "";
      const updatedLabelId = label?.id;

      if (selectedColumnIndex === -1) {
        setInboxCards((currentCards) =>
          currentCards.map((card) =>
            card.id === targetCard.id
              ? { ...card, label: updatedColor, labelId: updatedLabelId }
              : card
          )
        );
      } else {
        setBoardData((currentBoardData) =>
          currentBoardData.map((column) => ({
            ...column,
            cards: column.cards.map((card) =>
              card.id === targetCard.id
                ? { ...card, label: updatedColor, labelId: updatedLabelId }
                : card
            ),
          }))
        );
      }

      setSelectedCard((currentCard) =>
        currentCard?.id === targetCard.id
          ? { ...currentCard, label: updatedColor, labelId: updatedLabelId }
          : currentCard
      );

      const verifyCard = await trpcUtils.cards.getById.fetch({
        id: targetCard.id,
      });

      console.log("[label-save] verification tRPC cards.getById:", {
        cardId: targetCard.id,
        labelId: verifyCard?.labelId,
        label: verifyCard?.label,
      });
      return true;
    } catch (error) {
      console.error("Error saving label:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Failed to save label. Please try again."
      );
      return false;
    }
  };

  const handleDragEnd = async (result: DropResult) => {
    const { source, destination } = result;
    if (!source || !destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const inboxDroppableId = inboxListId ? `list-${inboxListId}` : null;
    const sourceIsInbox = !!inboxDroppableId && source.droppableId === inboxDroppableId;
    const destinationIsInbox = !!inboxDroppableId && destination.droppableId === inboxDroppableId;

    const sourceColumnIndex = sourceIsInbox
      ? -1
      : boardData.findIndex((column, index) => getColumnDropId(column, index) === source.droppableId);
    const destinationColumnIndex = destinationIsInbox
      ? -1
      : boardData.findIndex((column, index) => getColumnDropId(column, index) === destination.droppableId);

    if (!sourceIsInbox && sourceColumnIndex === -1) return;
    if (!destinationIsInbox && destinationColumnIndex === -1) return;
    if ((sourceIsInbox || destinationIsInbox) && !inboxListId) return;

    const updatedBoardData = boardData.map((column) => ({
      ...column,
      cards: [...column.cards],
    }));
    const updatedInboxCards = [...inboxCards];

    let movedCard: Card | undefined;

    if (sourceIsInbox) {
      [movedCard] = updatedInboxCards.splice(source.index, 1);
    } else {
      const sourceColumn = updatedBoardData[sourceColumnIndex];
      if (!sourceColumn) return;
      [movedCard] = sourceColumn.cards.splice(source.index, 1);
    }

    if (!movedCard) return;

    if (destinationIsInbox) {
      updatedInboxCards.splice(destination.index, 0, movedCard);
    } else {
      const destinationColumn = updatedBoardData[destinationColumnIndex];
      if (!destinationColumn) return;
      destinationColumn.cards.splice(destination.index, 0, movedCard);
    }

    setBoardData(updatedBoardData);
    setInboxCards(updatedInboxCards);

    const updates: Array<{ id: string; listId: string; position: number }> = [];
    const addCardUpdates = (cards: Card[], listId?: string | null) => {
      if (!listId) return;
      cards.forEach((card, cardIndex) => {
        if (!card.id) return;
        updates.push({ id: card.id, listId, position: cardIndex + 1 });
      });
    };

    if (sourceIsInbox || destinationIsInbox) {
      addCardUpdates(updatedInboxCards, inboxListId);
    }

    const affectedColumns = new Set<number>();
    if (!sourceIsInbox) affectedColumns.add(sourceColumnIndex);
    if (!destinationIsInbox) affectedColumns.add(destinationColumnIndex);

    affectedColumns.forEach((columnIndex) => {
      const column = updatedBoardData[columnIndex];
      addCardUpdates(column?.cards ?? [], column?.id);
    });

    if (updates.length === 0) return;

    try {
      await reorderCardsMutation.mutateAsync({ cards: updates });

      if (sourceIsInbox || destinationIsInbox) {
        await Promise.all([fetchBoard(boardId), fetchInbox(boardId)]);
      } else {
        await fetchBoard(boardId);
      }
    } catch (error) {
      console.error("Failed to save card order", error);
      alert("Failed to save card order. Please try again.");
      await Promise.all([fetchBoard(boardId), fetchInbox(boardId)]);
    }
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

                h-16
                border-b
                flex
                items-center
                justify-between
                px-5
                transition-all
                duration-300

                ${darkMode
            ? "bg-[#1D1F24] border-[#2A2D34]"
            : "bg-white border-gray-300"
          }

              `}
      >

        {/* Left */}
        <div className="flex shrink-0 items-center gap-4">

          <span className="text-gray-400 text-2xl leading-none">
            ⠿
          </span>

          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#0C66E4] text-sm font-bold text-white">
            ▌▌
          </div>

        </div>

        {/* Search */}
        <div className="relative mx-6 min-w-0 flex-1 lg:min-w-[900px] xl:max-w-[1100px]">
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
              className="h-12 w-full rounded-lg border border-[#85B8FF] bg-[#22272B] px-12 text-lg text-white outline-none placeholder:text-gray-400"
            />
          </div>

          {showSearchMenu && (
            <div className="absolute left-0 right-0 top-12 z-[750] overflow-hidden rounded-b-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
              <div className="px-6 py-4">
                <h2 className="mb-5 text-base font-bold uppercase text-[#A6A8AD]">
                  Recent boards
                </h2>

                <div className="space-y-4">
                  {recentBoards.length === 0 ? (
                    <p className="text-base text-[#AEB0B6]">
                      No recent boards
                    </p>
                  ) : (
                    recentBoards.map((board) => (
                      <button
                        key={board.id}
                        type="button"
                        onClick={() => {
                          setShowSearchMenu(false);
                          router.push(`/board/${board.id}`);
                        }}
                        className="flex w-full items-center gap-4 text-left hover:text-white"
                      >
                        <span className="h-9 w-9 rounded bg-gradient-to-br from-[#7D4E98] to-[#D770B7]" />
                        <span>
                          <span className="block text-xl font-semibold">
                            {board.title}
                          </span>
                          <span className="block text-base text-[#AEB0B6]">
                            Trello Workspace
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
                {/*

                    🌙
                */}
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
        <div className="flex shrink-0 items-center gap-3">
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="
                    h-12
                    px-4
                    rounded-xl
                    bg-[#2C333A]
                    hover:bg-[#3B444D]
                    transition
                    text-base
                    font-semibold
                  "
          >
            {darkMode ? "☀️ Light" : "🌙 Dark"}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCreateMenu(!showCreateMenu)}
              className="h-12 rounded-xl bg-[#579DFF] px-7 text-lg font-medium text-black"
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

          <button className="hidden">
            ✨ 11 days left
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSupportMenu(!showSupportMenu)}
              className="relative flex h-11 w-11 items-center justify-center rounded-lg bg-[#173B6D] text-xl text-[#579DFF] ring-1 ring-[#579DFF] hover:bg-[#214B82]"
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
              className="relative flex h-11 w-11 items-center justify-center rounded-lg bg-[#173B6D] text-xl text-[#579DFF] ring-1 ring-[#579DFF] hover:bg-[#214B82]"
              aria-label="Open notifications"
            >
              🔔
            </button>

            {unreadNotificationsCount > 0 && (
              <span className="pointer-events-none absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E34935] px-1 text-xs font-bold text-white">
                {unreadNotificationsCount}
              </span>
            )}

            {showNotifications && (
              <div className="absolute right-0 top-11 z-[700] w-[420px] rounded-xl bg-[#282A2E] px-5 py-4 text-[#D5D6DA] shadow-2xl">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-bold">
                    Notifications
                    {unreadNotificationsCount > 0
                      ? ` (${unreadNotificationsCount})`
                      : ""}
                  </h2>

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
                      onClick={async () => {
                        await markAllNotificationsRead();
                      }}
                      disabled={
                        unreadNotificationsCount === 0 ||
                        markAllNotificationsReadMutation.isPending
                      }
                      className="rounded-md px-2 py-1 text-sm font-semibold text-transparent after:text-[#85B8FF] after:content-['Mark_all_read'] hover:bg-[#3B444D] disabled:cursor-not-allowed disabled:after:text-[#6D7179]"
                      aria-label="Mark all notifications as read"
                    >
                      ⋮
                    </button>
                  </div>
                </div>

                <div className="my-5 h-px bg-[#45484F]" />

                {notificationsQuery.isLoading ? (
                  <div className="flex min-h-[220px] items-center justify-center text-lg font-semibold text-[#AEB0B6]">
                    Loading notifications...
                  </div>
                ) : displayedNotifications.length > 0 ? (
                  <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
                    {displayedNotifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`rounded-lg border border-[#3E424A] bg-[#22272B] px-4 py-3 ${
                          notification.isRead ? "opacity-70" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-base font-bold text-[#F1F2F4]">
                              {notification.title}
                            </p>
                            <p className="mt-1 text-sm text-[#AEB0B6]">
                              {notification.message}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeNotification(notification.id);
                            }}
                            className="text-xl leading-none text-[#AEB0B6] hover:text-white"
                            aria-label="Delete notification"
                          >
                            x
                          </button>
                        </div>

                        {!notification.isRead && (
                          <button
                              type="button"
                              onClick={async () => {
                                await markNotificationRead(notification.id);
                              }}
                            className="mt-3 rounded-md bg-[#3B444D] px-3 py-1 text-sm font-semibold text-[#D5D6DA] hover:bg-[#4C5663]"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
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
                    {onlyUnreadNotifications
                      ? "No unread notifications"
                      : "No notifications"}
                  </p>
                </div>
                )}
              </div>
            )}
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-lg text-2xl text-gray-300">
            ❔
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAccountMenu(!showAccountMenu)}
              className="flex h-11 w-11 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-[#85B8FF]"
              aria-label="Open account menu"
            >
              {user?.imageUrl ? (
                <img
                  src={user.imageUrl}
                  alt={`${currentUserName} account`}
                  className="h-11 w-11 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#579DFF] text-sm font-bold text-[#092957]">
                  {currentUserInitials}
                </span>
              )}
            </button>

            {showAccountMenu && (
              <div className="absolute right-0 top-12 z-[800] max-h-[calc(100vh-72px)] w-[430px] overflow-y-auto rounded-xl bg-[#282A2E] px-5 py-5 text-[#D5D6DA] shadow-2xl">
                <section>
                  <h2 className="mb-5 text-sm font-bold uppercase text-[#A6A8AD]">
                    Account
                  </h2>

                  <div className="mb-6 flex items-center gap-4">
                    {user?.imageUrl ? (
                      <img
                        src={user.imageUrl}
                        alt={currentUserName}
                        className="h-14 w-14 rounded-full"
                      />
                    ) : (
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#579DFF] text-lg font-bold text-[#092957]">
                        {currentUserInitials}
                      </span>
                    )}
                    <div>
                      <p className="text-xl font-semibold">{currentUserName}</p>
                      <p className="text-base text-[#AEB0B6]">
                        {currentUserEmail}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      setShowAccountSwitcher(true);
                    }}
                    className="mb-6 block w-full text-left text-xl hover:text-white"
                  >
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

                  {[
                    { item: "Profile and visibility", href: "/profile-and-visibility" },
                    { item: "Activity", href: "/activity" },
                    { item: "Cards", href: "/cards" },
                    { item: "Settings", href: "/settings" },
                  ].map(({ item, href }) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          if (href === "/profile-and-visibility") {
                            console.debug(
                              "[profile-navigation] account menu click fired"
                            );
                          }
                          setShowAccountMenu(false);
                          router.push(href);
                        }}
                        className="mb-6 block w-full text-left text-xl hover:text-white"
                      >
                        {item}
                      </button>
                    ))}

                  <div className="relative mb-6">
                    <button
                      type="button"
                      onClick={() => setShowThemeSelector(!showThemeSelector)}
                      className="flex w-full items-center justify-between text-xl hover:text-white"
                    >
                      <span>Theme</span>
                      <span className="text-xl leading-none">{">"}</span>
                    </button>

                    {showThemeSelector && (
                      <div className="absolute right-[-12px] top-9 z-[900] w-[260px] overflow-hidden rounded-xl border border-[#3F4654] bg-[#282A2E] py-1 text-[#D5D6DA] shadow-2xl">
                        {[
                          { id: "light", label: "Light" },
                          { id: "dark", label: "Dark" },
                          { id: "system", label: "Match system" },
                        ].map((option) => {
                          const selected = themePreference === option.id;

                          return (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() =>
                                selectThemePreference(
                                  option.id as "light" | "dark" | "system"
                                )
                              }
                              className={`flex w-full items-center gap-3 px-4 py-2 text-left text-xl ${
                                selected
                                  ? "border-l-4 border-[#579DFF] bg-[#173B6D] text-[#85B8FF]"
                                  : "hover:bg-[#33363C]"
                              }`}
                            >
                              <span
                                className={`h-6 w-6 rounded-full border-2 ${
                                  selected
                                    ? "border-[#579DFF] bg-[#579DFF]"
                                    : "border-[#6D7179]"
                                }`}
                              />
                              <span className="flex h-[54px] w-[74px] items-center justify-center">
                                <span
                                  className={`relative h-[44px] w-[64px] rounded-lg shadow-inner ${
                                    option.id === "dark"
                                      ? "bg-[#0C1117]"
                                      : "bg-[#F1F2F4]"
                                  } ${
                                    option.id === "system"
                                      ? "overflow-hidden"
                                      : ""
                                  }`}
                                >
                                  {option.id === "system" && (
                                    <span className="absolute inset-0 bg-[linear-gradient(135deg,#F1F2F4_0%,#F1F2F4_49%,#0C1117_50%,#0C1117_100%)]" />
                                  )}
                                  <span className="absolute left-2 top-2 h-1.5 w-4 rounded bg-[#D9E1E8]" />
                                  <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#D9E1E8]" />
                                  <span className="absolute bottom-2 left-2 h-6 w-3 rounded bg-[#C8D0D8]" />
                                  <span className="absolute bottom-2 left-6 h-6 w-3 rounded bg-[#C8D0D8]" />
                                  <span className="absolute bottom-2 left-10 h-6 w-3 rounded bg-[#C8D0D8]" />
                                </span>
                              </span>
                              <span>{option.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

                <div className="mb-6 h-px bg-[#45484F]" />

                <button
                  type="button"
                  onClick={() => {
                    setShowAccountMenu(false);
                    setWorkspaceFlowStep("create");
                  }}
                  className="mb-6 flex w-full items-center gap-5 text-left text-xl hover:text-white"
                >
                  <span className="text-2xl">♧</span>
                  <span>Create Workspace</span>
                </button>

                <div className="mb-6 h-px bg-[#45484F]" />

                <button
                  type="button"
                  onClick={() =>
                    window.open(
                      "https://support.atlassian.com/contact?url=https%3A%2F%2Ftrello.com%2Fb%2FYAwHmNau%2Fmy-trello-board",
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  className="mb-6 block w-full text-left text-xl hover:text-white"
                >
                  Help
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowKeyboardShortcuts(true);
                    setShowAccountMenu(false);
                  }}
                  className="mb-6 block w-full text-left text-xl hover:text-white"
                >
                  Keyboard Shortcuts
                </button>

                <div className="mb-6 h-px bg-[#45484F]" />

                <button
                  type="button"
                  onClick={() => router.push("/logout")}
                  className="block w-full text-left text-xl hover:text-white"
                >
                  Log out
                </button>
              </div>
            )}
          </div>

        </div>
      </div>

      {showAccountSwitcher && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-[#F7F8FA] px-4 text-[#172B4D]">
          <div className="absolute bottom-0 left-8 hidden h-56 w-72 rounded-t-[80px] bg-[linear-gradient(135deg,#DCEBFF,#F6D4F4)] opacity-70 lg:block" />
          <div className="absolute bottom-0 right-8 hidden h-56 w-72 rounded-t-[80px] bg-[linear-gradient(135deg,#FFE0E0,#DDEBFF)] opacity-70 lg:block" />

          <div className="relative w-full max-w-[520px] rounded bg-white px-[60px] py-12 shadow-[0_8px_28px_rgba(9,30,66,0.15)]">
            <button
              type="button"
              onClick={() => setShowAccountSwitcher(false)}
              className="absolute right-4 top-3 text-2xl text-[#6B778C] hover:text-[#172B4D]"
              aria-label="Close account selector"
            >
              x
            </button>

            <div className="mb-8 flex items-center justify-center gap-4">
              <span className="flex h-[58px] w-[58px] items-center justify-center rounded-xl bg-[#0C66E4] text-3xl font-bold text-white">
                ||
              </span>
              <span className="text-[48px] font-light tracking-tight text-[#172B4D]">
                Trello
              </span>
            </div>

            <h2 className="mb-9 text-center text-[22px] font-bold text-[#172B4D]">
              Choose or add another account
            </h2>

            <div className="space-y-2">
              {(accountSwitcherAccounts.length > 0
                ? accountSwitcherAccounts
                : currentAccount
                  ? [currentAccount]
                  : []
              ).map((account) => (
                <button
                  key={account.userId}
                  type="button"
                  onClick={async () => {
                    await selectAccount(account);
                  }}
                  className="flex w-full items-center gap-4 rounded px-4 py-3 text-left hover:bg-[#F1F2F4]"
                >
                  {account.imageUrl ? (
                    <img
                      src={account.imageUrl}
                      alt={account.name}
                      className="h-12 w-12 rounded-full"
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#DFE1E6] text-base font-bold text-[#172B4D]">
                      {getMemberInitials(account.name)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-[18px] font-bold text-[#172B4D]">
                      {account.name}
                    </span>
                    <span className="block truncate text-[17px] text-[#172B4D]">
                      {account.email}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            <div className="my-4 h-px bg-[#DFE1E6]" />

            <button
              type="button"
              onClick={() => openAddAnotherAccount()}
              className="flex h-12 w-full items-center justify-center gap-5 rounded border border-[#DFE1E6] text-[18px] font-medium text-[#172B4D] hover:bg-[#F7F8FA]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#6B778C] text-sm text-[#6B778C]">
                o
              </span>
              Add another account
            </button>

            <div className="py-7 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowAccountSwitcher(false);
                  router.push("/logout");
                }}
                className="text-[18px] text-[#0052CC] hover:underline"
              >
                Log out
              </button>
            </div>

            <div className="h-px bg-[#C1C7D0]" />

            <footer className="pt-7 text-center">
              <div className="mb-3 text-[30px] font-black tracking-wide text-[#6B778C]">
                ATLASSIAN
              </div>
              <a
                href="https://support.atlassian.com/atlassian-account/docs/what-is-an-atlassian-account/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[14px] text-[#0052CC] underline"
              >
                One account
              </a>
              <span className="text-[14px] text-[#172B4D]">
                {" "}
                for Trello, Jira, Confluence and more.
              </span>
            </footer>
          </div>
        </div>
      )}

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
                  onClick={async () => {
                    await createBoard();
                  }}
                  disabled={!newBoardTitle.trim() || isCreatingBoard}
                  className="mb-3 h-12 w-full rounded-lg border border-[#45484F] text-xl font-semibold disabled:cursor-not-allowed disabled:text-[#686B72]"
                >
                  {isCreatingBoard ? "Creating..." : "Create"}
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
                        backgroundImage:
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

      {workspaceFlowStep === "create" && (
        <div className="fixed inset-0 z-[1100] flex bg-[#222428] text-[#D5D6DA]">
          <button
            type="button"
            onClick={() => setWorkspaceFlowStep(null)}
            className="absolute right-8 top-7 z-20 text-4xl leading-none text-[#AEB0B6] hover:text-white"
            aria-label="Close workspace creation"
          >
            x
          </button>

          <section className="relative flex w-[54%] items-center justify-center overflow-hidden bg-[#222428]">
            <div className="w-[520px]">
              <h1 className="text-3xl font-bold tracking-tight">
                Let&apos;s build a Workspace
              </h1>
              <p className="mt-4 text-xl leading-7 text-[#AEB0B6]">
                Boost your productivity by making it easier for everyone to
                access boards in one location.
              </p>

              <label className="mt-8 block">
                <span className="mb-2 block text-base font-bold">
                  Workspace name
                </span>
                <input
                  value={workspaceName}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                  placeholder="Taco's Co."
                  className="h-[50px] w-full rounded-lg border border-[#6D7179] bg-transparent px-4 text-lg text-white outline-none focus:border-[#85B8FF]"
                />
                <span className="mt-2 block text-base text-[#AEB0B6]">
                  This is the name of your company, team or organization.
                </span>
              </label>

              <div className="relative mt-6">
                <span className="mb-2 block text-base font-bold">
                  Workspace type
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setShowWorkspaceTypeOptions(!showWorkspaceTypeOptions)
                  }
                  className="flex h-[50px] w-full items-center justify-between rounded-lg border border-[#6D7179] bg-transparent px-4 text-left text-lg text-[#D5D6DA] focus:border-[#85B8FF]"
                >
                  <span>{workspaceType || "Choose..."}</span>
                  <span>v</span>
                </button>

                {showWorkspaceTypeOptions && (
                  <div className="absolute left-0 right-0 top-[80px] z-20 overflow-hidden rounded-md border border-[#3F4654] bg-[#282A2E] shadow-2xl">
                    {workspaceTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setWorkspaceType(type);
                          setShowWorkspaceTypeOptions(false);
                        }}
                        className={`block w-full px-4 py-2.5 text-left text-lg hover:bg-[#173B6D] ${
                          workspaceType === type
                            ? "bg-[#173B6D] text-[#85B8FF]"
                            : ""
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="mt-6 block">
                <span className="mb-2 block text-base font-bold">
                  Workspace description{" "}
                  <span className="font-normal text-[#AEB0B6]">Optional</span>
                </span>
                <textarea
                  value={workspaceDescription}
                  onChange={(event) =>
                    setWorkspaceDescription(event.target.value)
                  }
                  placeholder="Our team organizes everything here."
                  rows={5}
                  className="w-full resize-none rounded-lg border border-[#6D7179] bg-transparent px-4 py-3 text-lg text-white outline-none focus:border-[#85B8FF]"
                />
                <span className="mt-3 block text-base leading-6 text-[#AEB0B6]">
                  Get your members on board with a few words about your
                  Workspace.
                </span>
              </label>

              <button
                type="button"
                onClick={async () => {
                  await createWorkspace();
                }}
                disabled={!workspaceName.trim() || createWorkspaceMutation.isPending}
                className="mt-6 h-[50px] w-full rounded-lg bg-[#579DFF] text-lg font-bold text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:bg-[#3A3D44] disabled:text-[#7A7D84]"
              >
                Continue
              </button>
            </div>
          </section>

          <section className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#E7F8FB]">
            <div className="absolute left-[-70px] top-0 h-full w-[150px] rounded-r-[100%] bg-[#222428]" />
            <div className="relative h-[220px] w-[380px] rounded-lg bg-[linear-gradient(135deg,#16bfd3,#9bd54a)] p-5 shadow-2xl">
              <div className="mx-auto mb-4 h-5 w-6 rounded border-2 border-white" />
              <div className="grid h-[160px] grid-cols-3 gap-3">
                {[0, 1, 2].map((column) => (
                  <div key={column} className="rounded bg-white/90 p-3">
                    <div className="mb-3 h-3 w-10 rounded bg-[#D9E1E8]" />
                    <div className="mb-2 h-8 rounded bg-[#F1F2F4]" />
                    <div className="mb-2 h-8 rounded bg-[#F1F2F4]" />
                    <div className="h-16 rounded bg-[#F1F2F4]" />
                  </div>
                ))}
              </div>
              <span className="absolute -right-12 top-[-36px] text-5xl text-[#8BE0EB]">
                *
              </span>
              <span className="absolute bottom-[-42px] left-10 text-4xl text-[#8BE0EB]">
                *
              </span>
            </div>
          </section>
        </div>
      )}

      {workspaceFlowStep === "dashboard" && selectedWorkspace && (
        <div className="fixed inset-0 z-[1100] flex bg-[#1D1F24] text-[#D5D6DA]">
          <button
            type="button"
            onClick={() => setWorkspaceFlowStep(null)}
            className="absolute right-8 top-6 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-[#34383E] text-4xl leading-none text-[#AEB0B6] hover:text-white"
            aria-label="Close workspace dashboard"
          >
            x
          </button>

          <aside className="w-[390px] shrink-0 bg-[#161A1D] px-10 py-10">
            <h2 className="mb-7 text-xl font-bold">Personal Settings</h2>
            <div className="space-y-4 text-xl font-bold">
              {[
                { label: "Profile and Visibility", href: "/profile-and-visibility" },
                { label: "Activity", href: "/activity" },
                { label: "Cards", href: "/cards" },
                { label: "Settings", href: "/settings" },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    if (item.href === "/profile-and-visibility") {
                      console.debug(
                        "[profile-navigation] workspace sidebar click fired"
                      );
                      console.debug(
                        "[profile-navigation] navigating to /profile-and-visibility"
                      );
                    }
                    setWorkspaceFlowStep(null);
                    router.push(item.href);
                  }}
                  className={`block rounded-lg px-3 py-2 text-left hover:text-white ${
                    item.href === "/profile-and-visibility"
                      ? "border border-[#579DFF] bg-[#173B6D] text-[#DDEBFF]"
                      : ""
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="my-10 h-px bg-[#2F3338]" />

            <h2 className="mb-4 text-xl font-bold">Workspace</h2>
            <select
              value={selectedWorkspace?.id ?? ""}
              onChange={(event) => {
                const workspace = workspaceOptions.find(
                  (item) => item.id === event.target.value
                );
                if (workspace) setSelectedWorkspace(workspace);
              }}
              className="mb-5 h-12 w-full rounded-md border border-[#3F4654] bg-[#161A1D] px-3 text-lg font-semibold outline-none"
            >
              {workspaceOptions.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>

            <div className="space-y-3 text-xl font-bold">
              <button className="w-full rounded-lg border border-[#579DFF] bg-[#173B6D] px-4 py-2.5 text-left text-[#DDEBFF]">
                Boards
              </button>
              <button className="block px-4 py-2 hover:text-white">Members</button>
              <button className="block px-4 py-2 hover:text-white">Settings</button>
              <button className="block px-4 py-2 hover:text-white">
                Upgrade workspace
              </button>
            </div>
          </aside>

          <section className="flex-1 overflow-y-auto px-14 py-10">
            <h1 className="mb-7 text-3xl font-bold">Boards</h1>

            <div className="mb-10">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">Suggested templates</h2>
                <select className="h-10 rounded-md border border-[#3F4654] bg-[#22272B] px-3 text-base outline-none">
                  <option>Education</option>
                </select>
              </div>

              <div className="grid max-w-[920px] grid-cols-4 gap-4">
                {educationTemplates.map((template, index) => (
                  <button
                    key={template}
                    type="button"
                    className="h-28 overflow-hidden rounded-lg bg-[#2A2C31] text-left shadow-lg hover:brightness-110"
                  >
                    <div
                      className={`h-12 ${
                        [
                          "bg-[linear-gradient(135deg,#4c1d95,#ec4899)]",
                          "bg-[linear-gradient(135deg,#0f766e,#67e8f9)]",
                          "bg-[linear-gradient(135deg,#1d4ed8,#38bdf8)]",
                          "bg-[linear-gradient(135deg,#854d0e,#fbbf24)]",
                        ][index]
                      }`}
                    />
                    <div className="px-3 py-2 text-base font-bold">
                      {template}
                    </div>
                  </button>
                ))}
              </div>

              <button className="mt-4 text-lg font-semibold text-[#85B8FF] hover:underline">
                Browse full template gallery
              </button>
            </div>

            <div className="mb-8 flex items-end justify-between gap-6">
              <div className="flex gap-2">
                <label>
                  <span className="mb-1 block text-base font-bold">Sort by</span>
                  <select
                    value={workspaceSort}
                    onChange={(event) => setWorkspaceSort(event.target.value)}
                    className="h-10 w-[260px] rounded-md border border-[#6D7179] bg-transparent px-3 text-lg outline-none"
                  >
                    <option>Most recently active</option>
                    <option>Alphabetically</option>
                  </select>
                </label>

                <label>
                  <span className="mb-1 block text-base font-bold">Filter by</span>
                  <select className="h-10 w-[260px] rounded-md border border-[#6D7179] bg-transparent px-3 text-lg outline-none">
                    <option>Choose a collection</option>
                    <option>Education</option>
                  </select>
                </label>
              </div>

              <label>
                <span className="mb-1 block text-base font-bold">Search</span>
                <input
                  value={workspaceSearch}
                  onChange={(event) => setWorkspaceSearch(event.target.value)}
                  placeholder="Search boards"
                  className="h-10 w-[320px] rounded-md border border-[#6D7179] bg-transparent px-4 text-lg outline-none"
                />
              </label>
            </div>

            <div className="grid max-w-[920px] grid-cols-2 gap-5">
              <button
                type="button"
                onClick={() => setShowWorkspaceBoardModal(true)}
                className="flex h-32 items-center justify-center rounded-lg bg-[#2A2C31] text-xl text-[#C7C9CE] shadow-lg hover:bg-[#33363C]"
              >
                Create new board
              </button>

              {workspaceBoards
                .filter((workspaceBoard: WorkspaceBoard) =>
                  workspaceBoard.title
                    .toLowerCase()
                    .includes(workspaceSearch.toLowerCase())
                )
                .map((workspaceBoard: WorkspaceBoard) => (
                  <button
                    key={workspaceBoard.id}
                    type="button"
                    onClick={() => {
                      setWorkspaceFlowStep(null);
                      router.push(`/board/${workspaceBoard.id}`);
                    }}
                    className="h-32 rounded-lg bg-[linear-gradient(135deg,#4c1d95,#2563eb)] p-5 text-left text-xl font-bold text-white shadow-lg hover:brightness-110"
                  >
                    {workspaceBoard.title}
                  </button>
                ))}
            </div>
          </section>

          {showWorkspaceBoardModal && (
            <div className="absolute inset-0 z-30 flex items-start justify-center bg-black/40 pt-8">
              <div className="max-h-[94vh] w-[400px] overflow-y-auto rounded-xl bg-[#282A2E] p-4 text-[#D5D6DA] shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                  <span />
                  <h2 className="text-xl font-bold">Create board</h2>
                  <button
                    type="button"
                    onClick={() => setShowWorkspaceBoardModal(false)}
                    className="text-2xl leading-none hover:text-white"
                  >
                    x
                  </button>
                </div>

                <div className="mx-auto mb-4 h-[145px] w-[250px] rounded-lg bg-[linear-gradient(135deg,#075985,#38bdf8)] p-3">
                  <div className="grid h-full grid-cols-3 gap-3">
                    {[0, 1, 2].map((item) => (
                      <div key={item} className="rounded bg-white/90 p-2">
                        <div className="mb-2 h-3 w-8 rounded bg-[#D9E1E8]" />
                        <div className="mb-2 h-8 rounded bg-[#F1F2F4]" />
                        <div className="h-16 rounded bg-[#F1F2F4]" />
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mb-2 text-base font-bold">Background</p>
                <div className="mb-3 grid grid-cols-4 gap-2">
                  {boardBackgrounds.map((background) => (
                    <button
                      key={background}
                      type="button"
                      className={`h-11 rounded-md ${background}`}
                    />
                  ))}
                </div>
                <div className="mb-5 grid grid-cols-6 gap-2">
                  {boardColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className="h-10 rounded-md"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <button
                    type="button"
                    className="h-10 rounded-md border border-[#45484F] text-xl"
                  >
                    ...
                  </button>
                </div>

                <label className="block">
                  <span className="mb-2 block text-base font-bold">
                    Board title <span className="text-[#F87168]">*</span>
                  </span>
                  <input
                    value={workspaceBoardTitle}
                    onChange={(event) =>
                      setWorkspaceBoardTitle(event.target.value)
                    }
                    className={`h-11 w-full rounded-lg border bg-transparent px-3 text-lg outline-none ${
                      workspaceBoardTitle.trim()
                        ? "border-[#6D7179]"
                        : "border-[#F87168]"
                    }`}
                  />
                  {!workspaceBoardTitle.trim() && (
                    <p className="mt-2 text-lg">Board title is required</p>
                  )}
                </label>

                <label className="mt-5 block">
                  <span className="mb-2 block text-base font-bold">Workspace</span>
                  <select className="h-11 w-full rounded-lg border border-[#6D7179] bg-[#282A2E] px-3 text-lg outline-none">
                    <option>{selectedWorkspace.name}</option>
                  </select>
                </label>

                <label className="mt-5 block">
                  <span className="mb-2 block text-base font-bold">Visibility</span>
                  <select className="h-11 w-full rounded-lg border border-[#6D7179] bg-[#282A2E] px-3 text-lg outline-none">
                    <option>Workspace</option>
                    <option>Private</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={async () => {
                    await createBoard({
                      title: workspaceBoardTitle,
                      workspaceId: selectedWorkspace.id,
                    });
                  }}
                  disabled={!workspaceBoardTitle.trim() || isCreatingBoard}
                  className="mt-5 h-10 w-full rounded-lg bg-[#579DFF] text-lg font-bold text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:bg-[#3A3D44] disabled:text-[#7A7D84]"
                >
                  Create
                </button>
                <button
                  type="button"
                  className="mt-3 h-10 w-full rounded-lg border border-[#45484F] text-lg font-bold text-[#C7C9CE] hover:bg-[#33363C]"
                >
                  Start with a template
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {showKeyboardShortcuts && (
        <KeyboardShortcutsModal
          shortcutsEnabled={keyboardShortcutsEnabled}
          onClose={() => setShowKeyboardShortcuts(false)}
          onToggleShortcuts={() =>
            setKeyboardShortcutsEnabled((enabled) => !enabled)
          }
        />
      )}

      {/* Main Layout */}
      <div className="flex gap-3 p-2 h-[calc(100vh-64px)] overflow-hidden">
        <DragDropContext onDragEnd={handleDragEnd}>
        {/* Sidebar */}
        <div
          className={`relative h-[calc(100vh-90px)] bg-[#183153] rounded-[28px] overflow-hidden flex-col justify-between ${
            activeView === "board" ? "hidden" : "flex"
          } ${
            activeView === "inbox" ? "min-w-0 flex-1" : "min-w-[390px] w-[390px]"
          }`}
          style={{ backgroundColor: inboxBackgroundColor }}
        >

          <div>

            {/* Header */}
            <div className="bg-[#102B52] px-5 py-2 border-b border-blue-900">
              <div className="flex items-center justify-between">

                <h1 className="text-[22px] font-bold flex items-center gap-3">
                  Inbox
                </h1>

                <div className="flex items-center gap-4 text-xl text-gray-200">
                  <span>☰</span>
                  <div className="relative">
                    <button
                      ref={inboxMenuButtonRef}
                      type="button"
                      onClick={() => {
                        setShowInboxMenu((isOpen) => !isOpen);
                        setActiveInboxSubmenu(null);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-lg transition-colors duration-150 hover:bg-white/10"
                      aria-label="Open Inbox menu"
                      aria-expanded={showInboxMenu}
                    >
                      <span>⋯</span>
                    </button>

                    {showInboxMenu && (
                      <div
                        ref={inboxMenuRef}
                        className="absolute right-0 top-10 z-[850] w-[300px] overflow-hidden rounded-xl bg-[#2B2D31] py-2 text-[#D5D6DA] opacity-100 shadow-2xl ring-1 ring-black/30 transition-all duration-150"
                      >
                        <div className="relative flex h-8 items-center justify-center px-4">
                          <h2 className="text-[16px] font-bold text-[#BFC3C9]">
                            {activeInboxSubmenu === "sort"
                              ? "Sort"
                              : activeInboxSubmenu === "addFrom"
                                ? "Add from"
                                : "Menu"}
                          </h2>
                          {activeInboxSubmenu && (
                            <button
                              type="button"
                              onClick={() => setActiveInboxSubmenu(null)}
                              className="absolute left-3 flex h-7 w-7 items-center justify-center rounded text-lg transition-colors duration-150 hover:bg-[#3B3D42]"
                              aria-label="Back to Inbox menu"
                            >
                              {"<"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={closeInboxMenu}
                            className="absolute right-3 flex h-7 w-7 items-center justify-center rounded text-xl leading-none transition-colors duration-150 hover:bg-[#3B3D42]"
                            aria-label="Close Inbox menu"
                          >
                            ×
                          </button>
                        </div>

                        {activeInboxSubmenu === "sort" ? (
                          <div className="mt-2 px-2 pb-1">
                            {[
                              { label: "Newest first", key: "newest" },
                              { label: "Oldest first", key: "oldest" },
                              { label: "Alphabetically", key: "alphabetical" },
                            ].map((item) => (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() =>
                                  sortInboxCards(
                                    item.key as
                                      | "newest"
                                      | "oldest"
                                      | "alphabetical"
                                  )
                                }
                                className="flex w-full items-center rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        ) : activeInboxSubmenu === "addFrom" ? (
                          <div className="mt-2 px-2 pb-1">
                            {[
                              { label: "Add from email", key: "email", icon: "✉" },
                              { label: "Add from webpages", key: "chrome", icon: "◉" },
                              { label: "Add from Slack", key: "slack", icon: "✣" },
                              { label: "Add from Microsoft Teams", key: "teams", icon: "▣" },
                            ].map((item) => (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() =>
                                  openInboxAddFrom(
                                    item.key as
                                      | "slack"
                                      | "chrome"
                                      | "email"
                                      | "teams"
                                  )
                                }
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                <span className="w-5 text-center text-[19px] text-[#D5D6DA]">
                                  {item.icon}
                                </span>
                                <span>{item.label}</span>
                                <span className="ml-auto text-base font-normal text-[#AEB0B6]">{">"}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-2">
                            <div className="px-2">
                              <button
                                type="button"
                                onClick={() => setActiveInboxSubmenu("sort")}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                <span className="w-5 text-center text-[19px] text-[#D5D6DA]">☷</span>
                                <span>Sort</span>
                                <span className="ml-auto text-base font-normal text-[#AEB0B6]">{">"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  closeInboxMenu();
                                  setShowArchivedInbox(true);
                                }}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                <span className="w-5 text-center text-[19px] text-[#D5D6DA]">▤</span>
                                <span>View archived cards</span>
                              </button>
                            </div>

                            <div className="my-2 h-px bg-[#45484F]" />

                            <div className="px-2">
                              <button
                                type="button"
                                onClick={() => setActiveInboxSubmenu("addFrom")}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                <span className="w-5 text-center text-[19px] text-[#D5D6DA]">+</span>
                                <span>Add from</span>
                                <span className="ml-auto text-base font-normal text-[#AEB0B6]">{">"}</span>
                              </button>
                            </div>

                            <div className="my-2 h-px bg-[#45484F]" />

                            <div className="px-2">
                              <button
                                type="button"
                                onClick={() => {
                                  closeInboxMenu();
                                  setShowInboxBackgroundPicker(true);
                                }}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                <span
                                  className="h-5 w-5 rounded"
                                  style={{ backgroundColor: inboxBackgroundColor }}
                                />
                                <span>Change background</span>
                                <span className="ml-auto text-base font-normal text-[#AEB0B6]">{">"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  closeInboxMenu();
                                  setShowInboxSettings(true);
                                }}
                                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] font-semibold transition-colors duration-150 hover:bg-[#3B3D42]"
                              >
                                <span className="w-5 text-center text-[19px] text-[#D5D6DA]">⚙</span>
                                <span>Settings</span>
                                <span className="ml-auto text-base font-normal text-[#AEB0B6]">{">"}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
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
                      onClick={async () => {
                        if (!inboxTitle.trim()) return;
                        if (!inboxListId) {
                          alert("Inbox list not ready. Please try again shortly.");
                          return;
                        }

                        try {
                          const newCard = await createCardMutation.mutateAsync({
                            title: inboxTitle,
                            listId: inboxListId,
                          });
                          console.log("Inbox card created:", newCard);

                          // Refresh inbox from server
                          await fetchInbox(boardId);

                          setInboxTitle("");
                          setShowInboxCardInput(false);
                        } catch (err) {
                          console.error("Error creating inbox card:", err);
                          alert("Failed to create card. See console for details.");
                        }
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
              <Droppable droppableId={inboxListId ? `list-${inboxListId}` : "inbox"}>
                {(droppableProvided) => (
              <div
                ref={droppableProvided.innerRef}
                {...droppableProvided.droppableProps}
                className="bg-[#1F2A44] rounded-2xl py-4 px-4 overflow-visible"
              >

                {inboxCards.map((card, index) => (

                  <Draggable key={card.id} draggableId={card.id} index={index}>
                    {(draggableProvided) => (
                  <div
                    ref={draggableProvided.innerRef}
                    {...draggableProvided.draggableProps}
                    {...draggableProvided.dragHandleProps}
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
                          backgroundColor: card.coverColor,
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
                            backgroundColor: card.label,
                          }}
                        />
                      )}

                      {/* Title */}
                      <p className="text-xl font-medium text-white">
                        {card.title}
                      </p>

                      {card.assignee && (
                        <div
                          aria-label={card.assignee.name ?? "Assigned member"}
                          title={card.assignee.name ?? "Assigned member"}
                          className="mt-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#1D2125] text-xs font-bold text-[#85B8FF]"
                        >
                          {getMemberInitials(card.assignee.name)}
                        </div>
                      )}

                      {/* Pencil Button */}
                      <button
                        onPointerDown={(e) => e.stopPropagation()}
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
              max-h-[min(340px,calc(100vh-24px))]
              overflow-y-auto
              shadow-2xl
              z-[9999]
              flex
              flex-col
              gap-2
            "
                        >

                          {[
                            "Open card",
                            "Rename card",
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
                              onClick={async () => {

                                if (item === "Open card") {

                                  await openCardModal(card, "Inbox");
                                  setActiveMenu(null);

                                }

                                else if (item === "Rename card") {

                                  openRenameCard(card, -1, index);

                                }

                                else if (item === "Edit labels") {

                                  setShowLabels(true);
                                  setSelectedCardIndex(index);
                                  setSelectedColumnIndex(-1);
                                  setActiveMenu(null);

                                }

                                else if (item === "Change members") {

                                  setMemberSearch("");
                                  setSelectedCardIndex(index);
                                  setSelectedColumnIndex(-1);
                                  await fetchBoardMembers(boardId);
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

                                  await copyCard(inboxCards[index], "inbox", -1);
                                  setActiveMenu(null);

                                }

                                else if (item === "Copy link") {

                                  await copyCardLink(card.id);

                                  alert("Card link copied!");

                                  setActiveMenu(null);

                                }

                                else if (item === "Archive") {

                                  await archiveCard(card.id, "inbox", -1, index);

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
                    )}
                  </Draggable>

                ))}
                {droppableProvided.placeholder}

                <p className="text-[16px] leading-7 text-gray-200 mb-5">
                  See it, send it, save it for later
                </p>

                <div className="flex gap-5 text-xl text-gray-300">
                  <span>✉️</span>
                  <span>☰</span>
                </div>

              </div>
                )}
              </Droppable>
              {/* Footer */}
              <button
                type="button"
                onClick={() => setShowConsolidatePanel(true)}
                className="absolute bottom-5 left-8 right-8 flex items-center justify-between rounded-full bg-[#1F2A44] px-4 py-3 text-left hover:bg-[#263653]"
              >

                <div className="flex gap-2">
                  <div className="h-6 w-6 rounded-full bg-[#579DFF]"></div>
                  <div className="h-6 w-6 rounded-full bg-[#F7C600]"></div>
                  <div className="h-6 w-6 rounded-full bg-[#00C781]"></div>
                </div>

                <p className="text-[16px] font-semibold text-gray-300">
                  Consolidate your to-dos
                </p>

                <span className="text-gray-300">
                  ⌃
                </span>

              </button>
            </div>
          </div>

          {showConsolidatePanel && (
            <div className="absolute inset-x-0 bottom-0 z-[250] h-[720px] max-h-[calc(100%-16px)] rounded-[24px] border border-[#2F4256] bg-[linear-gradient(180deg,#1B332E_0%,#20242B_30%,#192638_100%)] px-8 py-6 shadow-2xl">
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
                <h2 className="text-[25px] font-bold text-gray-200">
                  Consolidate your to-dos
                </h2>

                <div className="relative mt-9 h-[270px] w-[280px]">
                  <button
                    type="button"
                    onClick={() => handleConsolidateProviderClick("gmail")}
                    className="absolute left-6 top-0 flex h-24 w-24 items-center justify-center rounded-full border border-[#579DFF] bg-[#172236] text-[#579DFF] transition hover:scale-105"
                    aria-label="Open Gmail"
                    title="Gmail"
                  >
                    <svg viewBox="0 0 48 48" className="h-12 w-12" aria-hidden="true">
                      <path d="M9 14h30v22H9z" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
                      <path d="m10 15 14 12 14-12" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConsolidateProviderClick("google")}
                    className="absolute right-2 top-8 flex h-24 w-24 items-center justify-center rounded-full border border-[#B08B00] bg-[#172236] transition hover:scale-105"
                    aria-label="Chrome integration"
                    title="Chrome"
                  >
                    <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[conic-gradient(#4285F4_0deg_90deg,#34A853_90deg_180deg,#FBBC05_180deg_270deg,#EA4335_270deg_360deg)]">
                      <span className="h-6 w-6 rounded-full border-4 border-white bg-[#4285F4]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConsolidateProviderClick("slack")}
                    className="absolute left-0 top-36 flex h-20 w-20 items-center justify-center rounded-full border border-[#00C781] bg-[#172236] transition hover:scale-105"
                    aria-label="Slack integration"
                    title="Slack"
                  >
                    <span className="grid grid-cols-2 gap-1">
                      <span className="h-3 w-3 rounded bg-[#36C5F0]" />
                      <span className="h-3 w-3 rounded bg-[#2EB67D]" />
                      <span className="h-3 w-3 rounded bg-[#ECB22E]" />
                      <span className="h-3 w-3 rounded bg-[#E01E5A]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConsolidateProviderClick("microsoft")}
                    className="absolute bottom-4 right-8 flex h-20 w-20 items-center justify-center rounded-full border border-[#C97CFF] bg-[#172236] text-3xl font-bold text-[#C97CFF] transition hover:scale-105"
                    aria-label="Open Microsoft Teams"
                    title="Microsoft Teams"
                  >
                    T
                  </button>

                  <div className="absolute left-[96px] top-[104px] flex h-20 w-20 items-center justify-center rounded-full border border-[#F7C600] bg-[#172236] text-[#F7C600]">
                    <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
                      <rect x="14" y="7" width="20" height="34" rx="3" fill="none" stroke="currentColor" strokeWidth="4" />
                      <path d="M21 35h6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </div>
                  {[...integrations, null].map((integration) => {
                    const provider = integration?.provider ?? "mobile";
                    const display = integrationDisplay[provider];

                    return (
                      <button
                        key={provider}
                        type="button"
                        onClick={() => setActiveTodoProvider(provider)}
                        disabled={
                          connectIntegrationMutation.isPending ||
                          disconnectIntegrationMutation.isPending
                        }
                        className={`hidden absolute items-center justify-center rounded-full border bg-[#172236] font-bold transition hover:scale-105 disabled:cursor-not-allowed ${display.className} ${display.border} ${display.text} ${
                          integration?.isConnected
                            ? "ring-2 ring-[#9BD54A]"
                            : ""
                        }`}
                        aria-label={`Toggle ${display.label} connection`}
                        title={display.label}
                      >
                        <span>{display.shortLabel}</span>
                        {integration?.isConnected && (
                          <span className="absolute -bottom-2 rounded-full bg-[#9BD54A] px-2 py-0.5 text-xs font-bold text-[#1D2125]">
                            Connected
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <div className="hidden absolute left-4 top-0 h-24 w-24 items-center justify-center rounded-full border border-[#579DFF] bg-[#172236] text-5xl text-[#579DFF]">
                    ✉
                  </div>

                  <div className="hidden absolute left-20 top-24 h-18 w-18 items-center justify-center rounded-full border border-[#F7C600] bg-[#172236] text-4xl text-[#F7C600]">
                    ▯
                  </div>

                  <div className="hidden absolute right-2 top-10 h-24 w-24 items-center justify-center rounded-full border border-[#B08B00] bg-[#172236] text-4xl">
                    <span className="rounded-full bg-white px-2 py-1 text-lg text-[#4285F4]">
                      G
                    </span>
                  </div>

                  <span className="hidden absolute right-8 top-[-4px] rounded-md bg-[#24262B] px-5 py-2 text-sm font-bold text-[#85B8FF] shadow-lg">
                    NEW
                  </span>

                  <div className="hidden absolute left-0 top-36 h-20 w-20 items-center justify-center rounded-full border border-[#00C781] bg-[#172236] text-3xl">
                    🌈
                  </div>

                  <div className="hidden absolute bottom-4 right-8 h-20 w-20 items-center justify-center rounded-full border border-[#C97CFF] bg-[#172236] text-3xl">
                    T
                  </div>
                </div>
              </div>

              <div className="absolute bottom-9 left-0 right-0 flex items-center justify-center gap-4 text-lg font-semibold text-gray-400">
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
                  <rect
                    x="5"
                    y="10"
                    width="14"
                    height="10"
                    rx="2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    d="M8 10V7a4 4 0 0 1 8 0v3"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="2"
                  />
                </svg>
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

              `}
              style={boardBackgroundStyle}
            >

              {/* Board Header */}
              <div className="relative z-[700] h-16 bg-black/20 flex items-center justify-between px-8 backdrop-blur-[1px]">

                <div className="flex items-center gap-4 [&>span.text-xl]:hidden">

                  <h1 className="text-[22px] font-bold">
                    {boardTitle}
                  </h1>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowBoardActions(!showBoardActions)}
                      className="rounded-xl px-3 py-2 text-xl hover:bg-white/10"
                      aria-label="Open board actions"
                    >
                      ⋮
                    </button>

                    {showBoardActions && !showBoardBackgroundDrawer && (
                      <div className="absolute left-0 top-12 z-[900] w-[240px] rounded-xl bg-[#2C2F36] p-2 text-sm text-gray-200 shadow-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            setShowBoardBackgroundDrawer(true);
                            setShowBoardActions(false);
                          }}
                          className="w-full rounded-lg px-3 py-2.5 text-left hover:bg-[#3B444D]"
                        >
                          Change Background
                        </button>
                        <div className="my-2 h-px bg-[#45484F]" />
                        <button
                          type="button"
                          onClick={() => {
                            setRenameBoardTitle(boardTitle);
                            setShowRenameBoard(true);
                            setShowBoardActions(false);
                          }}
                          className="w-full rounded-lg px-3 py-2.5 text-left hover:bg-[#3B444D]"
                        >
                          Rename board
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteBoard();
                          }}
                          disabled={isDeletingBoard}
                          className="w-full rounded-lg px-3 py-2.5 text-left text-red-300 hover:bg-red-950/40 disabled:cursor-not-allowed disabled:text-gray-500"
                        >
                          {isDeletingBoard ? "Deleting..." : "Delete board"}
                        </button>
                      </div>
                    )}
                  </div>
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
                      {user?.imageUrl ? (
                        <img
                          src={user.imageUrl}
                          alt={`${currentUserName} profile`}
                          className="w-10 h-10 rounded-full"
                        />
                      ) : (
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D8B5EE] text-sm font-bold text-[#092957]">
                          {currentUserInitials}
                        </span>
                      )}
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
                            {user?.imageUrl ? (
                              <img
                                src={user.imageUrl}
                                alt={currentUserName}
                                className="h-32 w-32 rounded-full border border-black/20"
                              />
                            ) : (
                              <span className="flex h-32 w-32 items-center justify-center rounded-full border border-black/20 bg-[#D8B5EE] text-4xl font-bold text-[#092957]">
                                {currentUserInitials}
                              </span>
                            )}

                            <div>
                              <h2 className="text-3xl font-semibold text-[#071C34]">
                                {currentUserName}
                              </h2>
                              <p className="text-xl text-[#071C34]">
                                {currentUserHandle}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="px-5 py-6">
                          <button
                            type="button"
                            onClick={openProfileEditModal}
                            className="w-full text-left text-2xl text-[#D5D6DA] hover:text-white"
                          >
                            Edit profile info
                          </button>

                          <div className="my-8 h-px bg-[#45484F]" />

                          <button
                            type="button"
                            onClick={openMemberActivityModal}
                            className="w-full text-left text-2xl text-[#D5D6DA] hover:text-white"
                          >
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
                      onClick={async () => {
                        await toggleBoardStar();
                      }}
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
                  <button
                    type="button"
                    onClick={async () => {
                      await fetchBoardMembers(boardId);
                      setShowBoardMembers(true);
                    }}
                    className="rounded-xl bg-white/10 px-3 py-2 text-xl hover:bg-white/20"
                    aria-label="Manage board members"
                  >
                    👥
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await fetchBoardMembers(boardId);
                      setShowShareModal(true);
                      setShareError("");
                    }}
                    className="bg-white text-[#17325C] px-5 py-2 rounded-xl font-semibold"
                  >
                    Share
                  </button>

                  <span className="text-xl">⋯</span>

                </div>

              </div>

              {showFilter && (
                <div className="absolute right-0 top-16 z-[200] h-[calc(100%-64px)] w-[420px] max-w-[calc(100vw-24px)] rounded-l-xl border border-[#3A3D44] bg-[#282A2E] text-[#B8BAC0] shadow-2xl">
                  <div className="sticky top-0 z-10 flex items-center justify-center border-b border-[#34373D] bg-[#282A2E] px-5 py-3">
                    <h2 className="text-lg font-bold text-[#C7C9CE]">
                      Filter{activeFilterCount > 0 ? `s (${activeFilterCount})` : ""}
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
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setFilters(initialFilters)}
                        className="mb-4 rounded-md bg-[#3B3D42] px-3 py-2 text-sm font-semibold text-[#D5D6DA] transition-colors duration-150 hover:bg-[#4A4D55]"
                      >
                        Clear all filters
                      </button>
                    )}

                    <section className="mb-5">
                      <h3 className="mb-2 text-base font-bold text-[#B8BAC0]">
                        Keyword
                      </h3>
                      <input
                        value={filters.keyword}
                        onChange={(e) => updateFilterKeyword(e.target.value)}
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
                        <input
                          type="checkbox"
                          checked={filters.members.includes("none")}
                          onChange={() => toggleFilter("members", "none")}
                          className="h-5 w-5 accent-[#579DFF]"
                        />
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3A3D44] text-lg">
                          ♙
                        </span>
                        <span>No members</span>
                      </label>
                      <label className="flex items-center gap-4 text-base font-semibold">
                        <input
                          type="checkbox"
                          checked={filters.members.includes("me")}
                          onChange={() => toggleFilter("members", "me")}
                          className="h-5 w-5 accent-[#579DFF]"
                        />
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D8B5EE] text-xs font-bold text-[#092957]">
                          {currentUserInitials}
                        </span>
                        <span>Cards assigned to me</span>
                      </label>
                    </section>

                    <section className="mb-5">
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Card status
                      </h3>
                      {[
                        { label: "Marked as complete", value: "complete" },
                        { label: "Not marked as complete", value: "incomplete" },
                      ].map(
                        (item) => (
                          <label
                            key={item.value}
                            className="mb-4 flex items-center gap-6 text-lg text-[#D0D1D5]"
                          >
                            <input
                              type="checkbox"
                              checked={filters.status.includes(item.value)}
                              onChange={() => toggleFilter("status", item.value)}
                              className="h-5 w-5 accent-[#579DFF]"
                            />
                            <span>{item.label}</span>
                          </label>
                        )
                      )}
                    </section>

                    <section className="mb-5">
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Due date
                      </h3>
                      {[
                        { label: "No dates", value: "none", color: "bg-[#3A3D44]", icon: "□" },
                        { label: "Overdue", value: "overdue", color: "bg-[#FF6B66]", icon: "!" },
                        { label: "Due in the next day", value: "day", color: "bg-[#F7C600]", icon: "!" },
                        { label: "Due in the next week", value: "week", color: "bg-[#3A3D44]", icon: "◷" },
                        { label: "Due in the next month", value: "month", color: "bg-[#3A3D44]", icon: "◷" },
                      ].map((item) => (
                        <label
                          key={item.label}
                          className="mb-4 flex items-center gap-4 text-lg text-[#D0D1D5]"
                        >
                          <input
                            type="checkbox"
                            checked={filters.dueDate.includes(item.value)}
                            onChange={() => toggleFilter("dueDate", item.value)}
                            className="h-5 w-5 accent-[#579DFF]"
                          />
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
                        <input
                          type="checkbox"
                          checked={filters.labels.includes("none")}
                          onChange={() => toggleFilter("labels", "none")}
                          className="h-5 w-5 accent-[#579DFF]"
                        />
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3A3D44] text-lg">
                          ◇
                        </span>
                        <span>No labels</span>
                      </label>
                      {labelFilterOptions.map((labelOption) => (
                        <label key={labelOption.value} className="mb-2 flex items-center gap-5">
                          <input
                            type="checkbox"
                            checked={filters.labels.includes(labelOption.value)}
                            onChange={() => toggleFilter("labels", labelOption.value)}
                            className="h-5 w-5 accent-[#579DFF]"
                          />
                          <span
                            className="h-9 flex-1 rounded-md"
                            style={{ backgroundColor: labelOption.color }}
                            title={labelOption.label}
                          />
                        </label>
                      ))}
                      <label className="mb-5 block text-sm font-semibold text-[#AEB0B6]">
                        <span className="mb-2 block">Label match mode</span>
                        <select
                          value={filters.matchMode}
                          onChange={(event) =>
                            setFilters((currentFilters) => ({
                              ...currentFilters,
                              matchMode: event.target.value as "any" | "exact",
                            }))
                          }
                          className="h-11 w-full rounded-lg border border-[#59616E] bg-[#222428] px-3 text-base text-[#D5D6DA] outline-none focus:border-[#85B8FF]"
                        >
                          <option value="any">Any match</option>
                          <option value="exact">Exact match</option>
                        </select>
                      </label>
                    </section>

                    <section>
                      <h3 className="mb-3 text-base font-bold text-[#B8BAC0]">
                        Activity
                      </h3>
                      {[
                        { label: "Active in the last week", value: "week" },
                        { label: "Active in the last two weeks", value: "two-weeks" },
                        { label: "Active in the last four weeks", value: "four-weeks" },
                        { label: "Without activity in the last four weeks", value: "without-four-weeks" },
                      ].map((item) => (
                        <label
                          key={item.value}
                          className="mb-4 flex items-center gap-5 text-lg text-[#D0D1D5]"
                        >
                          <input
                            type="checkbox"
                            checked={filters.activity.includes(item.value)}
                            onChange={() => toggleFilter("activity", item.value)}
                            className="h-5 w-5 accent-[#579DFF]"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </section>
                  </div>
                </div>
              )}

              {/* Board Area */}
              <div className="h-[calc(100vh-140px)] overflow-x-auto overflow-y-hidden p-3">
                  {hasActiveFilters && visibleCardCount === 0 && (
                    <div className="mb-3 w-fit rounded-lg bg-[#1D2125]/90 px-4 py-3 text-sm font-semibold text-[#D5D6DA] shadow">
                      No cards match the selected filters.
                    </div>
                  )}
                  <div className="flex gap-4 items-start min-w-max">

                    {visibleBoardData.map((column, index) => {
                      const isCollapsed = collapsedColumns.includes(index);

                      return (
                        <Droppable droppableId={getColumnDropId(column, index)} key={column.id}>
                          {(provided) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              className="flex-shrink-0"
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
                                          className="bg-white/10 hover:bg-white/20 rounded-xl px-3 py-2 transition cursor-pointer"
                                        >
                                          ⇄
                                        </button>

                                        <div className="absolute top-12 right-0 opacity-0 group-hover:opacity-100 transition bg-white text-black text-sm rounded-lg px-4 py-2 whitespace-nowrap z-50">
                                          Collapse list
                                        </div>

                                      </div>

                                      {/* Menu */}
                                      <div className="relative group">

                                        <button className="hover:bg-white/10 rounded-xl px-3 py-2 transition cursor-pointer">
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
                                    {column.cards.map((card, visibleCardIndex) => {
                                      const cardIndex = boardData[index]?.cards.findIndex(
                                        (boardCard) => boardCard.id === card.id
                                      ) ?? visibleCardIndex;

                                      return (
                                      <Draggable
                                        key={card.id}
                                        draggableId={card.id}
                                        index={visibleCardIndex}
                                      >
                                        {(provided) => (
                                          <div
                                            ref={provided.innerRef}
                                            {...provided.draggableProps}
                                            {...provided.dragHandleProps}
                                            className="cursor-pointer"
                                          >
                                            <div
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
                                                    backgroundColor: card.coverColor,
                                                  }}
                                                />
                                              )}
                                              <div
                                                onDoubleClick={async () => {

                                                  await openCardModal(card, column.title);

                                                }}
                                                className="
                                group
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
                                                          📅 {formatDueDate(card.dueDate)}
                                                        </div>
                                                      )}
                                                      {card.assignee && (
                                                        <div
                                                          aria-label={card.assignee.name ?? "Assigned member"}
                                                          title={card.assignee.name ?? "Assigned member"}
                                                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1D2125] text-xs font-bold text-[#85B8FF]"
                                                        >
                                                          {getMemberInitials(card.assignee.name)}
                                                        </div>
                                                      )}
                                                    </div>
                                                  </div>
                                                  <div className="flex items-center gap-1 pr-1">
                                                    <button
                                                      onPointerDown={(e) => e.stopPropagation()}
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        deleteCard(card.id, index, cardIndex);
                                                      }}
                                                      disabled={deletingCardIds.has(card.id)}
                                                      className="
                                  w-10
                                  h-10
                                  rounded-full
                                  bg-[#2C333A]
                                  hover:bg-red-600
                                  flex
                                  items-center
                                  justify-center
                                  text-xl
                                  relative
                                  z-50
                                  cursor-pointer
                                  transition
                                  opacity-0
                                  group-hover:opacity-100
                                  disabled:opacity-50
                                  disabled:cursor-not-allowed
                                "
                                                    >
                                                      🗑️
                                                    </button>
                                                    <button
                                                      onPointerDown={(e) => e.stopPropagation()}
                                                      onClick={(e) => {
                                                        e.stopPropagation();

                                                        const menuId = `${index}-${cardIndex}`;

                                                        toggleCardMenu(menuId, e.currentTarget);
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
                                  transition
                                "
                                                    >
                                                      ✎
                                                    </button>
                                                  </div>
                                                </div>

                                                {activeMenu === `${index}-${cardIndex}` && (
                                                  <div
                                                    className={`
                                absolute
                                left-[105%]
                                ${activeMenuDirection === "up" ? "bottom-0" : "top-0"}
                                bg-[#2C2F36]
                                rounded-xl
                                p-2
                                w-[240px]
                                max-h-[min(340px,calc(100vh-24px))]
                                overflow-y-auto
                                shadow-2xl
                                z-50
                                flex
                                flex-col
                                gap-2
                              `}
                                                  >
                                                    {[
                                                      "Open card",
                                                      "Rename card",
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
                                                        onClick={async (e) => {
                                                          e.stopPropagation();
                                                          if (item === "Open card") {
                                                            await openCardModal(card, column.title);
                                                            setActiveMenu(null);
                                                          } else if (item === "Rename card") {
                                                            openRenameCard(card, index, cardIndex);
                                                          } else if (item === "Archive") {
                                                            await archiveCard(card.id, "board", index, cardIndex);
                                                            setActiveMenu(null);
                                                          } else if (item === "Edit labels") {
                                                            setShowLabels(true);
                                                            setSelectedCardIndex(cardIndex);
                                                            setSelectedColumnIndex(index);
                                                            setActiveMenu(null);
                                                          } else if (item === "Change members") {
                                                            setMemberSearch("");
                                                            await fetchBoardMembers(boardId);
                                                            setShowMembers(true);
                                                            setActiveMenu(null);
                                                          } else if (item === "Change cover") {
                                                            setSelectedCardIndex(cardIndex);
                                                            setSelectedColumnIndex(index);
                                                            setShowCover(true);
                                                            setActiveMenu(null);
                                                          } else if (item === "Copy card") {
                                                            await copyCard(card, "board", index);
                                                            setActiveMenu(null);
                                                          } else if (item === "Copy link") {
                                                            await copyCardLink(card.id);
                                                            alert("Card link copied!");
                                                            setActiveMenu(null);
                                                          }
                                                        }}
                                                        className="w-full text-left px-4 py-3 rounded-lg hover:bg-[#3B444D] text-gray-200"
                                                      >
                                                        {item}
                                                      </button>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        )}
                                      </Draggable>
                                      );
                                    })}
                                    {provided.placeholder}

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
                                            onClick={async () => {
                                              console.log("Add card button clicked. State:", {
                                                cardTitle,
                                                index,
                                                boardDataLength: boardData.length,
                                                currentColumn: boardData[index],
                                                boardId,
                                                propBoardId,
                                              });

                                              if (!cardTitle.trim()) {
                                                alert("Please enter a card title");
                                                return;
                                              }
                                              
                                              const column = boardData[index];
                                              if (!column) {
                                                console.error("Column not found at index", index, "boardData:", boardData);
                                                alert("Error: Column not found. Please refresh the page.");
                                                return;
                                              }

                                              // Get the list ID - this should exist since cards are rendering
                                              const listId = column.id;
                                              if (!listId) {
                                                console.error("Column has no ID. Column object:", column);
                                                console.log("Full boardData state:", boardData);
                                                alert("Error: Invalid list context. Please refresh the page.");
                                                return;
                                              }

                                              // If this is a local fallback list we can't persist
                                              // to the database — but instead of blocking the
                                              // action silently, attempt the API call and let the
                                              // server validate. Keep a console warning to help
                                              // debugging if this happens.
                                              if (listId.startsWith("local-")) {
                                                console.warn("Adding card to local fallback list (no DB id):", listId);
                                              }

                                              try {
                                                const newCard = await createCardMutation.mutateAsync({
                                                  title: cardTitle,
                                                  listId,
                                                  dueDate: dueDate || undefined,
                                                });
                                                console.log("✓ Card created successfully:", newCard);
                                                // Optimistic UI update then re-fetch authoritative board data
                                                const updatedBoards = [...boardData];
                                                updatedBoards[index]!.cards.push({
                                                  id: newCard.id,
                                                  title: cardTitle,
                                                  completed: false,
                                                  priority,
                                                  dueDate,
                                                  label: "",
                                                });
                                                setBoardData(updatedBoards);
                                                // Re-fetch latest board to ensure DB authoritative order/state
                                                await fetchBoard(boardId);
                                                setCardTitle("");
                                                setActiveColumn(null);
                                                setDueDate("");
                                                setPriority("medium");
                                              } catch (error) {
                                                console.error("✗ Error creating card:", error);
                                                alert("Failed to create card. Check console for details: " + (error instanceof Error ? error.message : String(error)));
                                              }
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
                            </div>
                          )}
                        </Droppable>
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
                              e.preventDefault();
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
                            onClick={(e) => {
                              e.preventDefault();
                              addNewList();
                            }}
                            disabled={isCreatingList}
                            className="rounded-lg bg-[#579DFF] px-5 py-3 text-xl font-medium text-[#172B4D] hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:opacity-50"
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
        </DragDropContext>
          </div>
          {showRenameBoard && (
            <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/60">
              <div className="w-[420px] rounded-2xl bg-[#2B2D33] p-5 text-white shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-xl font-semibold">Rename board</h2>
                  <button
                    type="button"
                    onClick={() => setShowRenameBoard(false)}
                    className="text-3xl leading-none text-gray-300 hover:text-white"
                    aria-label="Close rename board"
                  >
                    ×
                  </button>
                </div>

                <label className="mb-2 block text-sm font-semibold text-gray-300">
                  Board title
                </label>
                <input
                  value={renameBoardTitle}
                  onChange={(event) => setRenameBoardTitle(event.target.value)}
                  onKeyDown={async (event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      await renameBoard();
                    }
                  }}
                  className="mb-5 h-12 w-full rounded-lg border border-[#85B8FF] bg-[#1D2125] px-4 text-white outline-none"
                />

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await renameBoard();
                    }}
                    disabled={!renameBoardTitle.trim() || isRenamingBoard}
                    className="rounded-xl bg-[#579DFF] px-5 py-2 font-medium text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRenamingBoard ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRenameBoard(false)}
                    className="text-gray-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
          {showRenameCard && (
            <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/60">
              <div className="w-[420px] rounded-2xl bg-[#2B2D33] p-5 text-white shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-xl font-semibold">Rename card</h2>
                  <button
                    type="button"
                    onClick={() => setShowRenameCard(false)}
                    className="text-3xl leading-none text-gray-300 hover:text-white"
                    aria-label="Close rename card"
                  >
                    ×
                  </button>
                </div>

                <label className="mb-2 block text-sm font-semibold text-gray-300">
                  Card title
                </label>
                <input
                  value={renameCardTitle}
                  onChange={(event) => setRenameCardTitle(event.target.value)}
                  onKeyDown={async (event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      await renameCard();
                    }
                  }}
                  className="mb-5 h-12 w-full rounded-lg border border-[#85B8FF] bg-[#1D2125] px-4 text-white outline-none"
                />

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await renameCard();
                    }}
                    disabled={!renameCardTitle.trim() || isRenamingCard}
                    className="rounded-xl bg-[#579DFF] px-5 py-2 font-medium text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRenamingCard ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRenameCard(false)}
                    className="text-gray-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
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
                          onPointerUp={async () => {
                            await saveCardDescription();
                          }}
                          disabled={isSavingDescription}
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

                  <div className="pr-8">
                    <textarea
                      placeholder="Write a comment..."
                      value={commentText}
                      onChange={(event) => setCommentText(event.target.value)}
                      onKeyDown={async (event) => {
                        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                          event.preventDefault();
                          await createComment();
                        }
                      }}
                      className="
                      w-full
                      min-h-[96px]
                      bg-[#22272B]
                      rounded-xl
                      px-5
                      py-4
                      outline-none
                      resize-none
                      text-gray-100
                      placeholder:text-gray-400
                      "
                    />

                    <button
                      type="button"
                      onClick={async () => {
                        await createComment();
                      }}
                      disabled={!commentText.trim() || isPostingComment}
                      className="
                      mt-3
                      bg-[#579DFF]
                      hover:bg-[#85B8FF]
                      disabled:opacity-50
                      disabled:cursor-not-allowed
                      text-black
                      font-medium
                      px-5
                      py-2.5
                      rounded-xl
                      transition
                      "
                    >
                      {isPostingComment ? "Posting..." : "Post Comment"}
                    </button>

                    <div className="mt-8 space-y-4">
                      {isLoadingComments ? (
                        <p className="text-gray-400">Loading comments...</p>
                      ) : comments.length === 0 ? (
                        <p className="text-gray-400">No comments yet.</p>
                      ) : (
                        comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="rounded-xl bg-[#22272B] px-4 py-3"
                          >
                            <div className="mb-3 flex items-start justify-between gap-3">
                              <div>
                                <p className="font-semibold text-gray-200">
                                  {comment.user?.name || comment.user?.email || comment.userId}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {new Intl.DateTimeFormat("en-GB", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }).format(new Date(comment.createdAt))}
                                </p>
                              </div>

                              <div className="flex gap-2 text-sm">
                                <button
                                  type="button"
                                  onClick={() => startEditingComment(comment)}
                                  className="text-[#85B8FF] hover:text-[#BBD6FF]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteComment(comment.id);
                                  }}
                                  className="text-red-300 hover:text-red-200"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>

                            {editingCommentId === comment.id ? (
                              <div>
                                <textarea
                                  value={editingCommentText}
                                  onChange={(event) =>
                                    setEditingCommentText(event.target.value)
                                  }
                                  className="
                                  w-full
                                  min-h-[88px]
                                  resize-none
                                  rounded-lg
                                  bg-[#1D2125]
                                  px-3
                                  py-2
                                  text-gray-100
                                  outline-none
                                  "
                                />
                                <div className="mt-3 flex gap-3">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await updateComment(comment.id);
                                    }}
                                    disabled={!editingCommentText.trim()}
                                    className="rounded-lg bg-[#579DFF] px-4 py-2 font-medium text-black disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelEditingComment}
                                    className="text-gray-300 hover:text-white"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="whitespace-pre-wrap text-gray-200">
                                {comment.body}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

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
                  {labelOptions.filter((item) =>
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
                        onClick={async () => {
                          await saveSelectedCardLabel(item.color, item.name);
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
                          const existingLabel = boardLabels.find(
                            (label) => label.color === item.color
                          );

                          setSelectedLabelColor(item.color);
                          setNewLabelTitle(existingLabel?.name ?? "");
                          setEditingLabelId(existingLabel?.id ?? null);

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
                      setNewLabelTitle("");
                      setEditingLabelId(null);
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
                    onClick={async () => {
                      const saved = await saveLabelDetails();
                      if (saved) {
                        setShowCreateLabel(false);
                        setShowLabels(false);
                        setNewLabelTitle("");
                        setEditingLabelId(null);
                      }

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
          {showBoardMembers && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[999]">
              <div className="w-[460px] max-h-[90vh] overflow-y-auto bg-[#2B2D33] rounded-2xl p-5">
                <div className="flex items-center justify-center relative mb-5">
                  <h2 className="text-2xl font-semibold text-gray-300">
                    Board members
                  </h2>

                  <button
                    type="button"
                    onClick={() => setShowBoardMembers(false)}
                    className="absolute right-0 text-3xl text-gray-300"
                    aria-label="Close board members"
                  >
                    ×
                  </button>
                </div>

                <div className="mb-6 rounded-xl bg-[#1D2125] p-4">
                  <label className="mb-2 block text-sm font-semibold text-gray-300">
                    Add member by name
                  </label>
                  <div className="flex gap-3">
                    <input
                      value={newBoardMemberName}
                      onChange={(event) => {
                        setNewBoardMemberName(event.target.value);
                        setBoardMemberError("");
                      }}
                      onKeyDown={async (event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          await addBoardMember();
                        }
                      }}
                      placeholder="Manya Kothari"
                      className="min-w-0 flex-1 rounded-lg border border-blue-400 bg-[#22272B] px-4 py-3 text-white outline-none placeholder:text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await addBoardMember();
                      }}
                      disabled={!newBoardMemberName.trim() || isAddingBoardMember}
                      className="rounded-lg bg-[#579DFF] px-4 py-3 font-medium text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isAddingBoardMember ? "Adding..." : "Add"}
                    </button>
                  </div>
                  {boardMemberError && (
                    <p className="mt-3 rounded-lg bg-red-950/40 px-3 py-2 text-sm text-red-200">
                      {boardMemberError}
                    </p>
                  )}
                </div>

                <p className="mb-4 text-lg font-semibold text-gray-300">
                  Current members
                </p>

                <div className="space-y-3">
                  {boardMembers.length === 0 ? (
                    <p className="rounded-lg bg-[#3A3D44] px-3 py-3 text-gray-300">
                      No board members
                    </p>
                  ) : (
                    boardMembers.map((member) => (
                      <div
                        key={member.userId}
                        className="flex items-center gap-3 rounded-lg bg-[#3A3D44] px-3 py-2"
                      >
                        <div
                          aria-label={member.user.name ?? "Board member"}
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1D2125] text-base font-bold text-[#85B8FF]"
                        >
                          {getMemberInitials(member.user.name)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-lg text-gray-200">
                            {member.user.name ?? "Unnamed member"}
                          </p>
                          <p className="truncate text-sm text-gray-400">
                            {member.user.email}
                          </p>
                          <p className="text-xs uppercase tracking-wide text-gray-500">
                            {member.role ?? "member"}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            await removeBoardMember(member.userId);
                          }}
                          disabled={removingBoardMemberId === member.userId}
                          className="rounded-lg px-3 py-2 text-sm font-semibold text-red-300 hover:bg-red-950/40 disabled:cursor-not-allowed disabled:text-gray-500"
                        >
                          {removingBoardMemberId === member.userId
                            ? "Removing..."
                            : "Remove"}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
          {showShareModal && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 px-4 py-6">
              <div className="w-full max-w-[860px] max-h-[88vh] overflow-y-auto rounded-xl bg-[#2B2D33] p-6 text-[#D5D6DA] shadow-2xl">
                <div className="mb-6 flex items-center justify-between gap-4">
                  <h2 className="text-[28px] font-semibold text-[#D5D6DA]">
                    Share board
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowShareModal(false)}
                    className="text-3xl leading-none text-[#D5D6DA] transition-colors duration-150 hover:text-white"
                    aria-label="Close share board"
                  >
                    ×
                  </button>
                </div>

                <div className="mb-5 grid grid-cols-[minmax(0,1fr)_150px_94px] gap-3 max-md:grid-cols-1">
                  <div className="min-w-0">
                      <label className="sr-only">
                        Email address or name
                      </label>
                      <input
                        value={shareMemberName}
                        onChange={(event) => {
                          setShareMemberName(event.target.value);
                          setShareError("");
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            handleShareInvite();
                          }
                        }}
                        placeholder="Email address or name"
                        className="h-[60px] w-full min-w-0 rounded-md border border-[#8C96A3] bg-[#222428] px-4 text-lg text-white outline-none placeholder:text-[#AEB0B6] focus:border-[#85B8FF]"
                      />
                    </div>
                    <div>
                      <label className="sr-only">
                        Role
                      </label>
                      <select
                        value={shareInviteRole}
                        onChange={(event) =>
                          setShareInviteRole(event.target.value as ShareRole)
                        }
                        className="h-[60px] w-full rounded-md border border-[#454B54] bg-[#2B2D33] px-4 text-lg font-semibold text-[#BFC3C9] outline-none focus:border-[#85B8FF]"
                      >
                        <option value="member">Member</option>
                        <option value="observer">Observer</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={handleShareInvite}
                        disabled={!shareMemberName.trim()}
                        className="h-[60px] w-full rounded-md bg-[#579DFF] px-5 text-lg font-semibold text-black transition-colors duration-150 hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Share
                      </button>
                    </div>
                  </div>

                  {shareError && (
                    <p className="rounded-2xl bg-[#341E24] px-4 py-3 text-sm text-[#F8B4C2]">
                      {shareError}
                    </p>
                  )}

                  <div className="mb-6 flex items-center justify-between gap-4 rounded-lg bg-[#25272D] p-3 max-md:flex-col max-md:items-start">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="mt-1 flex h-10 w-10 items-center justify-center rounded bg-[#3A3D44] text-xl">
                          🔗
                        </div>
                        <div>
                          <p className="text-lg font-semibold text-[#D5D6DA]">
                            Anyone with the link can join as a {shareLinkPermission}
                          </p>
                          <div className="mt-1 text-base">
                            <button
                              type="button"
                              onClick={async () => {
                                await copyShareLink();
                              }}
                              className="text-[#579DFF] underline transition-colors duration-150 hover:text-[#85B8FF]"
                            >
                              Copy link
                            </button>
                            <span className="mx-1 text-[#AEB0B6]">-</span>
                            <button
                              type="button"
                              onClick={deleteShareLink}
                              className="text-[#579DFF] underline transition-colors duration-150 hover:text-[#85B8FF]"
                            >
                              Delete link
                            </button>
                          </div>
                          <p className="mt-2 max-w-[440px] truncate text-xs text-[#8C96A3]">
                            {shareLink || "Invite link is currently revoked."}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-[270px] rounded-md border border-[#454B54] bg-[#2B2D33] px-3 py-2">
                        <label className="sr-only">Link role</label>
                        <select
                          value={shareLinkPermission}
                          onChange={(event) =>
                            setShareLinkPermission(event.target.value as ShareRole)
                          }
                          className="h-8 w-full bg-transparent text-base font-semibold text-[#BFC3C9] outline-none"
                        >
                          <option value="member">Anyone with the link can: Member</option>
                          <option value="observer">Anyone with the link can: Observer</option>
                          <option value="admin">Anyone with the link can: Admin</option>
                        </select>
                      </div>
                    </div>

                  </div>

                <div className="mt-6">
                  <div className="flex gap-6 border-b border-[#45484F]">
                    <button
                      type="button"
                      onClick={() => setShareActiveTab("members")}
                      className={`pb-2 text-lg font-semibold transition-colors duration-150 ${
                        shareActiveTab === "members"
                          ? "border-b-2 border-[#579DFF] text-[#579DFF]"
                          : "text-[#AEB0B6] hover:text-white"
                      }`}
                    >
                      Board members
                      <span className="ml-2 inline-flex h-6 min-w-[24px] items-center justify-center rounded bg-[#D5D6DA] px-2 text-xs font-semibold text-[#1D2125]">
                        {shareMembers.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareActiveTab("requests")}
                      className={`pb-2 text-lg font-semibold transition-colors duration-150 ${
                        shareActiveTab === "requests"
                          ? "border-b-2 border-[#579DFF] text-[#579DFF]"
                          : "text-[#AEB0B6] hover:text-white"
                      }`}
                    >
                      Join requests
                      {shareJoinRequests.length > 0 && (
                        <span className="ml-2 inline-flex h-6 min-w-[24px] items-center justify-center rounded bg-[#D5D6DA] px-2 text-xs font-semibold text-[#1D2125]">
                          {shareJoinRequests.length}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {shareActiveTab === "members" ? (
                      shareMembers.length > 0 ? (
                        shareMembers.map((member) => (
                          <div
                            key={member.id}
                            className="flex flex-col gap-3 rounded-lg px-1 py-2 sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2E3B5A] text-sm font-semibold text-[#D8E1FF]">
                                {member.avatar ? (
                                  <img
                                    src={member.avatar}
                                    alt={member.name}
                                    className="h-12 w-12 rounded-full"
                                  />
                                ) : (
                                  getMemberInitials(member.name)
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-lg font-semibold text-[#D5D6DA]">
                                  {member.name}
                                  {member.isCurrentUser ? " (you)" : ""}
                                </p>
                                <p className="truncate text-sm text-[#AEB0B6]">
                                  @{member.username}
                                </p>
                                <p className="mt-0.5 text-sm text-[#AEB0B6]">
                                  {member.subtitle ?? member.role}
                                </p>
                              </div>
                            </div>
                            <div className="min-w-[170px]">
                              <label className="sr-only">Role</label>
                              <select
                                value={member.role}
                                onChange={(event) =>
                                  updateShareMemberRole(
                                    member.id,
                                    event.target.value as ShareRole
                                  )
                                }
                                className="h-12 w-full rounded-md border border-[#454B54] bg-[#2B2D33] px-3 text-base font-semibold text-[#BFC3C9] outline-none focus:border-[#85B8FF]"
                              >
                                <option value="member">Member</option>
                                <option value="observer">Observer</option>
                                <option value="admin">Admin</option>
                              </select>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-3xl border border-dashed border-[#3B4258] bg-[#161A21] p-6 text-center text-sm text-[#A3AFC8]">
                          No board members yet. Invite people to add them here.
                        </div>
                      )
                    ) : shareJoinRequests.length > 0 ? (
                      shareJoinRequests.map((request) => (
                        <div
                          key={request.id}
                          className="flex flex-col gap-3 rounded-3xl border border-[#2D3448] bg-[#171C24] p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {request.name}
                            </p>
                            <p className="text-xs text-[#95A1C4]">
                              @{request.username}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => approveJoinRequest(request)}
                              className="rounded-xl bg-[#5C97FF] px-4 py-2 text-sm font-semibold text-[#0A1B3A] transition hover:bg-[#81AEFF]"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectJoinRequest(request.id)}
                              className="rounded-xl border border-[#3C4458] bg-[#1E232C] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2E344B]"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-3xl border border-dashed border-[#3B4258] bg-[#161A21] p-6 text-center text-sm text-[#A3AFC8]">
                        No join requests at this time.
                      </div>
                    )}
                  </div>
                </div>

                {shareToast && (
                  <div className="mt-4 rounded-3xl bg-[#264E9A] px-4 py-3 text-sm font-semibold text-white shadow-xl">
                    {shareToast}
                  </div>
                )}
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
                  value={memberSearch}
                  onChange={(event) => setMemberSearch(event.target.value)}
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

                <div className="space-y-3">
                  {filteredBoardMembers.length === 0 ? (
                    <p className="rounded-lg bg-[#3A3D44] px-3 py-3 text-gray-300">
                      No results
                    </p>
                  ) : (
                    filteredBoardMembers.map((member, index) => (
                      <div
                        key={member.userId}
                        onClick={async () => {
                          await assignMemberToSelectedCard(member);
                        }}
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

                        <div
                          aria-label={member.user.name ?? "Board member"}
                          className="flex w-14 h-14 shrink-0 items-center justify-center rounded-full bg-[#1D2125] text-lg font-bold text-[#85B8FF]"
                        >
                          {getMemberInitials(member.user.name)}
                        </div>

                        <p className="text-lg text-gray-200">
                          {member.user.name ?? "Unnamed member"}
                        </p>

                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          )}
          {activeProfileModal === "edit" && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
              <div className="w-[520px] overflow-hidden rounded-2xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#45484F] px-6 py-4">
                  <h2 className="text-2xl font-bold">Edit profile info</h2>
                  <button
                    type="button"
                    onClick={() => setActiveProfileModal(null)}
                    className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
                    aria-label="Close edit profile modal"
                  >
                    x
                  </button>
                </div>

                <div className="space-y-5 px-6 py-6">
                  <div className="flex items-center gap-4">
                    {user?.imageUrl ? (
                      <img
                        src={user.imageUrl}
                        alt={currentUserName}
                        className="h-20 w-20 rounded-full"
                      />
                    ) : (
                      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#579DFF] text-2xl font-bold text-[#092957]">
                        {currentUserInitials}
                      </span>
                    )}
                    <div>
                      <p className="text-xl font-semibold">{currentUserEmail}</p>
                      <p className="text-base text-[#AEB0B6]">
                        Visible to members of this board
                      </p>
                    </div>
                  </div>

                  <label className="block">
                    <span className="mb-2 block text-base font-semibold">
                      Display name
                    </span>
                    <input
                      value={profileDraftName}
                      onChange={(event) =>
                        setProfileDraftName(event.target.value)
                      }
                      className="w-full rounded-lg border border-[#85B8FF] bg-[#1D2125] px-4 py-3 text-white outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-base font-semibold">
                      About
                    </span>
                    <textarea
                      value={profileDraftBio}
                      onChange={(event) => setProfileDraftBio(event.target.value)}
                      rows={4}
                      className="w-full resize-none rounded-lg border border-[#3F4654] bg-[#1D2125] px-4 py-3 text-white outline-none focus:border-[#85B8FF]"
                    />
                  </label>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveProfileModal(null)}
                      className="rounded-lg px-4 py-2 text-[#D5D6DA] hover:bg-[#3B444D]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveProfileModal(null)}
                      className="rounded-lg bg-[#579DFF] px-5 py-2 font-semibold text-black hover:bg-[#85B8FF]"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeProfileModal === "activity" && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
              <div className="w-[560px] rounded-2xl bg-[#282A2E] p-6 text-[#D5D6DA] shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Member activity</h2>
                  <button
                    type="button"
                    onClick={() => setActiveProfileModal(null)}
                    className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
                    aria-label="Close member activity modal"
                  >
                    x
                  </button>
                </div>

                <div className="mb-6 flex items-center gap-4 rounded-xl bg-[#1D2125] p-4">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#D8B5EE] text-lg font-bold text-[#092957]">
                    {currentUserInitials}
                  </span>
                  <div>
                    <p className="text-xl font-semibold">{currentUserName}</p>
                    <p className="text-base text-[#AEB0B6]">
                      {currentUserHandle}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="rounded-lg border border-[#3F4654] bg-[#22272B] px-4 py-3">
                    Joined board workspace activity
                  </div>
                  <div className="rounded-lg border border-[#3F4654] bg-[#22272B] px-4 py-3">
                    Has access to {boardData.length} visible lists on {boardTitle}
                  </div>
                  <div className="rounded-lg border border-[#3F4654] bg-[#22272B] px-4 py-3">
                    Assigned cards:{" "}
                    {boardData.reduce(
                      (count, column) =>
                        count +
                        column.cards.filter(
                          (card) => card.assigneeId === currentUserId
                        ).length,
                      0
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {showArchivedInbox && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
              <div className="max-h-[80vh] w-[min(740px,calc(100vw-24px))] overflow-y-auto rounded-xl bg-[#1F2024] p-5 text-[#D5D6DA] shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-[32px] font-bold tracking-tight">
                    Inbox - Archived Cards
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowArchivedInbox(false)}
                    className="text-2xl leading-none text-[#D5D6DA] transition-colors duration-150 hover:text-white"
                    aria-label="Close archived cards"
                  >
                    ×
                  </button>
                </div>
                <div className="relative mb-4">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg text-[#AEB0B6]">
                    ⌕
                  </span>
                  <input
                    value={archivedInboxSearch}
                    onChange={(event) => setArchivedInboxSearch(event.target.value)}
                    placeholder="Search archived cards"
                    className="h-11 w-full rounded-lg border border-[#8C96A3] bg-transparent pl-9 pr-3 text-sm text-[#D5D6DA] outline-none placeholder:text-[#AEB0B6] focus:border-[#85B8FF]"
                  />
                </div>

                <h3 className="mb-3 text-sm font-bold text-[#AEB0B6]">
                  Older than 14 days
                </h3>

                <div className="space-y-2.5">
                  {(archivedInboxQuery.data?.cards ?? [])
                    .filter((card) =>
                      card.title
                        .toLowerCase()
                        .includes(archivedInboxSearch.toLowerCase())
                    ).length > 0 ? (
                    (archivedInboxQuery.data?.cards ?? [])
                      .filter((card) =>
                        card.title
                          .toLowerCase()
                          .includes(archivedInboxSearch.toLowerCase())
                      )
                      .map((card) => (
                        <div
                          key={card.id}
                          className="w-full max-w-[360px] rounded-[10px] bg-[#303238] p-2.5 transition duration-150 hover:scale-[1.01]"
                        >
                          <div className="min-h-[70px] rounded-[10px] bg-[#24262B] px-3 py-3 shadow">
                            <div className="flex items-center gap-2 text-base">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#9BD54A] text-xs font-bold text-[#1D2125]">
                                ✓
                              </span>
                              <span className="font-semibold">{card.title}</span>
                            </div>
                            <div className="mt-3 flex items-center gap-2 pl-7 text-[13px] font-semibold text-[#AEB0B6]">
                              <span>▤</span>
                              <span>Archived</span>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-3 px-2 text-sm font-bold text-[#BFC3C9]">
                            <button
                              type="button"
                              onClick={async () => {
                                await restoreArchivedInboxCard(card.id);
                              }}
                              className="transition-colors duration-150 hover:text-white"
                            >
                              Restore
                            </button>
                            <span>•</span>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteArchivedInboxCard(card.id);
                              }}
                              className="transition-colors duration-150 hover:text-white"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                  ) : (
                    <p className="w-full max-w-[360px] rounded-[10px] bg-[#303238] px-3 py-4 text-center text-sm text-[#AEB0B6]">
                      {archivedInboxQuery.isLoading
                        ? "Loading archived cards..."
                        : "No archived Inbox cards."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {showInboxBackgroundPicker && (
            <ChangeBackgroundPanel
              selection={boardBackgroundSelection}
              onSelect={handleBoardBackgroundSelect}
              onClose={() => setShowInboxBackgroundPicker(false)}
            />
          )}

          {showBoardBackgroundDrawer && (
            <ChangeBackgroundDrawer
              selection={boardBackgroundSelection}
              onSelect={handleBoardBackgroundSelect}
              onClose={() => setShowBoardBackgroundDrawer(false)}
            />
          )}

          {false && showInboxBackgroundPicker && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
              <div className="w-[420px] rounded-2xl bg-[#282A2E] p-5 text-[#D5D6DA] shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Change background</h2>
                  <button
                    type="button"
                    onClick={() => setShowInboxBackgroundPicker(false)}
                    className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
                    aria-label="Close background picker"
                  >
                    ×
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    "#183153",
                    "#0F3D32",
                    "#4C1D95",
                    "#7F1D1D",
                    "#172554",
                    "#3F2A12",
                    "#1F2937",
                    "#14532D",
                  ].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setInboxBackgroundColor(color);
                        setShowInboxBackgroundPicker(false);
                      }}
                      className={`h-16 rounded-lg border-2 ${
                        inboxBackgroundColor === color
                          ? "border-[#85B8FF]"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Use ${color} background`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {showInboxSettings && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
              <div className="w-[440px] rounded-2xl bg-[#282A2E] p-6 text-[#D5D6DA] shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Inbox settings</h2>
                  <button
                    type="button"
                    onClick={() => setShowInboxSettings(false)}
                    className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
                    aria-label="Close Inbox settings"
                  >
                    ×
                  </button>
                </div>
                <div className="space-y-4 text-lg text-[#C7C9CE]">
                  <label className="flex items-center justify-between rounded-lg bg-[#1D2125] px-4 py-3">
                    <span>Show completed card badges</span>
                    <input type="checkbox" defaultChecked className="h-5 w-5" />
                  </label>
                  <label className="flex items-center justify-between rounded-lg bg-[#1D2125] px-4 py-3">
                    <span>Keep Inbox private</span>
                    <input type="checkbox" defaultChecked className="h-5 w-5" />
                  </label>
                </div>
              </div>
            </div>
          )}

          {activeInboxAddFromDialog && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
              <div className="w-[440px] overflow-hidden rounded-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
                <div className="relative flex h-[68px] items-center justify-center px-5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveInboxAddFromDialog(null);
                      setShowInboxMenu(true);
                      setActiveInboxSubmenu("addFrom");
                    }}
                    className="absolute left-4 flex h-10 w-10 items-center justify-center rounded-lg text-3xl text-[#D5D6DA] hover:bg-[#3B3D42]"
                    aria-label="Back to Add from menu"
                  >
                    {"<"}
                  </button>
                  <h2 className="text-[22px] font-bold text-[#BFC3C9]">
                    {activeInboxAddFromDialog === "email"
                      ? "Add from email"
                      : activeInboxAddFromDialog === "webpages"
                        ? "Add from webpages"
                        : activeInboxAddFromDialog === "slack"
                          ? "Add from Slack"
                          : "Add from Microsoft Teams"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveInboxAddFromDialog(null)}
                    className="absolute right-4 flex h-10 w-10 items-center justify-center rounded-lg text-3xl text-[#D5D6DA] hover:bg-[#3B3D42]"
                    aria-label="Close Add from dialog"
                  >
                    ×
                  </button>
                </div>

                <div className="px-4 pb-5">
                  <div className="h-[236px] overflow-hidden bg-[#DCEEFF]">
                    {activeInboxAddFromDialog === "email" ? (
                      <div className="relative h-full bg-[linear-gradient(90deg,#D9ECFF_0%,#F6FAFF_32%,#FFFFFF_72%,#D9ECFF_100%)]">
                        <div className="absolute left-0 top-0 h-full w-16 bg-[#E6F4FF]">
                          {[0, 1, 2, 3].map((item) => (
                            <span
                              key={item}
                              className="mx-auto mt-5 block h-2 w-8 rounded bg-[#B6D9F7]"
                            />
                          ))}
                        </div>
                        <div className="absolute left-[86px] top-8 h-[190px] w-[280px] rounded-md bg-white shadow-xl">
                          <div className="h-8 rounded-t-md bg-[#F1F2F4]" />
                          <div className="px-5 py-4">
                            <div className="mb-3 text-xs text-[#172B4D]">
                              To: inbox@app.trello.co
                            </div>
                            <div className="mb-3 h-3 w-44 rounded bg-[#D9DDE3]" />
                            <div className="mb-3 h-3 w-56 rounded bg-[#D9DDE3]" />
                            <div className="mb-3 h-3 w-48 rounded bg-[#D9DDE3]" />
                            <div className="h-3 w-32 rounded bg-[#D9DDE3]" />
                          </div>
                        </div>
                      </div>
                    ) : activeInboxAddFromDialog === "webpages" ? (
                      <div className="relative h-full bg-[linear-gradient(135deg,#5EA6F7,#BDE4FF)]">
                        <div className="absolute left-0 top-16 h-[172px] w-[240px] bg-[linear-gradient(135deg,#26005F,#772AE8,#281279)]">
                          <div className="absolute top-0 h-8 w-full bg-white/90" />
                          <div className="absolute bottom-10 left-12 text-2xl font-black leading-tight text-white">
                            Annual
                            <br />
                            conference
                          </div>
                        </div>
                        <div className="absolute right-0 top-16 h-[172px] w-[210px] bg-[#F7FAFC] p-3">
                          <div className="mb-3 rounded bg-[#E9F3FF] p-3">
                            <div className="mb-2 h-3 rounded bg-white" />
                            <div className="h-12 rounded bg-white" />
                          </div>
                          <div className="rounded bg-[#F97316]/40 p-3">
                            <div className="mb-2 h-3 rounded bg-white" />
                            <div className="h-14 rounded bg-white" />
                          </div>
                        </div>
                      </div>
                    ) : activeInboxAddFromDialog === "slack" ? (
                      <div className="relative h-full bg-[linear-gradient(135deg,#4A154B,#1264A3)] p-6">
                        <div className="rounded-xl bg-[#1D2125] p-5 shadow-xl">
                          <div className="mb-4 flex items-center gap-3">
                            <span className="grid grid-cols-2 gap-1">
                              <span className="h-3 w-3 rounded bg-[#36C5F0]" />
                              <span className="h-3 w-3 rounded bg-[#2EB67D]" />
                              <span className="h-3 w-3 rounded bg-[#ECB22E]" />
                              <span className="h-3 w-3 rounded bg-[#E01E5A]" />
                            </span>
                            <span className="font-bold text-white">Slack</span>
                          </div>
                          <div className="mb-3 rounded-lg bg-[#2F3136] p-3 text-sm">
                            Save this message to Trello Inbox.
                          </div>
                          <div className="rounded-lg bg-[#2F3136] p-3 text-sm">
                            Add follow-up as a card.
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="relative h-full bg-[linear-gradient(135deg,#FFD3A8,#D8ECFF)]">
                        <div className="absolute left-5 top-8 h-[170px] w-[220px] rounded bg-white shadow-xl">
                          <div className="h-8 rounded-t bg-[#F1F2F4]" />
                          <div className="p-4">
                            <div className="mb-3 h-3 rounded bg-[#D9DDE3]" />
                            <div className="mb-3 h-3 w-44 rounded bg-[#D9DDE3]" />
                            <div className="h-16 rounded bg-[#EEF2F7]" />
                          </div>
                        </div>
                        <div className="absolute right-5 top-8 h-[170px] w-[150px] rounded bg-[#E9F3FF] p-4 shadow-xl">
                          <div className="mb-3 text-sm font-bold text-[#172B4D]">
                            My to-do list
                          </div>
                          <div className="rounded bg-white p-3 text-xs text-[#172B4D]">
                            Share about the new Teams feature
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {activeInboxAddFromDialog === "email" ? (
                    <div className="pt-9">
                      <p className="mb-5 text-[20px] font-bold text-[#C7C9CE]">
                        Add a card to your Inbox by emailing
                      </p>
                      <div className="mb-4 flex items-center gap-3">
                        <a
                          href="mailto:inbox@app.trello.com"
                          className="text-[22px] text-[#85B8FF] underline"
                        >
                          inbox@app.trello.com
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(
                              "inbox@app.trello.com"
                            );
                          }}
                          className="text-2xl text-[#AEB0B6] hover:text-white"
                          aria-label="Copy Inbox email"
                        >
                          ▣
                        </button>
                      </div>
                      <p className="mb-5 text-[19px] font-semibold leading-7 text-[#AEB0B6]">
                        Make sure to send from the email address associated with
                        your Trello account.
                      </p>
                      <div className="h-px bg-[#45484F]" />
                      <button
                        type="button"
                        className="mt-3 h-12 w-full rounded-lg border border-[#45484F] text-[20px] font-bold text-[#BFC3C9] hover:bg-[#3B3D42]"
                      >
                        More options
                      </button>
                    </div>
                  ) : (
                    <div className="pt-7">
                      <p className="mb-5 text-[22px] font-semibold leading-8 text-[#D5D6DA]">
                        {activeInboxAddFromDialog === "webpages"
                          ? "Turn any page into a Trello card - capture tasks without leaving your browser."
                          : activeInboxAddFromDialog === "slack"
                            ? "Connect your account to save messages from Slack to your Inbox."
                            : "Connect your account to save messages from Microsoft Teams to your Inbox."}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            activeInboxAddFromDialog === "webpages"
                              ? "https://chromewebstore.google.com/detail/trello-organize-anything/fpilkigbpojchhacaiolkoeofkhedeip"
                              : activeInboxAddFromDialog === "slack"
                                ? "https://slack.com/signin?redir=%2Fapp_redirect%3Fapp%3DA074YH40Z#/signin"
                                : "https://www.microsoft.com/microsoft-teams/log-in",
                            "_blank",
                            "noopener,noreferrer"
                          )
                        }
                        className="mb-5 inline-flex items-center gap-3 rounded-lg bg-[#579DFF] px-5 py-3 text-[22px] font-medium text-[#092957] hover:bg-[#85B8FF]"
                      >
                        {activeInboxAddFromDialog === "webpages"
                          ? "Get the Chrome extension"
                          : activeInboxAddFromDialog === "slack"
                            ? "Open in Slack"
                            : "Open in Teams"}
                        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
                          <path d="M8 6h10v10M18 6 7 17M14 18H6V10" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                        </svg>
                      </button>
                      {activeInboxAddFromDialog !== "teams" && (
                        <button
                          type="button"
                          onClick={() =>
                            window.open(
                              activeInboxAddFromDialog === "webpages"
                                ? "https://support.atlassian.com/trello/docs/trello-browser-extension/"
                                : "https://support.atlassian.com/trello/docs/the-trello-app-for-slack/",
                              "_blank",
                              "noopener,noreferrer"
                            )
                          }
                          className="flex items-center gap-3 text-[20px] text-[#85B8FF] underline hover:text-[#CCE5FF]"
                        >
                          {activeInboxAddFromDialog === "webpages"
                            ? "More about the Trello extension"
                            : "How to connect Trello and Slack"}
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#AEB0B6]">
                            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                              <path d="M8 6h10v10M18 6 7 17M14 18H6V10" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                            </svg>
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTodoProvider && (
            activeTodoProvider === "google" || activeTodoProvider === "slack" ? (
              <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 px-4">
                <div className="relative w-full max-w-[1050px] overflow-hidden rounded-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
                  <div className="relative flex h-[72px] items-center justify-center px-6">
                    <h2 className="text-[22px] font-bold text-[#B8BAC0]">
                      {activeTodoProvider === "google"
                        ? "Add from webpages"
                        : "Add from Slack"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTodoProvider(null)}
                      className="absolute right-5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-4xl leading-none text-[#C7C9CE] hover:bg-[#3B3D42] hover:text-white"
                      aria-label="Close integration modal"
                    >
                      x
                    </button>
                  </div>

                  <div className="mx-5 h-[590px] overflow-hidden bg-[#8BC8FF]">
                    {activeTodoProvider === "google" ? (
                      <div className="relative h-full bg-[linear-gradient(180deg,#76B9F7_0%,#A7D8FF_100%)]">
                        <div className="absolute left-0 top-[110px] h-[440px] w-[48%] overflow-hidden bg-[linear-gradient(135deg,#13084C_0%,#6825D6_50%,#281279_100%)] shadow-2xl">
                          <div className="absolute left-0 top-0 h-24 w-full bg-white/90" />
                          <div className="absolute left-10 top-36 text-2xl font-bold tracking-[0.2em] text-white/80">
                            SCHEDULE&nbsp;&nbsp;&nbsp; FAQ&nbsp;&nbsp;&nbsp; REGISTER
                          </div>
                          <div className="absolute bottom-16 left-16 text-6xl font-black leading-tight text-white">
                            Annual
                            <br />
                            conference
                          </div>
                        </div>

                        <div className="absolute left-[240px] top-[165px] w-[300px] rounded bg-white p-3 text-[#5E6C84] shadow-2xl">
                          <div className="mb-3 flex items-center justify-between">
                            <span className="rounded-full bg-[#36B37E] px-2 py-1 text-xs font-bold text-white">
                              Saved to your Trello
                            </span>
                            <span className="text-xl">x</span>
                          </div>
                          <div className="mb-2 h-9 rounded border border-[#DFE1E6] px-3 py-2 text-sm">
                            add comment...
                          </div>
                          <div className="rounded border border-[#DFE1E6] py-2 text-center text-sm font-semibold">
                            Add comment to card
                          </div>
                        </div>

                        <div className="absolute left-[382px] top-[178px] h-28 w-28 rotate-[-22deg] bg-white shadow-2xl [clip-path:polygon(0_0,100%_52%,58%_62%,72%_100%,52%_100%,39%_65%,0_88%)]" />

                        <div className="absolute right-6 top-[105px] h-[455px] w-[43%] rounded-xl bg-[#F7FAFC] p-5 shadow-2xl">
                          <div className="mb-5 flex items-center gap-3 text-[#172B4D]">
                            <span className="grid grid-cols-2 gap-1">
                              <span className="h-2 w-2 rounded-sm bg-[#6B778C]" />
                              <span className="h-2 w-2 rounded-sm bg-[#6B778C]" />
                              <span className="h-2 w-2 rounded-sm bg-[#6B778C]" />
                              <span className="h-2 w-2 rounded-sm bg-[#6B778C]" />
                            </span>
                            <span className="rounded bg-[#0C66E4] px-2 py-1 text-sm font-bold text-white">
                              ||
                            </span>
                            <span className="font-bold">Trello</span>
                          </div>
                          <div className="grid h-[365px] grid-cols-[1fr_1.25fr] gap-4">
                            <div className="rounded-lg bg-[#E9F3FF] p-4">
                              <h3 className="mb-4 font-bold text-[#172B4D]">
                                Inbox
                              </h3>
                              <div className="mb-4 h-9 rounded bg-white px-3 py-2 text-sm text-[#6B778C] shadow">
                                Add a card
                              </div>
                              <div className="rounded bg-white p-3 text-sm text-[#172B4D] shadow">
                                Draft agenda for client meeting
                                <div className="mt-3 text-xs text-[#6B778C]">
                                  Client Acme Inc Agenda
                                </div>
                              </div>
                            </div>
                            <div className="rounded-lg bg-[linear-gradient(135deg,#FEE3C7,#F97316)] p-4">
                              <h3 className="mb-4 font-bold text-[#172B4D]">
                                Personal Task Board
                              </h3>
                              <div className="rounded bg-white/90 p-3 text-sm text-[#172B4D] shadow">
                                Gather project requirements for robotics projects
                              </div>
                              <div className="mt-4 rounded bg-white/90 p-3 text-sm text-[#172B4D] shadow">
                                + Add a card
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="relative h-full bg-[linear-gradient(135deg,#25113F_0%,#4A154B_42%,#1264A3_100%)]">
                        <div className="absolute left-12 top-12 h-[500px] w-[46%] rounded-2xl bg-[#1D2125] p-8 shadow-2xl">
                          <div className="mb-8 flex items-center gap-4">
                            <span className="grid grid-cols-2 gap-2">
                              <span className="h-5 w-5 rounded bg-[#36C5F0]" />
                              <span className="h-5 w-5 rounded bg-[#2EB67D]" />
                              <span className="h-5 w-5 rounded bg-[#ECB22E]" />
                              <span className="h-5 w-5 rounded bg-[#E01E5A]" />
                            </span>
                            <span className="text-3xl font-bold text-white">
                              Slack
                            </span>
                          </div>
                          {[
                            "Can you turn this launch note into a card?",
                            "Save this customer follow-up for later.",
                            "Add the weekly update to Trello Inbox.",
                          ].map((message, index) => (
                            <div
                              key={message}
                              className="mb-5 rounded-xl bg-[#2F3136] p-4"
                            >
                              <div className="mb-3 flex items-center gap-3">
                                <span className={`h-9 w-9 rounded-full ${
                                  index === 0
                                    ? "bg-[#36C5F0]"
                                    : index === 1
                                      ? "bg-[#ECB22E]"
                                      : "bg-[#E01E5A]"
                                }`} />
                                <span className="font-bold text-white">
                                  Teammate
                                </span>
                              </div>
                              <p className="text-[#D5D6DA]">{message}</p>
                            </div>
                          ))}
                        </div>

                        <div className="absolute right-16 top-24 h-[420px] w-[38%] rounded-2xl bg-[#F7FAFC] p-6 shadow-2xl">
                          <div className="mb-5 flex items-center gap-3">
                            <span className="rounded bg-[#0C66E4] px-3 py-2 text-sm font-bold text-white">
                              ||
                            </span>
                            <span className="text-xl font-bold text-[#172B4D]">
                              Trello Inbox
                            </span>
                          </div>
                          <div className="rounded-xl bg-[#E9F3FF] p-5">
                            <div className="mb-4 rounded bg-white p-4 text-[#172B4D] shadow">
                              Launch note
                              <div className="mt-3 text-sm text-[#6B778C]">
                                Saved from Slack
                              </div>
                            </div>
                            <div className="rounded bg-white p-4 text-[#172B4D] shadow">
                              Customer follow-up
                              <div className="mt-3 text-sm text-[#6B778C]">
                                Saved from Slack
                              </div>
                            </div>
                          </div>
                          <div className="mt-5 rounded-lg bg-[#36B37E] px-4 py-3 text-center font-bold text-white">
                            Message saved to Inbox
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-5 pb-6 pt-6">
                    <p className="mb-5 text-[22px] font-semibold leading-8 text-[#D5D6DA]">
                      {activeTodoProvider === "google"
                        ? "Turn any page into a Trello card - capture tasks without leaving your browser."
                        : "Connect your account to save messages from Slack to your Inbox."}
                    </p>

                    <div className="flex flex-col items-start gap-5">
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            activeTodoProvider === "google"
                              ? "https://chromewebstore.google.com/detail/trello-organize-anything/fpilkigbpojchhacaiolkoeofkhedeip"
                              : "https://slack.com/signin?redir=%2Fapp_redirect%3Fapp%3DA074YH40Z#/signin",
                            "_blank",
                            "noopener,noreferrer"
                          )
                        }
                        className="inline-flex items-center gap-3 rounded-md bg-[#579DFF] px-5 py-3 text-xl font-medium text-[#092957] hover:bg-[#85B8FF]"
                      >
                        {activeTodoProvider === "google"
                          ? "Get the Chrome extension"
                          : "Open in Slack"}
                        <svg
                          viewBox="0 0 24 24"
                          className="h-6 w-6"
                          aria-hidden="true"
                        >
                          <path
                            d="M8 6h10v10"
                            fill="none"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                          />
                          <path
                            d="M18 6 7 17"
                            fill="none"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeWidth="2"
                          />
                          <path
                            d="M14 18H6V10"
                            fill="none"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                          />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            activeTodoProvider === "google"
                              ? "https://support.atlassian.com/trello/docs/trello-browser-extension/"
                              : "https://support.atlassian.com/trello/docs/the-trello-app-for-slack/",
                            "_blank",
                            "noopener,noreferrer"
                          )
                        }
                        className="inline-flex items-center gap-3 text-xl text-[#85B8FF] underline hover:text-[#CCE5FF]"
                      >
                        {activeTodoProvider === "google"
                          ? "More about the Trello extension"
                          : "How to connect Trello and Slack"}
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#AEB0B6] text-sm no-underline"
                          aria-hidden="true"
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4">
                            <path
                              d="M8 6h10v10"
                              fill="none"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                            />
                            <path
                              d="M18 6 7 17"
                              fill="none"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeWidth="2"
                            />
                            <path
                              d="M14 18H6V10"
                              fill="none"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                            />
                          </svg>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60">
                <div className="w-[500px] overflow-hidden rounded-2xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#45484F] px-6 py-4">
                    <h2 className="text-2xl font-bold">
                      {integrationDisplay[activeTodoProvider].label}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTodoProvider(null)}
                      className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
                      aria-label="Close integration modal"
                    >
                      x
                    </button>
                  </div>

                  <div className="px-6 py-7">
                    <div className="mb-6 flex items-center gap-5">
                      <span
                        className={`flex h-20 w-20 items-center justify-center rounded-full border bg-[#172236] text-4xl font-bold ${integrationDisplay[activeTodoProvider].border} ${integrationDisplay[activeTodoProvider].text}`}
                      >
                        {integrationDisplay[activeTodoProvider].shortLabel}
                      </span>
                      <div>
                        <p className="text-xl font-bold">
                          {activeIntegration?.isConnected
                            ? "Connected"
                            : "Not connected"}
                        </p>
                        <p className="mt-1 text-base text-[#AEB0B6]">
                          {integrationDisplay[activeTodoProvider].description}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#1D2125] p-4 text-base leading-7 text-[#C7C9CE]">
                      This setup screen is ready for the future integration flow.
                      No external account is contacted yet.
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTodoProvider(null)}
                        className="rounded-lg px-4 py-2 hover:bg-[#3B444D]"
                      >
                        Cancel
                      </button>
                      {activeTodoProvider === "mobile" ? (
                        <button
                          type="button"
                          onClick={() => setActiveTodoProvider(null)}
                          className="rounded-lg bg-[#3B444D] px-5 py-2 font-semibold text-[#D5D6DA] hover:bg-[#4C5663]"
                        >
                          Done
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            !activeIntegration ||
                            connectIntegrationMutation.isPending ||
                            disconnectIntegrationMutation.isPending
                          }
                          onClick={async () => {
                            if (!activeIntegration) return;
                            await toggleIntegrationConnection(activeIntegration);
                          }}
                          className="rounded-lg bg-[#579DFF] px-5 py-2 font-semibold text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:bg-[#3B444D] disabled:text-[#AEB0B6]"
                        >
                          {activeIntegration?.isConnected
                            ? "Disconnect"
                            : "Connect"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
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
                      onClick={async () => {
                        await updateCardCover(cover);
                      }}
                      className="
              h-20
              rounded-lg
              cursor-pointer
              hover:scale-105
              transition
            "
                      style={{
                        backgroundColor: cover,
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
