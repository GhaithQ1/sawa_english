export const XP_LEARN = 10;
export const XP_MEMORIZE = 15;
export const XP_QUIZ_CORRECT = 5;
export const XP_QUIZ_COMPLETE = 20;

export const LEVELS = [
  { level: 1, xpNeeded: 0, title: "مبتدئ" },
  { level: 2, xpNeeded: 100, title: "مستكشف" },
  { level: 3, xpNeeded: 250, title: "متعلّم" },
  { level: 4, xpNeeded: 500, title: "مجتهد" },
  { level: 5, xpNeeded: 800, title: "متمكّن" },
  { level: 6, xpNeeded: 1200, title: "خبير" },
  { level: 7, xpNeeded: 1800, title: "متقن" },
  { level: 8, xpNeeded: 2500, title: "أستاذ" },
  { level: 9, xpNeeded: 3500, title: "وحش" },
  { level: 10, xpNeeded: 5000, title: "لغوي" },
];

export const getLevel = (xp) => {
  let currentLevel = LEVELS[0];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xpNeeded) {
      currentLevel = LEVELS[i];
      break;
    }
  }
  return currentLevel;
};

export const getXpProgress = (xp) => {
  const current = getLevel(xp);
  const nextIndex = LEVELS.findIndex(l => l.level === current.level) + 1;
  const next = nextIndex < LEVELS.length ? LEVELS[nextIndex] : null;
  if (!next) {
    return { current, next: null, xpInLevel: xp - current.xpNeeded, xpNeeded: 0, progress: 100 };
  }
  const xpInLevel = xp - current.xpNeeded;
  const xpNeeded = next.xpNeeded - current.xpNeeded;
  const progress = Math.min(Math.round((xpInLevel / xpNeeded) * 100), 100);
  return { current, next, xpInLevel, xpNeeded, progress };
};
