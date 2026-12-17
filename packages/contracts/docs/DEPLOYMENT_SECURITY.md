# Secure Contract Deployment

## Local development and testnets

Use Foundry's encrypted account store instead of putting a signing key in `.env`, shell history, command arguments, or CI variables. Import the key interactively; Foundry asks for the key and an encryption password without putting either in the command line:

```bash
cd packages/contracts
cast wallet import lukas-deployer --interactive
```

Foundry stores the encrypted account under `~/.foundry/keystores`. Keep that directory outside the repository and protect its backup. A strong, unique password is required to unlock it. Do not use `--unsafe-password`.

Do not save the keystore password in `.env`, shell startup files, CI variables, or alongside the keystore. The repository includes a small local encrypted vault for this password. It stores only an AES-256-GCM encrypted file at `.secrets/deployer-passwords.vault`; `.secrets/` is Git-ignored. The vault key is derived from a master passphrase you enter at a hidden terminal prompt using scrypt. The master passphrase is never saved by the helper, so remember it and keep any backup separate from the repo. Losing it means the vault cannot be recovered.

The helper uses Node's built-in crypto and needs no password-manager application. It generates a random 256-bit password and never prints it. Keep the repo vault file backed up only as encrypted data, with its master passphrase stored separately. Avoid clipboard-history tools and clear the clipboard after pasting.

### Local vault setup and smoke test

This checkout has a local, Git-ignored vault at `.secrets/deployer-passwords.vault` with a test-only pending password under the account name `vault-test`. The file was checked to be mode `0600`; its encrypted contents and password were not read or documented. This local state is not committed and will not appear in another clone. To repeat the retrieval smoke test, run:

```bash
./scripts/manage-deployer-keystore-password.sh copy vault-test pending
```

Enter the vault master passphrase at the hidden prompt, then confirm the helper reports that it copied the password. This test entry is separate from `lukas-deployer`; do not use it to import or rotate the deployment keystore.

### First import

1. Create a pending password. On first use, the helper asks you to create and confirm a master passphrase of at least 20 characters; it does not display or store that passphrase.

   ```bash
   ./scripts/manage-deployer-keystore-password.sh new lukas-deployer
   ```

2. Copy the pending password into the clipboard. The helper asks for the vault master passphrase without echoing it:

   ```bash
   ./scripts/manage-deployer-keystore-password.sh copy lukas-deployer pending
   ```

3. Run `cast wallet import lukas-deployer --interactive` in a terminal. Enter the deployer private key only at Cast's hidden prompt, then paste the pending password at the password prompts.
4. Verify that the encrypted account opens and prints the expected public address: `cast wallet address --account lukas-deployer`.
5. After the address matches, promote the pending password to current in the vault:

   ```bash
   ./scripts/manage-deployer-keystore-password.sh promote lukas-deployer
   ```

6. Set the public deployment configuration in the ignored root `.env`:

   ```dotenv
   DEPLOYER_KEYSTORE=lukas-deployer
   DEPLOYER_ADDRESS=0xYourPublicDeployerAddress
   ```

   Keep `DEPLOYER_ADDRESS` listed in `DEPLOYER_ADDRS`. The Sepolia scripts select this encrypted Foundry account and check its public address before sending.
7. Remove both `PRIVATE_KEY` and `DEPLOYER_PRIVATE` plaintext entries from local `.env` files after confirming the import. Do not paste the key into chat or a command argument. Sepolia scripts ignore these legacy variable names and only unlock the named Foundry keystore.

### Password rotation

1. Generate a new pending password:

   ```bash
   ./scripts/manage-deployer-keystore-password.sh new lukas-deployer
   ```

2. In one terminal, run the rotation helper. It invokes Foundry's interactive password change; it does not pass passwords as arguments or environment variables:

   ```bash
   ./scripts/manage-deployer-keystore-password.sh rotate lukas-deployer
   ```

3. When Foundry asks for the current password, use a second terminal to run `./scripts/manage-deployer-keystore-password.sh copy lukas-deployer current`, then paste it. Repeat with `copy lukas-deployer pending` when Foundry asks for the new password. The `copy` command requires the vault master passphrase each time.
4. Verify with `cast wallet address --account lukas-deployer` and check the displayed address against `DEPLOYER_ADDRESS`.
5. Only after that check succeeds, promote the pending password with `./scripts/manage-deployer-keystore-password.sh promote lukas-deployer`. If rotation fails, keep the old current password and retry after checking the Foundry error.

The helper refuses to rotate if `CAST_UNSAFE_PASSWORD` or `CAST_UNSAFE_NEW_PASSWORD` is set. It requires `cast` and `xclip` to be installed and available on `PATH`.

Set only public deployment configuration in your shell:

```bash
export DEPLOYER_KEYSTORE=lukas-deployer
export DEPLOYER_ADDRESS=0xYourPublicDeployerAddress
export POLYGON_AMOY_RPC_URL=https://rpc-amoy.polygon.technology
```

`DEPLOYER_ADDRESS` is public. It is used by scripts that need the deployer's address as an owner or relay. Foundry checks the selected account when it signs. For example:

```bash
forge script script/DeployMinimalAmoy.s.sol:DeployMinimalAmoy \
  --rpc-url polygon_amoy \
  --account "$DEPLOYER_KEYSTORE" \
  --sender "$DEPLOYER_ADDRESS" \
  --broadcast
```

Foundry prompts for the keystore password when signing. `cast send` also accepts `--account "$DEPLOYER_KEYSTORE"` and prompts when it needs to sign. The repo's deployment wrappers and npm scripts use the same account name and public address.

To verify that the imported account decrypts and matches the configured public address, run:

```bash
cast wallet address --account "$DEPLOYER_KEYSTORE"
```

Enter the password at Foundry's prompt and compare the displayed public address with `DEPLOYER_ADDRESS`. This check does not print the private key.

The TypeScript Amoy deployment script also loads the encrypted Foundry keystore and reads the password through a hidden terminal prompt. If the account file is stored at a non-default path, set `DEPLOYER_KEYSTORE_PATH` to that encrypted file.

Hardhat has an official encrypted-keystore plugin in Hardhat 3, and Ignition asks for the keystore password before deployment ([plugin docs](https://hardhat.org/docs/plugins/official-plugins), [Ignition deployment guide](https://hardhat.org/docs/guides/deployment/using-ignition)). This repo's main contracts package already uses Foundry, so its deployment scripts use Foundry's account store. The legacy Hardhat 2 Sepolia mock deployment also reads the Foundry keystore; rescue and Flashbots transaction scripts are separate workflows with distinct signing requirements.

## Operational limits

Encryption protects the vault and keystore files at rest. The vault master passphrase must be remembered or kept separately; without it the vault cannot be recovered. A signer still has to decrypt the key in process memory, so it does not protect a compromised, unlocked workstation. Keep deployment accounts funded only for planned work, verify the target network and deployer address before broadcasting, and do not reuse a hot deployment account for protocol treasury ownership.

For production ownership or meaningful treasury balances, use a hardware-backed signer or a multisig with a reviewed approval policy. A password-encrypted local keystore is a safer local development workflow, not a substitute for those controls.

## Remove old plaintext configuration

After importing an existing key, remove its `PRIVATE_KEY` or `DEPLOYER_PRIVATE` entry from local `.env` files and shell startup files. Keep RPC URLs and explorer API keys separate from signing credentials. Sepolia deployment scripts use the named encrypted Foundry account; they never load a plaintext private key.
