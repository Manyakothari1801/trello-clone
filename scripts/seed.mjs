import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding demo data...");

  // Keep a stable demo board id so the script can be re-run safely.
  const demoBoardId = "demo-board";
  const demoUserId = "demo-user";

  await prisma.board.deleteMany({ where: { id: demoBoardId } });

  const demoUser = await prisma.user.upsert({
    where: { email: "demo@trello-clone.local" },
    update: { name: "Demo User" },
    create: {
      id: demoUserId,
      email: "demo@trello-clone.local",
      name: "Demo User",
    },
  });

  const board = await prisma.board.create({
    data: {
      id: demoBoardId,
      title: "Demo Board",
      ownerId: demoUser.id,
      members: {
        create: {
          userId: demoUser.id,
          role: "admin",
        },
      },
    },
  });

  const todayList = await prisma.list.create({
    data: { boardId: board.id, title: "Today", position: 1 },
  });
  const thisWeekList = await prisma.list.create({
    data: { boardId: board.id, title: "This Week", position: 2 },
  });
  const laterList = await prisma.list.create({
    data: { boardId: board.id, title: "Later", position: 3 },
  });

  const labelPlanning = await prisma.label.create({
    data: { boardId: board.id, name: "Planning", color: "#2E8B57" },
  });
  const labelUrgent = await prisma.label.create({
    data: { boardId: board.id, name: "Urgent", color: "#D32F2F" },
  });
  const labelReview = await prisma.label.create({
    data: { boardId: board.id, name: "Review", color: "#1565C0" },
  });

  const card1 = await prisma.card.create({
    data: {
      listId: todayList.id,
      title: "Finalize sprint backlog",
      description: "Review all stories and confirm the team has capacity for the next sprint.",
      position: 1,
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24),
      labelId: labelPlanning.id,
    },
  });

  const card2 = await prisma.card.create({
    data: {
      listId: todayList.id,
      title: "Sync with design",
      description: "Align on the latest feedback before the Friday demo.",
      position: 2,
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2),
      labelId: labelReview.id,
    },
  });

  const card3 = await prisma.card.create({
    data: {
      listId: thisWeekList.id,
      title: "Prepare release notes",
      description: "Draft release notes for the feature rollout and share with stakeholders.",
      position: 1,
      dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5),
      labelId: labelUrgent.id,
    },
  });

  const card4 = await prisma.card.create({
    data: {
      listId: laterList.id,
      title: "Plan next quarter goals",
      description: "Capture key objectives and metrics for the next quarter planning session.",
      position: 1,
    },
  });

  await prisma.comment.create({
    data: {
      cardId: card1.id,
      userId: demoUser.id,
      body: "Can we move the backend spike to the top of the list?",
    },
  });

  await prisma.comment.create({
    data: {
      cardId: card3.id,
      userId: demoUser.id,
      body: "I will review the release notes draft by Wednesday.",
    },
  });

  console.log("Seed completed.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
