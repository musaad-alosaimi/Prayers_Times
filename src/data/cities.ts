export type City = {
  en: string;
  ar: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  timeZone: string;
};

type Row = [string, string, string, number, number, string];

const RIYADH = 'Asia/Riyadh';

const ROWS: Row[] = [
  // Saudi Arabia
  ['Makkah', 'مكة المكرمة', 'SA', 21.4225, 39.8262, RIYADH],
  ['Madinah', 'المدينة المنورة', 'SA', 24.4672, 39.6111, RIYADH],
  ['Riyadh', 'الرياض', 'SA', 24.7136, 46.6753, RIYADH],
  ['Jeddah', 'جدة', 'SA', 21.5433, 39.1728, RIYADH],
  ['Taif', 'الطائف', 'SA', 21.2703, 40.4158, RIYADH],
  ['Dammam', 'الدمام', 'SA', 26.4207, 50.0888, RIYADH],
  ['Khobar', 'الخبر', 'SA', 26.2794, 50.2083, RIYADH],
  ['Dhahran', 'الظهران', 'SA', 26.2361, 50.0393, RIYADH],
  ['Al Ahsa', 'الأحساء', 'SA', 25.3787, 49.5883, RIYADH],
  ['Qatif', 'القطيف', 'SA', 26.5652, 50.0089, RIYADH],
  ['Ras Tanura', 'رأس تنورة', 'SA', 26.7074, 50.0674, RIYADH],
  ['Safwa', 'صفوى', 'SA', 26.6485, 49.9467, RIYADH],
  ['Jubail', 'الجبيل', 'SA', 27.0046, 49.646, RIYADH],
  ['Hafar Al-Batin', 'حفر الباطن', 'SA', 28.4328, 45.9708, RIYADH],
  ['Buraydah', 'بريدة', 'SA', 26.3592, 43.9818, RIYADH],
  ['Unaizah', 'عنيزة', 'SA', 26.0912, 43.9937, RIYADH],
  ['Al Kharj', 'الخرج', 'SA', 24.1554, 47.3346, RIYADH],
  ['Al Majmaah', 'المجمعة', 'SA', 25.9039, 45.3456, RIYADH],
  ['Dawadmi', 'الدوادمي', 'SA', 24.5075, 44.3924, RIYADH],
  ['Hail', 'حائل', 'SA', 27.5114, 41.7208, RIYADH],
  ['Tabuk', 'تبوك', 'SA', 28.3835, 36.5662, RIYADH],
  ['Yanbu', 'ينبع', 'SA', 24.0895, 38.0618, RIYADH],
  ['Sakaka', 'سكاكا', 'SA', 29.9697, 40.2064, RIYADH],
  ['Arar', 'عرعر', 'SA', 30.9753, 41.0381, RIYADH],
  ['Abha', 'أبها', 'SA', 18.2164, 42.5053, RIYADH],
  ['Khamis Mushait', 'خميس مشيط', 'SA', 18.3093, 42.7288, RIYADH],
  ['Bisha', 'بيشة', 'SA', 19.9914, 42.6052, RIYADH],
  ['Al Bahah', 'الباحة', 'SA', 20.0129, 41.4677, RIYADH],
  ['Jazan', 'جازان', 'SA', 16.8892, 42.5611, RIYADH],
  ['Najran', 'نجران', 'SA', 17.5656, 44.2289, RIYADH],
  // Gulf
  ['Dubai', 'دبي', 'AE', 25.2048, 55.2708, 'Asia/Dubai'],
  ['Abu Dhabi', 'أبوظبي', 'AE', 24.4539, 54.3773, 'Asia/Dubai'],
  ['Sharjah', 'الشارقة', 'AE', 25.3463, 55.4209, 'Asia/Dubai'],
  ['Doha', 'الدوحة', 'QA', 25.2854, 51.531, 'Asia/Qatar'],
  ['Kuwait City', 'مدينة الكويت', 'KW', 29.3759, 47.9774, 'Asia/Kuwait'],
  ['Manama', 'المنامة', 'BH', 26.2285, 50.586, 'Asia/Bahrain'],
  ['Muscat', 'مسقط', 'OM', 23.588, 58.3829, 'Asia/Muscat'],
  ['Salalah', 'صلالة', 'OM', 17.0151, 54.0924, 'Asia/Muscat'],
  // Arab world
  ['Sanaa', 'صنعاء', 'YE', 15.3694, 44.191, 'Asia/Aden'],
  ['Aden', 'عدن', 'YE', 12.7855, 45.0187, 'Asia/Aden'],
  ['Baghdad', 'بغداد', 'IQ', 33.3152, 44.3661, 'Asia/Baghdad'],
  ['Basra', 'البصرة', 'IQ', 30.5081, 47.7835, 'Asia/Baghdad'],
  ['Amman', 'عمّان', 'JO', 31.9539, 35.9106, 'Asia/Amman'],
  ['Jerusalem', 'القدس', 'PS', 31.7683, 35.2137, 'Asia/Hebron'],
  ['Gaza', 'غزة', 'PS', 31.5017, 34.4668, 'Asia/Gaza'],
  ['Beirut', 'بيروت', 'LB', 33.8938, 35.5018, 'Asia/Beirut'],
  ['Damascus', 'دمشق', 'SY', 33.5138, 36.2765, 'Asia/Damascus'],
  ['Aleppo', 'حلب', 'SY', 36.2021, 37.1343, 'Asia/Damascus'],
  ['Cairo', 'القاهرة', 'EG', 30.0444, 31.2357, 'Africa/Cairo'],
  ['Alexandria', 'الإسكندرية', 'EG', 31.2001, 29.9187, 'Africa/Cairo'],
  ['Khartoum', 'الخرطوم', 'SD', 15.5007, 32.5599, 'Africa/Khartoum'],
  ['Tripoli', 'طرابلس', 'LY', 32.8872, 13.1913, 'Africa/Tripoli'],
  ['Tunis', 'تونس', 'TN', 36.8065, 10.1815, 'Africa/Tunis'],
  ['Algiers', 'الجزائر', 'DZ', 36.7538, 3.0588, 'Africa/Algiers'],
  ['Rabat', 'الرباط', 'MA', 34.0209, -6.8416, 'Africa/Casablanca'],
  ['Casablanca', 'الدار البيضاء', 'MA', 33.5731, -7.5898, 'Africa/Casablanca'],
  ['Nouakchott', 'نواكشوط', 'MR', 18.0735, -15.9582, 'Africa/Nouakchott'],
  ['Mogadishu', 'مقديشو', 'SO', 2.0469, 45.3182, 'Africa/Mogadishu'],
  ['Djibouti', 'جيبوتي', 'DJ', 11.5721, 43.1456, 'Africa/Djibouti'],
  // Turkey, Iran and Asia
  ['Istanbul', 'إسطنبول', 'TR', 41.0082, 28.9784, 'Europe/Istanbul'],
  ['Ankara', 'أنقرة', 'TR', 39.9334, 32.8597, 'Europe/Istanbul'],
  ['Tehran', 'طهران', 'IR', 35.6892, 51.389, 'Asia/Tehran'],
  ['Kabul', 'كابول', 'AF', 34.5553, 69.2075, 'Asia/Kabul'],
  ['Karachi', 'كراتشي', 'PK', 24.8607, 67.0011, 'Asia/Karachi'],
  ['Lahore', 'لاهور', 'PK', 31.5204, 74.3587, 'Asia/Karachi'],
  ['Islamabad', 'إسلام آباد', 'PK', 33.6844, 73.0479, 'Asia/Karachi'],
  ['Delhi', 'دلهي', 'IN', 28.6139, 77.209, 'Asia/Kolkata'],
  ['Mumbai', 'مومباي', 'IN', 19.076, 72.8777, 'Asia/Kolkata'],
  ['Dhaka', 'دكا', 'BD', 23.8103, 90.4125, 'Asia/Dhaka'],
  ['Colombo', 'كولومبو', 'LK', 6.9271, 79.8612, 'Asia/Colombo'],
  ['Kuala Lumpur', 'كوالالمبور', 'MY', 3.139, 101.6869, 'Asia/Kuala_Lumpur'],
  ['Singapore', 'سنغافورة', 'SG', 1.3521, 103.8198, 'Asia/Singapore'],
  ['Jakarta', 'جاكرتا', 'ID', -6.2088, 106.8456, 'Asia/Jakarta'],
  ['Manila', 'مانيلا', 'PH', 14.5995, 120.9842, 'Asia/Manila'],
  ['Bangkok', 'بانكوك', 'TH', 13.7563, 100.5018, 'Asia/Bangkok'],
  ['Beijing', 'بكين', 'CN', 39.9042, 116.4074, 'Asia/Shanghai'],
  ['Tokyo', 'طوكيو', 'JP', 35.6762, 139.6503, 'Asia/Tokyo'],
  ['Seoul', 'سيول', 'KR', 37.5665, 126.978, 'Asia/Seoul'],
  ['Tashkent', 'طشقند', 'UZ', 41.2995, 69.2401, 'Asia/Tashkent'],
  // Europe
  ['London', 'لندن', 'GB', 51.5074, -0.1278, 'Europe/London'],
  ['Manchester', 'مانشستر', 'GB', 53.4808, -2.2426, 'Europe/London'],
  ['Dublin', 'دبلن', 'IE', 53.3498, -6.2603, 'Europe/Dublin'],
  ['Paris', 'باريس', 'FR', 48.8566, 2.3522, 'Europe/Paris'],
  ['Berlin', 'برلين', 'DE', 52.52, 13.405, 'Europe/Berlin'],
  ['Amsterdam', 'أمستردام', 'NL', 52.3676, 4.9041, 'Europe/Amsterdam'],
  ['Brussels', 'بروكسل', 'BE', 50.8503, 4.3517, 'Europe/Brussels'],
  ['Madrid', 'مدريد', 'ES', 40.4168, -3.7038, 'Europe/Madrid'],
  ['Rome', 'روما', 'IT', 41.9028, 12.4964, 'Europe/Rome'],
  ['Vienna', 'فيينا', 'AT', 48.2082, 16.3738, 'Europe/Vienna'],
  ['Geneva', 'جنيف', 'CH', 46.2044, 6.1432, 'Europe/Zurich'],
  ['Stockholm', 'ستوكهولم', 'SE', 59.3293, 18.0686, 'Europe/Stockholm'],
  ['Oslo', 'أوسلو', 'NO', 59.9139, 10.7522, 'Europe/Oslo'],
  ['Moscow', 'موسكو', 'RU', 55.7558, 37.6173, 'Europe/Moscow'],
  ['Sarajevo', 'سراييفو', 'BA', 43.8563, 18.4131, 'Europe/Sarajevo'],
  // Africa
  ['Lagos', 'لاغوس', 'NG', 6.5244, 3.3792, 'Africa/Lagos'],
  ['Kano', 'كانو', 'NG', 12.0022, 8.592, 'Africa/Lagos'],
  ['Dakar', 'داكار', 'SN', 14.7167, -17.4677, 'Africa/Dakar'],
  ['Nairobi', 'نيروبي', 'KE', -1.2921, 36.8219, 'Africa/Nairobi'],
  ['Addis Ababa', 'أديس أبابا', 'ET', 9.032, 38.7469, 'Africa/Addis_Ababa'],
  ['Johannesburg', 'جوهانسبرغ', 'ZA', -26.2041, 28.0473, 'Africa/Johannesburg'],
  // Americas and Oceania
  ['New York', 'نيويورك', 'US', 40.7128, -74.006, 'America/New_York'],
  ['Washington', 'واشنطن', 'US', 38.9072, -77.0369, 'America/New_York'],
  ['Chicago', 'شيكاغو', 'US', 41.8781, -87.6298, 'America/Chicago'],
  ['Houston', 'هيوستن', 'US', 29.7604, -95.3698, 'America/Chicago'],
  ['Los Angeles', 'لوس أنجلوس', 'US', 34.0522, -118.2437, 'America/Los_Angeles'],
  ['Toronto', 'تورنتو', 'CA', 43.6532, -79.3832, 'America/Toronto'],
  ['Montreal', 'مونتريال', 'CA', 45.5017, -73.5673, 'America/Toronto'],
  ['Mexico City', 'مكسيكو سيتي', 'MX', 19.4326, -99.1332, 'America/Mexico_City'],
  ['São Paulo', 'ساو باولو', 'BR', -23.5505, -46.6333, 'America/Sao_Paulo'],
  ['Buenos Aires', 'بوينس آيرس', 'AR', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'],
  ['Sydney', 'سيدني', 'AU', -33.8688, 151.2093, 'Australia/Sydney'],
  ['Melbourne', 'ملبورن', 'AU', -37.8136, 144.9631, 'Australia/Melbourne'],
  ['Auckland', 'أوكلاند', 'NZ', -36.8509, 174.7645, 'Pacific/Auckland'],
];

export const CITIES: City[] = ROWS.map(([en, ar, countryCode, latitude, longitude, timeZone]) => ({
  en,
  ar,
  countryCode,
  latitude,
  longitude,
  timeZone,
}));

/** The closest listed city and its approximate distance in kilometres. */
export function nearestCity(latitude: number, longitude: number): { city: City; km: number } {
  let best = CITIES[0];
  let bestSquared = Infinity;
  const scale = Math.cos((latitude * Math.PI) / 180);
  for (const city of CITIES) {
    const dy = city.latitude - latitude;
    const dx = ((((city.longitude - longitude + 540) % 360) + 360) % 360) - 180;
    const squared = dy * dy + (dx * scale) ** 2;
    if (squared < bestSquared) {
      best = city;
      bestSquared = squared;
    }
  }
  return { city: best, km: Math.sqrt(bestSquared) * 111 };
}

/**
 * Lower case, without Arabic hamza, diacritic and apostrophe variations.
 * scripts/update-places.py folds the saved place names the same way.
 */
export const foldName = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ًͯ-ٟ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/['`’‘ʼʻʿʾ]/g, '')
    .replace(/-/g, ' ')
    .trim();

/** Matches either language and ignores Arabic hamza and diacritic variations. */
export function searchCities(query: string): City[] {
  const needle = foldName(query);
  if (!needle) return CITIES;
  return CITIES.filter((city) => foldName(city.en).includes(needle) || foldName(city.ar).includes(needle));
}
