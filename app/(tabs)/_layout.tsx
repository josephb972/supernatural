import { Tabs, useRouter } from 'expo-router';

import { View } from 'react-native';

import { colors, TabBar, type IconName, type TabItem } from '@/ui';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'today', label: 'Today', icon: 'sun' },
  { name: 'plan', label: 'Plan', icon: 'calendar' },
  { name: 'patterns', label: 'Patterns', icon: 'chart' },
  { name: 'passport', label: 'Passport', icon: 'passport' },
];

export default function TabsLayout() {
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => {
        const focused = props.state.routes[props.state.index]?.name;
        const items = TABS.map((t): TabItem => ({
          key: t.name,
          label: t.label,
          icon: t.icon,
          active: focused === t.name,
          onPress: () => {
            const route = props.state.routes.find((r) => r.name === t.name);
            if (route) props.navigateToTab(route.key);
          },
        })) as unknown as [TabItem, TabItem, TabItem, TabItem];
        return (
          <View style={{ backgroundColor: colors.surface, paddingBottom: props.insets.bottom }}>
            <TabBar items={items} onLog={() => router.push('/log')} />
          </View>
        );
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}
