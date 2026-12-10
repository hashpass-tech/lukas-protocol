/**
 * Canonical Lukas Protocol brand ticker.
 *
 * The project's on-chain/UI ticker migrated from the legacy `$LKS` symbol to
 * `$LUKAS`. Reference these constants instead of hardcoding the ticker
 * string so a future rebrand only touches this file.
 */
export const BRAND_TICKER = 'LUKAS';
export const BRAND_TICKER_DISPLAY = `$${BRAND_TICKER}`; // "$LUKAS"

/**
 * @deprecated Legacy ticker symbol, retired in favor of {@link BRAND_TICKER}.
 * Kept only for the decrypt-reveal animation that nods to the rebrand, and
 * for historical reference. Do not use in new UI copy.
 */
export const LEGACY_BRAND_TICKER = 'LKS';
export const LEGACY_BRAND_TICKER_DISPLAY = `$${LEGACY_BRAND_TICKER}`; // "$LKS"

/** Old ticker -> new ticker, in order, for decrypt/transition animations. */
export const BRAND_TICKER_SEQUENCE = [LEGACY_BRAND_TICKER_DISPLAY, BRAND_TICKER_DISPLAY] as const;
