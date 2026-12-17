/**
 * Documentation Links Panel Component
 * 
 * Displays documentation, source code, and related links for contracts
 */

'use client';

import React from 'react';
import { Contract } from '@/types/contracts';
import {
  BookOpen,
  Code,
  ExternalLink,
  Github,
  FileText,
  Link as LinkIcon,
} from 'lucide-react';

interface DocumentationLinksPanelProps {
  contract: Contract;
}

const DOCS_ROOT = 'https://lukas-latam.com/documentation/docs/contracts/';
const REPOSITORY_ROOT = 'https://github.com/hashpass-tech/lukas-protocol/blob/main/';

// Keep contract cards linked to the documentation and source paths in this repo.
const DOCUMENTATION_LINKS: Record<string, { docs: string; github: string }> = {
  StabilizerVault: {
    docs: `${DOCS_ROOT}deployments`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/StabilizerVault.sol`,
  },
  MinimalPoolManager: {
    docs: `${DOCS_ROOT}deployment`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/MinimalPoolManager.sol`,
  },
  LukasToken: {
    docs: `${DOCS_ROOT}deployment`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/LukasToken.sol`,
  },
  LukasHook: {
    docs: `${DOCS_ROOT}deployments`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/LukasHookSimplified.sol`,
  },
  'LukasHook (UUPS Source)': {
    docs: `${DOCS_ROOT}hook-upgradeability-and-rebalancing`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/LukasHook.sol`,
  },
  LukasRebalanceExecutor: {
    docs: `${DOCS_ROOT}hook-upgradeability-and-rebalancing`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/LukasRebalanceExecutor.sol`,
  },
  LukasTestLiquidityManager: {
    docs: `${DOCS_ROOT}deployment`,
    github: `${REPOSITORY_ROOT}packages/contracts/src/testing/LukasTestLiquidityManager.sol`,
  },
  'LUKAS/USDC v4 Pool': {
    docs: `${DOCS_ROOT}deployment`,
    github: `${REPOSITORY_ROOT}packages/contracts/script/DeployLukasSwapStack.s.sol`,
  },
  'Uniswap v4 PoolManager': {
    docs: 'https://developers.uniswap.org/docs/protocols/v4/deployments',
    github: 'https://github.com/Uniswap/v4-core/blob/main/src/PoolManager.sol',
  },
};

interface LinkItem {
  icon: React.ReactNode;
  label: string;
  url: string;
  description: string;
}

