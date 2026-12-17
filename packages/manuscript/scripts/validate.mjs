import { collectCurrentState } from './current-state.mjs';

const { manuscript, currentState } = collectCurrentState();
console.log(`Manuscript v${currentState.manuscriptVersion} metadata validated.`);
console.log(`Repository software: ${currentState.rootSoftwareVersion}; contract package: ${currentState.contractsPackageVersion}; LUKAS token source: ${currentState.tokenSourceVersion}.`);
console.log(`Basket: ${currentState.basket.status}, finalized=${currentState.basket.finalized}, ${currentState.pools.length} synthetic reference AMMs in the deployment record.`);
console.log(`Current test-stack token/vault/hook/executor: ${currentState.testToken.status}/${currentState.testVault.status}/${currentState.testHook.status}/${currentState.testExecutor.status}.`);
console.log(`Hook permissions: ${currentState.hookPermissions.join(', ')}; feed source can change after finalization: ${currentState.feedCanChangeAfterFinalize}.`);
console.log(`Architecture conclusion: ${manuscript.architectureReview.decision}`);
