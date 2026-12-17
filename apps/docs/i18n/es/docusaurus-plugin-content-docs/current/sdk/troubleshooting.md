# Solución de problemas

Problemas comunes y sus soluciones al trabajar con el SDK de Lukas.

## Problemas de instalación

### No se encuentra el módulo

**Problema:** `Cannot find module '@lukas-protocol/sdk'`

**Solución:**
1. Verifica que el paquete esté instalado:
   ```bash
   npm list @lukas-protocol/sdk
   ```
2. Vuelve a instalarlo si es necesario:
   ```bash
   npm install @lukas-protocol/sdk
   ```
3. Elimina node_modules y vuelve a instalarlo:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

### Errores de TypeScript

**Problema:** Errores de compilación de TypeScript relacionados con los tipos del SDK

**Solución:**
1. Asegúrate de usar TypeScript 4.5 o posterior
2. Comprueba que tu archivo `tsconfig.json` incluya la configuración adecuada:
   ```json
   {
     "compilerOptions": {
       "target": "ES2020",
       "module": "ESNext",
       "moduleResolution": "node",
       "esModuleInterop": true,
       "skipLibCheck": true
     }
   }
   ```
3. Instala las definiciones de tipos para ethers:
   ```bash
   npm install --save-dev @types/node
   ```

### Advertencias sobre dependencias peer

**Problema:** Advertencias sobre la dependencia peer `ethers`

**Solución:**
Instala la versión correcta de ethers:
```bash
npm install ethers@^6.0.0
```

## Problemas de red

### Red no compatible

**Problema:** `LukasSDKError: NETWORK_NOT_SUPPORTED`

**Solución:**
1. Verifica que estés usando una red compatible (chainId: 80002 para Polygon Amoy)
2. Para redes personalizadas, proporciona las direcciones de los contratos:
   ```typescript
   const sdk = new LukasSDK({
     network: {
       chainId: 31337,
       name: 'localhost',
     },
     contracts: {
       lukasToken: '0x...',
       stabilizerVault: '0x...',
       latAmBasketIndex: '0x...',
       lukasHook: '0x...',
       usdc: '0x...',
     },
   });
   ```

### Falló la conexión a la red

**Problema:** `LukasSDKError: NETWORK_CONNECTION_FAILED`

**Solución:**
1. Comprueba tu conexión a Internet
2. Verifica que se pueda acceder al endpoint RPC:
   ```typescript
   const sdk = new LukasSDK({
     network: {
       chainId: 80002,
       name: 'amoy',
       rpcUrl: 'https://rpc-amoy.polygon.technology',
     },
   });
   ```
3. Prueba con otro endpoint RPC
4. Comprueba si el endpoint RPC tiene límites de solicitudes

### Discrepancia de red

**Problema:** La red del proveedor no coincide con la red configurada

**Solución:**
1. Usa la detección automática:
   ```typescript
   await sdk.autoDetectNetwork();
   ```
2. O solicita al usuario que cambie de red en su billetera
3. Supervisa los cambios de red:
   ```typescript
   sdk.onNetworkMismatch((expected, actual) => {
     alert(`Please switch to network ${expected}`);
   });
   ```

## Problemas del proveedor

### Proveedor no disponible

**Problema:** `LukasSDKError: PROVIDER_NOT_AVAILABLE`

**Solución:**
1. Comprueba si MetaMask u otra billetera está instalada
2. Verifica que el proveedor se haya inicializado correctamente:
   ```typescript
   if (typeof window.ethereum !== 'undefined') {
     const provider = new BrowserProvider(window.ethereum);
     await sdk.connect(provider);
   } else {
     console.error('Please install MetaMask');
   }
   ```

### Se requiere un firmante

**Problema:** `LukasSDKError: SIGNER_REQUIRED`

**Solución:**
1. Conecta un proveedor de billetera:
   ```typescript
   const provider = new BrowserProvider(window.ethereum);
   await sdk.connect(provider);
   ```
2. Comprueba si está en modo de solo lectura:
   ```typescript
   if (sdk.isReadOnly()) {
     console.log('Please connect your wallet');
   }
   ```

### El usuario rechazó la solicitud

**Problema:** El usuario rechazó la solicitud de conexión en su billetera

**Solución:**
1. Maneja el rechazo correctamente:
   ```typescript
   try {
     await sdk.connect(provider);
   } catch (error) {
     if (error.code === 4001) {
       console.log('User rejected the request');
     }
   }
   ```
2. Proporciona instrucciones claras al usuario
3. Agrega un mecanismo de reintento

## Problemas con contratos

### Contrato no desplegado

**Problema:** `LukasSDKError: CONTRACT_NOT_DEPLOYED`

**Solución:**
1. Verifica que estés en la red correcta
2. Comprueba si los contratos están desplegados en esta red
3. Para redes personalizadas, proporciona manualmente las direcciones de los contratos

