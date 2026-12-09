import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { NavigationBar, useTheme, type IconName } from '@/ui';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'today', label: 'Today', icon: 'sun' },
  { name: 'plan', label: 'Plan', icon: 'calendar' },
  { name: 'patterns', label: 'Patterns', icon: 'chart' },
  { name: 'passport', label: 'Passport', icon: 'passport' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => {
        const focused = props.state.routes[props.state.index]?.name;
        return (
          <View style={{ backgroundColor: colors.surfaceLow, paddingBottom: props.insets.bottom }}>
            <NavigationBar
              items={TABS.map((t) => ({
                key: t.name,
                label: t.label,
                icon: t.icon,
                active: focused === t.name,
                onPress: () => {
                  const route = props.state.routes.find((r) => r.name === t.name);
                  if (route) props.navigateToTab(route.key);
                },
              }))}
            />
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
