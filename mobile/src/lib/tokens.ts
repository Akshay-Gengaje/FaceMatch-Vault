import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY  = 'fv_access';
const REFRESH_KEY = 'fv_refresh';

export const getAccessToken  = () => SecureStore.getItemAsync(ACCESS_KEY);
export const getRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);

export const setTokens = async (access: string, refresh: string) => {
  await SecureStore.setItemAsync(ACCESS_KEY,  access);
  await SecureStore.setItemAsync(REFRESH_KEY, refresh);
};

export const clearTokens = async () => {
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
};
