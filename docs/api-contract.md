# Contrato API Riffo Music (fuente de verdad compartida) — v2

Base URL: http://localhost:3000/api  · JSON · errores: { "error": { "code": string, "message": string } }
CORS: permitir http://localhost:4200 (con credenciales).

## Módulos
- auth/users: registro, login, refresh token, logout, perfil
- catalog: productos, categorías, imágenes
- discounts: descuentos y cupones
- cart: carrito de compras persistido en servidor (por usuario)
- orders: órdenes
- media: abstracción de almacenamiento de imágenes (puerto `ImageStorage`)
- notifications: correos al cliente (puerto `EmailSender`; Brevo en producción, consola en desarrollo)

## Autenticación (access + refresh token)
- Access token JWT corto (15 min) en `Authorization: Bearer`.
- Refresh token opaco/rotativo (7 días): se guarda hasheado en BD, se entrega como cookie httpOnly `refresh_token` (y también en body para clientes no-browser). Cada refresh ROTA el token; reutilizar uno viejo revoca la familia.
- POST /auth/register {name,email,password}  -> { user, accessToken }
- POST /auth/login {email,password}          -> { user, accessToken }
- POST /auth/refresh (cookie)                -> { accessToken }   (401 `INVALID_REFRESH` si falla)
- POST /auth/logout (cookie)                 -> 204 (revoca refresh)
- GET  /auth/me (Bearer)                     -> User
- Roles: `CUSTOMER` | `ADMIN`. El frontend: interceptor que ante 401 hace /auth/refresh una vez y reintenta.

## Productos y categorías
- GET  /products?search=&category=&minPrice=&maxPrice=&onSale=&page=&pageSize=&sort= -> { items: Product[], total, page, pageSize }
- GET  /products/:id -> Product
- GET  /categories -> Category[]
- ADMIN: POST /products, PATCH /products/:id, DELETE /products/:id; POST/PATCH/DELETE /categories
- Imágenes (almacenamiento externo a futuro):
  - Product guarda `images: [{ id, url, storageKey, position }]`, nunca binarios en BD.
  - ADMIN: POST /products/:id/images {storageKey,url,alt?} registra una imagen ya subida; DELETE /products/:id/images/:imageId.
  - POST /media/upload-url (ADMIN) {filename,contentType} -> { uploadUrl, storageKey, publicUrl, fields? } — subida firmada. Con `fields` (Cloudinary): el cliente hace multipart POST a `uploadUrl` con esos campos + `file`; sin `fields`: PUT del binario. Implementaciones tras el puerto `ImageStorage`: `CloudinaryImageStorage` (si hay `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` en el entorno del backend) o `LocalImageStorage` (stub). El API Secret vive SOLO en el backend.

## Descuentos
- Descuento automático por producto: `discountPercent` (0-100) con ventana `discountStartsAt/discountEndsAt`; el precio final lo calcula el servidor (`finalPrice`).
- Cupones: GET /coupons/validate?code=XXX -> { code, type:'PERCENT'|'FIXED', value, minSubtotal? } ; ADMIN CRUD /coupons (code único, usos máximos, expiración, activo).

## Carrito (Bearer)
- GET    /cart -> Cart
- POST   /cart/items {productId, quantity}  (suma si existe)
- PATCH  /cart/items/:productId {quantity}  (0 elimina)
- DELETE /cart/items/:productId
- DELETE /cart (vaciar)
- POST   /cart/coupon {code} / DELETE /cart/coupon
- Cart { id, items:[{productId,name,imageUrl,quantity,unitPrice,finalUnitPrice}], subtotal, discountTotal, couponCode?, total }. Los precios SIEMPRE se calculan en servidor; valida stock.

## Órdenes (Bearer)
- POST /orders {shippingAddress?} -> Order  (crea desde el carrito, valida stock, descuenta stock en transacción, congela precios y cupón, vacía el carrito)
- GET  /orders -> Order[]   ·   GET /orders/:id -> Order
- POST /orders/:id/cancel (solo PENDING; repone stock)
- ADMIN: GET /admin/orders, PATCH /admin/orders/:id/status {status}
- Order { id, status:'PENDING'|'PAID'|'SHIPPED'|'CANCELLED', subtotal, discountTotal, couponCode?, total, createdAt, items:[{productId,name,quantity,unitPrice,finalUnitPrice}] }

## Tipos
Product { id, name, description, price, finalPrice, discountPercent, stock, images:[{id,url,position}], imageUrl (principal), category:Category, createdAt, updatedAt (ISO) }
Category { id, name, slug, icon, color }  // icon: '' | vinyl|guitar|drum|keyboard|headphones|mic|amp | URL http(s) de imagen subida; color: '' | #rrggbb (opcionales en POST/PATCH /categories)
User { id, name, email, role }

