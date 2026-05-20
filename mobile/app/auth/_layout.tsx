/**
 * app/auth/_layout.tsx — Auth stack wrapper
 */
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_bottom' }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="photographer" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
