---
sidebar_position: 1
---

import CurrentVersions from '@site/src/components/CurrentVersions';

# Introducción a $LUKAS

Te damos la bienvenida a **$LUKAS**, un proyecto comunitario de token meme con una referencia de precio diseñada en torno a una canasta ponderada de monedas latinoamericanas.

<CurrentVersions />

## ¿Qué es $LUKAS?

El LatAm Peso Index (LPI), definido por el proyecto, combina los precios en USD de cinco monedas con las ponderaciones que se muestran a continuación. El LPI es una medida de referencia, no un índice cambiario oficial ni administrado de forma independiente. Los contratos y mercados de este repositorio son prototipos; no garantizan que LUKAS se negocie al valor de referencia ni que se pueda canjear por las monedas subyacentes.

### Composición de las monedas

- 🇧🇷 **BRL (real brasileño)**: 40%
- 🇲🇽 **MXN (peso mexicano)**: 30%
- 🇨🇴 **COP (peso colombiano)**: 15%
- 🇨🇱 **CLP (peso chileno)**: 10%
- 🇦🇷 **ARS (peso argentino)**: 5%

## Qué significa la referencia

La canasta ofrece al proyecto un indicador regional de precios transparente. No garantiza la estabilidad del mercado: el precio de mercado del token puede diferir del LPI, y el protocolo actual no tiene un flujo para depositar y canjear tokens por las monedas de la canasta.

## Enlaces rápidos

- 🌐 **Sitio web:** [lukas.lat](https://lukas.lat)
- 📦 **SDK:** [@lukas-protocol/sdk](https://www.npmjs.com/package/@lukas-protocol/sdk)
- 💻 **GitHub:** [hashpass-tech/lukas-protocol](https://github.com/hashpass-tech/lukas-protocol)

## Documentación

### Protocolo
- [Descripción general del protocolo](./protocol/overview) - Arquitectura, alcance y límites actuales
- [Tokenómica](./protocol/tokenomics) - Suministro del token, canasta y diseño del reequilibrio
- [Arquitectura](./protocol/architecture) - Diseño técnico y registros de despliegue
- [Hoja de ruta](./protocol/roadmap) - Estado actual de la implementación y condiciones pendientes
- [Integraciones](./protocol/integrations) - Integraciones externas y su estado

### Primeros pasos
- [¿Qué es $LUKAS?](./getting-started/what-is-lukas)
- [Cómo funciona](./getting-started/how-it-works)

### Contenido técnico
- [Contratos inteligentes](./contracts/overview)
- [Despliegues de contratos](./contracts/deployments)
- [Pools de referencia de pesos en Sepolia](./contracts/sepolia-peso-pools) - tokens sintéticos registrados, AMM, liquidez y estado del TWAP
- [Instalación del SDK](./sdk/installation)