## Notas de implementación (backend) — aclaraciones/extensiones sobre v2
- Errores: además de los del contrato se usan los códigos `VALIDATION_ERROR` 400, `COUPON_INVALID` 400, `UNAUTHORIZED` 401, `INVALID_CREDENTIALS` 401, `INVALID_REFRESH` 401, `FORBIDDEN` 403 (rol), `NOT_FOUND` 404, `CONFLICT` 409, `INSUFFICIENT_STOCK` 409, `INTERNAL_ERROR` 500.
- El refresh token viaja **solo** en la cookie httpOnly `refresh_token` (path `/api/auth`, SameSite=Lax); `/auth/register` (201), `/auth/login` y `/auth/refresh` ya no lo devuelven en el body y `/auth/refresh` y `/auth/logout` no lo aceptan por body. Todas las llamadas del front deben usar `withCredentials`/`credentials: 'include'`.
- Product: `discountPercent` es el descuento EFECTIVO ahora (0 si fuera de la ventana); además se exponen `discountStartsAt`/`discountEndsAt` (ISO|null) y `images[].storageKey`. `images` ordenadas por `position`; `imageUrl` = primera imagen ('' si no hay).
- `GET /products`: `category` acepta slug o id; `minPrice`/`maxPrice` filtran por el precio de lista (`price`), no por `finalPrice`; `sort` ∈ `name|price_asc|price_desc|newest`; `onSale=true` = descuento vigente. `pageSize` máx. 50 (def. 12).
- ADMIN `POST /products` body: `{name,description,price,stock,categoryId,discountPercent?,discountStartsAt?,discountEndsAt?}`; las imágenes se registran luego con `POST /products/:id/images` (201 → `{id,url,storageKey,position}`). `DELETE` de producto con pedidos o de categoría con productos -> 409 `CONFLICT`. Borrados devuelven 204.
- Cupones: `GET /coupons/validate?code=` es público. ADMIN `GET/POST /coupons`, `PATCH/DELETE /coupons/:id` con `{code,type,value,minSubtotal?,maxUses?,expiresAt?,active?}`. El cupón se aplica sobre el subtotal ya con descuentos de producto y `minSubtotal` se compara contra ese subtotal.
- Cart: `subtotal` = suma a precio de lista; `discountTotal` = descuentos de producto + cupón; `total = subtotal - discountTotal`. Un cupón que deja de ser válido simplemente no se aplica (se omite `couponCode`).
- Order: se añade `userId`, `shippingAddress?` y `finalUnitPrice` por ítem; `createdAt` ISO. Cancelación (usuario: solo PENDING; admin: vía `PATCH /admin/orders/:id/status` con `CANCELLED`) repone stock y libera el uso del cupón; un pedido CANCELLED no puede cambiar de estado.
- `POST /media/upload-url` (ADMIN): `contentType` ∈ jpeg/png/webp/avif. Sin variables CLOUDINARY_* se usa `LocalImageStorage` (solo desarrollo: URL de subida firmada y con caducidad `PUT /api/media/local-upload/...`, archivos en `storage/uploads`, servidos en `/uploads/...`). Con ellas, las imágenes se suben directo a Cloudinary (`public_id` = `musicshop/products/<uuid>-<nombre>`).
- Usuarios semilla: `demo@musicshop.com / Demo1234!` (CUSTOMER), `admin@musicshop.com / Admin1234!` (ADMIN). Cupones semilla: `WELCOME10` (10%), `SAVE50` (−50 con subtotal ≥ 300), `EXPIRED20` (expirado).

## Notificaciones por correo
- `POST /notifications/email` (ADMIN) `{ to, subject, message }` -> 202 `{ sent: true, provider: 'brevo'|'console' }`. Envía con la plantilla de Riffo Music (el texto se escapa). Error de proveedor -> 500 `INTERNAL_ERROR`.
- Automáticas (best-effort: un fallo de correo NUNCA rompe el pedido): al crear un pedido se envía "Recibimos tu pedido" (con enlace de pago por WhatsApp si `STORE_WHATSAPP` está definido) y en cada cambio de estado (admin o cancelación del usuario) "Tu pedido #id: <estado>".
- Proveedor: con `BREVO_API_KEY` + `MAIL_FROM_EMAIL` (remitente verificado en Brevo) se envía por la API de Brevo; sin ellos se imprime en la consola del servidor.
