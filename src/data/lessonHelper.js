import AsyncStorage from "@react-native-async-storage/async-storage";

export const LESSON_SIZE = 5;

export const getLessons = (words) => {
  const lessons = [];
  for (let i = 0; i < words.length; i += LESSON_SIZE) {
    lessons.push(words.slice(i, i + LESSON_SIZE));
  }
  return lessons;
};

export const getLessonProgress = async (level, catKey) => {
  try {
    const data = await AsyncStorage.getItem(`@${level}_lesson_${catKey}`);
    if (data) return JSON.parse(data);
  } catch {}
  return { completed: [], bestScores: {} };
};

export const saveLessonProgress = async (level, catKey, progress) => {
  await AsyncStorage.setItem(`@${level}_lesson_${catKey}`, JSON.stringify(progress));
};

export const markLessonComplete = async (level, catKey, lessonIndex, score) => {
  const progress = await getLessonProgress(level, catKey);
  if (!progress.completed.includes(lessonIndex)) {
    progress.completed.push(lessonIndex);
  }
  const prev = progress.bestScores[lessonIndex] || 0;
  if (score > prev) {
    progress.bestScores[lessonIndex] = score;
  }
  await saveLessonProgress(level, catKey, progress);
  return progress;
};

export const isLessonUnlocked = (progress, lessonIndex, words) => {
  const totalLessons = Math.ceil(words.length / LESSON_SIZE);
  if (lessonIndex === 0) return true;
  if (lessonIndex >= totalLessons) return false;
  return progress.completed.includes(lessonIndex - 1) || false;
};

export const isLessonComplete = (progress, lessonIndex) => {
  return progress.completed.includes(lessonIndex);
};

export const ARABIC_ORDINALS = [
  "الأول", "الثاني", "الثالث", "الرابع", "الخامس",
  "السادس", "السابع", "الثامن", "التاسع", "العاشر",
  "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر",
  "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر", "العشرون",
];
