---
sidebar_position: 1
---

# ¿Qué es $LUKAS?

LUKAS (LKS) es una visión de moneda digital regional con un token que actualmente se prueba en testnets. Está diseñado para referenciar el LatAm Peso Index (LPI), definido por el proyecto, un cálculo ponderado de cinco precios de monedas. El LPI no es colateral ni un derecho de canje. Las entradas actuales de los mercados de pesos son sintéticas, no cotizaciones FX en vivo, y el repositorio no muestra estabilización de precio, reservas en pesos ni canjes para usuarios verificados en vivo. Esta visión no garantiza un precio de mercado ni un valor estable.

## Características principales

### Referencia de una canasta regional
El LPI usa las ponderaciones publicadas para BRL, MXN, COP, CLP y ARS. Es un indicador definido por el proyecto, no un índice cambiario oficial ni administrado de forma independiente.

### Ponderación explícita
Las ponderaciones canónicas son BRL 40%, MXN 30%, COP 15%, CLP 10% y ARS 5%. Son parámetros elegidos por el proyecto; no se derivan de cálculos del PIB ni del volumen de comercio.

### Contratos prototipo
El repositorio incluye código para el token, el oráculo, el hook, la bóveda y el reequilibrio. El nuevo hook y el ciclo completo de reequilibrio tienen cobertura de pruebas local, pero no se han desplegado en Sepolia. El diseño propuesto no garantiza que LUKAS se negocie al valor del LPI ni que se pueda canjear por monedas.

## Casos de uso potenciales

Estos son objetivos de diseño, no capacidades del producto garantizadas actualmente:

- Explorar integraciones de pagos transfronterizos en América Latina
- Comparar los precios de mercado del token con un indicador de referencia de monedas regionales
- Probar integraciones de finanzas descentralizadas en mercados sintéticos de pesos
