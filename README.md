# Riffo Music

Tienda de música: frontend Angular 21 + Tailwind CSS (este repositorio) que consume una API REST en `http://localhost:3000/api` (ver [docs/api-contract.md](docs/api-contract.md)).

## Puesta en marcha

```bash
npm install
npm start        # http://localhost:4200
npm test         # pruebas unitarias (Vitest)
npm run build    # build de producción en dist/
```

El front espera el backend en el puerto `3000` del mismo host (configurado en [src/environments/environment.ts](src/environments/environment.ts)).
Usuarios semilla: `demo@musicshop.com / Demo1234!` (CUSTOMER) y `admin@musicshop.com / Admin1234!` (ADMIN).

### Docker

```bash
docker compose up -d --build     # http://127.0.0.1:4200  (nginx sirviendo el build de producción)
docker compose down
```

- Imagen multi-etapa: Node 24 compila Angular y nginx (≈75 MB) sirve los estáticos con fallback a `index.html` para el router.
- Los valores de `src/environments/environment.ts` (API, WhatsApp, Spotify Client ID) quedan **fijados al construir** la imagen: si los cambias, reconstruye con `--build`.
- El front busca el backend en `<mismo host>:3000`. Publícalo en el **4200** (como hace el compose): el CORS del backend y el Redirect URI de Spotify (`http://127.0.0.1:4200/spotify/callback`) dependen de ese origen.

---

## Modelo de datos y relaciones

> El código del backend no está en este repositorio. Este modelo se deriva del contrato de la API ([docs/api-contract.md](docs/api-contract.md)) y de los modelos TypeScript del front. Los nombres exactos de tablas/columnas pueden variar levemente en el backend.

