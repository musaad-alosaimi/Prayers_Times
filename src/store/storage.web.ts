import { createJSONStorage } from 'zustand/middleware';

/** The web preview keeps settings in the browser, so it needs no SQLite WebAssembly setup. */
export const deviceStorage = createJSONStorage(() => localStorage);
