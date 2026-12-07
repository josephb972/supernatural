import { Linking } from 'react-native';

/** Opens the phone dialler. Never dials by itself: the person still has to press call. */
export function dial(number: string) {
  Linking.openURL(`tel:${number.replace(/\s+/g, '')}`).catch(() => {});
}
