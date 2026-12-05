import type { Language } from '@/i18n/strings';
import type { PrayerKey } from '@/lib/prayer-times';

export type Adhan = {
  id: string;
  /** What the player opens: the name of a bundled recording, or the address of an imported one. */
  sound: string;
  /** The bundled file, as the notification system names it. Null for imported recordings. */
  file: string | null;
  channelId: string;
  title: Record<Language, string>;
  /** Where it is from, shown under the name when known. */
  note: Record<Language, string> | null;
  /** Says "prayer is better than sleep", so it is offered for Fajr only. */
  fajr: boolean;
};

/** A recording the person added from their own phone. */
export type CustomAdhan = { id: string; name: string; uri: string };

export const DEFAULT_ADHAN = 'haram';
export const DEFAULT_FAJR_ADHAN = 'fajr-alafasy';
/** Fajr uses the same recording as the other prayers. */
export const SAME_AS_OTHERS = 'same';

/** Channels of recordings that earlier versions shipped. They are removed from the phone. */
export const RETIRED_CHANNELS = ['prayers-adhan', 'adhan-makkah', 'adhan-madinah', 'adhan-fajr', 'adhan-andrewler', 'adhan-short'];

type Text = [en: string, ar: string];

function bundled(id: string, sound: string, [en, ar]: Text, note: Text | null, fajr = false): Adhan {
  return {
    id,
    sound,
    file: `${sound}.mp3`,
    channelId: `adhan-${id}`,
    title: { en, ar },
    note: note && { en: note[0], ar: note[1] },
    fajr,
  };
}

const MAKKAH: Text = ['Grand Mosque, Makkah', 'المسجد الحرام، مكة المكرمة'];
const SAUDI: Text = ['Saudi Arabia', 'السعودية'];

/** Recordings shipped with the app. Their files are listed in app.json, assets/sounds and the README. */
export const BUNDLED_ADHANS: Adhan[] = [
  bundled(DEFAULT_ADHAN, 'adhan_haram', ['Mohammed Ramadan Saad', 'محمد رمضان سعد'], MAKKAH),
  bundled('dosari', 'adhan_dosari', ['Yasser Al-Dosari', 'ياسر الدوسري'], SAUDI),
  bundled('qatami', 'adhan_qatami', ['Nasser Al-Qatami', 'ناصر القطامي'], SAUDI),
  bundled('daghriri', 'adhan_daghriri', ['Hamad Al-Daghriri', 'حمد الدغريري'], null),
  bundled('yamani', 'adhan_yamani', ['Wadi Hammadi Al-Yamani', 'وديع حمادي اليمني'], null),
  bundled('dhahabi', 'adhan_dhahabi', ['Abdullah Al-Dhahabi', 'عبد الله الذهبي'], ['Egypt', 'مصر']),
  bundled('aqsa', 'adhan_aqsa', ['Naji Qazzaz', 'ناجي قزاز'], ['Al-Aqsa Mosque', 'المسجد الأقصى']),
  bundled(DEFAULT_FAJR_ADHAN, 'adhan_fajr_alafasy', ['Mishary Alafasy (Fajr)', 'مشاري العفاسي (الفجر)'], ['Kuwait', 'الكويت'], true),
  bundled('fajr-haram', 'adhan_fajr_haram', ['Grand Mosque, Makkah (Fajr)', 'الحرم المكي (الفجر)'], null, true),
];

export function customAdhan({ id, name, uri }: CustomAdhan): Adhan {
  return { id, sound: uri, file: null, channelId: `adhan-${id}`, title: { en: name, ar: name }, note: null, fajr: false };
}

/** The recordings offered for Fajr, or for the other prayers. Added recordings suit either. */
export function adhanOptions(fajr: boolean, custom: CustomAdhan[] = []): Adhan[] {
  return [...BUNDLED_ADHANS.filter((adhan) => adhan.fajr === fajr), ...custom.map(customAdhan)];
}

/** Falls back to the default when the chosen recording no longer exists. */
export function findAdhan(id: string, custom: CustomAdhan[] = []): Adhan {
  const own = custom.find((entry) => entry.id === id);
  if (own) return customAdhan(own);
  return BUNDLED_ADHANS.find((adhan) => adhan.id === id) ?? BUNDLED_ADHANS[0];
}

export function adhanIdFor(key: PrayerKey, choice: { adhanId: string; fajrAdhanId: string }): string {
  return key === 'fajr' && choice.fajrAdhanId !== SAME_AS_OTHERS ? choice.fajrAdhanId : choice.adhanId;
}