### Diagrama entidad-relación

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : "tiene sesiones"
    USER ||--o| CART : "tiene un carrito"
    USER ||--o{ ORDER : "realiza"
    CATEGORY ||--o{ PRODUCT : "agrupa"
    PRODUCT ||--o{ PRODUCT_IMAGE : "tiene"
    CART ||--o{ CART_ITEM : "contiene"
    PRODUCT ||--o{ CART_ITEM : "se agrega como"
    COUPON |o--o{ CART : "se aplica a"
    ORDER ||--|{ ORDER_ITEM : "congela"
    PRODUCT ||--o{ ORDER_ITEM : "se vende como"
    COUPON |o--o{ ORDER : "se canjea en"

    USER {
        id id PK
        string name
        string email UK
        string passwordHash
        enum role "CUSTOMER | ADMIN"
    }
    REFRESH_TOKEN {
        id id PK
        id userId FK
        string tokenHash
        string familyId "para revocar la familia"
        datetime expiresAt "7 dias"
        datetime revokedAt
    }
    CATEGORY {
        id id PK
        string name
        string slug UK
    }
    PRODUCT {
        id id PK
        id categoryId FK
        string name
        string description
        decimal price "precio de lista"
        int stock
        int discountPercent "0-100"
        datetime discountStartsAt
        datetime discountEndsAt
    }
    PRODUCT_IMAGE {
        id id PK
        id productId FK
        string url
        string storageKey
        int position
    }
    COUPON {
        id id PK
        string code UK
        enum type "PERCENT | FIXED"
        decimal value
        decimal minSubtotal
        int maxUses
        int usedCount
        datetime expiresAt
        bool active
    }
    CART {
        id id PK
        id userId FK,UK
        id couponId FK "opcional"
    }
    CART_ITEM {
        id cartId FK
        id productId FK
        int quantity
    }
    ORDER {
        id id PK
        id userId FK
        id couponId FK "opcional"
        string couponCode "copia congelada"
        enum status "PENDING | PAID | SHIPPED | CANCELLED"
        string shippingAddress
        decimal subtotal
        decimal discountTotal
        decimal total
        datetime createdAt
    }
    ORDER_ITEM {
        id orderId FK
        id productId FK
        string name "copia congelada"
        int quantity
        decimal unitPrice "congelado"
        decimal finalUnitPrice "congelado"
    }
```

### Relaciones en lenguaje llano

| Relación | Cardinalidad | Qué significa |
|---|---|---|
| **User → Cart** | 1 a 0..1 | Cada usuario tiene como máximo un carrito, guardado en el servidor (no en el navegador). |
| **User → Order** | 1 a N | Un usuario puede tener muchos pedidos; cada pedido pertenece a un solo usuario. |
| **User → RefreshToken** | 1 a N | Una fila por sesión/dispositivo. Se guarda el **hash**, nunca el token. Cada refresh rota el token; reusar uno viejo revoca toda la familia. |
| **Category → Product** | 1 a N | Un producto pertenece a una categoría. No se puede borrar una categoría con productos (`409 CONFLICT`). |
| **Product → ProductImage** | 1 a N | Las imágenes se ordenan por `position`; la primera es `imageUrl`. En BD solo hay `url` + `storageKey`, **nunca binarios** (el archivo vive en almacenamiento externo vía el puerto `ImageStorage`). |
| **Cart ↔ Product** (tabla `CART_ITEM`) | N a M | Un carrito tiene varios productos y un producto está en varios carritos. La tabla intermedia guarda la `quantity`. |
| **Order ↔ Product** (tabla `ORDER_ITEM`) | N a M | Igual que el carrito, pero los datos del ítem son una **copia congelada** (nombre y precios) para que el historial no cambie si el producto se edita. |
| **Coupon → Cart / Order** | 1 a N (opcional) | Un cupón puede estar aplicado a un carrito o canjeado en pedidos. Cada pedido consume un uso (`usedCount`). |

### Reglas de negocio ligadas a los datos

- **Precios siempre calculados en el servidor.** El front nunca envía precios.
  - `finalPrice` = `price` con `discountPercent` aplicado, solo dentro de la ventana `discountStartsAt`–`discountEndsAt`. Fuera de ella el descuento efectivo es 0.
  - Carrito: `subtotal` = suma a precio de lista · `discountTotal` = descuentos de producto + cupón · `total = subtotal - discountTotal`.
  - El cupón se aplica sobre el subtotal ya con descuentos de producto; `minSubtotal` se compara contra ese valor. Un cupón que deja de ser válido simplemente se omite.
- **Crear un pedido (`POST /orders`)** ocurre en una sola transacción: valida stock → descuenta `stock` → copia el carrito a `ORDER_ITEM` con precios congelados → registra el cupón → vacía el carrito.
- **Cancelar** (usuario: solo `PENDING`; admin: vía `PATCH /admin/orders/:id/status`) repone el stock y libera el uso del cupón. Un pedido `CANCELLED` no puede cambiar de estado.
- **Borrado protegido:** un producto con pedidos asociados no se puede eliminar (`409 CONFLICT`), porque `ORDER_ITEM` lo referencia.
- **Imágenes:** se suben con una URL firmada (`POST /media/upload-url`) y luego se registran (`POST /products/:id/images`).

### Estados de un pedido

```mermaid
stateDiagram-v2
    [*] --> PENDING: POST /orders
    PENDING --> PAID
    PAID --> SHIPPED
    PENDING --> CANCELLED: usuario o admin
    PAID --> CANCELLED: admin
    CANCELLED --> [*]
    SHIPPED --> [*]
```

---

## Estructura del frontend

Arquitectura por *features* en `src/app/`:

| Carpeta | Contenido |
|---|---|
| `core/` | Autenticación (servicio, guard, interceptor con refresh), layout (header, mini-player), integración Spotify |
| `features/catalog` | Listado con filtros/paginación y detalle de producto |
| `features/cart` | Carrito persistido en servidor y checkout |
| `features/orders` | Historial y detalle de pedidos |
| `features/auth` | Login y registro |
| `features/admin` | Gestión de productos y pedidos (rol `ADMIN`) |
| `shared/ui` | Componentes reutilizables (paginación, precio, spinner, mensajes) |

## Más información

- Contrato completo de la API: [docs/api-contract.md](docs/api-contract.md)
- [Angular CLI](https://angular.dev/tools/cli)
