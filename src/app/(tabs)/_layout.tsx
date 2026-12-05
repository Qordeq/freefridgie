import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { useSettingsStore } from '@/features/settings';
import { AppTabBar } from '@/features/tab-bar';

export default function TabsLayout() {
  const onboarded = useSettingsStore((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="recipes" />
      <Tabs.Screen name="alerts" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
