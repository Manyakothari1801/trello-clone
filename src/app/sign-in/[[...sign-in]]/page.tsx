"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import { useState } from "react";

const atlassianAccountUrl =
  "https://support.atlassian.com/atlassian-account/docs/what-is-an-atlassian-account/";
const privacyPolicyUrl = "https://www.atlassian.com/legal/privacy-policy";
const userNoticeUrl = "https://www.atlassian.com/legal/user-notice";
const cantLoginUrl = "https://support.atlassian.com/";

type EnabledOAuthStrategy = "oauth_google" | "oauth_microsoft" | "oauth_apple";

const oauthButtons: Array<{
  label: string;
  icon: string;
  strategy?: EnabledOAuthStrategy;
  disabled?: boolean;
}> = [
  { label: "Google", icon: "G", strategy: "oauth_google" },
  { label: "Microsoft", icon: "M", strategy: "oauth_microsoft" },
  { label: "Apple", icon: "A", strategy: "oauth_apple" },
  { label: "Slack", icon: "S", disabled: true },
];

function TrelloLogo() {
  return (
    <div className="mb-9 flex items-center justify-center gap-3">
      <span className="flex h-[52px] w-[52px] items-center justify-center rounded-xl bg-[#0C66E4]">
        <span className="h-7 w-3 rounded-sm bg-white" />
        <span className="ml-2 h-7 w-3 rounded-sm bg-white" />
      </span>
      <span className="text-[46px] font-normal tracking-tight text-[#172B4D]">
        Trello
      </span>
    </div>
  );
}

function SideIllustration({ side }: { side: "left" | "right" }) {
  return (
    <div
      className={`pointer-events-none absolute bottom-0 hidden h-[330px] w-[430px] overflow-hidden lg:block ${
        side === "left" ? "left-8" : "right-8"
      }`}
      aria-hidden="true"
    >
      <div className="absolute bottom-10 h-36 w-36 rounded-2xl bg-[#E8F0FF] shadow-sm" />
      <div className="absolute bottom-2 left-28 h-52 w-32 rounded-t-3xl bg-[#B8D4FF]" />
      <div className="absolute bottom-10 left-44 h-40 w-28 rounded-lg bg-[#DCC8FF]" />
      <div className="absolute bottom-0 left-64 h-24 w-24 rounded-full bg-[#FF7A7A]" />
      <div className="absolute bottom-20 left-20 h-12 w-28 rounded bg-[#B7DDE2]" />
      <div className="absolute bottom-16 left-6 h-2 w-24 rounded bg-[#C5D8FA]" />
      <div className="absolute bottom-11 left-6 h-2 w-24 rounded bg-[#DCE5F4]" />
      <div className="absolute bottom-28 left-56 h-2 w-20 rounded bg-[#C5D8FA]" />
      <div className="absolute bottom-23 left-56 h-2 w-20 rounded bg-[#DCE5F4]" />
      <div className="absolute bottom-5 left-92 h-20 w-12 rounded-t-full bg-[#EFF3FA]" />
      <div className="absolute bottom-36 left-12 h-14 w-14 rounded-full bg-[#FFE8A3]" />
    </div>
  );
}

