import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig } from "../data/levelData";

const SR_KEY_PREFIX = "@sr_";

const KNOWN_STAGES = [5, 30];
const LEARNING_STAGES = [1, 3, 7, 14, 30, 60, 120, 180];
const HARD_STAGES = [0, 1 / 24, 1, 3];

const LEARNING_REGRESSION = [0, 0, 1, 2, 3, 4, 5, 6];

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function addHours(dateStr, hours) {
  const d = new Date(dateStr);
  d.setTime(d.getTime() + hours * 60 * 60 * 1000);
  return d.toISOString();
}

function makeKey(catKey, wordId) {
  return `w_${catKey}_${wordId}`;
}

async function getSRData(level) {
  const raw = await AsyncStorage.getItem(`${SR_KEY_PREFIX}${level}`);
  return raw ? JSON.parse(raw) : { wordStates: {} };
}

async function saveSRData(level, data) {
  await AsyncStorage.setItem(`${SR_KEY_PREFIX}${level}`, JSON.stringify(data));
}

export async function initWordState(level, catKey, wordId, state) {
  const data = await getSRData(level);
  const key = makeKey(catKey, wordId);
  const now = todayStr();
  let stage = 0;
  let nextReview = now;

  if (state === "known") {
    nextReview = addDays(now, KNOWN_STAGES[0]);
  } else if (state === "learning") {
    nextReview = addDays(now, LEARNING_STAGES[0]);
  } else if (state === "hard") {
    stage = 0;
    nextReview = now;
  }

  data.wordStates[key] = { catKey, wordId, state, stage, lastReview: now, nextReview, correctCount: 0, incorrectCount: 0 };
  await saveSRData(level, data);
  return data.wordStates[key];
}

export async function recordAnswer(level, catKey, wordId, correct) {
  const data = await getSRData(level);
  const key = makeKey(catKey, wordId);
  const entry = data.wordStates[key];
  if (!entry) return null;

  const now = todayStr();
  entry.lastReview = now;
  if (correct) { entry.correctCount = (entry.correctCount || 0) + 1; } else { entry.incorrectCount = (entry.incorrectCount || 0) + 1; }

  if (entry.state === "known") {
    if (correct) {
      entry.stage += 1;
      if (entry.stage >= KNOWN_STAGES.length) {
        entry.state = "mastered";
        entry.nextReview = null;
      } else {
        entry.nextReview = addDays(now, KNOWN_STAGES[entry.stage]);
      }
    } else {
      entry.state = "learning";
      entry.stage = 0;
      entry.nextReview = addDays(now, LEARNING_STAGES[0]);
    }
  } else if (entry.state === "learning") {
    if (correct) {
      entry.stage += 1;
      if (entry.stage >= LEARNING_STAGES.length) {
        entry.state = "mastered";
        entry.nextReview = null;
      } else {
        entry.nextReview = addDays(now, LEARNING_STAGES[entry.stage]);
      }
    } else {
      entry.stage = LEARNING_REGRESSION[entry.stage] ?? 0;
      entry.nextReview = addDays(now, LEARNING_STAGES[entry.stage]);
    }
  } else if (entry.state === "hard") {
    if (correct) {
      entry.state = "learning";
      entry.stage = 0;
      entry.nextReview = addDays(now, LEARNING_STAGES[0]);
    } else {
      entry.stage += 1;
      if (entry.stage >= HARD_STAGES.length) {
        entry.stage = HARD_STAGES.length - 1;
      }
      const days = HARD_STAGES[entry.stage];
      if (days < 1) {
        entry.nextReview = addHours(new Date().toISOString(), days * 24);
      } else {
        entry.nextReview = addDays(now, days);
      }
    }
  }

  data.wordStates[key] = entry;
  await saveSRData(level, data);
  return entry;
}

export async function getDueWords(level, maxCount = 20) {
  const data = await getSRData(level);
  const now = new Date();
  const due = [];

  for (const [key, entry] of Object.entries(data.wordStates)) {
    if (entry.state === "mastered") continue;
    if (!entry.nextReview) continue;

    const reviewDate = new Date(entry.nextReview);
    if (reviewDate <= now) {
      due.push({
        wordKey: key,
        catKey: entry.catKey,
        wordId: entry.wordId,
        state: entry.state,
        stage: entry.stage,
        lastReview: entry.lastReview,
        nextReview: entry.nextReview,
      });
    }
  }

  due.sort((a, b) => {
    if (a.state === "hard" && b.state !== "hard") return -1;
    if (b.state === "hard" && a.state !== "hard") return 1;
    return new Date(a.nextReview) - new Date(b.nextReview);
  });

  return due.slice(0, maxCount);
}

export async function getTotalPendingCount(level) {
  const data = await getSRData(level);
  const now = new Date();
  let count = 0;
  for (const entry of Object.values(data.wordStates)) {
    if (entry.state === "mastered") continue;
    if (!entry.nextReview) continue;
    if (new Date(entry.nextReview) <= now) count++;
  }
  return count;
}

export async function getNewWordCount(level) {
  const data = await getSRData(level);
  return Object.keys(data.wordStates).length;
}

