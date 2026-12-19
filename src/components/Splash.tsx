import { IqMark } from "@/components/brand/IqMark";
import { useDocumentBackground } from "@/hooks/useDocumentBackground";

/** Full-screen loading screen — same markup as the static one in index.html. */
export default function Splash() {
  useDocumentBackground("#070c18");
  return (
    // «is-still»: no entrance animation — it sits under the boot overlay from index.html,
    // and two splashes animating differently showed as a doubled loader
    <div
      className="mq-splash is-still"
      role="status"
      aria-label="MatchIQ завантажується"
    >
      <div className="mq-splash-in">
        <span className="mq-splash-mark">
          <IqMark />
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
