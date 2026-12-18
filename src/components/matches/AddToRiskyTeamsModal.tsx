import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  FALLBACK,
  migrateStatus,
  readRiskStatuses,
} from "@/components/risk/v4/riskModel";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SwipeSheet } from "@/components/ui/swipe-sheet";
import { LoaderCircle, X } from "lucide-react";
import { LogoImg } from "@/components/ui/logo-img";
import { toast } from "sonner";
import { proxyLogoUrl } from "@/lib/logoProxy";
import { knownLogo } from "@/components/journal/v4/teamLogos";
import "./AddToRiskyTeamsModal.css";

interface TeamInfo {
  name: string;
  logo?: string | null;
}

interface ExistingTeamInfo {
  notes: string;
  status: string;
  game?: string;
}

interface AddToRiskyTeamsModalProps {
  open: boolean;
  onClose: () => void;
  team1: TeamInfo;
  team2: TeamInfo;
  game: string;
  initialTeam?: string;
  team1Risky: boolean;
  team2Risky: boolean;
  team1Existing: ExistingTeamInfo | null;
  team2Existing: ExistingTeamInfo | null;
  onSaved: () => void;
}

const TONE = {
  block: "red",
  warn: "amber",
  remind: "gray",
  good: "green",
} as const;
/** The registry's current statuses (renamed or own ones included). */
const statusOptions = () =>
  readRiskStatuses().map((s) => ({
    value: s.name,
    tone: TONE[s.level],
    hint: s.desc,
  }));

const GAME_OPTIONS = [
  { value: "CS", label: "CS2", iconSrc: "/assets/team-placeholder-cs2.svg" },
  {
    value: "Дота",
    label: "Dota 2",
    iconSrc: "/assets/team-placeholder-dota.svg",
  },
] as const;

interface TeamDraft {
  status: string;
  game: string;
  notes: string;
}

function storageGame(game: string) {
  return ["dota2", "dota 2", "дота"].includes(game.toLowerCase())
    ? "Дота"
    : "CS";
}

function makeDraft(existing: ExistingTeamInfo | null, game: string): TeamDraft {
  return {
    status: migrateStatus(existing?.status, readRiskStatuses()),
    game: storageGame(existing?.game || game),
    notes: existing?.notes || "",
  };
}

