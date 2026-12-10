'use client';

import { useLukasSDK } from '@/app/providers/lukas-sdk-provider';
import { usePoolMetrics as useSDKPoolMetrics } from '@lukas-protocol/sdk/react';

export interface PoolMetrics {
  state: any | null;
  volume24h: bigint | number | null;
  priceDeviation: number | null;
  price: number | null;
  poolState: any | null;
  loading: boolean;
  error: Error | null;
  /**
   * True when the values above are the hardcoded fallback rather than a
   * live read from the chain (e.g. SDK not initialized yet, or the
   * PoolManager contract call failed). Use this to drive an honest
   * "DEMO DATA" vs "LIVE" badge instead of always claiming one or the other.
   */
  isMockData: boolean;
  refresh: () => Promise<void>;
}

/**
 * Thin wrapper around the SDK's own `usePoolMetrics` hook (from
 * `@lukas-protocol/sdk/react`), which already does real on-chain polling
 * with an honest mock/live distinction. This used to be a separate,
 * divergent implementation that was permanently pre-seeded with mock data
 * and never actually surfaced whether a real read had succeeded - kept as
 * a wrapper (rather than inlining the SDK hook everywhere) so existing
 * `poolState`/`state` field names in this app don't need to change.
 */
export function usePoolMetrics(refreshInterval: number = 10000): PoolMetrics {
  const { sdk } = useLukasSDK();
  const result = useSDKPoolMetrics(sdk, { refreshInterval });

  return {
    state: result.poolState,
    poolState: result.poolState,
    price: result.price,
    volume24h: result.volume24h,
    priceDeviation: result.priceDeviation,
    loading: result.loading,
    error: result.error,
    isMockData: result.isMockData,
    refresh: result.refresh,
  };
}
