/** Settings and privacy copy. Plain and honest. */
export const settingsStrings = {
  title: 'Settings and privacy',
  appearance: {
    heading: 'Appearance',
    themeLabel: 'Theme',
    system: 'Match phone',
    light: 'Light',
    evening: 'Evening',
    themeNote:
      'Evening is a softer, darker look for low light. Match phone follows your phone setting.',
    haptics: 'Gentle vibration when you choose or save',
  },
  reminders: {
    heading: 'Reminders',
    title: 'Gentle reminders',
    supporting: 'Optional nudges for check-ins and medication. Off until you turn them on.',
  },
  privacy: {
    heading: 'Your privacy',
    points: [
      'Your health information stays on this phone, in an encrypted database.',
      'Lumen has no account, no analytics and no tracking.',
      'Nothing leaves your phone unless you choose to share or export it.',
      'Lumen is not a medical device. It supports you; it does not diagnose or treat, and it cannot advise on medication.',
    ],
  },
  data: {
    heading: 'Your data',
    exportTitle: 'Export everything',
    exportBody:
      'Saves all your entries in one file you can keep or move. The file is not encrypted: anyone who gets it can read it. Keep it somewhere safe.',
    exporting: 'Getting your file ready…',
    exported: 'Your export is ready. Choose where to keep it.',
    exportError: 'We could not make the export just now. Nothing was changed. You can try again.',
    importTitle: 'Import from an export',
    importBody: 'Replaces everything on this phone with the contents of a Lumen export file.',
    importPick: 'Choose a file',
    importNone: 'No file chosen. Nothing was changed.',
    importConfirmHeading: 'This file contains',
    importConfirmWarn:
      'Importing replaces everything currently on this phone. Export first if you want to keep it.',
    importYes: 'Replace my data',
    importNo: 'Cancel',
    imported: 'Done. Your data has been restored.',
    importError: 'We could not read that file. Nothing was changed.',
    eraseTitle: 'Erase everything',
    eraseBody:
      'Deletes all your entries, passport, plan and settings from this phone, and stops reminders. It cannot be undone.',
    eraseAsk: 'Erase everything?',
    eraseYes: 'Yes, erase everything',
    eraseNo: 'Keep my data',
    erased: 'Everything has been erased from this phone.',
    eraseError: 'We could not erase everything. Please try again.',
    unavailable: 'Files are not available on this device.',
    backupNote:
      'Lumen data cannot be restored from a phone backup, so export a file before changing phones.',
  },
  about: {
    heading: 'About',
    version: (v: string) => `Lumen version ${v}`,
    feedback: 'Share pilot feedback',
  },
} as const;
