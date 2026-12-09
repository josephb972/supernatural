import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { formatDate } from '@/lib/dates';
import { useRepositories } from '@/lib/repositories';
import { Button, space, Text, makeStyles } from '@/ui';

import { passportStrings as t } from './strings';

type Data = {
  name: string;
  dob: string | null;
  allergies: string[];
  conditions: string[];
  medication: string[];
  emergency: string | null;
};

/** Full-screen, large type, high contrast: hand the phone to a clinician. */
export function ClinicianScreen({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const repos = useRepositories();
  const [d, setD] = useState<Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [profile, allergies, conditions, meds, contacts] = await Promise.all([
        repos.profile.get(),
        repos.allergies.list(),
        repos.conditions.list(),
        repos.medications.list(),
        repos.emergencyContacts.list(),
      ]);
      const c = contacts[0];
      if (cancelled) return;
      setD({
        name: profile.fullName,
        dob: profile.dateOfBirth,
        allergies: allergies.map((a) =>
          a.reaction ? `${a.substance} (${a.reaction})` : a.substance,
        ),
        conditions: conditions.map(
          (x) => `${x.name} (${x.kind === 'mental' ? 'Mental' : 'Physical'})`,
        ),
        medication: meds
          .filter((m) => m.active)
          .map((m) => [m.name, m.dose, m.scheduleNote].filter(Boolean).join(', ')),
        emergency: c
          ? `${c.name}${c.relationship ? ` (${c.relationship})` : ''}: ${c.phone}`
          : null,
      });
    })().catch(() => {
      if (!cancelled)
        setD({
          name: '',
          dob: null,
          allergies: [],
          conditions: [],
          medication: [],
          emergency: null,
        });
    });
    return () => {
      cancelled = true;
    };
  }, [repos]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.clinicianMode.heading}
      </Text>
      {d && (
        <>
          <Big label={t.name} lines={[d.name || t.notAdded]} />
          <Big label={t.dob} lines={[d.dob ? formatDate(d.dob) : t.notAdded]} />
          <Big label={t.allergies} lines={d.allergies.length ? d.allergies : [t.noneYet]} />
          <Big label="Conditions" lines={d.conditions.length ? d.conditions : [t.noneYet]} />
          <Big label={t.medication} lines={d.medication.length ? d.medication : [t.noneYet]} />
          <Big label={t.emergency} lines={[d.emergency ?? t.notAdded]} />
        </>
      )}
      <Button title={t.clinicianMode.close} onPress={onClose} />
    </ScrollView>
  );
}

function Big({ label, lines }: { label: string; lines: string[] }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={`${label}: ${lines.join('. ')}`} style={styles.big}>
      <Text size="large" tone="muted" bold>
        {label}
      </Text>
      {lines.map((l, i) => (
        <Text key={`${i}-${l}`} size="display" bold>
          {l}
        </Text>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  content: { padding: space.xxl, gap: space.xl },
  big: { gap: space.xs },
}));