export default function DocumentationLinksPanel({ contract }: DocumentationLinksPanelProps) {
  const contractDocs = DOCUMENTATION_LINKS[contract.name] ?? {
    docs: `${DOCS_ROOT}deployments`,
    github: `${REPOSITORY_ROOT}packages/contracts`,
  };

  const links: LinkItem[] = [
    {
      icon: <BookOpen className="w-5 h-5" />,
      label: 'Documentation',
      url: contractDocs.docs,
      description: 'Read the contract documentation and usage guide',
    },
    {
      icon: <Code className="w-5 h-5" />,
      label: 'Source Code',
      url: contractDocs.github,
      description: 'View the contract source code on GitHub',
    },
    ...(contract.deployment.address ? [{
      icon: <FileText className="w-5 h-5" />,
      label: 'ABI',
      url: `https://api.etherscan.io/api?module=contract&action=getabi&address=${contract.deployment.address}`,
      description: 'Download the contract ABI for integration',
    }] : []),
  ];

  return (
    <div className="space-y-6">
      {/* Main Documentation Links */}
      <div>
        <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
          Documentation & Links
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {links.map((link, index) => (
            <a
              key={index}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group bg-card rounded border border-border p-4 hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/20 transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="text-blue-700 dark:text-blue-400 group-hover:text-blue-800 dark:group-hover:text-blue-300 transition-colors">
                  {link.icon}
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors" />
              </div>
              <h4 className="font-semibold text-foreground group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors mb-1">
                {link.label}
              </h4>
              <p className="text-xs text-muted-foreground">{link.description}</p>
            </a>
          ))}
        </div>
      </div>

      {/* Related Documentation */}
      <div>
        <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <LinkIcon className="w-5 h-5 text-purple-700 dark:text-purple-400" />
          Related Documentation
        </h3>
        <div className="space-y-3">
          {/* Protocol Overview */}
          <a
            href="https://lukas-latam.com/documentation/docs/protocol/overview"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between bg-card rounded border border-border p-4 hover:border-purple-500 hover:bg-muted transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 bg-purple-400 rounded-full" />
              <div>
                <p className="font-semibold text-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors">
                  Protocol Overview
                </p>
                <p className="text-xs text-muted-foreground">Learn about the LUKAS protocol architecture</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors flex-shrink-0" />
          </a>

          {/* Contract Interactions */}
          <a
            href="https://lukas-latam.com/documentation/docs/protocol/architecture"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between bg-card rounded border border-border p-4 hover:border-purple-500 hover:bg-muted transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 bg-purple-400 rounded-full" />
              <div>
                <p className="font-semibold text-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors">
                  Contract Interactions
                </p>
                <p className="text-xs text-muted-foreground">Understand how contracts interact with each other</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors flex-shrink-0" />
          </a>

          {/* Deployment Guide */}
          <a
            href="https://lukas-latam.com/documentation/docs/contracts/deployment"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between bg-card rounded border border-border p-4 hover:border-purple-500 hover:bg-muted transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 bg-purple-400 rounded-full" />
              <div>
                <p className="font-semibold text-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors">
                  Deployment Guide
                </p>
                <p className="text-xs text-muted-foreground">Instructions for deploying contracts</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors flex-shrink-0" />
          </a>

          {/* API Reference */}
          <a
            href="https://docs.lukas.lat/api/reference"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between bg-card rounded border border-border p-4 hover:border-purple-500 hover:bg-muted transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 bg-purple-400 rounded-full" />
              <div>
                <p className="font-semibold text-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors">
                  API Reference
                </p>
                <p className="text-xs text-muted-foreground">Complete API documentation and examples</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors flex-shrink-0" />
          </a>
        </div>
      </div>

      {/* Quick Links */}
      <div>
        <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Github className="w-5 h-5 text-green-700 dark:text-green-400" />
          Quick Links
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* GitHub Repository */}
          <a
            href="https://github.com/lukas-protocol/contracts"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-card rounded border border-border p-3 hover:border-green-500 hover:bg-muted transition-all"
          >
            <Github className="w-4 h-4 text-green-700 dark:text-green-400" />
            <span className="text-sm text-foreground hover:text-green-700 dark:hover:text-green-400 transition-colors">GitHub</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground ml-auto" />
          </a>

          {/* Main Documentation */}
          <a
            href="https://docs.lukas.lat"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-card rounded border border-border p-3 hover:border-blue-500 hover:bg-muted transition-all"
          >
            <BookOpen className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <span className="text-sm text-foreground hover:text-blue-700 dark:hover:text-blue-400 transition-colors">Docs</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground ml-auto" />
          </a>

          {/* Discord Community */}
          <a
            href="https://discord.gg/lukas"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-card rounded border border-border p-3 hover:border-indigo-500 hover:bg-muted transition-all"
          >
            <span className="text-sm">💬</span>
            <span className="text-sm text-foreground hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors">Discord</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground ml-auto" />
          </a>

          {/* Support */}
          <a
            href="https://support.lukas.lat"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-card rounded border border-border p-3 hover:border-orange-500 hover:bg-muted transition-all"
          >
            <span className="text-sm">❓</span>
            <span className="text-sm text-foreground hover:text-orange-700 dark:hover:text-orange-400 transition-colors">Support</span>
            <ExternalLink className="w-3 h-3 text-muted-foreground ml-auto" />
          </a>
        </div>
      </div>

      {/* Contract Information */}
      <div className="bg-muted/70 rounded border border-border p-4">
        <h4 className="font-semibold text-foreground mb-3">Contract Information</h4>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Contract Name:</span>
            <span className="text-foreground font-mono">{contract.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Category:</span>
            <span className="text-foreground">{contract.category}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Network:</span>
            <span className="text-foreground capitalize">{contract.deployment.network}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Version:</span>
            <span className="text-foreground">{contract.state.version}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
