import { Stack } from 'expo-router';

/** Модальний стек «Розумне додавання»: camera → review / manual. */
export default function AddLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />;
}
