import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { helpLinesFor, spaceNumber } from '@/lib/crisis';
import { useRepositories } from '@/lib/repositories';
import { Button, Card, space, Text } from '@/ui';

import { crisisStrings as t } from './strings';

type Contact = { name: string; phone: string };

function dial(number: string) {
  Linking.openURL(`tel:${number.replace(/\s+/g, '')}`).catch(() => {});
}

/**
 * Shown calmly and prominently when a note mentions self-harm. Never blocks saving.
 * Reads the country and emergency contact from the local database only.
 */
export function CrisisNotice() {
  const { profile, emergencyContacts } = useRepositories();
  const [country, setCountry] = useState<string | null>(null);
  const [contact, setContact] = useState<Contact | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await profile.get();
        const c = (await emergencyContacts.list())[0];
        if (cancelled) return;
        setCountry(p.countryCode);
        setContact(c ? { name: c.name, phone: c.phone } : null);
      } catch {
        // The notice still shows with the fallback emergency number.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, emergencyContacts]);

  const lines = helpLinesFor(country);
  return (
    <Card accessibilityRole="alert" style={styles.card} testID="crisis-notice">
      <Text accessibilityRole="header" size="large" bold>
        {t.heading}
      </Text>
      <Text>{t.body}</Text>
      <Text bold>{t.emergency(lines.emergencyLabel)}</Text>
      <View style={styles.actions}>
        <Button
          title={t.callEmergency(lines.emergencyLabel)}
          onPress={() => dial(lines.emergencyNumber)}
        />
        {contact && (
          <Button
            variant="secondary"
            title={t.callContact(contact.name)}
            onPress={() => dial(contact.phone)}
          />
        )}
        {lines.crisisLine ? (
          <Button
            variant="secondary"
            title={`${t.callLine(lines.crisisLine.name)} (${spaceNumber(lines.crisisLine.number)})`}
            onPress={() => dial(lines.crisisLine!.number)}
          />
        ) : (
          <Text tone="muted">{t.otherCountries}</Text>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  actions: { gap: space.sm },
});
