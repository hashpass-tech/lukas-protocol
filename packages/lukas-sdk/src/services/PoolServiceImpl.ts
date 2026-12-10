import { AbiCoder, Contract, keccak256, ZeroAddress } from 'ethers';
import type { PoolService, PoolState, PoolLiquidity, Transaction } from './PoolService';
import { LukasSDKError, LukasSDKErrorCode } from '../errors/LukasSDKError';

/**
 * Implementation of PoolService for pool operations
 */
export class PoolServiceImpl implements PoolService {
  private poolManager: Contract;
  private oracleContract: Contract;
  private lukasTokenAddress: string;
  private usdcAddress: string;
  private subscriptions: Map<string, (state: PoolState) => void> = new Map();
  private updateInterval: NodeJS.Timeout | null = null;

  constructor(
    poolManager: Contract,
    oracleContract: Contract,
    lukasTokenAddress: string,
    usdcAddress: string
  ) {
    if (!poolManager || !oracleContract) {
      throw new Error('Pool manager and oracle contracts are required');
    }
    this.poolManager = poolManager;
    this.oracleContract = oracleContract;
    this.lukasTokenAddress = lukasTokenAddress;
    this.usdcAddress = usdcAddress;
  }

  /**
   * Get current pool price
   */
  async getPoolPrice(): Promise<number> {
    try {
      const poolState = await this.getPoolState();
      return poolState.price;
    } catch (error) {
      throw new LukasSDKError(
        LukasSDKErrorCode.CONTRACT_CALL_FAILED,
        'Failed to get pool price',
        error
      );
    }
  }

  /**
   * Get pool state
   */
  async getPoolState(): Promise<PoolState> {
    try {
      const poolId = this.getPoolId();

      // MinimalPoolManager.getSlot0(bytes32 poolId) -> (sqrtPriceX96, tick, protocolFee, lpFee)
      const slot0 = await (this.poolManager as any).getSlot0(poolId);

      // Convert sqrtPriceX96 to price
      const price = this.sqrtPriceX96ToPrice(slot0.sqrtPriceX96);

      return {
        price,
        sqrtPriceX96: slot0.sqrtPriceX96,
        tick: Number(slot0.tick),
        // MinimalPoolManager never tracks liquidity - modifyLiquidity/mint/burn
        // are no-op stubs, so there is nothing real to read back here.
        liquidity: null,
        // Its Swap event always carries zero amounts, so volume can't be
        // derived from on-chain history either.
        volume24h: null,
        feeGrowthToken0: BigInt(0),
        feeGrowthToken1: BigInt(0),
      };
    } catch (error) {
      throw new LukasSDKError(
        LukasSDKErrorCode.CONTRACT_CALL_FAILED,
        'Failed to get pool state',
        error
      );
    }
  }

  /**
   * Get pool liquidity
   *
   * The deployed PoolManager (MinimalPoolManager) is an explicitly
   * test-only stub whose modifyLiquidity/mint/burn are no-ops - it never
   * tracks real liquidity, so there is nothing genuine to return here.
   * Callers should treat this as "not supported" rather than retry it.
   */
  async getPoolLiquidity(): Promise<PoolLiquidity> {
    throw new LukasSDKError(
      LukasSDKErrorCode.CONTRACT_CALL_FAILED,
      'Pool liquidity is not tracked by the deployed PoolManager (MinimalPoolManager has no liquidity accounting)'
    );
  }

  /**
   * Get transaction history
   */
  async getTransactionHistory(limit: number = 50, offset: number = 0): Promise<Transaction[]> {
    try {
      const poolId = this.getPoolId();

      // MinimalPoolManager.Swap(poolId indexed, sender indexed, amount0, amount1)
      const swapFilter = (this.poolManager as any).filters.Swap(poolId);
      const swapEvents = await this.poolManager.queryFilter(swapFilter);

      const transactions: Transaction[] = [];

      for (const event of swapEvents) {
        try {
          // Type guard to check if this is an EventLog with args
          if (!('args' in event)) {
            continue;
          }

          const args = event.args as any;
          const receipt = await event.getTransactionReceipt();
          const block = await event.getBlock();

          transactions.push({
            hash: event.transactionHash,
            type: 'swap',
            tokenIn: this.lukasTokenAddress,
            tokenOut: this.usdcAddress,
            // MinimalPoolManager's swap() never moves real tokens and always
            // emits amount0 = amount1 = 0, so there's no real size/impact to
            // report - only the fact that a swap call was made, by whom, when.
            amountIn: BigInt(0),
            amountOut: BigInt(0),
            priceImpact: 0,
            timestamp: block ? Number(block.timestamp) : 0,
            blockNumber: event.blockNumber,
            gasUsed: receipt?.gasUsed || BigInt(0),
            from: args.sender,
            status: 'confirmed',
          });
        } catch (eventError) {
          // Log error but continue processing other events
          console.error('Error processing swap event:', eventError);
        }
      }

      // Sort by timestamp descending and apply pagination
      transactions.sort((a, b) => b.timestamp - a.timestamp);
      return transactions.slice(offset, offset + limit);
    } catch (error) {
      throw new LukasSDKError(
        LukasSDKErrorCode.CONTRACT_CALL_FAILED,
        'Failed to get transaction history',
        error
      );
    }
  }

