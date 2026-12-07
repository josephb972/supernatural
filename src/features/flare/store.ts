import type { Repositories } from '@/db';

const KEY = 'flare.active';

export const isFlareActive = (repos: Repositories) => repos.settings.getBool(KEY, false);
export const setFlareActive = (repos: Repositories, on: boolean) => repos.settings.setBool(KEY, on);

const DISMISSED = 'flare.offerDismissed';

/** "Not now" is remembered for the day, so we do not ask again. */
export async function dismissFlareOffer(repos: Repositories, day: string): Promise<void> {
  await repos.settings.set(DISMISSED, day);
}
export async function flareOfferDismissed(repos: Repositories, day: string): Promise<boolean> {
  return (await repos.settings.get(DISMISSED)) === day;
}
