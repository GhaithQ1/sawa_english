import * as A1 from './A1';
import * as A2 from './A2';
import * as A3 from './A3';
import * as A4 from './A4';

const DATA_MAP = { A1, A2, A3, A4 };

const LEVEL_CONFIG = {
  A1: {
    name: 'A1',
    title: 'مبتدئ',
    disabled: false,
    icon: 'leaf-outline',
    accent: '#4CAF50',
    categories: [
      { key: 'food_and_drinks', ar: 'طعام وشراب', en: 'Food & Drinks', icon: 'fast-food-outline' },

      { key: 'shopping_and_money', ar: 'تسوق ومال', en: 'Shopping & Money', icon: 'cart-outline' },
      { key: 'transport_and_travel', ar: 'مواصلات وسفر', en: 'Transport & Travel', icon: 'airplane-outline' },
      { key: 'places_and_locations', ar: 'أماكن ومواقع', en: 'Places & Locations', icon: 'location-outline' },
      { key: 'prepositions_and_directions', ar: 'حروف جر واتجاهات', en: 'Prepositions & Directions', icon: 'compass-outline' },
      { key: 'nature_and_weather', ar: 'طبيعة وطقس', en: 'Nature & Weather', icon: 'cloudy-outline' },
      { key: 'time_and_frequency', ar: 'وقت وتكرار', en: 'Time & Frequency', icon: 'time-outline' },
      { key: 'clothes_and_appearance', ar: 'ملابس ومظهر', en: 'Clothes & Appearance', icon: 'shirt-outline' },
      { key: 'body_and_health', ar: 'جسم وصحة', en: 'Body & Health', icon: 'fitness-outline' },
      { key: 'daily_routine', ar: 'روتين يومي', en: 'Daily Routine', icon: 'sunny-outline' },
      { key: 'home_and_furniture', ar: 'منزل وأثاث', en: 'Home & Furniture', icon: 'home-outline' },
      { key: 'language_and_education', ar: 'لغة وتعليم', en: 'Language & Education', icon: 'book-outline' },
      { key: 'common_words_and_expressions', ar: 'كلمات وعبارات شائعة', en: 'Common Words & Expressions', icon: 'chatbubbles-outline' },
    ],
  },
  A2: {
    name: 'A2',
    title: 'ما قبل المتوسط',
    disabled: false,
    icon: 'rocket-outline',
    accent: '#f3c000',
    categories: [
      { key: 'food_and_drink', ar: 'طعام وشراب متقدم', en: 'Food & Drink Advanced', icon: 'cafe-outline' },
      { key: 'taste_and_cooking', ar: 'طعم وطبخ', en: 'Taste & Cooking', icon: 'flask-outline' },
      { key: 'shopping', ar: 'تسوق', en: 'Shopping', icon: 'bag-outline' },
      { key: 'transport_and_travel', ar: 'مواصلات وسفر', en: 'Transport & Travel', icon: 'train-outline' },
      { key: 'directions_and_locations', ar: 'اتجاهات ومواقع', en: 'Directions & Locations', icon: 'map-outline' },
      { key: 'weather_and_climate', ar: 'طقس ومناخ', en: 'Weather & Climate', icon: 'partly-sunny-outline' },
      { key: 'nature_and_landscape', ar: 'طبيعة ومناظر', en: 'Nature & Landscape', icon: 'mountain-outline' },
      { key: 'clothing_and_fashion', ar: 'ملابس وأزياء', en: 'Clothing & Fashion', icon: 'sparkles-outline' },
      { key: 'body_and_health', ar: 'جسم وصحة', en: 'Body & Health', icon: 'pulse-outline' },
      { key: 'time_and_schedule', ar: 'وقت وجدول', en: 'Time & Schedule', icon: 'calendar-outline' },
      { key: 'people_and_relationships', ar: 'أشخاص وعلاقات', en: 'People & Relationships', icon: 'people-outline' },
      { key: 'home_and_household', ar: 'منزل وأعمال منزلية', en: 'Home & Household', icon: 'hammer-outline' },
      { key: 'daily_activities', ar: 'أنشطة يومية', en: 'Daily Activities', icon: 'walk-outline' },
      { key: 'education', ar: 'تعليم', en: 'Education', icon: 'school-outline' },
      { key: 'work_and_profession', ar: 'عمل ومهنة', en: 'Work & Profession', icon: 'briefcase-outline' },
      { key: 'technology', ar: 'تكنولوجيا', en: 'Technology', icon: 'hardware-chip-outline' },
      { key: 'hobbies_and_leisure', ar: 'هوايات وترفيه', en: 'Hobbies & Leisure', icon: 'game-controller-outline' },
    ],
  },
  A3: {
    name: 'A3',
    title: 'متوسط',
    disabled: true,
    icon: 'trophy-outline',
    accent: '#FF9800',
    categories: [
      { key: 'emotions_and_feelings', ar: 'مشاعر وعواطف', en: 'Emotions & Feelings', icon: 'happy-outline' },
      { key: 'health_and_fitness', ar: 'صحة ولياقة', en: 'Health & Fitness', icon: 'fitness-outline' },
      { key: 'travel_and_accommodation', ar: 'سفر وإقامة', en: 'Travel & Accommodation', icon: 'bed-outline' },
      { key: 'media_and_news', ar: 'إعلام وأخبار', en: 'Media & News', icon: 'newspaper-outline' },
      { key: 'culture_and_traditions', ar: 'ثقافة وتقاليد', en: 'Culture & Traditions', icon: 'globe-outline' },
      { key: 'environment_and_nature', ar: 'بيئة وطبيعة', en: 'Environment & Nature', icon: 'leaf-outline' },
      { key: 'technology_and_digital', ar: 'تكنولوجيا ورقمنة', en: 'Technology & Digital', icon: 'laptop-outline' },
      { key: 'entertainment_and_movies', ar: 'ترفيه وأفلام', en: 'Entertainment & Movies', icon: 'film-outline' },
      { key: 'sports_and_games', ar: 'رياضة وألعاب', en: 'Sports & Games', icon: 'football-outline' },
      { key: 'communication_and_phone', ar: 'تواصل وهاتف', en: 'Communication & Phone', icon: 'call-outline' },
      { key: 'celebrations_and_events', ar: 'مناسبات وأحداث', en: 'Celebrations & Events', icon: 'gift-outline' },
      { key: 'personality_and_character', ar: 'شخصية وصفات', en: 'Personality & Character', icon: 'person-outline' },
      { key: 'dreams_and_goals', ar: 'أحلام وأهداف', en: 'Dreams & Goals', icon: 'star-outline' },
      { key: 'money_and_economy', ar: 'مال واقتصاد', en: 'Money & Economy', icon: 'cash-outline' },
      { key: 'accidents_and_emergencies', ar: 'حوادث وطوارئ', en: 'Accidents & Emergencies', icon: 'warning-outline' },
    ],
  },
  A4: {
    name: 'A4',
    title: 'فوق متوسط',
    disabled: true,
    icon: 'diamond-outline',
    accent: '#9C27B0',
    categories: [
      { key: 'society_and_issues', ar: 'مجتمع وقضايا', en: 'Society & Issues', icon: 'people-circle-outline' },
      { key: 'law_and_justice', ar: 'قانون وعدالة', en: 'Law & Justice', icon: 'scale-outline' },
      { key: 'business_and_management', ar: 'أعمال وإدارة', en: 'Business & Management', icon: 'bar-chart-outline' },
      { key: 'science_and_research', ar: 'علوم وبحث', en: 'Science & Research', icon: 'flask-outline' },
      { key: 'arts_and_literature', ar: 'فنون وأدب', en: 'Arts & Literature', icon: 'color-palette-outline' },
      { key: 'politics_and_government', ar: 'سياسة وحكومة', en: 'Politics & Government', icon: 'flag-outline' },
      { key: 'psychology_and_mind', ar: 'نفس وعقل', en: 'Psychology & Mind', icon: 'bulb-outline' },
      { key: 'history_and_civilization', ar: 'تاريخ وحضارة', en: 'History & Civilization', icon: 'library-outline' },
      { key: 'international_relations', ar: 'علاقات دولية', en: 'International Relations', icon: 'earth-outline' },
      { key: 'philosophy_and_beliefs', ar: 'فلسفة ومعتقدات', en: 'Philosophy & Beliefs', icon: 'chatbubbles-outline' },
      { key: 'marketing_and_advertising', ar: 'تسويق وإعلانات', en: 'Marketing & Advertising', icon: 'megaphone-outline' },
      { key: 'architecture_and_design', ar: 'هندسة وتصميم', en: 'Architecture & Design', icon: 'grid-outline' },
      { key: 'innovation_and_future', ar: 'ابتكار ومستقبل', en: 'Innovation & Future', icon: 'rocket-outline' },
      { key: 'education_and_career', ar: 'تعليم ومهنة', en: 'Education & Career', icon: 'school-outline' },
      { key: 'ethics_and_morals', ar: 'أخلاق وقيم', en: 'Ethics & Morals', icon: 'shield-checkmark-outline' },
    ],
  },
};

export function getLevelConfig(level) {
  return LEVEL_CONFIG[level] || LEVEL_CONFIG.A1;
}

export function getCategoryData(level, key) {
  const levelData = DATA_MAP[level];
  if (!levelData) return [];
  return levelData[key] || [];
}

export function getTotalWordCount(level) {
  const config = getLevelConfig(level);
  return config.categories.reduce((sum, cat) => sum + (getCategoryData(level, cat.key)?.length || 0), 0);
}
