import { useDocumentBackground } from "@/hooks/useDocumentBackground";

/** Full-screen loading screen — same markup as the static one in index.html. */
export default function Splash() {
  useDocumentBackground("#070c18");
  return (
    <div
      className="mq-splash"
      role="status"
      aria-label="MatchIQ завантажується"
    >
      <div className="mq-splash-in">
        <span className="mq-splash-mark">
          <svg
            width="42"
            height="42"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#fff"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 16v5M16 14v7M20 10v11M4 18v3M8 14v7" />
            <path d="m22 3-8.6 8.6a.5.5 0 0 1-.7 0L9.4 8.4a.5.5 0 0 0-.7 0L2 15" />
          </svg>
        </span>
        <span className="mq-splash-name">MatchIQ</span>
        <span className="mq-splash-dots">
          <i />
          <i />
          <i />
        </span>
      </div>
    </div>
  );
}