  /**
   * Subscribe to pool updates
   */
  subscribeToPoolUpdates(callback: (state: PoolState) => void): () => void {
    const subscriptionId = Math.random().toString(36).substring(2, 11);
    this.subscriptions.set(subscriptionId, callback);

    // Start polling if this is the first subscription
    if (this.subscriptions.size === 1) {
      this.startPolling();
    }

    // Return unsubscribe function
    return () => {
      this.subscriptions.delete(subscriptionId);
      
      // Stop polling if no more subscriptions
      if (this.subscriptions.size === 0) {
        this.stopPolling();
      }
    };
  }

  /**
   * Get 24-hour volume.
   *
   * Returns `null`: MinimalPoolManager's Swap event always carries
   * amount0 = amount1 = 0 (see src/MinimalPoolManager.sol), so there is no
   * real trade size to sum into a volume figure from on-chain history.
   */
  async getVolume24h(): Promise<number | null> {
    return null;
  }

  /**
   * Get price deviation from fair value
   */
  async getPriceDeviation(): Promise<number> {
    try {
      // Get current pool price
      const poolPrice = await this.getPoolPrice();
      
      // Get fair price from oracle
      const fairPrice = await (this.oracleContract as any).getLukasFairPriceInUSDC();
      const fairPriceNumber = Number(fairPrice) / 1e6; // Assuming 6 decimals
      
      // Calculate deviation percentage
      const deviation = Math.abs((poolPrice - fairPriceNumber) / fairPriceNumber) * 100;
      
      return deviation;
    } catch (error) {
      throw new LukasSDKError(
        LukasSDKErrorCode.CONTRACT_CALL_FAILED,
        'Failed to get price deviation',
        error
      );
    }
  }

  /**
   * Start polling for pool updates
   */
  private startPolling(): void {
    this.updateInterval = setInterval(async () => {
      try {
        const poolState = await this.getPoolState();
        
        // Notify all subscribers
        for (const callback of this.subscriptions.values()) {
          callback(poolState);
        }
      } catch (error) {
        // Log error but don't throw - polling should continue
        console.error('Error polling pool state:', error);
      }
    }, 10000); // Poll every 10 seconds
  }

  /**
   * Stop polling for pool updates
   */
  private stopPolling(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  /**
   * Convert sqrtPriceX96 to human-readable price
   * Formula: price = (sqrtPriceX96 / 2^96)^2
   */
  private sqrtPriceX96ToPrice(sqrtPriceX96: bigint): number {
    // sqrtPriceX96 is in Q64.96 format
    // price = (sqrtPriceX96 / 2^96)^2
    const Q96 = BigInt(2) ** BigInt(96);
    
    // Convert to decimal: sqrtPrice = sqrtPriceX96 / 2^96
    const sqrtPrice = Number(sqrtPriceX96) / Number(Q96);
    
    // price = sqrtPrice^2
    const price = sqrtPrice * sqrtPrice;
    
    // Adjust for token decimals (LUKAS: 18, USDC: 6)
    // price is in USDC per LUKAS, so we need to adjust for decimal difference
    return price / 1e12; // 18 - 6 = 12 decimal places
  }

  /**
   * Get pool key for LUKAS/USDC pair.
   *
   * NOTE: unlike real Uniswap V4, this does NOT sort currency0/currency1.
   * The deployed pool was initialized with currency0 = LUKAS, currency1 =
   * USDC, unsorted (see script/InitializeLukasPoolCorrect.s.sol). The poolId
   * is a hash of this exact struct, so we must mirror that exact order or
   * getPoolId() below will compute the wrong id and every read will 404.
   */
  private getPoolKey(): { currency0: string; currency1: string; fee: number; tickSpacing: number; hooks: string } {
    return {
      currency0: this.lukasTokenAddress,
      currency1: this.usdcAddress,
      fee: 3000, // 0.3% fee tier
      tickSpacing: 60,
      hooks: ZeroAddress, // No hooks
    };
  }

  /**
   * Compute the pool's id exactly as PoolIdLibrary.toId() does on-chain:
   * keccak256(abi.encode(currency0, currency1, fee, tickSpacing, hooks)).
   * MinimalPoolManager has no getPoolId() view function, so this has to be
   * derived client-side rather than queried.
   */
  private getPoolId(): string {
    const key = this.getPoolKey();
    const encoded = AbiCoder.defaultAbiCoder().encode(
      ['address', 'address', 'uint24', 'int24', 'address'],
      [key.currency0, key.currency1, key.fee, key.tickSpacing, key.hooks]
    );
    return keccak256(encoded);
  }
}
