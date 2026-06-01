"use client";

import { api } from "~/trpc/react";

export function BoardsTrpcDemo() {
  const boardsQuery = api.boards.list.useQuery();
  const createBoard = api.boards.create.useMutation();

  return (
    <div>
      <p>Boards loaded: {boardsQuery.data?.length ?? 0}</p>
      <button
        type="button"
        onClick={() =>
          createBoard.mutate({
            title: "tRPC Demo Board",
            ownerId: "user_1",
          })
        }
      >
        Create demo board
      </button>
    </div>
  );
}
