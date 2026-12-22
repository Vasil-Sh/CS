import { createRoot } from "react-dom/client";

// ═══════════════════════════════════════════════════════════════════
// PANIC CLEANUP: Nuke all known localStorage/sessionStorage caches
// BEFORE any module imports. Corrupt data from previous app versions
// causes "Cannot convert object to primitive value" during React.lazy().
// ═══════════════════════════════════════════════════════════════════
(function nukeCorruptCaches() {
  const sessionKeys = [
    "matchiq_matches_cache",
    "matchiq_matches_cache_v2",
    "matchiq_matches_cache_v3",
    "matchiq_matches_cache_ts",
    "matchiq_matches_cache_ts_v2",
    "matchiq_matches_cache_ts_v3",
  ];
  const localKeys = ["cs2_matches_cache_v11", "dota2_matches_cache_v18"];
  for (const k of sessionKeys) {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* swipe */
    }
  }
  for (const k of localKeys) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* swipe */
    }
  }
})();

// ── Bootstrap with error isolation ──
// Module-level import errors (corrupt cache, bad parse, etc.) during
// React.lazy() evaluation crash the entire app. Use dynamic imports to
// catch and display the exact failing module.
async function bootstrap() {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  try {
    const [AppMod, AuthCtx, DataCtx] = await Promise.all([
      import("./App.tsx"),
      import("./contexts/AuthContext"),
      import("./contexts/DataContext"),
    ]);
    const App = AppMod.default;
    const { AuthProvider } = AuthCtx;
    const { DataProvider } = DataCtx;

    // Side-effect imports (no exports needed)
    await Promise.all([
      import("./lib/userDataService"),
      import("./lib/envValidation"),
      import("./lib/errorMonitor"),
      import("./index.css"),
    ]);

    const { validateEnv, getMissingEnvVars } =
      await import("./lib/envValidation");
    const { initErrorMonitoring } = await import("./lib/errorMonitor");

    // Validate environment variables
    const env = validateEnv();
    if (import.meta.env.DEV) {
      const missing = getMissingEnvVars(env);
      if (missing.length > 0)
        console.warn("[Env] Missing optional vars:", missing);
    }

    initErrorMonitoring();

    // index.html paints <body> dark; the splash keeps it dark and useDocumentBackground
    // hands it to the screen (light screens get their own colour once no dark screen is mounted).
    // Заставка при вході: не менше ~1,2 с і плавно зникає, щоб не «мигала».
    const boot = rootEl.querySelector(".mq-splash");
    if (boot) {
      const overlay = boot.cloneNode(true) as HTMLElement;
      overlay.id = "mq-boot";
      document.body.appendChild(overlay);
      document.documentElement.classList.add("mq-booting");
      // the copy carries on the «Збірка» from where the first paint is, so the
      // logo does not start assembling again
      try {
        const from = (boot as HTMLElement).getAnimations({ subtree: true });
        const to = overlay.getAnimations({ subtree: true });
        to.forEach((a, i) => {
          const t = from[i]?.currentTime;
          if (t != null) a.currentTime = t;
        });
      } catch {
        /* older browsers: the copy simply plays from the start */
      }
      const shownFor = performance.now();
      const hide = () => {
        // the app still shows its own splash under it — swap with no fade, or two loaders cross-fade
        const done = () => {
          overlay.remove();
          document.documentElement.classList.remove("mq-booting");
        };
        if (rootEl.querySelector(".mq-splash")) {
          done();
          return;
        }
        overlay.style.transition = "opacity .35s ease";
        overlay.style.opacity = "0";
        window.setTimeout(done, 400);
      };
      // long enough for the logo to finish assembling (~1,3 s)
      window.setTimeout(hide, Math.max(0, 1500 - shownFor));
    }
    const root = createRoot(rootEl);
    root.render(
      <AuthProvider>
        <DataProvider>
          <App />
        </DataProvider>
      </AuthProvider>,
    );
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    console.error("[boot] Fatal import error:", e);
    const esc = (t: string) =>
      t.replace(
        /[&<>"']/g,
        (ch) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[ch] as string,
      );
    rootEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui;background:#f3f3f3">
        <div style="text-align:center;max-width:600px;padding:2rem">
          <h2 style="color:#dc2626;font-size:1.5rem;margin-bottom:1rem">Помилка завантаження модуля</h2>
          <p style="color:#6b7280;margin-bottom:1rem">${esc(e.message)}</p>
          <details style="text-align:left;margin-bottom:1rem">
            <summary style="cursor:pointer;color:#9ca3af;font-size:0.8rem">Stack trace</summary>
            <pre style="font-size:0.65rem;color:#9ca3af;overflow:auto;max-height:300px;background:#f9fafb;padding:0.5rem;border-radius:8px">${esc(e.stack || "—")}</pre>
          </details>
          <button type="button" data-boot-reload style="padding:0.6rem 1.5rem;background:#2563eb;color:white;border:none;border-radius:12px;font-size:1rem;cursor:pointer">Оновити</button>
        </div>
      </div>`;
    // no inline onclick: the CSP allows only scripts from our own files
    rootEl
      .querySelector("[data-boot-reload]")
      ?.addEventListener("click", () => location.reload());
  }
}

bootstrap();
