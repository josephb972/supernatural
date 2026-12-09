import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import {
  Button,
  Card,
  Icon,
  ListItem,
  space,
  Tag,
  Text,
  makeStyles,
  useTheme,
  type IconName,
} from '@/ui';

import { RecordForm } from './RecordForm';
import type { Section } from './sections';
import { passportStrings as t } from './strings';

type Props = {
  section: Section<any>;
  /** Called after any change so the summary card can refresh. */
  onChanged: () => void;
};

const SECTION_ICON: Record<string, IconName> = {
  conditions: 'conditions',
  medication: 'medication',
  allergies: 'allergies',
  team: 'careTeam',
  emergency: 'emergency',
};

/** One passport section: its records, and add / edit / delete. */
export function RecordSection({ section, onChanged }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [items, setItems] = useState<{ id: string }[] | null>(null);
  const [editing, setEditing] = useState<{ id: string } | 'new' | null>(null);

  const reload = useCallback(async () => {
    setItems(await section.list());
  }, [section]);

  useEffect(() => {
    let cancelled = false;
    section
      .list()
      .then((l) => {
        if (!cancelled) setItems(l);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [section]);

  async function changed() {
    setEditing(null);
    await reload();
    onChanged();
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Icon name={SECTION_ICON[section.id] ?? 'note'} size={24} color={colors.tealText} />
        <Text accessibilityRole="header" size="large" bold>
          {section.title}
        </Text>
      </View>
      {section.id === 'medication' && (
        <Text size="small" tone="muted">
          {t.medNote}
        </Text>
      )}
      {items && items.length === 0 && editing !== 'new' && (
        <Text tone="muted">{section.empty}</Text>
      )}
      {items?.map((it) => {
        const d = section.describe(it);
        if (editing && editing !== 'new' && editing.id === it.id) {
          return (
            <RecordForm
              key={it.id}
              title={`Edit ${d.title}`}
              fields={section.fields}
              initial={section.toValues(it)}
              deleteName={d.title}
              onCancel={() => setEditing(null)}
              onSave={async (v) => {
                await section.update({ ...it, ...section.fromValues(v) });
                await changed();
              }}
              onDelete={async () => {
                await section.remove(it.id);
                await changed();
              }}
            />
          );
        }
        return (
          <Card key={it.id}>
            <ListItem
              icon={SECTION_ICON[section.id]}
              title={d.title}
              supporting={d.detail || undefined}
              trailing={d.tag && <Tag kind={d.tag === 'Mental' ? 'bonus' : 'kept'} label={d.tag} />}
              onPress={() => setEditing(it)}
              accessibilityLabel={`Edit ${d.title}`}
            />
          </Card>
        );
      })}
      {editing === 'new' ? (
        <RecordForm
          title={section.addLabel}
          fields={section.fields}
          initial={section.blank}
          onCancel={() => setEditing(null)}
          onSave={async (v) => {
            await section.add(section.fromValues(v));
            await changed();
          }}
        />
      ) : (
        <Button variant="secondary" title={section.addLabel} onPress={() => setEditing('new')} />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grow: { flex: 1 },
}));
