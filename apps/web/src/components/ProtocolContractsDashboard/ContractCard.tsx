/**
 * Contract Card Component
 * 
 * Displays a summary card for a single contract
 */

'use client';

import React from 'react';
import { Contract } from '@/types/contracts';
import { ChevronRight } from 'lucide-react';

interface ContractCardProps {
  contract: Contract;
  onClick: () => void;
  compact?: boolean;
}

export default function ContractCard({ contract, onClick, compact = false }: ContractCardProps) {
  const statusColors = {
    active: 'bg-green-500/20 text-green-700 dark:text-green-400 border-green-500/30 dark:border-green-500/30',
    deprecated: 'bg-red-500/20 text-red-700 dark:text-red-400 border-red-500/30 dark:border-red-500/30',
    testing: 'bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border-yellow-500/30 dark:border-yellow-500/30',
  };

  const statusColor = statusColors[contract.state.status as keyof typeof statusColors] || statusColors.active;

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group w-full h-full text-left bg-card border border-border rounded-lg p-4 hover:border-primary hover:shadow-lg hover:shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors truncate">
              {contract.name}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground truncate">
              {contract.category}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`px-2 py-0.5 rounded text-xs font-medium border ${statusColor}`}>
              {contract.state.status}
            </span>
          </div>
        </div>
        <div className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground space-y-1.5">
          <p className="font-mono truncate">{contract.deployment.address ? `Address · ${contract.deployment.address}` : 'Not deployed'}</p>
          {contract.marketReference && (
            <>
              <p className="truncate">{contract.marketReference.currency} basket weight · {(contract.marketReference.basketWeightBps / 100).toFixed(2)}%</p>
              <p className="font-mono truncate">Reference AMM · {contract.marketReference.ammAddress}</p>
            </>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span className="capitalize">{contract.deployment.network} · {contract.state.version}</span>
          <span className="inline-flex items-center gap-1 text-primary">Open details <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" /></span>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full h-full text-left bg-card border border-border rounded-lg p-6 hover:border-primary hover:shadow-lg hover:shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors truncate">
            {contract.name}
          </h3>
          <p className="text-sm text-muted-foreground mt-1 truncate">{contract.category}</p>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 ${statusColor}`}>
          {contract.state.status}
        </span>
      </div>

      {/* Description */}
      <p className="text-sm text-foreground/90 mb-4 line-clamp-2">{contract.description}</p>

      {/* Address */}
      <div className="mb-4 p-3 bg-muted rounded border border-border">
        <p className="text-xs text-muted-foreground mb-1">Address</p>
        <p className="text-xs font-mono text-foreground/80 truncate">{contract.deployment.address ?? 'Not deployed to this network'}</p>
      </div>

      {contract.marketReference && (
        <div className="mb-4 rounded border border-primary/20 bg-primary/5 p-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-foreground">{contract.marketReference.currency} reference market</p>
            <span className="text-xs text-muted-foreground">{(contract.marketReference.basketWeightBps / 100).toFixed(2)}% basket weight</span>
          </div>
          <p className="text-xs text-muted-foreground">AMM / price feed</p>
          <p className="font-mono text-xs text-foreground/80 truncate">{contract.marketReference.ammAddress}</p>
          <p className="mt-2 text-xs text-muted-foreground">Quote token</p>
          <p className="font-mono text-xs text-foreground/80 truncate">{contract.marketReference.quoteTokenAddress}</p>
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">Synthetic test reference · {contract.marketReference.recordStatus}</p>
        </div>
      )}

      {/* Info Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
        <div>
          <p className="text-muted-foreground">Version</p>
          <p className="text-foreground font-semibold">{contract.state.version}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Network</p>
          <p className="text-foreground font-semibold capitalize">{contract.deployment.network}</p>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <div className="text-xs text-muted-foreground">
          {contract.technical.gasEstimate && (
            <span>Gas: {(contract.technical.gasEstimate / 1000).toFixed(0)}K</span>
          )}
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
      </div>
    </button>
  );
}
