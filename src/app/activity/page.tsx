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

const activityRows = [
  "added list right now to My Trello board",
  "transferred hello from My Trello board",
  "transferred hello to Inbox",
  "transferred hello from Inbox",
  "transferred hello to My Trello board",
  "marked hello incomplete",
  "sent hello to the board",
];

export default function ActivityPage() {
  const displayName = "Manya Kothari";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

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
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-xl font-semibold ${
                  item.label === "Activity"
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
                className={`flex w-full items-center gap-4 rounded-lg px-3 py-2 text-left text-xl font-semibold hover:bg-[#22272B] ${
                  item.label === "Settings" ? "bg-[#22272B]" : ""
                }`}
              >
                <span className="flex h-6 w-6 items-center justify-center text-sm">
                  {item.icon}
                </span>
                {item.label}
              </button>
            ))}
          </nav>

          <span className="absolute bottom-5 left-9 rounded border border-[#AEB0B6] px-1.5 py-0.5 text-xs font-bold">
            FREE
          </span>
        </aside>

        <section className="flex-1 overflow-auto px-[96px] py-[78px]">
          <div className="mx-auto max-w-[1040px]">
            <h1 className="text-[32px] font-bold tracking-tight text-[#D5D6DA]">
              Activity
            </h1>

            <div className="mt-8 flex items-start gap-5">
              <span className="mt-1 flex h-8 w-8 items-center justify-center text-2xl">
                W
              </span>
              <div className="flex-1">
                <h2 className="text-2xl font-bold">Workspaces</h2>
                <div className="mt-8 border-b border-[#33373D] pb-4 pl-3 text-lg font-semibold text-[#AEB0B6]">
                  Trello Workspace <span className="ml-2 text-[#E34935]">lock</span>
                </div>
              </div>
            </div>

            <div className="mt-10 flex items-start gap-5">
              <span className="mt-1 flex h-8 w-8 items-center justify-center text-2xl">
                H
              </span>
              <div className="flex-1">
                <h2 className="mb-5 text-2xl font-bold">Activity</h2>
                <div className="space-y-5">
                  {activityRows.map((activity, index) => (
                    <div key={activity} className="flex gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#579DFF] text-sm font-bold text-[#092957]">
                        {initials}
                      </span>
                      <div className="leading-6">
                        <p className="text-lg text-[#BFC3C9]">
                          <span className="font-bold text-[#D5D6DA]">
                            {displayName}
                          </span>{" "}
                          {activity}
                        </p>
                        <p className="text-base text-[#AEB0B6]">
                          <a className="text-[#579DFF] underline" href="#">
                            May {index < 5 ? "22" : "21"}, 2026, 8:56 AM
                          </a>{" "}
                          - on board{" "}
                          <a className="font-semibold text-[#579DFF] underline" href="#">
                            My Trello board
                          </a>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
