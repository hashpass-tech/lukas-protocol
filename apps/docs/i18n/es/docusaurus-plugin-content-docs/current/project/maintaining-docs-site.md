# Mantenimiento del sitio de documentación

## Iniciar un servidor de desarrollo local por idioma

Docusaurus sirve un idioma por servidor de desarrollo. Todos los scripts del workspace usan el puerto `3001`; ejecuta un solo idioma de documentación a la vez:

| Idioma | Comando | URL local |
| --- | --- | --- |
| Inglés | `pnpm dev:docs` | `http://localhost:3001/documentation/` |
| Español | `pnpm dev:docs:es` | `http://localhost:3001/documentation/es/` |
| Portugués brasileño | `pnpm dev:docs:pt` | `http://localhost:3001/documentation/pt/` |

La raíz de cada idioma redirige a la página de introducción correspondiente. Detén el servidor de documentación actual antes de iniciar otro idioma en el puerto `3001`. `pnpm dev:all` inicia el sitio de documentación en inglés junto con la aplicación web.

Los comandos de inicio en español y portugués limpian el estado generado por Docusaurus antes de compilar cada idioma, para reconstruir las rutas y los metadatos de los documentos traducidos. Detén cualquier servidor existente en el puerto `3001` y usa `pnpm dev:docs:es` para español o `pnpm dev:docs:pt` para portugués. El comando predeterminado `pnpm dev:docs` solo sirve inglés. Reinicia el servidor del idioma correspondiente después de cambiar traducciones o si un paquete antiguo muestra un error de ruta o metadatos.

Si el puerto `3001` ya está en uso, indica un puerto alternativo para el nuevo servidor, por ejemplo `PORT=3901 pnpm dev:docs:pt`.

## Añadir y actualizar traducciones

El Markdown en inglés está en `apps/docs/docs/`. Guarda cada página traducida en la ruta correspondiente bajo `apps/docs/i18n/es/docusaurus-plugin-content-docs/current/` o `apps/docs/i18n/pt/docusaurus-plugin-content-docs/current/`. Conserva el código, las direcciones, los comandos y los destinos de los enlaces al traducir los encabezados, la prosa y las etiquetas que ve el usuario.

Los términos legales y las páginas de privacidad tienen una sola fuente en `packages/legal-content/`; `pnpm dev:docs:*` y la compilación de documentación sincronizan automáticamente esos archivos traducidos.

Para las cadenas de la interfaz de Docusaurus, genera las claves que falten con:

```bash
pnpm --filter docs exec docusaurus write-translations --locale es
pnpm --filter docs exec docusaurus write-translations --locale pt
```

Luego traduce los mensajes JSON generados en `apps/docs/i18n/<locale>/`. No dejes en los archivos localizados mensajes en inglés que se hayan generado.

## Verificar la cobertura y compilar

Antes de publicar, ejecuta la comprobación de cobertura de traducciones y compila todos los idiomas configurados:

```bash
pnpm docs:translations:check
pnpm --filter docs build
```
