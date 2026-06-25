# إحصائيات متقدمة - خطة التنفيذ الكاملة

## ملف 1: app/vocabulary_details.jsx

### 1أ. تعديل دالة updateDailyProgress
استبدال:
const updateDailyProgress = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const savedProgress = await AsyncStorage.getItem('progress_' + today);
      let currentProgress = savedProgress ? JSON.parse(savedProgress) : { learned: 0 };
      currentProgress.learned = (currentProgress.learned || 0) + 1;
      await AsyncStorage.setItem('progress_' + today, JSON.stringify(currentProgress));
    } catch (error) {
      console.error('خطأ في تحديث التقدم:', error);
    }
  };

بـ:
  const updateDailyProgress = async (type = 'learned') => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const savedProgress = await AsyncStorage.getItem('progress_' + today);
      let currentProgress = savedProgress ? JSON.parse(savedProgress) : { learned: 0, memorized: 0 };
      currentProgress[type] = (currentProgress[type] || 0) + 1;
      await AsyncStorage.setItem('progress_' + today, JSON.stringify(currentProgress));
    } catch (error) {
      console.error('خطأ في تحديث التقدم:', error);
    }
  };

### 1ب. تحديث استدعاء markAsLearned
تغيير:
await updateDailyProgress();
إلى:
await updateDailyProgress('learned');

### 1ث. تحديث استدعاء markAsMemorized
إضافة:
await updateDailyProgress('memorized');
بعد:
await AsyncStorage.setItem(getStorageKeys().MEMORIZED, JSON.stringify(updatedMemorized));
وقبل:
await updateDailyProgress();
(تأكد من وجود سطر واحد فقط من updateDailyProgress في markAsMemorized)

## ملف 2: app/home.jsx - التعديلات الكاملة

### 2أ. أضف هذه الدوال بعد دالة loadAllStats وقبل useFocusEffect:

  // تحميل إحصائيات آخر 7 أيام
  const loadDailyProgress = async () => {
    try {
      const days = [];
      const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const key = 'progress_' + date.toISOString().split('T')[0];
        const data = await AsyncStorage.getItem(key);
        const parsed = data ? JSON.parse(data) : { learned: 0, memorized: 0 };
        days.push({
          date: key.replace('progress_', ''),
          dayName: dayNames[date.getDay()],
          learned: parsed.learned || 0,
          memorized: parsed.memorized || 0,
          total: (parsed.learned || 0) + (parsed.memorized || 0),
        });
      }
      return days;
    } catch (error) {
      console.error('خطأ في تحميل التقدم اليومي:', error);
      return [];
    }
  };

  // حساب streak
  const calculateStreak = async () => {
    try {
      let streak = 0;
      const today = new Date();
      for (let i = 0; i < 365; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const key = 'progress_' + date.toISOString().split('T')[0];
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          if ((parsed.learned || 0) > 0 || (parsed.memorized || 0) > 0) {
            streak++;
          } else {
            break;
          }
        } else {
          break;
        }
      }
      return streak;
    } catch (error) {
      console.error('خطأ في حساب الاستمرار:', error);
      return 0;
    }
  };

  // إيجاد أقوى وأضعف تصنيف
  const findBestWorst = (statsData) => {
    let best = { name: '', percent: -1, type: '' };
    let worst = { name: '', percent: 101, type: '' };
    const categoryNames = {
      verb: 'أفعال', adjective: 'صفات', fruit: 'فواكه', vegetable: 'خضروات',
      animal: 'حيوانات', family: 'عائلة', color: 'ألوان', number: 'أرقام',
      day: 'أيام', month: 'أشهر', profession: 'مهن', clothe: 'ملابس',
      transport: 'نقل', place: 'أماكن', household: 'منزلية',
      weather: 'طقس', time: 'وقت', direction: 'اتجاهات',
    };
    for (const [type, s] of Object.entries(statsData)) {
      if (s.learnedPercent > best.percent) {
        best = { name: categoryNames[type] || type, percent: s.learnedPercent, type };
      }
      if (s.learnedPercent < worst.percent && s.total > 0) {
        worst = { name: categoryNames[type] || type, percent: s.learnedPercent, type };
      }
    }
    return { best, worst };
  };

