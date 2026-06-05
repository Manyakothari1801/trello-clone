import Link from "next/link";

const navItems = [
  { label: "Profile and Visibility", href: "/profile-and-visibility", icon: "O" },
  { label: "Activity", href: "/activity", icon: "R" },
  { label: "Cards", href: "/cards", icon: "C" },
  { label: "Settings", href: "/settings", icon: "*" },
];

const workspaceItems = [
  { label: "Boards", icon: "B" },
  { label: "Members", icon: "M" },
  { label: "Settings", icon: "*" },
  { label: "Upgrade workspace", icon: "U" },
];

export default function CardsPage() {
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

          <h2 className="mb-5 text-lg font-bold">Personal Settings</h2>

          <nav className="space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-xl font-semibold ${
                  item.label === "Cards"
                    ? "border border-[#579DFF] bg-[#173B6D] text-[#DDEBFF]"
                    : "hover:bg-[#22272B]"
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
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded bg-[#4BC27B] font-bold text-[#092957]">
              T
            </span>
            <span className="text-xl font-semibold">Trello Workspace</span>
          </div>

          <nav className="space-y-4">
            {workspaceItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className="flex w-full items-center gap-4 rounded-lg px-3 py-2 text-left text-xl font-semibold hover:bg-[#22272B]"
              >
                <span className="flex h-6 w-6 items-center justify-center text-sm">
                  {item.icon}
                </span>
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <section className="flex-1 px-[106px] py-[92px]">
          <div className="mx-auto max-w-[1115px]">
            <div className="flex items-center justify-between">
              <h1 className="text-[34px] font-bold tracking-tight">Cards</h1>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="flex h-11 items-center gap-2 rounded-md border border-[#3F4654] bg-transparent px-4 text-lg font-semibold text-[#AEB0B6] hover:bg-[#282A2E]"
                >
                  Sort by due date <span className="text-xl">v</span>
                </button>
                <button
                  type="button"
                  className="flex h-11 items-center gap-3 rounded-md border border-[#3F4654] bg-transparent px-4 text-lg font-semibold text-[#AEB0B6] hover:bg-[#282A2E]"
                >
                  <span>F</span> Filter cards
                </button>
                <button
                  type="button"
                  disabled
                  className="h-11 cursor-not-allowed rounded-md border border-[#45484F] bg-[#33363C] px-4 text-lg font-semibold text-[#6D7179]"
                >
                  Clear filters
                </button>
              </div>
            </div>

            <div className="mt-8 flex h-[158px] items-center justify-center rounded bg-[#2A2C31] text-center text-2xl font-medium text-[#AEB0B6]">
              No visible cards. You must be added to a card for it to appear here.
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