export default function SignInPage() {
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const [email, setEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isStartingAuth, setIsStartingAuth] = useState(false);

  const openClerkSignIn = () => {
    clerk.openSignIn({
      initialValues: email.trim()
        ? { emailAddress: email.trim() }
        : undefined,
    });
  };

  const continueWithEmail = () => {
    setErrorMessage("");
    openClerkSignIn();
  };

  const continueWithPasskey = async () => {
    if (!signIn) {
      openClerkSignIn();
      return;
    }

    setIsStartingAuth(true);
    setErrorMessage("");

    try {
      const result = await signIn.passkey();

      if (result.error) {
        throw result.error;
      }

      if (signIn.status === "complete") {
        await signIn.finalize();
      }
    } catch (error) {
      console.error("[sign-in-passkey] failed", error);
      setErrorMessage("Passkey sign-in is not available. Please use another method.");
    } finally {
      setIsStartingAuth(false);
    }
  };

  const continueWithOAuth = async (strategy: EnabledOAuthStrategy) => {
    if (!signIn) {
      openClerkSignIn();
      return;
    }

    setIsStartingAuth(true);
    setErrorMessage("");

    try {
      const result = await signIn.sso({
        strategy,
        redirectUrl: "/sso-callback",
        redirectCallbackUrl: "/",
      });

      if (result.error) {
        throw result.error;
      }
    } catch (error) {
      console.error("[sign-in-oauth] failed", error);
      setErrorMessage("This login method is not available for this Clerk app.");
      setIsStartingAuth(false);
    }
  };

  return (
    <main className="relative flex min-h-screen justify-center overflow-hidden bg-[#FAFBFC] px-4 py-5 text-[#172B4D]">
      <SideIllustration side="left" />
      <SideIllustration side="right" />

      <section className="relative z-10 w-full max-w-[520px] bg-white px-[60px] py-8 shadow-[0_2px_18px_rgba(9,30,66,0.12)] max-sm:px-6">
        <TrelloLogo />

        <h1 className="mb-7 text-center text-[22px] font-bold">
          Log in to continue
        </h1>

        <label className="mb-2 block text-base font-bold">
          Email <span className="text-[#DE350B]">*</span>
        </label>
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Enter your email"
          type="email"
          className="mb-4 h-[50px] w-full rounded border-2 border-[#4C9AFF] px-3 text-xl outline-none placeholder:text-[#6B778C]"
        />

        <label className="mb-7 flex items-center gap-3 text-xl">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="h-5 w-5"
          />
          <span>Remember me</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#A855F7] text-sm font-bold text-white">
            i
          </span>
        </label>

        <button
          type="button"
          onClick={continueWithEmail}
          className="mb-9 h-[60px] w-full rounded bg-[#0C66E4] text-xl font-bold text-white hover:bg-[#0052CC]"
        >
          Continue
        </button>

        <p className="mb-4 text-center text-xl text-[#42526E]">
          Or login with:
        </p>

        <button
          type="button"
          onClick={async () => {
            await continueWithPasskey();
          }}
          disabled={isStartingAuth}
          className="mb-8 flex h-[56px] w-full items-center justify-center gap-4 rounded border border-[#C1C7D0] text-xl font-bold hover:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="text-3xl">key</span>
          Passkey
        </button>

        <p className="mb-4 text-center text-xl text-[#42526E]">
          Or continue with:
        </p>

        <div className="space-y-5">
          {oauthButtons.map((button) => (
            <button
              key={button.label}
              type="button"
              disabled={button.disabled || isStartingAuth}
              onClick={async () => {
                  if (!button.strategy) return;
                  await continueWithOAuth(button.strategy);
                }}
              className="flex h-[56px] w-full items-center justify-center gap-4 rounded border border-[#C1C7D0] text-xl font-bold hover:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-50"
              title={button.disabled ? "Slack login is not enabled" : undefined}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center text-3xl font-black ${
                  button.label === "Google"
                    ? "text-[#4285F4]"
                    : button.label === "Microsoft"
                      ? "text-[#F25022]"
                      : button.label === "Apple"
                        ? "text-black"
                        : "text-[#611F69]"
                }`}
              >
                {button.icon}
              </span>
              {button.label}
            </button>
          ))}
        </div>

        {errorMessage && (
          <p className="mt-5 rounded bg-[#FFEBE6] px-3 py-2 text-sm text-[#AE2A19]">
            {errorMessage}
          </p>
        )}

        <div className="my-7 text-center text-lg">
          <a
            href={cantLoginUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0052CC] underline"
          >
            Can&apos;t log in?
          </a>
          <span className="mx-3">•</span>
          <button
            type="button"
            onClick={() => clerk.openSignUp()}
            className="text-[#0052CC] underline"
          >
            Create an account
          </button>
        </div>

        <div className="mb-6 h-px bg-[#C1C7D0]" />

        <footer className="text-center">
          <div className="mb-3 text-[32px] font-black tracking-wide text-[#6B778C]">
            ATLASSIAN
          </div>
          <p className="mb-4 text-sm">
            <a
              href={atlassianAccountUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0052CC] underline"
            >
              One account
            </a>{" "}
            for Trello, Jira, Confluence and more.
          </p>
          <p className="text-sm">
            <a
              href={privacyPolicyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0052CC] underline"
            >
              Privacy Policy
            </a>
            <span className="mx-3">•</span>
            <a
              href={userNoticeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0052CC] underline"
            >
              User Notice
            </a>
          </p>
        </footer>
      </section>
    </main>
  );
}
