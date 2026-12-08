// Шторки знизу на телефоні: мова, часовий пояс (макети PdMobileLang, PdMobileTz)
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Lang } from "@/lib/i18n";

export const TIMEZONES: [string, string][] = [
  ["Europe/Kyiv", "Київ · UTC+2"],
  ["Europe/Warsaw", "Варшава · UTC+1"],
  ["Europe/Berlin", "Берлін · UTC+1"],
  ["Europe/London", "Лондон · UTC+0"],
  ["Europe/Istanbul", "Стамбул · UTC+3"],
  ["Asia/Dubai", "Дубай · UTC+4"],
  ["America/New_York", "Нью-Йорк · UTC−5"],
];

function Sheet(p: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  hint: string;
  children: React.ReactNode;
  onSave: () => void;
}) {
  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <DialogContent className="mq4m-sheet" hideCloseButton>
        <span className="mq4m-grab" aria-hidden="true" />
        <div className="mq4m-sheet-head">
          <span>
            <DialogTitle>{p.title}</DialogTitle>
            <DialogDescription>{p.hint}</DialogDescription>
          </span>
          <DialogClose className="mq4p-round" aria-label="Закрити">
            ✕
          </DialogClose>
        </div>
        {p.children}
        <button
          type="button"
          className="mq4p-btn is-green mq4m-big"
          onClick={p.onSave}
        >
          Зберегти
        </button>
      </DialogContent>
    </Dialog>
  );
}

function Option(p: {
  on: boolean;
  title: string;
  sub?: string;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={p.on}
      className={`mq4m-opt${p.on ? " is-on" : ""}`}
      onClick={p.onPick}
    >
      <span>
        <b>{p.title}</b>
        {p.sub && <span className="mq4p-k">{p.sub}</span>}
      </span>
      <i aria-hidden="true" />
    </button>
  );
}

export function LangSheet(p: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: Lang;
  onSave: (l: Lang) => void;
}) {
  const [v, setV] = useState<Lang>(p.value);
  useEffect(() => {
    if (p.open) setV(p.value);
  }, [p.open, p.value]);
  return (
    <Sheet
      open={p.open}
      onOpenChange={p.onOpenChange}
      title="Мова"
      hint="Також змінює формат чисел і дат."
      onSave={() => p.onSave(v)}
    >
      <div className="mq4m-opts" role="radiogroup" aria-label="Мова">
        <Option
          on={v === "uk"}
          title="Українська"
          sub="1 234,56 ₴ · 28.11.2026"
          onPick={() => setV("uk")}
        />
        <Option
          on={v === "en"}
          title="English"
          sub="1,234.56 ₴ · 11/28/2026"
          onPick={() => setV("en")}
        />
      </div>
    </Sheet>
  );
}

export function TzSheet(p: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: string;
  onSave: (z: string) => void;
}) {
  const [v, setV] = useState(p.value);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (p.open) {
      setV(p.value);
      setQ("");
    }
  }, [p.open, p.value]);
  const auto = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const list = TIMEZONES.filter(([, l]) =>
    l.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <Sheet
      open={p.open}
      onOpenChange={p.onOpenChange}
      title="Часовий пояс"
      hint="За ним рахуються час матчів і межа «сьогодні»."
      onSave={() => p.onSave(v)}
    >
      <input
        className="mq4m-search"
        placeholder="Пошук міста"
        aria-label="Пошук міста"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="mq4m-opts" role="radiogroup" aria-label="Часовий пояс">
        {!q && (
          <Option
            on={v === auto && !TIMEZONES.some(([z]) => z === v)}
            title="Автоматично"
            sub={`з телефону · ${auto}`}
            onPick={() => setV(auto)}
          />
        )}
        {list.map(([z, l]) => (
          <Option key={z} on={v === z} title={l} onPick={() => setV(z)} />
        ))}
        {list.length === 0 && (
          <span className="mq4p-k">Такого міста немає в списку</span>
        )}
      </div>
    </Sheet>
  );
}