### 2ب. أضف دوال جديدة داخل loadAllStats بعد setStats(statsData):

      const daily = await loadDailyProgress();
      const streak = await calculateStreak();
      const { best, worst } = findBestWorst(statsData);
      setDailyData(daily);
      setStreakCount(streak);
      setBestCategory(best);
      setWorstCategory(worst);

### 2ث. أضف حالات جديدة (مع state المتواجدة):

  const [dailyData, setDailyData] = useState([]);
  const [streakCount, setStreakCount] = useState(0);
  const [bestCategory, setBestCategory] = useState({ name: '', percent: 0 });
  const [worstCategory, setWorstCategory] = useState({ name: '', percent: 0 });

### 2ج. أضف المكونات التالية في JSX بعد headerContainer وقبل cardsContainer:

#### بطاقة الإحصائيات:
      {dailyData.length > 0 && (
        <View style={styles.statsCard}>
          <View style={styles.statsHeader}>
            <Text style={styles.statsTitle}>إحصائيات التقدم</Text>
          </View>

          <View style={styles.streakRow}>
            <Ionicons name="flame" size={28} color="#ff6b35" />
            <Text style={styles.streakText}>{streakCount}</Text>
            <Text style={styles.streakLabel}>يوم استمرار</Text>
          </View>

          <Text style={styles.chartTitle}>آخر 7 أيام</Text>
          <View style={styles.chartContainer}>
            <View style={styles.chartBars}>
              {dailyData.map((day, idx) => {
                const maxVal = Math.max(...dailyData.map(d => d.total), 1);
                const barHeight = (day.total / maxVal) * 100;
                return (
                  <View key={idx} style={styles.chartBarWrapper}>
                    <View style={[styles.chartBar, { height: Math.max(barHeight, 4) + '%' }]} />
                    <Text style={styles.chartDayLabel}>{day.dayName.substring(0, 2)}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {bestCategory.name && worstCategory.name && (
            <View style={styles.bestWorstContainer}>
              <View style={styles.bestWorstRow}>
                <Ionicons name="trophy" size={18} color="#ffd700" />
                <Text style={styles.bestWorstText}>
                  أقوى تصنيف: <Text style={styles.bestWorstValue}>{bestCategory.name} ({Math.round(bestCategory.percent)}%)</Text>
                </Text>
              </View>
              <View style={styles.bestWorstRow}>
                <Ionicons name="trending-down" size={18} color="#ff6b6b" />
                <Text style={styles.bestWorstText}>
                  أضعف تصنيف: <Text style={styles.bestWorstValue}>{worstCategory.name} ({Math.round(worstCategory.percent)}%)</Text>
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

### 2ح. أضف الـ StyleSheet الجديدة داخل styles:

  statsCard: {
    backgroundColor: '#2a3643',
    borderRadius: 16,
    padding: 18,
    marginBottom: 25,
    borderWidth: 1.5,
    borderColor: '#3a4655',
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f3c000',
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
    backgroundColor: 'rgba(255,107,53,0.1)',
    paddingVertical: 10,
    borderRadius: 12,
  },
  streakText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ff6b35',
  },
  streakLabel: {
    fontSize: 14,
    color: '#c0c0c0',
    marginLeft: 4,
  },
  chartTitle: {
    fontSize: 13,
    color: '#c0c0c0',
    textAlign: 'center',
    marginBottom: 15,
  },
  chartContainer: {
    marginBottom: 20,
  },
  chartBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 100,
    gap: 6,
  },
  chartBarWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  chartBar: {
    width: '100%',
    backgroundColor: '#f3c000',
    borderRadius: 4,
    minHeight: 4,
  },
  chartDayLabel: {
    fontSize: 10,
    color: '#8a9bb0',
    marginTop: 6,
  },
  bestWorstContainer: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#3a4655',
  },
  bestWorstRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bestWorstText: {
    fontSize: 13,
    color: '#c0c0c0',
    flex: 1,
  },
  bestWorstValue: {
    color: '#fff',
    fontWeight: 'bold',
  },
