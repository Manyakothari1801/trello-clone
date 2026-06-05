"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type EmailFrequency = "never" | "periodically" | "instantly";

type EmailPreferenceKey =
  | "comments"
  | "dueDates"
  | "removedFromCard"
  | "attachmentsAdded"
  | "cardsCreated"
  | "cardsMoved"
  | "cardsArchived";

const atlassianAccountUrl =
  "https://id.atlassian.com/manage-profile/account-preferences";
const manageEmailUrl = "https://id.atlassian.com/manage-profile/email";
const cookiePreferencesUrl = "https://www.atlassian.com/legal/cookies";
const securityUrl = "https://id.atlassian.com/manage-profile/security";
const twoStepLearnMoreUrl =
  "https://support.atlassian.com/security-and-access-policies/docs/manage-two-step-verification-for-your-atlassian-account/";
const personalDataUrl =
  "https://support.atlassian.com/atlassian-account/docs/export-your-personal-data/";
const supportUrl = "https://support.atlassian.com/contact/";
const manageAccountUrl =
  "https://id.atlassian.com/manage-profile/profile-and-visibility";
const privacyPolicyUrl = "https://www.atlassian.com/legal/privacy-policy";

const emailPreferenceRows: Array<{
  key: EmailPreferenceKey;
  label: string;
  description: string;
}> = [
  {
    key: "comments",
    label: "Comments",
    description: "New comments added on cards you're watching",
  },
  {
    key: "dueDates",
    label: "Due dates",
    description:
      "Due dates are added, changed, or approaching on a card you're watching",
  },
  {
    key: "removedFromCard",
    label: "You're removed from a card",
    description: "Someone removes you as a member from a card",
  },
  {
    key: "attachmentsAdded",
    label: "Attachments added",
    description: "Files or links added to cards you're watching",
  },
  {
    key: "cardsCreated",
    label: "Cards created",
    description: "New cards created on boards you're watching",
  },
  {
    key: "cardsMoved",
    label: "Cards moved",
    description: "Cards you're watching are moved between lists or boards",
  },
  {
    key: "cardsArchived",
    label: "Cards archived",
    description: "Cards you're watching are archived (or unarchived)",
  },
];

