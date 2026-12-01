# Natta Vascas

Web pública de Natta, construida con Next.js, React, TypeScript y Tailwind CSS.

Cobots gestiona el catálogo, los cupos, los pedidos, los comprobantes y los pagos. Las credenciales de Mercado Pago pertenecen al canal de Natta y se guardan cifradas en la base de Cobots. Este repositorio no tiene base de datos ni panel interno. Las rutas antiguas de `/interno` redirigen a Cobots.

## Desarrollo

```bash
npm install
cp .env.example .env
npm run dev
```

Configurar `COBOTS_API_URL` y una clave activa `COBOTS_STOREFRONT_API_KEY` del canal de Natta. La clave queda solo en el servidor. Una respuesta `401` de Cobots al consultar el catálogo indica que la clave es inválida, está inactiva o pertenece a otro canal.

## Recorrido del pedido

- `/pedido` consulta el catálogo y los cupos de Cobots y crea allí los pedidos.
- Mercado Pago Checkout Pro se prepara con las credenciales del canal guardadas en Cobots.
- Los pagos nuevos notifican directamente a Cobots. `/api/payments/webhook` sigue reenviando notificaciones firmadas de preferencias antiguas que todavía apuntan a Natta.
- `/comprobante/{codigo}` y `/estado-pedido` consultan los pedidos en Cobots, incluidos los históricos migrados.

## Cupones

Los cupones se administran en **Cobots → E-commerce → Publicaciones → abrir una publicación → Cupones**. Se puede definir un código, un porcentaje, una fecha de vencimiento opcional y pausar o activar el cupón. El alcance puede ser **Esta publicación** (el sabor y sus tamaños) o **Toda la compra**; los códigos para toda la compra aparecen también al abrir otras publicaciones.

Al comienzo del paso Pago de Natta, el cliente encuentra **Cupón de descuento (opcional)**, ingresa el código y lo aplica antes de crear el pedido. Si ya está en la pantalla de medios de pago, puede volver al resumen con el acceso **Volver al resumen para aplicar un cupón**. En el paso Pago, `/api/coupons` consulta a Cobots el total y los descuentos del pedido, aun sin cupón. Si ya hay una promoción, se usa el beneficio mayor. Si cambian la sucursal, la fecha o los productos del pedido, el resumen vuelve a cotizar y la confirmación envía a Cobots el total mostrado como `expectedSubtotal` para que lo valide. La seña, el saldo, Mercado Pago y el comprobante usan el total con descuento.

La integración requiere publicar ambos repositorios: Cobots debe incluir `/api/storefront/natta/coupons` y aceptar `couponCode` en sus pedidos. Esta implementación no crea ni activa campañas automáticamente; usa los cupones guardados en Cobots.

## Validación de los datos del pedido

El formulario y `/api/orders` comparten las reglas de `src/lib/order-validation.ts`. Se exige nombre, teléfono completo con código de área y email válido; los envíos requieren dirección con calle y altura. Se admiten teléfonos argentinos con formatos locales habituales e internacionales con prefijo de país, y se envían a Cobots en formato internacional. Los campos tienen los mismos límites de longitud que Cobots y las notas son opcionales (hasta 1000 caracteres).

Los errores aparecen junto al campo al salir de él o al intentar confirmar; el primer error recibe el foco. El servidor rechaza los datos inválidos antes de consultar a Cobots, incluso si se omite la validación del navegador. Estas comprobaciones validan estructura y formato: no acreditan la titularidad ni la existencia de una línea, casilla de email o domicilio.

## Verificación

```bash
npm run lint
npm test
npm run build
```

El contexto de marca y el material comercial están en `docs`.
