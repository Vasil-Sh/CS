// Переходи між екраном Профілю та його підекранами (Нижня панель, Бекап):
// підекран відкривається згори й заїжджає справа, «Назад» повертає профіль
// зліва на те саме місце прокрутки (Анімації · профіль · 20).
let savedY = 0;

export function openSubscreen() {
  savedY = window.scrollY;
}

export function enterSubscreen() {
  window.scrollTo(0, 0);
}

export function backFromSubscreen() {
  const root = document.documentElement;
  root.classList.add("mq-back");
  window.setTimeout(() => root.classList.remove("mq-back"), 450);
  const y = savedY;
  requestAnimationFrame(() => window.scrollTo(0, y));
}