### Falló la llamada al contrato

**Problema:** `LukasSDKError: CONTRACT_CALL_FAILED`

**Solución:**
1. Comprueba si existe el método del contrato
2. Verifica que tengas los permisos correctos
3. Asegúrate de pasar parámetros válidos
4. Comprueba si el contrato está pausado o tiene restricciones

### Falló la transacción

**Problema:** La transacción se revierte o falla

**Solución:**
1. Revisa el mensaje de error para conocer el motivo de la reversión:
   ```typescript
   try {
     const tx = await contractManager.transfer(to, amount);
     await tx.wait();
   } catch (error) {
     console.error('Transaction failed:', error.message);
   }
   ```
2. Causas comunes:
   - Saldo insuficiente
   - Asignación insuficiente
   - Límite de gas demasiado bajo
   - Deslizamiento demasiado alto
3. Verifica los parámetros de la transacción antes de enviarla

## Problemas de saldo y asignación

### Saldo insuficiente

**Problema:** `LukasSDKError: INSUFFICIENT_BALANCE`

**Solución:**
1. Comprueba el saldo antes de la transacción:
   ```typescript
   const balance = await contractManager.getBalance(address);
   if (BigInt(balance) < BigInt(amount)) {
     console.error('Insufficient balance');
   }
   ```
2. Asegúrate de comprobar la dirección correcta
3. Verifica que la cantidad tenga en cuenta los decimales

### Asignación insuficiente

**Problema:** `LukasSDKError: INSUFFICIENT_ALLOWANCE`

**Solución:**
1. Aprueba los tokens antes de usar transferFrom:
   ```typescript
   // First approve
   const approveTx = await contractManager.approve(spender, amount);
   await approveTx.wait();

   // Then transfer
   const transferTx = await contractManager.transferFrom(from, to, amount);
   await transferTx.wait();
   ```
2. Comprueba la asignación actual:
   ```typescript
   const allowance = await contractManager.getAllowance(owner, spender);
   console.log('Current allowance:', allowance.toString());
   ```

## Problemas de datos

### Dirección no válida

**Problema:** `LukasSDKError: INVALID_ADDRESS`

**Solución:**
1. Verifica el formato de la dirección (debe ser una dirección de Ethereum válida)
2. Usa las utilidades de ethers para validarla:
   ```typescript
   import { isAddress } from 'ethers';

   if (!isAddress(address)) {
     console.error('Invalid address');
   }
   ```
3. Comprueba que no haya errores tipográficos ni caracteres faltantes

### Cantidad no válida

**Problema:** `LukasSDKError: INVALID_AMOUNT`

**Solución:**
1. Asegúrate de que la cantidad sea un BigNumber válido
2. Comprueba que no haya valores negativos
3. Verifica la cantidad de decimales:
   ```typescript
   import { parseUnits } from 'ethers';

   const amount = parseUnits('100', 18); // 100 tokens with 18 decimals
   ```

### Datos desactualizados

**Problema:** Los feeds de precios o los datos parecen desactualizados

**Solución:**
1. Comprueba si hay feeds desactualizados:
   ```typescript
   const hasStale = await contractManager.hasStaleFeeds();
   if (hasStale) {
     console.warn('Some price feeds are stale');
   }
   ```
2. Desactiva el almacenamiento en caché para obtener datos en tiempo real:
   ```typescript
   const sdk = new LukasSDK({
     network: { chainId: 80002, name: 'amoy' },
     options: {
       enableCaching: false,
     },
   });
   ```
3. Reduce el tiempo de expiración de la caché:
   ```typescript
   options: {
     cacheTimeout: 5000, // 5 seconds
   }
   ```

## Problemas de rendimiento

### Tiempos de respuesta lentos

**Problema:** Los métodos del SDK tardan demasiado en responder

**Solución:**
1. Activa el almacenamiento en caché:
   ```typescript
   options: {
     enableCaching: true,
     cacheTimeout: 30000,
   }
   ```
2. Usa un endpoint RPC más rápido
3. Agrupa varias llamadas cuando sea posible
4. Comprueba la latencia de la red

### Costos de gas elevados

**Problema:** Las transacciones tienen costos de gas inesperadamente altos

**Solución:**
1. Comprueba el precio del gas antes de enviar la transacción:
   ```typescript
   const feeData = await provider.getFeeData();
   console.log('Gas price:', feeData.gasPrice);
   ```
2. Espera a que bajen los precios del gas
3. Usa la estimación de gas:
   ```typescript
   const estimatedGas = await contract.transfer.estimateGas(to, amount);
   ```

## Problemas de integración con React

### Error ReactCurrentDispatcher (corregido en v0.2.22)

