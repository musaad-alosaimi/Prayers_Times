import { requireOptionalNativeModule } from 'expo';

type AdhanModule = {
  /** Plays a bundled or imported recording on the media volume. False when it cannot be played. */
  play(sound: string): boolean;
  stop(): void;
  isPlaying(): boolean;
  /** Whether recordings can be added from the phone (Android 10 and later). */
  canImport(): boolean;
  /** Copies a recording into the phone's notification sounds. Null when it cannot be saved or played. */
  importSound(source: string, fileName: string, mimeType: string): Promise<string | null>;
  deleteSound(uri: string): boolean;
  /** Creates the notification channel that plays an imported recording. */
  createChannel(channelId: string, name: string, soundUri: string): boolean;
};

/** Null on iOS, on the web and in Expo Go. */
export default requireOptionalNativeModule<AdhanModule>('Adhan');
