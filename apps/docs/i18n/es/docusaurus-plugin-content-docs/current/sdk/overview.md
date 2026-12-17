# Descripción general del SDK de Lukas

import SDKVersion from '@site/src/components/SDKVersion';

**Versión actual:** <SDKVersion /> | [npm](https://www.npmjs.com/package/@lukas-protocol/sdk) | [GitHub](https://github.com/hashpass-tech/lukas-protocol/tree/main/packages/lukas-sdk)

El SDK de Lukas es una biblioteca completa de TypeScript que ofrece a los desarrolladores una interfaz clara y segura en cuanto a tipos para interactuar con los contratos inteligentes de Lukas Protocol.

## ¿Qué es el SDK de Lukas?

El SDK de Lukas abstrae la complejidad de las interacciones directas con la cadena de bloques y, al mismo tiempo, conserva toda la funcionalidad y flexibilidad. Está diseñado para funcionar sin problemas con aplicaciones web3 modernas y es compatible con varios proveedores de billetera, redes y operaciones de solo lectura y transaccionales.

## Redes compatibles

| Red | ID de cadena | Estado |
|---------|----------|--------|
| Red de prueba Polygon Amoy | 80002 | Configurada; los registros de despliegue son históricos y necesitan verificación en la red |
| Red de prueba Sepolia | 11155111 | Configurada con direcciones históricas; el estado en la red debe verificarse |
| Red principal de Polygon | 137 | Solo configuración de red; las direcciones de contratos LUKAS son marcadores de posición |

## Características principales

### 🔒 Seguridad de tipos
La compatibilidad completa con TypeScript y las definiciones de tipos exhaustivas permiten detectar errores durante la compilación y disfrutar de excelentes sugerencias de autocompletado en el IDE.

### 🌐 Compatibilidad con varias redes
Cambia fácilmente entre la red principal, las redes de prueba y las redes personalizadas. El SDK resuelve automáticamente las direcciones de los contratos.

### 🔄 Administración de redes
Detección, cambio y supervisión automáticos de redes. Recibe notificaciones cuando los usuarios cambien de red en su billetera.

### 💰 Operaciones con tokens
Interfaz completa para las operaciones con el token LUKAS, incluidas transferencias, aprobaciones, consultas de saldo y administración de asignaciones.

### 📊 Integración con el oráculo
Consulta el valor de referencia del LPI, la marca de tiempo de la fuente y las ponderaciones definidas por el proyecto. Algunos contratos conservan nombres heredados de “paridad”; indican desviaciones de precio y no implican un precio de mercado garantizado.

### 🏦 Operaciones con la bóveda
Interactúa con Stabilizer Vault para realizar operaciones de estabilización autorizadas y administrar garantías.

### ⚛️ Integración con React
Hooks de React y proveedores de contexto integrados para facilitar la integración con aplicaciones React.

### 🔄 Reintentos automáticos
Lógica de reintentos integrada con espera exponencial para manejar los problemas de red de forma controlada.

### ✅ Pruebas exhaustivas
Conjunto de pruebas exhaustivo, con pruebas basadas en propiedades, para garantizar la corrección en todos los rangos de entrada.

## Arquitectura

El SDK sigue una arquitectura por capas:

```
┌─────────────────────────────────────────┐
│        Application Layer                │
│   (React Hooks, Utilities, Examples)   │
├─────────────────────────────────────────┤
│         Service Layer                   │
│  (Token, Vault, Oracle Services)        │
├─────────────────────────────────────────┤
│          Core Layer                     │
│   (SDK Client, Contract Manager)        │
├─────────────────────────────────────────┤
│      Infrastructure Layer               │
│  (Provider, Network, Error Handling)    │
└─────────────────────────────────────────┘
```

## Componentes principales

### LukasSDK
El cliente principal del SDK coordina todas las operaciones y permite acceder a cada servicio.

### ContractManager
Administra las instancias de contratos, gestiona los cambios de red y permite acceder a los métodos de los contratos inteligentes.

### NetworkManager
Gestiona la configuración, el cambio, la detección y la supervisión de redes.

### ProviderManager
Administra la abstracción de proveedores de billetera y la detección de firmantes.

## Primeros pasos

¿Listo para empezar a desarrollar? Consulta la [Guía de instalación](./installation.md) para comenzar a usar el SDK de Lukas.

## Cambios en v0.2.22

- **Corregido:** Error ReactCurrentDispatcher en entornos Next.js y SSR
- **Corregido:** Problemas de discrepancia de hidratación con el contexto de React
- **Mejorado:** Inicialización diferida del contexto para una mejor compatibilidad con SSR
- **Mejorado:** Runtime JSX externo para evitar conflictos al empaquetar React

## ¿Necesitas ayuda?

- **Referencia de la API**: Consulta la [documentación de la API](./api-reference.md)
- **Ejemplos**: Revisa los [Ejemplos](./examples.md)
- **Solución de problemas**: Consulta la [Guía de solución de problemas](./troubleshooting.md)
- **GitHub**: [Reporta problemas o contribuye](https://github.com/hashpass-tech/lukas-protocol)
