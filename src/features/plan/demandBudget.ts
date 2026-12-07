/**
 * Splits a day's energy points by kind of effort (pure and deterministic).
 *
 * A sore body leaves fewer points for physical tasks; a clear mind leaves more for attention
 * and emotional ones. Rest costs nothing, so it has no pool. The three pools always add up to
 * the budget, so nothing is lost or invented.
 */
import type { PlanDemand, Scale5 } from '@/db/models';

export type PooledDemand = Exclude<PlanDemand, 'rest'>;
export const POOLED_DEMANDS: readonly PooledDemand[] = ['physical', 'attention', 'emotional'];

/** How much of the day each answer (1 to 5) supports. */
export const FEELING_WEIGHT: Record<Scale5, number> = { 1: 0.4, 2: 0.7, 3: 1, 4: 1.2, 5: 1.4 };

export type DemandPools = Record<PooledDemand, number>;

export function splitBudget(budget: number, body: Scale5, mind: Scale5): DemandPools {
  const physicalW = FEELING_WEIGHT[body];
  const mindW = FEELING_WEIGHT[mind];
  const total = physicalW + 2 * mindW;
  const physical = Math.round((budget * physicalW) / total);
  const attention = Math.round((budget * mindW) / total);
  return { physical, attention, emotional: budget - physical - attention };
}

export interface DemandUse {
  demand: PooledDemand;
  used: number;
  pool: number;
  over: number;
}

export function usageByDemand(
  items: readonly { demand: PlanDemand; costPoints: number }[],
  pools: DemandPools,
): DemandUse[] {
  return POOLED_DEMANDS.map((demand) => {
    const used = items.reduce((a, i) => (i.demand === demand ? a + i.costPoints : a), 0);
    return { demand, used, pool: pools[demand], over: Math.max(0, used - pools[demand]) };
  });
}
