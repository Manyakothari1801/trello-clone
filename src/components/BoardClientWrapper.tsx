"use client";
import HomePage from "./HomePage";
import React from "react";

export default function BoardClientWrapper({
  initialBoardData,
  initialBoardTitle,
  boardId,
}: {
  initialBoardData?: import("./HomePage").Column[];
  initialBoardTitle?: string;
  boardId?: string;
}) {
  // TEMP LOGS: client wrapper receives server props
  try {
    console.log("[BoardClientWrapper] boardId:", boardId);
    console.log("[BoardClientWrapper] initialBoardTitle:", initialBoardTitle);
    console.log(
      "[BoardClientWrapper] initialBoardData:",
      Array.isArray(initialBoardData)
        ? initialBoardData.map((l) => ({ id: l.id, title: l.title, cards: (l.cards || []).map((c) => ({ id: c.id, title: c.title })) }))
        : initialBoardData
    );
  } catch (err: unknown) {
    console.error("[BoardClientWrapper] failed to log initial props:", err);
  }

  return (
    <HomePage
      initialBoardData={initialBoardData}
      initialBoardTitle={initialBoardTitle}
      boardId={boardId}
    />
  );
}