function TeamLogo({ team, game }: { team: TeamInfo; game: string }) {
  return (
    <span className="mq4tn-logo" aria-hidden="true">
      <LogoImg
        urls={[knownLogo(team.name, game), proxyLogoUrl(team.logo, game)]}
        fallback={
          <span>
            {team.name
              .replace(/^team\s+/i, "")
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
        }
      />
    </span>
  );
}

function TeamNoteContent(
  props: AddToRiskyTeamsModalProps & { busy: { current: boolean } },
) {
  const { team1, team2, onClose, onSaved } = props;
  const id = useId();
  const [selectedTeam, setSelectedTeam] = useState(() => {
    if (props.initialTeam === team1.name || props.initialTeam === team2.name) {
      return props.initialTeam;
    }
    return props.team1Risky && !props.team2Risky ? team2.name : team1.name;
  });
  // Keep each team's unsaved changes separate while switching between the cards.
  const [drafts, setDrafts] = useState<Record<string, TeamDraft>>(() => ({
    [team1.name]: makeDraft(props.team1Existing, props.game),
    [team2.name]: makeDraft(props.team2Existing, props.game),
  }));
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const draft = drafts[selectedTeam];
  const selectedStatus = statusOptions().find(
    (option) => option.value === draft.status,
  );
  const isEditingExisting =
    selectedTeam === team1.name ? props.team1Risky : props.team2Risky;

  const updateDraft = (patch: Partial<TeamDraft>) => {
    setDrafts((current) => ({
      ...current,
      [selectedTeam]: { ...current[selectedTeam], ...patch },
    }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    props.busy.current = true;
    setSaving(true);
    try {
      const entry = {
        name: selectedTeam,
        game: draft.game,
        status: draft.status || FALLBACK,
        notes: draft.notes.trim(),
      };
      let teams: Array<{
        name: string;
        game: string;
        status: string;
        notes: string;
      }> = [];
      const saved = localStorage.getItem("admin_risky_teams");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error("Invalid team list");
        teams = parsed;
      }
      const existingIndex = teams.findIndex(
        (team) => team.name.toLowerCase() === selectedTeam.toLowerCase(),
      );
      if (existingIndex >= 0) {
        teams[existingIndex] = { ...teams[existingIndex], ...entry };
      } else {
        teams.push(entry);
      }
      localStorage.setItem("admin_risky_teams", JSON.stringify(teams));

      // Preserve the existing local-first persistence and API contract.
      try {
        const { api } = await import("@/lib/apiClient");
        if (existingIndex >= 0) {
          await api.put(
            `/risky-teams/${encodeURIComponent(selectedTeam)}`,
            entry,
          );
        } else {
          await api.post("/risky-teams", entry);
        }
      } catch {
        // The saved local entry remains available when backend sync fails.
      }

      toast.success(
        `Примітку до «${selectedTeam}» ${isEditingExisting ? "оновлено" : "збережено"}.`,
      );
      onSaved();
      onClose();
    } catch {
      toast.error("Не вдалося зберегти примітку. Спробуйте ще раз.");
    } finally {
      saveInFlight.current = false;
      props.busy.current = false;
      setSaving(false);
    }
  };

  const statuses = readRiskStatuses();
  const colorOf = (name: string) =>
    statuses.find((x) => x.name === name)?.color || "#9aa1ae";
  const statusOf = (index: number) => {
    const ex = index === 0 ? props.team1Existing : props.team2Existing;
    return ex ? migrateStatus(ex.status, statuses) : null;
  };
  const MAX = 500;

  return (
    <SwipeSheet
      className="mq4p-dialog mq4t-dlg mq4tn"
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form className="mq4tn-form" onSubmit={handleSave} aria-busy={saving}>
        <div className="mq4t-dlg-body">
          <div className="mq4t-dlg-head is-plain">
            <span>
              <span className="mq4tn-from">
                з матчу {team1.name} — {team2.name}
              </span>
              <DialogTitle>Примітка до команди</DialogTitle>
              <DialogDescription className="mq4t-sr">
                Статус і нотатка з’являться біля матчів команди.
              </DialogDescription>
            </span>
            <button
              type="button"
              className="mq4p-round"
              onClick={onClose}
              disabled={saving}
              aria-label="Закрити"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <fieldset className="mq4tn-teams" disabled={saving}>
            <legend className="mq4t-sr">Команда</legend>
            {[team1, team2].map((team, index) => {
              const selected = selectedTeam === team.name;
              const st = statusOf(index);
              return (
                <label
                  key={team.name}
                  className={`mq4tn-team${selected ? " is-on" : ""}`}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name={`${id}-team`}
                    value={team.name}
                    checked={selected}
                    onChange={() => setSelectedTeam(team.name)}
                    aria-label={team.name}
                  />
                  <TeamLogo team={team} game={props.game} />
                  <span>
                    <b>{team.name}</b>
                    {st ? (
                      <span style={{ color: colorOf(st) }}>
                        у реєстрі · {st}
                      </span>
                    ) : (
                      <span>{selected ? "Обрана команда" : "Обрати"}</span>
                    )}
                  </span>
                </label>
              );
            })}
          </fieldset>

          <fieldset className="mq4tn-sec" disabled={saving}>
            <legend className="mq4tn-lab">Статус</legend>
            <span className="mq4tn-chips" role="radiogroup" aria-label="Статус">
              {statuses.map((o) => (
                <label
                  key={o.name}
                  className={`mq4tn-chip${draft.status === o.name ? " is-on" : ""}`}
                  style={{ "--c": o.color } as CSSProperties}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name={`${id}-status`}
                    value={o.name}
                    checked={draft.status === o.name}
                    onChange={() => updateDraft({ status: o.name })}
                    aria-label={o.name}
                  />
                  <i aria-hidden="true" />
                  {o.name}
                </label>
              ))}
            </span>
          </fieldset>
          <p className="mq4tn-hint" aria-live="polite">
            {selectedStatus ? (
              <>
                <b style={{ color: colorOf(selectedStatus.value) }}>
                  {selectedStatus.value}:
                </b>{" "}
                {selectedStatus.hint || "без пояснення"}
              </>
            ) : (
              "Оберіть статус команди."
            )}
          </p>

          <fieldset className="mq4tn-sec" disabled={saving}>
            <legend className="mq4tn-lab">Гра</legend>
            <span className="mq4tn-seg" role="radiogroup" aria-label="Гра">
              {GAME_OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={draft.game === o.value ? "is-on" : ""}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name={`${id}-game`}
                    value={o.value}
                    checked={draft.game === o.value}
                    onChange={() => updateDraft({ game: o.value })}
                    aria-label={o.label}
                  />
                  {o.label}
                </label>
              ))}
            </span>
          </fieldset>

          <div className="mq4tn-sec">
            <span className="mq4tn-lab is-row">
              <label htmlFor={`${id}-notes`}>Нотатка</label>
              <span>
                {draft.notes.length} / {MAX}
              </span>
            </span>
            <textarea
              id={`${id}-notes`}
              className="mq4tn-note"
              rows={4}
              maxLength={MAX}
              value={draft.notes}
              onChange={(event) => updateDraft({ notes: event.target.value })}
              placeholder="На що звернути увагу перед наступним матчем?"
              disabled={saving}
            />
            <span className="mq4tn-scope">
              Збережеться лише для {selectedTeam}.
            </span>
          </div>
        </div>

        <div className="mq4t-dlg-foot is-split">
          <button
            type="button"
            className="mq4p-btn is-outline"
            onClick={onClose}
            disabled={saving}
          >
            Скасувати
          </button>
          <button type="submit" className="mq4p-btn is-green" disabled={saving}>
            {saving && (
              <LoaderCircle
                size={17}
                className="team-note__spinner"
                aria-hidden="true"
              />
            )}
            {saving
              ? "Збереження…"
              : isEditingExisting
                ? "Оновити в «Ризиках»"
                : "Зберегти в «Ризики»"}
          </button>
        </div>
      </form>
    </SwipeSheet>
  );
}

export default function AddToRiskyTeamsModal(props: AddToRiskyTeamsModalProps) {
  // while a save is in flight Escape or a tap outside must not close it
  const busy = useRef(false);
  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open && !busy.current) props.onClose();
      }}
    >
      {props.open && (
        <TeamNoteContent
          key={JSON.stringify([
            props.team1.name,
            props.team2.name,
            props.game,
            props.initialTeam,
          ])}
          {...props}
          busy={busy}
        />
      )}
    </Dialog>
  );
}
