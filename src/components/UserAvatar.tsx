import { useState } from "react";

/** Same handle rules as the admin app (src/lib/telegram.ts there). */
export function telegramHandle(raw: string | null | undefined): string {
  let value = String(raw ?? "").trim();
  if (/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i.test(value)) {
    try {
      const url = new URL(/^https?:/i.test(value) ? value : `https://${value}`);
      value = url.pathname.replace(/^\//, "").replace(/\/$/, "");
    } catch {
      return "";
    }
  }
  value = value.replace(/^@/, "");
  return /^[a-zA-Z0-9_]{5,32}$/.test(value) ? value : "";
}

const photoCache = new Map<string, "ok" | "none">();

/**
 * Round avatar: initials always, the Telegram photo fades in over them once it
 * has really loaded (Telegram serves an empty picture for accounts without one).
 * Same behaviour as UserAvatar in the admin app.
 */
export default function UserAvatar({
  username,
  telegram,
  className = "",
}: {
  username: string;
  telegram?: string | null;
  className?: string;
}) {
  const handle = telegramHandle(telegram);
  const [state, setState] = useState<"wait" | "ok" | "none">(
    handle ? (photoCache.get(handle) ?? "wait") : "none",
  );
  const [seen, setSeen] = useState(handle);
  if (seen !== handle) {
    setSeen(handle);
    setState(handle ? (photoCache.get(handle) ?? "wait") : "none");
  }
  const initial = (username || "?").replace(/^@/, "").slice(0, 1).toUpperCase();
  return (
    <span className={`mq-av ${className}`} aria-hidden="true">
      <span className="mq-av-ini">{initial}</span>
      {handle && state !== "none" && (
        <img
          className={`mq-av-img${state === "ok" ? " is-on" : ""}`}
          src={`https://t.me/i/userpic/320/${handle}.jpg`}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            const s = e.currentTarget.naturalWidth > 24 ? "ok" : "none";
            photoCache.set(handle, s);
            setState(s);
          }}
          onError={() => {
            photoCache.set(handle, "none");
            setState("none");
          }}
        />
      )}
    </span>
  );
}
