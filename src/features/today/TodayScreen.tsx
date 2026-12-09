import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { CheckInScreen } from '@/features/checkin';
import { FlareHome } from '@/features/flare/FlareHome';
import { shouldOfferFlare } from '@/features/flare/rules';
import {
  dismissFlareOffer,
  flareOfferDismissed,
  isFlareActive,
  setFlareActive,
} from '@/features/flare/store';
import { flareStrings as t } from '@/features/flare/strings';
import { useNotifications } from '@/features/reminders/context';
import { syncReminders } from '@/features/reminders/service';
import { addDays } from '@/lib/dates';
import { useNow, useRepositories, useToday } from '@/lib/repositories';
import { Button, Card, colors, MIN_TOUCH, space, Text } from '@/ui';

type Props = {
  onCheckedIn: () => void;
  onOpenReminders: () => void;
  onOpenSettings?: () => void;
  /** Opens the pain log. `simple` is the region-and-strength version used in flare mode. */
  onLogPain: (simple: boolean) => void;
  /** Opens the pain diary. */
  onOpenDiary?: () => void;
};

/**
 * The Today tab. Normally the check-in; in Flare mode just three huge buttons and help.
 * The switch sits at the bottom, where a thumb reaches.
 */
export function TodayScreen({
  onCheckedIn,
  onOpenReminders,
  onOpenSettings,
  onLogPain,
  onOpenDiary,
}: Props) {
  const repos = useRepositories();
  const port = useNotifications();
  const now = useNow();
  const today = useToday();
  const [flare, setFlare] = useState<boolean | null>(null);
  const [offer, setOffer] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [on, dismissed, checkIns, pain] = await Promise.all([
        isFlareActive(repos),
        flareOfferDismissed(repos, today),
        repos.checkIns.range(addDays(today, -2), today),
        repos.painEntries.listBetween(addDays(today, -2), today),
      ]);
      if (cancelled) return;
      setFlare(on);
      setOffer(!on && !dismissed && shouldOfferFlare(today, checkIns, pain));
    })().catch(() => {
      if (!cancelled) setFlare(false);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, today]);

  async function setMode(on: boolean) {
    setFlare(on);
    setOffer(false);
    await setFlareActive(repos, on);
    // Non-essential reminders stop in flare mode and come back when it ends.
    if (port) await syncReminders(repos, port, now()).catch(() => null);
  }

  if (flare === null) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      {flare ? (
        <FlareHome onLogPain={() => onLogPain(true)} onLeave={() => void setMode(false)} />
      ) : (
        <>
          {offer && (
            <Card style={styles.offer}>
              <Text accessibilityRole="header" bold>
                {t.offer.heading}
              </Text>
              <Text>{t.offer.body}</Text>
              <Button title={t.offer.yes} onPress={() => void setMode(true)} />
              <Button
                title={t.offer.no}
                variant="quiet"
                onPress={() => {
                  setOffer(false);
                  void dismissFlareOffer(repos, today);
                }}
              />
            </Card>
          )}
          <CheckInScreen onDone={onCheckedIn} />
        </>
      )}
      <View style={styles.bar}>
        <View style={styles.row}>
          <View style={styles.grow}>
            <Text bold>{t.switchLabel}</Text>
            <Text size="small" tone="muted">
              {t.switchHint}
            </Text>
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel={t.switchLabel}
            accessibilityHint={t.switchHint}
            value={flare}
            onValueChange={(v) => void setMode(v)}
            trackColor={{ false: colors.controlBorder, true: colors.teal }}
            thumbColor={colors.surface}
          />
        </View>
        {!flare && (
          <View style={styles.row}>
            {onOpenDiary && <Button title="Pain diary" variant="quiet" onPress={onOpenDiary} />}
            <Button title="Reminders" variant="quiet" onPress={onOpenReminders} />
            {onOpenSettings && (
              <Button title="Settings and privacy" variant="quiet" onPress={onOpenSettings} />
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  offer: { margin: space.lg },
  bar: {
    padding: space.lg,
    gap: space.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: space.md },
  grow: { flex: 1 },
});