const shortcutSections = [
  {
    title: "Bulk select cards",
    keys: ["Shift", "Click"],
    description: [
      "When hovering over a card, pressing Shift + click will allow you to start bulk selecting cards in your Inbox and the current board displayed. Pressing Shift + click on a second card allows you to select a range of cards in a single list.",
      'Right clicking on any selected card or pressing "e" will display a bulk actions menu.',
    ],
  },
  {
    title: "Navigate cards",
    keys: ["<-", "down / J", "up / K", "->"],
    description: [
      'Pressing the arrow keys will select adjacent cards on a board. Pressing "j" will select the card below the current card. Pressing "k" will select the card above the current card.',
    ],
  },
  {
    title: "Navigate card backs",
    keys: ["<- / K", "-> / J"],
    description: [
      'Pressing the left and right arrow keys will open adjacent cards in a list. Pressing "j" or the right arrow will open the card below the current card. Pressing "k" or the left arrow will open the card above the current card.',
    ],
  },
  {
    title: "Copy card",
    keys: ["Command/Control", "C / V"],
    description: [
      "When hovering over a card, pressing Control + C (Windows) or Command + C (Mac) will copy the card to your clipboard. Pasting by pressing Control + V (Windows) or Command + V (Mac) while hovering over a list will copy the card to the list. This will work between different boards.",
    ],
  },
  {
    title: "Move card",
    keys: ["Command/Control", "X / V"],
    description: [
      "When hovering over a card, pressing Control + X (Windows) or Command + X (Mac) will copy card to your clipboard. Pasting by pressing Control + V (Windows) or Command + V (Mac) while hovering over a list will move the card to the list. This will work between different boards.",
    ],
  },
  {
    title: "Create new card with text",
    keys: ["Command/Control", "V"],
    description: [
      'When on a board, create a new card with a copied link or text with "Control/Command + V".',
    ],
  },
  {
    title: "Attach link",
    keys: ["Command/Control", "V"],
    description: ['When viewing a card, attach a copied link with "Control/Command + V".'],
  },
  {
    title: "Toggle board menu",
    keys: ["]"],
    description: [
      'Pressing "]" will collapse or expand the board menu, the sidebar on the right.',
    ],
  },
  {
    title: "Open header boards menu",
    keys: ["B"],
    description: [
      'Pressing "b" lets you quickly search for boards. Navigate search results with the up and down arrows. Pressing enter with a board selected will open it.',
    ],
  },
  {
    title: "Focus search box",
    keys: ["/"],
    description: ['Pressing "/" puts the cursor in the search box in the header.'],
  },
  {
    title: "Archive card",
    keys: ["C"],
    description: ['Pressing "c" will archive a card.'],
  },
  {
    title: "Due date",
    keys: ["D"],
    description: ['Pressing "d" will open the due date picker for a card.'],
  },
  {
    title: "Add checklist",
    keys: ["-"],
    description: ['Pressing "-" will add a checklist to a card.'],
  },
  {
    title: "Quick edit mode",
    keys: ["E"],
    description: [
      'If hovering over a card, pressing "e" will open quick edit mode, which lets you quickly edit the title and other card attributes.',
    ],
  },
  {
    title: "Close menu / Cancel editing",
    keys: ["Esc"],
    description: [
      'Pressing "esc" will close an open dialog window or pop-over or cancel edits and comments you are composing.',
    ],
  },
  {
    title: "Save text",
    keys: ["Command/Control", "Enter"],
    description: [
      "Pressing Control + Enter (Windows) or Command + Enter (Mac) will save any text you are writing. This works when writing or editing comments, editing the card title, list title, description, and other things.",
    ],
  },
  {
    title: "Open card",
    keys: ["Enter"],
    description: [
      'Pressing "enter" will open the currently selected card. Pressing "shift + enter" while submitting a card will open it immediately after creating it.',
    ],
  },
  {
    title: "Open card filter menu",
    keys: ["F"],
    description: [
      'Use "f" to open the card filter menu. The search by title input is automatically focused.',
    ],
  },
  {
    title: "Label",
    keys: ["L"],
    description: [
      'Pressing "l" opens a pop-over of the available labels. Clicking a label will add or remove it from the card.',
      "Pressing one of the following number keys, will apply or remove that label.",
    ],
  },
  {
    title: "Toggle label names",
    keys: [";"],
    description: [
      'Pressing the semicolon key ";" shows or hides the names of labels on a board. You can also click any label on a board to toggle this.',
    ],
  },
  {
    title: "Add / remove members",
    keys: ["M"],
    description: [
      "Pressing \"m\" opens the add / remove members menu. Clicking a member's avatar will assign or unassign that person.",
    ],
  },
  {
    title: "Insert new card",
    keys: ["N"],
    description: [
      'Pressing "n" opens a pop-over that allows you to add a card after the currently selected card, or in an empty list.',
    ],
  },
  {
    title: "Move card to adjacent list",
    keys: [",", ".", "<", ">"],
    description: [
      'Pressing "," or "." will move a card to the bottom of the adjacent left or right list. Pressing the left or right angle brackets (< and >) will move a card to the top of the adjacent left or right list.',
    ],
  },
  {
    title: "My cards filter",
    keys: ["Q"],
    description: ['Pressing the "q" key toggles the "cards assigned to me" filter.'],
  },
  {
    title: "Watch",
    keys: ["S"],
    description: [
      'Pressing "s" will allow you to watch or unwatch a card. Watching a card will notify you of actions related to the card.',
    ],
  },
  {
    title: "Assign self",
    keys: ["Space"],
    description: ['Pressing "space" will assign (or unassign) yourself to a card.'],
  },
  {
    title: "Undo action",
    keys: ["Z"],
    description: ['Pressing "Z" will undo your last action on a card.'],
    showHelp: true,
  },
  {
    title: "Redo action",
    keys: ["Shift", "Z"],
    description: [
      'After undoing an action, pressing "Shift + Z" will redo the last action that was undone.',
    ],
    showHelp: true,
  },
  {
    title: "Repeat action",
    keys: ["R"],
    description: [
      'When viewing or hovering over a card, pressing "R" will repeat your last action from a different card.',
    ],
    showHelp: true,
  },
  {
    title: "Scroll sideways",
    keys: ["Shift", "Scroll"],
    description: [
      'Hold "Shift" while scrolling with your mouse to scroll left and right on a board.',
    ],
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

const openExternal = (url: string) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

function ExternalButton({
  children,
  href,
  className = "",
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-10 items-center rounded-md border border-[#3B3D44] px-3 text-sm font-semibold text-[#C7C9CE] hover:bg-[#2C333A] hover:text-white ${className}`}
    >
      {children}
      <span className="ml-2 text-sm">↗</span>
    </a>
  );
}

function ToggleSwitch({
  checked,
  onClick,
  label,
}: {
  checked: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={checked}
      aria-label={label}
      className={`flex h-6 w-12 items-center rounded-full px-1 transition ${
        checked ? "justify-end bg-[#9BD54A]" : "justify-start bg-[#D5D6DA]"
      }`}
    >
      {checked && (
        <span className="mr-1 text-sm font-bold text-[#1D2125]">v</span>
      )}
      {!checked && (
        <span className="ml-1 text-sm leading-none text-[#1D2125]">x</span>
      )}
      <span className="h-4 w-4 rounded-full bg-[#1D2125]" />
    </button>
  );
}

function ShortcutKey({ value }: { value: string }) {
  return (
    <span className="inline-flex min-h-8 min-w-10 items-center justify-center rounded-md border border-[#1E2228] bg-[#2F3136] px-2 text-sm font-bold text-[#D5D6DA] shadow-[inset_0_-1px_0_rgba(0,0,0,0.5)]">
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
      <div className="max-h-[94vh] w-[680px] overflow-y-auto rounded-xl bg-[#282A2E] text-[#D5D6DA] shadow-2xl">
        <div className="sticky top-0 z-10 border-b border-[#45484F] bg-[#282A2E] px-8 py-6">
          <div className="flex items-center justify-between gap-6">
            <h2 className="text-xl font-bold tracking-tight">
              Keyboard shortcuts
            </h2>
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold">
                Shortcuts {shortcutsEnabled ? "enabled" : "disabled"}
              </span>
              <ToggleSwitch
                checked={shortcutsEnabled}
                onClick={onToggleShortcuts}
                label={
                  shortcutsEnabled
                    ? "Disable keyboard shortcuts"
                    : "Enable keyboard shortcuts"
                }
              />
              <button
                type="button"
                onClick={onClose}
                className="text-3xl leading-none text-[#AEB0B6] hover:text-white"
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
                <h3 className="text-base font-bold">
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

              <div className="space-y-2 text-sm leading-6 text-[#C7C9CE]">
                {section.description.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>

              {section.title === "Label" && (
                <table className="mt-4 w-full border-collapse text-sm">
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

function EmailPreferencesModal({
  preferences,
  onTogglePreference,
  onToggleAll,
  onClose,
}: {
  preferences: Record<EmailPreferenceKey, boolean>;
  onTogglePreference: (key: EmailPreferenceKey) => void;
  onToggleAll: () => void;
  onClose: () => void;
}) {
  const allSelected = emailPreferenceRows.every(
    (row) => preferences[row.key]
  );

  return (
    <div className="fixed inset-0 z-[1100] overflow-y-auto bg-[#1D1F24] px-8 py-8 text-[#D5D6DA]">
      <button
        type="button"
        onClick={onClose}
        className="fixed right-8 top-5 flex h-12 w-12 items-center justify-center rounded-full border border-[#34373D] text-3xl leading-none text-[#AEB0B6] hover:bg-[#282A2E] hover:text-white"
        aria-label="Close email preferences"
      >
        x
      </button>

      <section className="max-w-[1040px]">
        <h2 className="mb-5 text-lg font-bold">
          Email notification preferences
        </h2>
        <p className="mb-5 max-w-[900px] text-base leading-6 text-[#A6A8AD]">
          These preferences only apply to email notifications for boards, lists,
          and cards you're watching. Select which notifications you'd like to
          receive via email.
        </p>
        <p className="mb-8 text-base leading-6 text-[#A6A8AD]">
          You'll always get emails for invites, direct mentions, when you're
          added to a card, and{" "}
          <button
            type="button"
            onClick={() => openExternal(supportUrl)}
            className="text-[#579DFF] underline"
          >
            more
          </button>
          .
        </p>

        <h3 className="mb-4 text-base font-bold text-[#B8BAC0]">
          Notifications
        </h3>

        <label className="mb-5 flex cursor-pointer items-center gap-4 text-base">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={onToggleAll}
            className="h-6 w-6 accent-[#579DFF]"
          />
          <span>Select all</span>
        </label>

        <div className="space-y-6">
          {emailPreferenceRows.map((row) => (
            <label
              key={row.key}
              className="flex cursor-pointer items-start gap-6"
            >
              <input
                type="checkbox"
                checked={preferences[row.key]}
                onChange={() => onTogglePreference(row.key)}
                className="mt-1 h-6 w-6 accent-[#579DFF]"
              />
              <span>
                <span className="block text-base font-semibold">
                  {row.label}
                </span>
                <span className="mt-1 block text-sm text-[#A6A8AD]">
                  {row.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-9">
      <h2 className="mb-3 text-[22px] font-bold leading-tight text-[#D5D6DA]">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const [emailFrequency, setEmailFrequency] =
    useState<EmailFrequency>("periodically");
  const [showEmailPreferences, setShowEmailPreferences] = useState(false);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [keyboardShortcutsEnabled, setKeyboardShortcutsEnabled] =
    useState(true);
  const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false);
  const [appRevoked, setAppRevoked] = useState(false);
  const [suggestionsEnabled, setSuggestionsEnabled] = useState(true);
  const [emailPreferences, setEmailPreferences] = useState<
    Record<EmailPreferenceKey, boolean>
  >({
    comments: true,
    dueDates: true,
    removedFromCard: true,
    attachmentsAdded: true,
    cardsCreated: true,
    cardsMoved: true,
    cardsArchived: true,
  });

  useEffect(() => {
    setColorblindMode(
      window.localStorage.getItem("trello-colorblind-mode") === "true"
    );
  }, []);

  const allEmailPreferencesSelected = useMemo(
    () => emailPreferenceRows.every((row) => emailPreferences[row.key]),
    [emailPreferences]
  );

  const toggleColorblindMode = () => {
    setColorblindMode((current) => {
      const next = !current;
      window.localStorage.setItem("trello-colorblind-mode", String(next));
      return next;
    });
  };

  const toggleEmailPreference = (key: EmailPreferenceKey) => {
    setEmailPreferences((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const toggleAllEmailPreferences = () => {
    setEmailPreferences(() => {
      const nextValue = !allEmailPreferencesSelected;
      return emailPreferenceRows.reduce(
        (nextPreferences, row) => ({
          ...nextPreferences,
          [row.key]: nextValue,
        }),
        {} as Record<EmailPreferenceKey, boolean>
      );
    });
  };

  const revokeApplication = () => {
    if (window.confirm("Revoke Trello iOS access?")) {
      setAppRevoked(true);
    }
  };

  return (
    <main className="min-h-screen overflow-y-auto bg-[#1D1F24] px-8 py-8 text-[#D5D6DA]">
      <Link
        href="/"
        className="fixed right-8 top-5 flex h-12 w-12 items-center justify-center rounded-full border border-[#34373D] text-3xl leading-none text-[#AEB0B6] hover:bg-[#282A2E] hover:text-white"
        aria-label="Close settings"
      >
        x
      </Link>

      <div className="mx-auto max-w-[1000px] pb-10 pt-16">
        <div className="mb-8 flex items-center gap-5">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#34373D] text-xl text-[#C7C9CE] hover:bg-[#45484F]"
            aria-label="Back to board"
          >
            {"<"}
          </Link>
          <h1 className="m-0 text-[40px] font-bold leading-tight">
            Settings
          </h1>
        </div>

        <div className="mb-9 rounded-md bg-[#173B60] px-6 py-5 text-[#D5D6DA]">
          <div className="flex gap-4">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#579DFF] text-sm font-bold text-[#173B60]">
              i
            </span>
            <div>
              <p className="mb-2 text-lg font-bold leading-6">
                Some settings can only be changed from your Atlassian account.
              </p>
              <a
                href={atlassianAccountUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base leading-6 text-[#579DFF] underline"
              >
                Go to your Atlassian account
              </a>
            </div>
          </div>
        </div>

        <SettingsSection title="Language and region">
          <ExternalButton href={atlassianAccountUrl}>
            Change language
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Email notifications">
          <h3 className="mb-3 text-base font-bold">Frequency</h3>
          <p className="mb-4 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            Email notifications can be sent "Instantly" (as soon as they occur)
            or "Periodically" (hourly). If you'd like to opt-out of all
            notification emails, set the frequency as "Never".
          </p>
          <div className="mb-5 space-y-2">
            {[
              ["never", "Never"],
              ["periodically", "Periodically"],
              ["instantly", "Instantly"],
            ].map(([value, label]) => (
              <label
                key={value}
                className="flex cursor-pointer items-center gap-3 text-[15px]"
              >
                <input
                  type="radio"
                  name="email-frequency"
                  checked={emailFrequency === value}
                  onChange={() => setEmailFrequency(value as EmailFrequency)}
                  className="h-6 w-6 accent-[#579DFF]"
                />
                {label}
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowEmailPreferences(true)}
            className="inline-flex min-h-10 items-center rounded-md border border-[#3B3D44] px-3 text-sm font-semibold text-[#C7C9CE] hover:bg-[#2C333A] hover:text-white"
          >
            Email notification preferences
          </button>
          <button
            type="button"
            className="ml-3 inline-flex min-h-10 items-center rounded-md border border-[#3B3D44] px-3 text-sm font-semibold text-[#C7C9CE] hover:bg-[#2C333A] hover:text-white"
          >
            Allow desktop notifications
          </button>
        </SettingsSection>

        <SettingsSection title="Suggestions">
          <p className="mb-4 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            While you use Trello, you'll get suggestions for actions that you do
            often, or have done recently. For example, when adding a label, or
            moving a card.
          </p>
          <button
            type="button"
            onClick={() => setSuggestionsEnabled((enabled) => !enabled)}
            className="inline-flex min-h-10 items-center rounded-md border border-[#3B3D44] px-3 text-sm font-semibold text-[#C7C9CE] hover:bg-[#2C333A] hover:text-white"
          >
            {suggestionsEnabled ? "Disable suggestions" : "Enable suggestions"}
          </button>
        </SettingsSection>

        <SettingsSection title="Marketing emails">
          <ExternalButton href={manageEmailUrl}>
            Manage email preferences
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Cookie preferences">
          <ExternalButton href={cookiePreferencesUrl}>
            Manage cookie preferences
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Accessibility">
          <h3 className="mb-3 text-base font-bold">Colorblind friendly mode</h3>
          <p className="mb-5 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            Enabling colorblind friendly mode will add symbols to all labels
            across all boards on your Trello account which allow users to see
            the difference between labels without using color.
          </p>
          <p className="mb-2 text-sm font-bold text-[#C7C9CE]">
            Enable colorblind friendly mode
          </p>
          <ToggleSwitch
            checked={colorblindMode}
            onClick={toggleColorblindMode}
            label="Toggle colorblind friendly mode"
          />

          <h3 className="mb-2 mt-5 text-base font-bold">Keyboard shortcuts</h3>
          <p className="mb-2 text-sm font-bold text-[#C7C9CE]">
            Enable keyboard shortcuts
          </p>
          <ToggleSwitch
            checked={keyboardShortcutsEnabled}
            onClick={() => {
              setKeyboardShortcutsEnabled((enabled) => !enabled);
              setShowKeyboardShortcuts(true);
            }}
            label="Toggle keyboard shortcuts"
          />
        </SettingsSection>

        <SettingsSection title="Applications">
          <div className="flex max-w-[700px] items-start justify-between gap-8">
            <div>
              <h3 className="mb-2 text-lg font-bold">Trello iOS</h3>
              {appRevoked ? (
                <p className="text-base text-[#A6A8AD]">Application revoked</p>
              ) : (
                <div className="space-y-1 text-[15px] leading-[1.5] text-[#A6A8AD]">
                  <p>App key c04c6c3101732a677397280dce583cb0</p>
                  <p>read and write access on your account</p>
                  <p>read and write access on all your boards</p>
                  <p>read and write access on all your Workspaces</p>
                  <p>Approved: May 25 at 10:40 PM</p>
                  <p>Never expires</p>
                </div>
              )}
            </div>
            {!appRevoked && (
              <button
                type="button"
                onClick={revokeApplication}
                className="inline-flex min-h-10 items-center rounded-md border border-[#3B3D44] px-4 text-sm font-semibold text-[#C7C9CE] hover:bg-[#2C333A] hover:text-white"
              >
                Revoke
              </button>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Sessions">
          <p className="mb-4 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            Log out of one or all of your other devices.
          </p>
          <ExternalButton href={securityUrl}>
            Manage your recent devices
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Two-step verification">
          <p className="mb-4 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            Keep your account extra secure with a second login step.{" "}
            <a
              href={twoStepLearnMoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#579DFF] underline"
            >
              Learn more
            </a>
          </p>
          <ExternalButton href={securityUrl}>
            Configure two-step verification
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Personal data export">
          <p className="mb-5 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            Download a .json file containing your personal information that's
            stored in Trello. This includes login credentials, settings, paid
            account information, profile data, and board and Workspace settings.
          </p>
          <ExternalButton href={personalDataUrl}>
            Download personal data
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Trello Support">
          <p className="mb-5 max-w-[700px] text-[15px] leading-[1.5] text-[#A6A8AD]">
            Trello support may ask you to download a support bundle using the
            button below, which generates a .zip file containing diagnostic
            information for your current session.
          </p>
          <div className="mb-5 max-w-[900px] rounded-md bg-[#3A2819] px-6 py-4 text-[15px] font-semibold leading-[1.5] text-[#D5D6DA]">
            <span className="mr-6 text-[#F7C600]">!</span>
            This .zip may include personal or sensitive information. Only share
            it with Trello support.
          </div>
          <ExternalButton href={supportUrl}>
            Download support bundle
          </ExternalButton>
        </SettingsSection>

        <SettingsSection title="Account">
          <ExternalButton href={manageAccountUrl}>
            Manage or delete your Atlassian account.
          </ExternalButton>
          <a
            href={privacyPolicyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-6 text-base text-[#579DFF] underline"
          >
            Privacy policy
          </a>
        </SettingsSection>
      </div>

      {showEmailPreferences && (
        <EmailPreferencesModal
          preferences={emailPreferences}
          onTogglePreference={toggleEmailPreference}
          onToggleAll={toggleAllEmailPreferences}
          onClose={() => setShowEmailPreferences(false)}
        />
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
    </main>
  );
}
