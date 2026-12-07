import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { dial } from '@/features/safety/dial';
import { helpLinesFor, spaceNumber } from '@/lib/crisis';
import { useRepositories } from '@/lib/repositories';
import { Button, Card, space, Text } from '@/ui';

import { flareStrings as t } from './strings';

/** The emergency contact and "When to seek urgent help", with the local emergency number. */
export function UrgentHelpCard() {
  const { profile, emergencyContacts } = useRepositories();
  const [country, setCountry] = useState<string | null>(null);
  const [contact, setContact] = useState<{ name: string; phone: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [p, cs] = await Promise.all([profile.get(), emergencyContacts.list()]);
      if (cancelled) return;
      setCountry(p.countryCode);
      setContact(cs[0] ? { name: cs[0].name, phone: cs[0].phone } : null);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profile, emergencyContacts]);

  const lines = helpLinesFor(country);
  return (
    <View style={styles.wrap}>
      <Card>
        <Text accessibilityRole="header" bold>
          {t.help.contactHeading}
        </Text>
        {contact ? (
          <Button
            title={t.help.contact(contact.name)}
            variant="secondary"
            onPress={() => dial(contact.phone)}
          />
        ) : (
          <Text tone="muted">{t.help.noContact}</Text>
        )}
      </Card>
      <Card>
        <Text accessibilityRole="header" bold>
          {t.help.heading}
        </Text>
        <Text>{t.help.intro(lines.emergencyLabel)}</Text>
        <Text>{t.help.unsure}</Text>
        <Button
          title={t.help.call(lines.emergencyLabel)}
          onPress={() => dial(lines.emergencyNumber)}
        />
        <Text>{t.help.crisis}</Text>
        {lines.crisisLine && (
          <Button
            title={`${t.help.call(lines.crisisLine.name)} (${spaceNumber(lines.crisisLine.number)})`}
            variant="secondary"
            onPress={() => dial(lines.crisisLine!.number)}
          />
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: space.lg } });
