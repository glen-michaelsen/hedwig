"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { focusable } from "@/app/_components/ui";

type IconProps = { className?: string };

function ShareIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="15" cy="5" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="5" cy="10" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="15" cy="15" r="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M6.7 9 13.3 6M6.7 11l6.6 3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LinkIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8.5 11.5 11.5 8.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M7 13 4.5 15.5a2.5 2.5 0 0 1-3.5-3.5L3.5 9.5a2.5 2.5 0 0 1 3.5 0"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 7l2.5-2.5a2.5 2.5 0 0 1 3.5 3.5L16.5 10.5a2.5 2.5 0 0 1-3.5 0"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4.5 10.5 8 14l7.5-8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function XLogo({ className = "h-[18px] w-[18px]" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function FacebookLogo({ className = "h-[18px] w-[18px]" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M13.5 22v-8.2h2.8l.4-3.3h-3.2V8.4c0-.9.3-1.6 1.6-1.6h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.3h2.8V22h3.4Z" />
    </svg>
  );
}

function WhatsAppLogo({ className = "h-[18px] w-[18px]" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M9 8.6c.3-.5.6-.6.9-.6h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.6l-.5.6c-.1.1-.1.3 0 .5.5.9 1.3 1.7 2.3 2.2.2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.7-.5.9-.5.3-1.2.5-1.9.3-2.6-.7-4.9-3-5.6-5.6-.2-.7 0-1.4.4-1.9Z"
        fill="currentColor"
      />
    </svg>
  );
}

function MailIcon({ className = "h-[18px] w-[18px]" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2.5"
        y="4.5"
        width="15"
        height="11"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="m3.5 6 6.5 5 6.5-5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const PLATFORMS: {
  label: string;
  icon: ReactNode;
  hrefFor: (url: string, title: string) => string;
}[] = [
  {
    label: "X",
    icon: <XLogo />,
    hrefFor: (url, title) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
  },
  {
    label: "Facebook",
    icon: <FacebookLogo />,
    hrefFor: (url) =>
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    label: "WhatsApp",
    icon: <WhatsAppLogo />,
    hrefFor: (url, title) =>
      `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
  },
  {
    label: "Email",
    icon: <MailIcon />,
    hrefFor: (url, title) =>
      `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`,
  },
];

/** Round, lifts on hover and fills with the brand colour. */
const iconButton = `grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-foreground shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-600 hover:bg-brand-600 hover:text-white hover:shadow-brand ${focusable}`;

const pillButton = `inline-flex h-11 items-center gap-2 rounded-full border px-4.5 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 ${focusable}`;

function subscribe() {
  return () => {};
}

/** The clean article URL. Never the query string: an artist who opened
 *  the page through their private preview link shouldn't share the token. */
function getUrl() {
  return `${window.location.origin}${window.location.pathname}`;
}

function getServerUrl() {
  return null;
}

function getCanNativeShare() {
  return typeof navigator.share === "function";
}

function getServerCanNativeShare() {
  return false;
}

/**
 * The buttons wait for mount: the share links are built from
 * `window.location.href`, which the server doesn't have.
 * `useSyncExternalStore` reads it without the render/commit split an effect
 * would need, so there's no placeholder flash to account for.
 */
export function ShareBox({ title }: { title: string }) {
  const url = useSyncExternalStore(subscribe, getUrl, getServerUrl);
  const canNativeShare = useSyncExternalStore(
    subscribe,
    getCanNativeShare,
    getServerCanNativeShare,
  );
  const [copied, setCopied] = useState(false);

  // Empty on the server, which has no URL to build links from.
  const shareUrl = url ?? "";

  async function handleNativeShare() {
    try {
      await navigator.share({ title, url: shareUrl });
    } catch {
      // User dismissed the share sheet — nothing to do.
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access denied — the visible links still work.
    }
  }

  return (
    <section aria-labelledby="share-title">
      <h2 id="share-title" className="text-base font-semibold tracking-tight">
        Know someone who&rsquo;d love this?
      </h2>
      <p className="mt-1 text-sm text-muted">Pass it on.</p>

      {/* Held at one row's height until the buttons arrive, so nothing jumps. */}
      <div className="mt-5 flex min-h-11 flex-wrap items-center gap-2.5">
        {url && canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            // A row of its own on a phone, where it's the one most people use.
            className={`${pillButton} w-full justify-center border-brand-600 bg-brand-600 text-white shadow-brand hover:border-brand-500 hover:bg-brand-500 sm:w-auto`}
          >
            <ShareIcon />
            Share
          </button>
        )}

        {url &&
          PLATFORMS.map((platform) => (
            <a
              key={platform.label}
              href={platform.hrefFor(url, title)}
              target="_blank"
              rel="noreferrer noopener"
              aria-label={
                platform.label === "Email"
                  ? "Share by email"
                  : `Share on ${platform.label}`
              }
              title={platform.label}
              className={iconButton}
            >
              {platform.icon}
            </a>
          ))}

        {url && (
          <button
            type="button"
            onClick={handleCopy}
            title={copied ? "Copied" : "Copy link"}
            // Round like the others on a phone, so all five fit one row.
            className={`${pillButton} w-11 justify-center px-0 sm:w-auto sm:px-4.5 ${
              copied
                ? "border-brand-500/40 bg-brand-500/10 text-brand-700"
                : "border-line bg-surface text-foreground shadow-soft hover:border-brand-400 hover:text-brand-700"
            }`}
          >
            {copied ? (
              <CheckIcon className="h-4 w-4 shrink-0" />
            ) : (
              <LinkIcon className="h-4 w-4 shrink-0" />
            )}
            <span className="sr-only sm:not-sr-only">
              {copied ? "Copied" : "Copy link"}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
