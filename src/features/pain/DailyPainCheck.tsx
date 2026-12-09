import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PainEpisode } from '@/db/models';
import { useNow, useRepositories, useToday } from '@/lib/repositories';
import { Button, Card, PainStrength, space, Text } from '@/ui';

import { episodeDays, dueForCheck } from './episodes';
import { skippedToday, skipForToday } from './episodeStore';
import { painStrings } from './strings';

const t = painStrings;
const START_STRENGTH = 4;

/**
 * Once a day, asks about each pain that is still open: still there (and how strong) or gone.
 * Everything is optional. Skipping records nothing and is never counted.
 */
export function DailyPainCheck({ refreshToken = 0 }: { refreshToken?: number }) {
  const repos = useRepositories();
  const now = useNow();
  const today = useToday();
  const [due, setDue] = useState<PainEpisode[]>([]);
  const [strength, setStrength] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const [open, entries, skipped] = await Promise.all([
      repos.painEpisodes.listOpen(),
      repos.painEntries.listByDay(today),
      skippedToday(repos, today),
    ]);
    setDue(dueForCheck(open, entries, skipped, today));
  }, [repos, today]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [open, entries, skipped] = await Promise.all([
        repos.painEpisodes.listOpen(),
        repos.painEntries.listByDay(today),
        skippedToday(repos, today),
      ]);
      if (!cancelled) setDue(dueForCheck(open, entries, skipped, today));
    })().catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [repos, today, refreshToken]);

  async function act(ep: PainEpisode, what: 'still' | 'gone' | 'skip') {
    const place = painStrings.regions[ep.region];
    setError(false);
    try {
      if (what === 'still') {
        await repos.painEntries.create({
          occurredAt: now(),
          strength: strength[ep.id] ?? START_STRENGTH,
          regions: [{ region: ep.region, strength: null }],
        });
        setMessage(t.daily.saved(place));
      } else if (what === 'gone') {
        const ended = await repos.painEpisodes.end(ep.id, today);
        setMessage(t.daily.ended(place, episodeDays(ended, today)));
      } else {
        await skipForToday(repos, today, ep.id);
        setMessage(null);
      }
      await load();
    } catch {
      setError(true);
    }
  }

  if (due.length === 0 && !message) return null;

  return (
    <View style={styles.wrap}>
      {due.map((ep) => {
        const place = painStrings.regions[ep.region];
        const value = strength[ep.id] ?? START_STRENGTH;
        return (
          <Card key={ep.id}>
            <Text accessibilityRole="header" bold>
              {t.daily.heading}
            </Text>
            <Text bold>{t.daily.item(place, episodeDays(ep, today))}</Text>
            <Text tone="muted">{t.daily.intro}</Text>
            <Text>{t.daily.howStrong}</Text>
            <PainStrength
              value={value}
              onChange={(v) => setStrength((s) => ({ ...s, [ep.id]: v }))}
            />
            <Button
              title={t.daily.still}
              accessibilityLabel={t.daily.stillLabel(place)}
              onPress={() => void act(ep, 'still')}
            />
            <Button
              title={t.daily.gone}
              variant="secondary"
              accessibilityLabel={t.daily.goneLabel(place)}
              onPress={() => void act(ep, 'gone')}
            />
            <Button
              title={t.daily.skip}
              variant="quiet"
              accessibilityLabel={t.daily.skipLabel(place)}
              onPress={() => void act(ep, 'skip')}
            />
          </Card>
        );
      })}
      {error && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {t.daily.error}
        </Text>
      )}
      {message && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" bold tone="teal">
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: space.md } });