export async function getSRStats(level) {
  const data = await getSRData(level);
  const stats = { mastered: 0, learning: 0, known: 0, hard: 0, total: 0 };
  for (const entry of Object.values(data.wordStates)) {
    stats.total++;
    if (entry.state === "mastered") stats.mastered++;
    else if (entry.state === "learning") stats.learning++;
    else if (entry.state === "known") stats.known++;
    else if (entry.state === "hard") stats.hard++;
  }
  return stats;
}

export async function getCatSRCounts(level, catKey) {
  const data = await getSRData(level);
  const counts = { mastered: 0, learning: 0, known: 0, hard: 0 };
  for (const entry of Object.values(data.wordStates)) {
    if (entry.catKey === catKey) {
      if (entry.state === "mastered") counts.mastered++;
      else if (entry.state === "learning") counts.learning++;
      else if (entry.state === "known") counts.known++;
      else if (entry.state === "hard") counts.hard++;
    }
  }
  return counts;
}

export async function getWordState(level, catKey, wordId) {
  const data = await getSRData(level);
  return data.wordStates[makeKey(catKey, wordId)] || null;
}

export async function getWordsByCatKey(level, catKey) {
  const data = await getSRData(level);
  const result = [];
  for (const [key, entry] of Object.entries(data.wordStates)) {
    if (entry.catKey === catKey) {
      result.push({ wordKey: key, wordId: entry.wordId, ...entry });
    }
  }
  return result;
}

export async function isPendingOverLimit(level, limit = 50) {
  const count = await getTotalPendingCount(level);
  return count >= limit;
}

export async function migrateOldData(level) {
  const migrated = await AsyncStorage.getItem(`@sr_migrated_${level}`);
  if (migrated) return false;

  const data = await getSRData(level);
  const config = getLevelConfig(level);
  let importedCount = 0;

  for (const cat of config.categories) {
    const learnedRaw = await AsyncStorage.getItem(`@${level}_learned_${cat.key}`);
    const memorizedRaw = await AsyncStorage.getItem(`@${level}_memorized_${cat.key}`);

    if (learnedRaw) {
      const learned = JSON.parse(learnedRaw);
      for (const wordIdStr of Object.keys(learned)) {
        const wid = parseInt(wordIdStr, 10);
        const key = makeKey(cat.key, wid);
          if (!data.wordStates[key]) {
            data.wordStates[key] = {
              catKey: cat.key,
              wordId: wid,
              state: "learning",
              stage: 0,
              lastReview: todayStr(),
              nextReview: addDays(todayStr(), LEARNING_STAGES[0]),
              correctCount: 0,
              incorrectCount: 0,
            };
            importedCount++;
          }
        }
      }

      if (memorizedRaw) {
        const memorized = JSON.parse(memorizedRaw);
        for (const wordIdStr of Object.keys(memorized)) {
          const wid = parseInt(wordIdStr, 10);
          const key = makeKey(cat.key, wid);
          if (!data.wordStates[key]) {
            data.wordStates[key] = {
              catKey: cat.key,
              wordId: wid,
              state: "known",
              stage: 0,
              lastReview: todayStr(),
              nextReview: addDays(todayStr(), KNOWN_STAGES[0]),
              correctCount: 0,
              incorrectCount: 0,
            };
            importedCount++;
          }
      }
    }
  }

  if (importedCount > 0) {
    await saveSRData(level, data);
  }

  await AsyncStorage.setItem(`@sr_migrated_${level}`, "1");
  return true;
}

export async function getDueCount(level) {
  const data = await getSRData(level);
  const now = new Date();
  let count = 0;
  for (const entry of Object.values(data.wordStates)) {
    if (entry.state === "mastered") continue;
    if (!entry.nextReview) continue;
    if (new Date(entry.nextReview) <= now) count++;
  }
  return count;
}

export async function getTodayReviewCount(level) {
  const data = await getSRData(level);
  const today = todayStr();
  let count = 0;
  for (const entry of Object.values(data.wordStates)) {
    if (entry.lastReview === today) count++;
  }
  return count;
}

export async function getWordDetailedStats(level, wordKeys) {
  const data = await getSRData(level);
  return wordKeys.map((key) => {
    const entry = data.wordStates[key] || {};
    return {
      wordKey: key,
      correctCount: entry.correctCount || 0,
      incorrectCount: entry.incorrectCount || 0,
      state: entry.state || "unknown",
    };
  });
}

export async function getQuizWords(level, count = 10) {
  const data = await getSRData(level);

  const sorted = Object.entries(data.wordStates)
    .filter(([_, e]) => e.state === "learning" || e.state === "known" || e.state === "hard")
    .sort((a, b) => new Date(a[1].lastReview || 0) - new Date(b[1].lastReview || 0));

  return sorted.slice(0, count).map(([key, entry]) => ({
    wordKey: key,
    catKey: entry.catKey,
    wordId: entry.wordId,
    word: entry.word,
    translation: entry.translation,
    state: entry.state,
    stage: entry.stage,
    lastReview: entry.lastReview,
    nextReview: entry.nextReview,
  }));
}
