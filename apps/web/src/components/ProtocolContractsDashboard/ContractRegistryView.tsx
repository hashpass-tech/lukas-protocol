/**
 * Contract Registry View Component
 * 
 * Displays a list of all contracts with filtering and sorting options
 * Supports multiple layout views: grid, list, and compact
 */

'use client';

import React from 'react';
import { Contract } from '@/types/contracts';
import ContractCard from './ContractCard';
import { AlertCircle, ChevronDown } from 'lucide-react';
import ViewToggle from './ViewToggle';

interface ContractRegistryViewProps {
  contracts: Contract[];
  onSelectContract: (contractId: string) => void;
  isLoading?: boolean;
  layoutView?: 'grid' | 'list' | 'compact';
  onLayoutViewChange?: (view: 'grid' | 'list' | 'compact') => void;
}

export default function ContractRegistryView({
  contracts,
  onSelectContract,
  isLoading,
  layoutView = 'grid',
  onLayoutViewChange,
}: ContractRegistryViewProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4" />
          <p className="text-muted-foreground">Loading contracts...</p>
        </div>
      </div>
    );
  }

  if (contracts.length === 0) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">No contracts found</p>
        </div>
      </div>
    );
  }

  // Group contracts by category
  const groupedContracts = contracts.reduce(
    (acc, contract) => {
      if (!acc[contract.category]) {
        acc[contract.category] = [];
      }
      acc[contract.category].push(contract);
      return acc;
    },
    {} as Record<string, Contract[]>
  );

  // Determine grid columns based on layout view
  const getGridClass = () => {
    switch (layoutView) {
      case 'list':
        return 'grid-cols-1';
      case 'compact':
        return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
      case 'grid':
      default:
        return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    }
  };

  return (
    <div className="space-y-6">
      {onLayoutViewChange && (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{contracts.length} contracts · choose a card layout</p>
          <ViewToggle currentView={layoutView} onViewChange={onLayoutViewChange} />
        </div>
      )}
      {Object.entries(groupedContracts).map(([category, categoryContracts]) => {
        const cards = (
          <div className={`grid ${getGridClass()} gap-4`}>
            {categoryContracts.map((contract) => (
              <ContractCard
                key={contract.id}
                contract={contract}
                onClick={() => onSelectContract(contract.id)}
                compact={layoutView === 'compact'}
              />
            ))}
          </div>
        );

        if (category === 'Token') {
          return (
            <details key={category} className="group rounded-xl border border-border bg-card">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-3">
                  <span className="h-8 w-1 rounded bg-gradient-to-b from-blue-500 to-purple-500" />
                  <span>
                    <span className="block text-xl font-bold text-foreground">Token contracts</span>
                    <span className="block text-sm text-muted-foreground">{categoryContracts.length} contracts · collapsed to keep the registry readable</span>
                  </span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="border-t border-border p-4">
                {cards}
              </div>
            </details>
          );
        }

        return (
          <section key={category}>
            <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold text-foreground">
              <span className="h-8 w-1 rounded bg-gradient-to-b from-blue-500 to-purple-500" />
              {category}
            </h2>
            {cards}
          </section>
        );
      })}
    </div>
  );
}
