# Retail Andes

Tienda de demostración de compra omnicanal con catálogo, inventario por tienda y pedidos conectados a Supabase.

## Conectar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. Abre **SQL Editor**, pega y ejecuta [`supabase/schema.sql`](supabase/schema.sql). Crea las tablas, políticas de lectura, datos de ejemplo y la función segura que registra pedidos y descuenta el inventario.
3. En **Project Settings → API**, copia la URL del proyecto y la clave pública `anon`/publishable.
4. Reemplaza los valores de `url` y `anonKey` en [`supabase-config.js`](supabase-config.js).
5. Sirve esta carpeta desde un servidor web estático y abre la página. El cliente Supabase se carga desde jsDelivr.

La clave `anon` está diseñada para estar en el navegador y no debe confundirse con la clave `service_role`, que nunca debe exponerse. Las políticas RLS permiten leer el catálogo y el inventario; los pedidos solo se crean mediante `place_order`. El precio se calcula en la base de datos y la transacción falla completa si no hay inventario disponible. No se procesa ni guarda información de tarjetas.

Si las credenciales aún no están configuradas, el catálogo de demostración sigue visible y el checkout avisa que Supabase es necesario para guardar el pedido.

## Imágenes de producto

Coloca en `assets/` las fotos JPG con estos nombres exactos: `refrigerador.jpg`, `smart-tv.jpg`, `set-ollas.jpg` y `sofa.jpg`. El catálogo, la ficha y el carro usarán las imágenes locales. Si falta alguna, se muestra el emoji de respaldo.

