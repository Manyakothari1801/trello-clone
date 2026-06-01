"use client";

import dynamic from "next/dynamic";
import "react-quill-new/dist/quill.snow.css";
import type { inferRouterOutputs } from "@trpc/server";
import { useState, type ReactNode, type KeyboardEvent, type MouseEvent, useEffect } from "react";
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
interface Card {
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
}

type Column = {
  id: string;
  title: string;
  color: string;
  cards: Card[];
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

const currentUserId = "user_1";

const integrationDisplay: Record<
  IntegrationProvider,
  {
    label: string;
    shortLabel: string;
    border: string;
    text: string;
    className: string;
  }
> = {
  gmail: {
    label: "Gmail",
    shortLabel: "M",
    border: "border-[#579DFF]",
    text: "text-[#579DFF]",
    className: "left-4 top-0 h-24 w-24 text-4xl",
  },
  google: {
    label: "Google",
    shortLabel: "G",
    border: "border-[#B08B00]",
    text: "text-[#4285F4]",
    className: "right-2 top-10 h-24 w-24 text-4xl",
  },
  slack: {
    label: "Slack",
    shortLabel: "S",
    border: "border-[#00C781]",
    text: "text-[#00C781]",
    className: "left-0 top-36 h-20 w-20 text-3xl",
  },
  microsoft: {
    label: "Microsoft",
    shortLabel: "T",
    border: "border-[#C97CFF]",
    text: "text-[#C97CFF]",
    className: "bottom-4 right-8 h-20 w-20 text-3xl",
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
  const createBoardMutation = api.boards.create.useMutation();
  const renameBoardMutation = api.boards.rename.useMutation();
  const deleteBoardMutation = api.boards.delete.useMutation();
  const toggleBoardStarMutation = api.boards.toggleStar.useMutation();
  const addBoardMemberMutation = api.boards.addMember.useMutation();
  const removeBoardMemberMutation = api.boards.removeMember.useMutation();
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
  });
  const createNotificationMutation = api.notifications.create.useMutation();
  const markNotificationReadMutation = api.notifications.markRead.useMutation();
  const markAllNotificationsReadMutation =
    api.notifications.markAllRead.useMutation();
  const deleteNotificationMutation = api.notifications.delete.useMutation();
  const integrationsQuery = api.integrations.list.useQuery({
    userId: currentUserId,
  });
  const connectIntegrationMutation = api.integrations.connect.useMutation();
  const disconnectIntegrationMutation =
    api.integrations.disconnect.useMutation();
  
  const [inboxCards, setInboxCards] = useState<Card[]>([]);
  const [inboxListId, setInboxListId] = useState<string | null>(null);

  const [showInboxCardInput, setShowInboxCardInput] = useState(false);

  const [showConsolidatePanel, setShowConsolidatePanel] = useState(false);

  const [inboxTitle, setInboxTitle] = useState(initialBoardTitle || "");

  const [boardTitle, setBoardTitle] = useState(initialBoardTitle || "My Trello board");

  const [showBoardActions, setShowBoardActions] = useState(false);

  const [showRenameBoard, setShowRenameBoard] = useState(false);

  const [renameBoardTitle, setRenameBoardTitle] = useState(initialBoardTitle || "");

  const [isRenamingBoard, setIsRenamingBoard] = useState(false);

  const [isDeletingBoard, setIsDeletingBoard] = useState(false);

  const [darkMode, setDarkMode] = useState(true);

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

  const [showFilter, setShowFilter] = useState(false);

  const [showProfileMenu, setShowProfileMenu] = useState(false);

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

  const [showSearchMenu, setShowSearchMenu] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");

  const [recentBoards, setRecentBoards] = useState<BoardSummaryResponse[]>([]);

  const [showCreateMenu, setShowCreateMenu] = useState(false);

  const [createPanel, setCreatePanel] = useState<
    "board" | "template" | null
  >(null);

  const [newBoardTitle, setNewBoardTitle] = useState("");

  const [isCreatingBoard, setIsCreatingBoard] = useState(false);

  const [filterKeyword, setFilterKeyword] = useState("");

  const [searchLabel, setSearchLabel] = useState("");

  const [colorBlindMode, setColorBlindMode] = useState(false);

  const [showCreateLabel, setShowCreateLabel] = useState(false);

  const [newLabelTitle, setNewLabelTitle] = useState("");

  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);

  const [selectedLabelColor, setSelectedLabelColor] = useState("#3498DB");

  const [showLabels, setShowLabels] = useState(false);

  const [boardLabels, setBoardLabels] = useState<BoardLabel[]>([]);

  const [boardMembers, setBoardMembers] = useState<BoardMemberResponse[]>([]);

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

  const createBoard = async () => {
    const title = newBoardTitle.trim();

    if (!title || isCreatingBoard) return;

    setIsCreatingBoard(true);

    try {
      const ownerId = await resolveCurrentUserId();
      const createdBoard = await createBoardMutation.mutateAsync({
        title,
        ownerId,
      });

      setCreatePanel(null);
      setNewBoardTitle("");
      setActiveView("planner");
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
        console.log("[HomePage] using server-provided initialBoardData:", initialBoardData.map((l) => ({ id: l.id, title: l.title, cards: (l.cards || []).map((c: any) => ({ id: c.id, title: c.title, descriptionLength: (c.description ?? "").length, descriptionPreview: (c.description ?? "").slice(0, 80) })) })));
      } catch (err) {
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
              className="relative rounded-lg bg-[#173B6D] px-3 py-2 text-xl text-[#579DFF] ring-1 ring-[#579DFF] hover:bg-[#214B82]"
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
              className="relative rounded-lg bg-[#173B6D] px-3 py-2 text-xl text-[#579DFF] ring-1 ring-[#579DFF] hover:bg-[#214B82]"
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
                      onClick={() => void markAllNotificationsRead()}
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
                            onClick={() => void removeNotification(notification.id)}
                            className="text-xl leading-none text-[#AEB0B6] hover:text-white"
                            aria-label="Delete notification"
                          >
                            x
                          </button>
                        </div>

                        {!notification.isRead && (
                          <button
                            type="button"
                            onClick={() =>
                              void markNotificationRead(notification.id)
                            }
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
                  onClick={() => void createBoard()}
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
        <DragDropContext onDragEnd={handleDragEnd}>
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
                              onClick={() => {

                                if (item === "Open card") {

                                  void openCardModal(card, "Inbox");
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
                                  void fetchBoardMembers(boardId);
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

                                  void copyCard(inboxCards[index], "inbox", -1);
                                  setActiveMenu(null);

                                }

                                else if (item === "Copy link") {

                                  void copyCardLink(card.id);

                                  alert("Card link copied!");

                                  setActiveMenu(null);

                                }

                                else if (item === "Archive") {

                                  void archiveCard(card.id, "inbox", -1, index);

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
                  {integrations.map((integration) => {
                    const display = integrationDisplay[integration.provider];

                    return (
                      <button
                        key={integration.provider}
                        type="button"
                        onClick={() =>
                          void toggleIntegrationConnection(integration)
                        }
                        disabled={
                          connectIntegrationMutation.isPending ||
                          disconnectIntegrationMutation.isPending
                        }
                        className={`absolute flex items-center justify-center rounded-full border bg-[#172236] font-bold transition hover:scale-105 disabled:cursor-not-allowed ${display.className} ${display.border} ${display.text} ${
                          integration.isConnected
                            ? "ring-2 ring-[#9BD54A]"
                            : ""
                        }`}
                        aria-label={`Toggle ${display.label} connection`}
                        title={display.label}
                      >
                        <span>{display.shortLabel}</span>
                        {integration.isConnected && (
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

                  <span className="absolute right-8 top-[-4px] rounded-md bg-[#24262B] px-5 py-2 text-sm font-bold text-[#85B8FF] shadow-lg">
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
                bg-[linear-gradient(135deg,#4c1d95_0%,#7c3aed_50%,#2563eb_100%)]
                ${activeView === "inbox" ? "hidden" : ""}

              `}
            >

              {/* Board Header */}
              <div className="h-16 bg-[#69428A] flex items-center justify-between px-8">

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

                    {showBoardActions && (
                      <div className="absolute left-0 top-12 z-[650] w-[220px] rounded-xl bg-[#2C2F36] p-2 text-base text-gray-200 shadow-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameBoardTitle(boardTitle);
                            setShowRenameBoard(true);
                            setShowBoardActions(false);
                          }}
                          className="w-full rounded-lg px-4 py-3 text-left hover:bg-[#3B444D]"
                        >
                          Rename board
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteBoard()}
                          disabled={isDeletingBoard}
                          className="w-full rounded-lg px-4 py-3 text-left text-red-300 hover:bg-red-950/40 disabled:cursor-not-allowed disabled:text-gray-500"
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
                      onClick={() => void toggleBoardStar()}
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
                    onClick={() => {
                      void fetchBoardMembers(boardId);
                      setShowBoardMembers(true);
                    }}
                    className="rounded-xl bg-white/10 px-3 py-2 text-xl hover:bg-white/20"
                    aria-label="Manage board members"
                  >
                    👥
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void fetchBoardMembers(boardId);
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
                  <div className="flex gap-4 items-start min-w-max">

                    {boardData.map((column, index) => {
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
                                    {column.cards.map((card, cardIndex) => (
                                      <Draggable
                                        key={card.id}
                                        draggableId={card.id}
                                        index={cardIndex}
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
                                                    background: card.coverColor,
                                                  }}
                                                />
                                              )}
                                              <div
                                                onDoubleClick={() => {

                                                  void openCardModal(card, column.title);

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
                                                        onClick={(e) => {
                                                          e.stopPropagation();
                                                          if (item === "Open card") {
                                                            void openCardModal(card, column.title);
                                                            setActiveMenu(null);
                                                          } else if (item === "Rename card") {
                                                            openRenameCard(card, index, cardIndex);
                                                          } else if (item === "Archive") {
                                                            void archiveCard(card.id, "board", index, cardIndex);
                                                            setActiveMenu(null);
                                                          } else if (item === "Edit labels") {
                                                            setShowLabels(true);
                                                            setSelectedCardIndex(cardIndex);
                                                            setSelectedColumnIndex(index);
                                                            setActiveMenu(null);
                                                          } else if (item === "Change members") {
                                                            setMemberSearch("");
                                                            void fetchBoardMembers(boardId);
                                                            setShowMembers(true);
                                                            setActiveMenu(null);
                                                          } else if (item === "Change cover") {
                                                            setSelectedCardIndex(cardIndex);
                                                            setSelectedColumnIndex(index);
                                                            setShowCover(true);
                                                            setActiveMenu(null);
                                                          } else if (item === "Copy card") {
                                                            void copyCard(card, "board", index);
                                                            setActiveMenu(null);
                                                          } else if (item === "Copy link") {
                                                            void copyCardLink(card.id);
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
                                    ))}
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
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void renameBoard();
                    }
                  }}
                  className="mb-5 h-12 w-full rounded-lg border border-[#85B8FF] bg-[#1D2125] px-4 text-white outline-none"
                />

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void renameBoard()}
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
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void renameCard();
                    }
                  }}
                  className="mb-5 h-12 w-full rounded-lg border border-[#85B8FF] bg-[#1D2125] px-4 text-white outline-none"
                />

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void renameCard()}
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
                          onPointerUp={() => void saveCardDescription()}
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
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                          event.preventDefault();
                          void createComment();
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
                      onClick={() => void createComment()}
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
                                  onClick={() => void deleteComment(comment.id)}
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
                                    onClick={() => void updateComment(comment.id)}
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
                        onClick={() => {
                          void saveSelectedCardLabel(item.color, item.name);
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
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void addBoardMember();
                        }
                      }}
                      placeholder="Manya Kothari"
                      className="min-w-0 flex-1 rounded-lg border border-blue-400 bg-[#22272B] px-4 py-3 text-white outline-none placeholder:text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={() => void addBoardMember()}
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
                          onClick={() => void removeBoardMember(member.userId)}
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
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[999]">
              <div className="w-[520px] max-h-[90vh] overflow-y-auto bg-[#2B2D33] rounded-2xl p-5">
                <div className="flex items-center justify-center relative mb-5">
                  <h2 className="text-2xl font-semibold text-gray-300">
                    Share board
                  </h2>

                  <button
                    type="button"
                    onClick={() => setShowShareModal(false)}
                    className="absolute right-0 text-3xl text-gray-300"
                    aria-label="Close share board"
                  >
                    ×
                  </button>
                </div>

                <div className="mb-6 rounded-xl bg-[#1D2125] p-4">
                  <label className="mb-2 block text-sm font-semibold text-gray-300">
                    Invite member by full name
                  </label>
                  <div className="flex gap-3">
                    <input
                      value={shareMemberName}
                      onChange={(event) => {
                        setShareMemberName(event.target.value);
                        setShareError("");
                        setShareSearchResults([]);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void searchShareMembers();
                        }
                      }}
                      placeholder="Manya Kothari"
                      className="min-w-0 flex-1 rounded-lg border border-blue-400 bg-[#22272B] px-4 py-3 text-white outline-none placeholder:text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={() => void searchShareMembers()}
                      disabled={!shareMemberName.trim() || isSearchingShareMembers}
                      className="rounded-lg bg-[#579DFF] px-4 py-3 font-medium text-black hover:bg-[#85B8FF] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSearchingShareMembers ? "Searching..." : "Search"}
                    </button>
                  </div>

                  {shareError && (
                    <p className="mt-3 rounded-lg bg-red-950/40 px-3 py-2 text-sm text-red-200">
                      {shareError}
                    </p>
                  )}

                  {shareSearchResults.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {shareSearchResults.map((user) => {
                        const isAlreadyMember = boardMembers.some(
                          (member) => member.userId === user.id
                        );

                        return (
                          <button
                            key={user.id}
                            type="button"
                            onClick={() => void addShareMember(user)}
                            disabled={isAlreadyMember || addingShareMemberId === user.id}
                            className="flex w-full items-center gap-3 rounded-lg bg-[#3A3D44] px-3 py-2 text-left hover:bg-[#4A4D55] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1D2125] text-sm font-bold text-[#85B8FF]">
                              {getMemberInitials(user.name)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-gray-200">
                                {user.name ?? "Unnamed user"}
                              </span>
                              <span className="block truncate text-sm text-gray-400">
                                {user.email}
                              </span>
                            </span>
                            <span className="text-sm font-semibold text-[#85B8FF]">
                              {isAlreadyMember
                                ? "Added"
                                : addingShareMemberId === user.id
                                  ? "Adding..."
                                  : "Add"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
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
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1D2125] text-base font-bold text-[#85B8FF]">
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
                      </div>
                    ))
                  )}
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
                        onClick={() => void assignMemberToSelectedCard(member)}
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
                        void updateCardCover(cover);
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
