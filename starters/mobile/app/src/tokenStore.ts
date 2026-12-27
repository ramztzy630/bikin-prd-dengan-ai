import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'sesi';
const web = Platform.OS === 'web';

/** Phones keep the session in the encrypted store. Browsers have no such store. */
export const tokenStore = {
  read: async () => (web ? localStorage.getItem(KEY) : SecureStore.getItemAsync(KEY)),
  save: async (token: string) =>
    web ? localStorage.setItem(KEY, token) : SecureStore.setItemAsync(KEY, token),
  clear: async () => (web ? localStorage.removeItem(KEY) : SecureStore.deleteItemAsync(KEY)),
};