**Problema:** `TypeError: can't access property "ReactCurrentDispatcher", h is undefined`

**Solución:**
Este problema se corrigió en la versión v0.2.22 del SDK. Actualiza a la versión más reciente:
```bash
npm install @lukas-protocol/sdk@^0.2.22
```

La corrección incluyó:
1. Externalizar `react/jsx-runtime` en la compilación del SDK
2. Usar la inicialización diferida del contexto para evitar llamadas a hooks durante la carga del módulo

### Errores de discrepancia de hidratación

**Problema:** El HTML del servidor y del cliente no coincide en los componentes del SDK

**Solución:**
1. Usa la directiva `'use client'` en los componentes que usan el SDK:
   ```typescript
   'use client';

   import { useLukasSDK } from '@lukas-protocol/sdk/react';
   ```
2. Para componentes con cálculos dinámicos, comprueba si ya se montaron:
   ```typescript
   const [mounted, setMounted] = useState(false);
   useEffect(() => { setMounted(true); }, []);
   if (!mounted) return null;
   ```

### Los hooks no funcionan

**Problema:** Los hooks de React no se actualizan o provocan errores

**Solución:**
1. Asegúrate de que el SDK esté inicializado correctamente en el contexto
2. Comprueba que la limpieza se realice correctamente:
   ```typescript
   useEffect(() => {
     const unsubscribe = sdk.onNetworkChange(handler);
     return () => unsubscribe();
   }, []);
   ```
3. Verifica la compatibilidad de la versión de React (se requiere React 16.8 o posterior)

### El estado no se actualiza

**Problema:** El estado del componente no se actualiza con los datos del SDK

**Solución:**
1. Maneja las operaciones asíncronas correctamente:
   ```typescript
   useEffect(() => {
     let mounted = true;

     async function fetchData() {
       const data = await sdk.getContractManager().getTokenInfo();
       if (mounted) {
         setTokenInfo(data);
       }
     }

     fetchData();
     return () => { mounted = false; };
   }, []);
   ```
2. Comprueba si hay condiciones de carrera
3. Usa los arreglos de dependencias adecuados

## Consejos para depurar

### Activa los registros de depuración

```typescript
const sdk = new LukasSDK({
  network: { chainId: 80002, name: 'amoy' },
  options: {
    logLevel: 'debug',
  },
});
```

### Comprueba el estado del SDK

```typescript
console.log('Initialized:', sdk.isInitialized());
console.log('Read-only:', sdk.isReadOnly());
console.log('Network:', sdk.getNetworkInfo());
console.log('Provider:', sdk.getProvider());
console.log('Signer:', sdk.getSigner());
```

### Inspecciona las direcciones de los contratos

```typescript
const addresses = sdk.getContractManager().getAddresses();
console.log('Contract addresses:', addresses);
```

### Supervisa los cambios de red

```typescript
sdk.onNetworkChange((networkInfo) => {
  console.log('Network changed:', networkInfo);
});

sdk.onNetworkMismatch((expected, actual) => {
  console.warn('Network mismatch:', { expected, actual });
});

sdk.startNetworkMonitoring();
```

## Obtener ayuda

Si sigues teniendo problemas:

1. **Consulta la documentación**: Revisa la [Referencia de la API](./api-reference.md) y los [Ejemplos](./examples.md)
2. **Busca problemas existentes**: Revisa los [problemas de GitHub](https://github.com/hashpass-tech/lukas-protocol/issues)
3. **Crea un nuevo problema** e incluye:
   - La versión del SDK
   - La red y el ID de cadena
   - Un fragmento de código que reproduzca el problema
   - Los mensajes de error y las trazas de pila
   - La versión del navegador o de Node.js
4. **Únete a la comunidad**: Haz preguntas en nuestro Discord o Telegram

## Mensajes de error comunes

| Mensaje de error | Causa | Solución |
|--------------|-------|----------|
| "Network not supported" | ID de cadena no válido | Usa una red compatible o proporciona contratos personalizados |
| "Signer required" | No hay una billetera conectada | Conecta un proveedor de billetera |
| "Insufficient balance" | No hay suficientes tokens | Comprueba el saldo antes de la transacción |
| "Insufficient allowance" | No hay suficientes tokens aprobados | Aprueba los tokens primero |
| "Transaction failed" | Reversión del contrato | Comprueba el motivo de la reversión y los parámetros |
| "Provider not available" | No hay una billetera instalada | Instala MetaMask u otra billetera |
| "Contract not deployed" | Red incorrecta | Cambia a la red correcta |
| "Invalid address" | Dirección con formato incorrecto | Verifica el formato de la dirección |
| "Network connection failed" | Problema de RPC | Comprueba el endpoint RPC y la conexión a Internet |
| "Unauthorized" | Faltan permisos | Comprueba el estado de autorización |
