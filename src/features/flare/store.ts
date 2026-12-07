import type { Repositories } from '@/db';

const KEY = 'flare.active';

export const isFlareActive = (repos: Repositories) => repos.settings.getBool(KEY, false);
export const setFlareActive = (repos: Repositories, on: boolean) => repos.settings.setBool(KEY, on);
