# Activar pagos de prueba con Flow

El proyecto usa Flow en modo sandbox. Las claves se guardan como secretos de una Edge Function de Supabase; nunca deben escribirse en `app.js`, `index.html` ni `supabase-config.js`.

## Antes de comenzar

Necesitas una cuenta de Flow con credenciales de integración de pruebas, Supabase CLI instalado y acceso al proyecto Supabase configurado en `supabase-config.js`. El sitio debe abrirse desde una dirección web (por ejemplo, `http://localhost`), porque Flow necesita volver a una URL; abrir `index.html` como `file://` no sirve.

## Preparar Supabase

1. En el SQL Editor del proyecto Supabase, ejecuta `schema.sql` si aún no está aplicado.
2. Ejecuta `flow-payments.sql` una vez. Crea el registro privado de transacciones y una operación idempotente para no duplicar pedidos.
3. En una consola, entra a la carpeta `Retail_Andes`, vincula el proyecto y agrega las credenciales sandbox. Reemplaza los valores por las credenciales privadas de tu cuenta; no las compartas en el informe ni en el repositorio. `FLOW_RETURN_URL` debe apuntar a la raíz de la demo servida por HTTP/HTTPS, por ejemplo `http://localhost:5500/` mientras pruebas localmente.

```powershell
supabase login
supabase link --project-ref sgkhjguzeyobkcczetpe
supabase secrets set FLOW_API_KEY="TU_API_KEY_SANDBOX" FLOW_SECRET_KEY="TU_SECRET_KEY_SANDBOX" FLOW_RETURN_URL="http://localhost:5500/"
supabase functions deploy flow-payment --no-verify-jwt
```

La URL de confirmación queda configurada como `https://sgkhjguzeyobkcczetpe.supabase.co/functions/v1/flow-payment?action=confirmation`. La función consulta el estado directamente a Flow y registra el pedido sólo cuando el pago aparece aprobado.

## Probar

Abre el proyecto desde un servidor web local o desde el hosting de la demo, agrega un producto, completa los datos y pulsa **Continuar a Flow**. Flow Sandbox muestra su propia pantalla de prueba. Usa los medios de pago que indique tu panel/documentación sandbox y vuelve a Retail Andes; la página consultará el estado firmado a Flow. Una transacción aprobada crea el pedido y descuenta stock mediante la función existente.

Si Flow Sandbox rechaza la URL de retorno local, publica temporalmente la demo bajo HTTPS y prueba desde esa dirección. La URL de confirmación de Supabase sí es pública y HTTPS.

## Alcance de esta integración

Las solicitudes de creación y consulta usan `https://sandbox.flow.cl/api`. El prototipo no almacena datos de tarjeta. No es una integración de producción: antes de pasar a producción hay que usar las credenciales y endpoint de producción, validar controles adicionales y completar la configuración comercial de Flow.
