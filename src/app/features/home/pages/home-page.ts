import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map, of, switchMap } from 'rxjs';
import { t } from '../../../core/i18n/i18n';
import { errorMessage } from '../../../core/api/api-client';
import { Spinner } from '../../../shared/ui/spinner';
import { StateMessage } from '../../../shared/ui/state-message';
import { CartService } from '../../cart/data-access/cart.service';
import { ProductCard } from '../../catalog/components/product-card';
import { CatalogService } from '../../catalog/data-access/catalog.service';
import { Product } from '../../catalog/models/catalog.models';
import { RevealDirective } from '../reveal.directive';
import { Turntable } from '../components/turntable';
import { AlbumCascade } from '../components/album-cascade';

const bars = (n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => ({
    dur: 0.8 + (((i * 37 + seed) % 11) / 11) * 1.1,
    delay: -(((i * 53 + seed) % 17) / 17) * 2,
    peak: 0.35 + (((i * 29 + seed) % 13) / 13) * 0.65,
  }));

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ProductCard, Spinner, StateMessage, RevealDirective, Turntable, AlbumCascade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <!-- 1. HERO -->
    <section appReveal class="hero relative isolate overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950" aria-labelledby="hero-title">
      <img [src]="img(photos.hero, 1600)" alt="" width="1600" height="900" loading="eager" fetchpriority="high" (error)="imgFail($event)" class="absolute inset-0 -z-20 size-full bg-zinc-900 object-cover" />
      <div class="absolute inset-0 -z-10 bg-gradient-to-r from-black/95 via-black/80 to-black/55" aria-hidden="true"></div>
      <div class="eq absolute inset-x-0 bottom-0 -z-10 flex h-3/4 items-end gap-1 px-2 sm:gap-1.5" aria-hidden="true">
        @for (b of heroBars; track $index) {
          <span class="bar inf" [style.--d.s]="b.dur" [style.--dl.s]="b.delay" [style.--h]="b.peak"></span>
        }
      </div>
      <div class="grid items-center gap-8 px-[clamp(1.25rem,4vw,4rem)] py-[clamp(2rem,6vw,5rem)] md:min-h-[clamp(26rem,55svh,46rem)] md:grid-cols-[1.2fr_1fr] md:gap-[clamp(2rem,4vw,5rem)]">
        <div>
          <p class="hero-fade text-sm font-medium uppercase tracking-[0.2em] text-accent" style="--dl: 100ms">{{ t('Instrumentos · Vinilos · Estudio', 'Instruments · Vinyl · Studio') }}</p>
          <h1 id="hero-title" class="mt-4 font-display text-[clamp(2.75rem,1.5rem+6vw,7.5rem)] leading-[0.95] tracking-tight text-zinc-50">
            @for (w of titleWords; track $index) {
              <span class="mask"><span class="word" [style.--i]="$index">{{ w }}</span></span>{{ ' ' }}
            }
          </h1>
          <p class="hero-fade mt-6 max-w-[48ch] text-[clamp(1rem,0.9rem+0.5vw,1.375rem)] text-zinc-300" style="--dl: 650ms">
            {{ t('Tu sonido empieza aquí. Guitarras, teclados, audio y más, con atención cercana y precios claros.', 'Your sound starts here. Guitars, keyboards, audio and more, with personal service and clear prices.') }}
          </p>
          <div class="hero-fade mt-8 flex flex-wrap items-center gap-4" style="--dl: 800ms">
            <a #cta routerLink="/catalog" class="magnetic inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-base font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-hover"
              (pointermove)="magnet($event, cta)" (pointerleave)="unmagnet(cta)">
              {{ t('Explorar el catálogo', 'Browse the catalog') }} <span aria-hidden="true">→</span>
            </a>
            <a routerLink="/catalog" [queryParams]="{ onSale: 'true' }" class="rounded-full px-4 py-3 text-base font-medium text-zinc-200 underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Ver ofertas', 'See deals') }}</a>
          </div>
        </div>

        <app-turntable />
      </div>
    </section>

    <!-- 2. MARQUEE -->
    <section appReveal class="marquee my-[clamp(2rem,5vw,4rem)] overflow-hidden" [attr.aria-label]="t('Géneros e instrumentos', 'Genres and instruments')">
      <p class="sr-only">{{ t('Guitarras, teclados, batería, estudio, DJ, vinilos, bajos, cuerdas, vientos y accesorios.', 'Guitars, keyboards, drums, studio, DJ, vinyl, basses, strings, winds and accessories.') }}</p>
      @for (row of rows; track $index) {
        <div class="row mb-3 flex w-max gap-3 inf" [class.rev]="$index === 1" aria-hidden="true">
          @for (copy of [0, 1]; track copy) {
            <div class="flex shrink-0 gap-3">
              @for (g of row; track $index) {
                <span class="chip whitespace-nowrap rounded-full border border-zinc-700 bg-zinc-900 px-6 py-3 font-display text-[clamp(1.5rem,1rem+2vw,2.5rem)] text-zinc-100">
                  {{ g }} <span class="text-accent">♪</span>
                </span>
              }
            </div>
          }
        </div>
      }
    </section>

    <!-- 3. SOUND WAVE + BENEFITS -->
    <section #waveSection class="my-[var(--space-section)]" aria-labelledby="why-title">
      <h2 id="why-title" appReveal class="reveal mx-auto max-w-2xl text-center font-display text-[clamp(1.875rem,1.2rem+2.6vw,3.5rem)] text-zinc-50">{{ t('Cada nota cuenta, también la compra', 'Every note counts, and so does your purchase') }}</h2>
      <svg class="wave my-6 block h-20 w-full text-accent sm:h-28" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 60 C 40 60 50 10 100 10 S 160 110 200 110 S 260 20 300 20 S 360 100 400 100 S 450 40 500 40 S 560 90 600 90 S 650 55 700 55 S 760 80 800 80 S 860 30 900 30 S 960 95 1000 95 S 1060 45 1100 45 S 1160 60 1200 60"
          fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke" pathLength="1" #wavePath />
      </svg>
      <ul class="grid gap-5 md:grid-cols-3">
        @for (b of benefits; track $index) {
          <li appReveal class="reveal" [style.--i]="$index">
            <div class="bcard relative h-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <span aria-hidden="true" class="bglow"></span>
              <span aria-hidden="true" class="bicon relative grid size-10 place-items-center rounded-full bg-accent text-lg text-black">{{ b.icon }}</span>
              <h3 class="relative mt-4 font-display text-2xl text-zinc-50">{{ b.title }}</h3>
              <p class="relative mt-2 text-zinc-300">{{ b.text }}</p>
              <span aria-hidden="true" class="bline"></span>
            </div>
          </li>
        }
      </ul>
    </section>

    <!-- 4. CATEGORIES -->
    <section class="my-[var(--space-section)]" aria-labelledby="cats-title">
      <h2 id="cats-title" appReveal class="reveal font-display text-[clamp(1.875rem,1.2rem+2.6vw,3.5rem)] text-zinc-50">{{ t('Nuestras categorías', 'Our categories') }}</h2>
      <div class="mt-6">
        @if (categories.isLoading()) {
          <app-spinner [label]="t('Cargando categorías…', 'Loading categories…')" />
        } @else if (categories.error()) {
          <app-state-message kind="error" [title]="t('No pudimos cargar las categorías', 'We couldn’t load the categories')" [message]="catError()" [actionLabel]="t('Reintentar', 'Retry')" (action)="categories.reload()" />
        } @else if ((categories.value() ?? []).length === 0) {
          <app-state-message [title]="t('Aún no hay categorías', 'No categories yet')" [message]="t('Vuelve pronto, estamos afinando el catálogo.', 'Come back soon, we are fine-tuning the catalog.')" />
        } @else {
          <ul class="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 4xl:grid-cols-6">
            @for (c of categories.value(); track c.id) {
              <li appReveal class="reveal" [style.--i]="$index">
                <a routerLink="/catalog" [queryParams]="{ category: c.slug }" class="cat group relative isolate flex h-[clamp(9rem,12vw,13rem)] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">
                  <img [src]="c.photoUrl || img(catPhoto(c.slug, c.name), 600)" alt="" width="600" height="400" loading="lazy" (error)="imgFail($event)" class="cat-img absolute inset-0 -z-20 size-full bg-zinc-900 object-cover" />
                  <span class="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/55 to-black/30" aria-hidden="true"></span>
                  <span class="break-words font-display text-[clamp(1.375rem,1rem+1vw,1.875rem)] text-zinc-50">{{ c.name }}</span>
                  <span class="text-sm text-zinc-200">{{ t('Ver productos', 'View products') }} <span aria-hidden="true">→</span></span>
                  <span class="mini-eq" aria-hidden="true">
                    @for (n of [0, 1, 2, 3]; track n) {
                      <span [style.--n]="n"></span>
                    }
                  </span>
                </a>
              </li>
            }
          </ul>
        }
      </div>
    </section>

    <!-- 5. OFFERS -->
    <section class="my-[var(--space-section)]" aria-labelledby="offers-title">
      <div class="flex items-end justify-between gap-4">
        <h2 id="offers-title" appReveal class="reveal font-display text-[clamp(1.875rem,1.2rem+2.6vw,3.5rem)] text-zinc-50">{{ t('En oferta ahora', 'On sale now') }}</h2>
        <a routerLink="/catalog" [queryParams]="{ onSale: 'true' }" class="shrink-0 rounded text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover">{{ t('Ver todas', 'See all') }}</a>
      </div>
      @if (addedMessage()) {
        <p role="status" class="mt-4 rounded-lg bg-emerald-950 px-4 py-2 text-sm text-emerald-300">{{ addedMessage() }}</p>
      }
      @if (cartError()) {
        <p role="alert" class="mt-4 rounded-lg bg-red-950 px-4 py-2 text-sm text-red-200">{{ cartError() }}</p>
      }
      <div class="mt-6">
        @if (offers.isLoading()) {
          <app-spinner [label]="t('Cargando ofertas…', 'Loading deals…')" />
        } @else if (offers.error()) {
          <app-state-message kind="error" [title]="t('No pudimos cargar las ofertas', 'We couldn’t load the deals')" [message]="offerError()" [actionLabel]="t('Reintentar', 'Retry')" (action)="offers.reload()" />
        } @else if ((offers.value()?.items ?? []).length === 0) {
          <app-state-message [title]="t('Sin ofertas por ahora', 'No deals right now')" [message]="t('Estamos preparando nuevos descuentos.', 'New discounts are on the way.')" />
        } @else {
          <ul class="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" [attr.aria-label]="t('Productos en oferta', 'Products on sale')">
            @for (p of offers.value()!.items; track p.id) {
              <li appReveal class="reveal" [style.--i]="$index">
                <app-product-card [product]="p" (add)="addToCart($event)" />
              </li>
            }
          </ul>
        }
      </div>
    </section>

    <app-album-cascade />

    <!-- 5b. FEATURED CARD -->
    <section class="my-[var(--space-section)]" aria-labelledby="feat-title">
      <h2 id="feat-title" appReveal class="reveal font-display text-[clamp(1.875rem,1.2rem+2.6vw,3.5rem)] text-zinc-50">{{ t('Así se ve un producto en la tienda', 'How a product looks in the store') }}</h2>
      <div class="mt-6">
        @if (featured.isLoading()) {
          <app-spinner [label]="t('Cargando producto destacado…', 'Loading featured product…')" />
        } @else if (featured.error()) {
          <app-state-message kind="error" [title]="t('No pudimos cargar el producto destacado', 'We couldn’t load the featured product')" [message]="featError()" [actionLabel]="t('Reintentar', 'Retry')" (action)="featured.reload()" />
        } @else if (featured.value(); as p) {
          <div class="grid items-center gap-8 md:grid-cols-2">
            <div appReveal class="reveal tilt-wrap mx-auto w-full max-w-md" (pointermove)="tilt($event, tiltEl)" (pointerleave)="untilt(tiltEl)">
              <div #tiltEl class="tilt">
                <app-product-card [product]="p" (add)="addToCart($event)" />
              </div>
            </div>
            <div appReveal class="reveal text-zinc-300" style="--i: 2">
              <h3 class="font-display text-3xl text-zinc-50">{{ t('Cómo leer la tarjeta', 'How to read the card') }}</h3>
              <dl class="mt-4 space-y-4">
                <div><dt class="font-semibold text-zinc-100">{{ t('Precio', 'Price') }}</dt><dd>{{ t('El precio final ya incluye el descuento vigente; el precio de lista aparece tachado.', 'The final price already includes the current discount; the list price is struck through.') }}</dd></div>
                <div><dt class="font-semibold text-zinc-100">{{ t('Descuento', 'Discount') }}</dt><dd>{{ t('El porcentaje es el efectivo ahora mismo y se calcula en el servidor.', 'The percentage is the one in effect right now, calculated on the server.') }}</dd></div>
                <div><dt class="font-semibold text-zinc-100">Stock</dt><dd>{{ t('Con existencias puedes añadirlo al carrito; si no, verás la etiqueta «Agotado».', 'If it is in stock you can add it to the cart; otherwise you will see the "Sold out" label.') }}</dd></div>
              </dl>
            </div>
          </div>
        } @else {
          <app-state-message [title]="t('Sin productos destacados', 'No featured products')" [message]="t('Pronto tendremos novedades.', 'New arrivals coming soon.')" />
        }
      </div>
    </section>

    <!-- 5c. ABOUT -->
    <section class="my-[var(--space-section)]" aria-labelledby="about-title">
      <div class="relative isolate mx-auto max-w-3xl text-center">
        <div class="pointer-events-none absolute left-1/2 top-0 -z-10 size-72 -translate-x-1/2 -translate-y-1/3 rounded-full bg-accent/15 blur-3xl" aria-hidden="true"></div>

        <p appReveal class="reveal flex items-center justify-center gap-3 text-xs font-medium uppercase tracking-[0.3em] text-accent">
          <span class="h-px w-8 bg-accent/50" aria-hidden="true"></span>{{ t('Quiénes somos', 'About us') }}<span class="h-px w-8 bg-accent/50" aria-hidden="true"></span>
        </p>
        <h2 id="about-title" appReveal class="reveal mt-4 font-display text-[clamp(2.25rem,1.3rem+3.6vw,4.25rem)] leading-[1.02] text-zinc-50" style="--i: 1">
          {{ t('Hecha por', 'Made by') }} <span class="text-accent">{{ t('músicos', 'musicians') }}</span>,<br class="hidden sm:block" /> {{ t('para músicos', 'for musicians') }}
        </h2>
        <p appReveal class="reveal mx-auto mt-5 max-w-[56ch] text-[clamp(1rem,0.9rem+0.5vw,1.2rem)] leading-relaxed text-zinc-300" style="--i: 2">
          {{ t('En Riffo Music creemos que cada persona tiene un sonido propio. Por eso reunimos instrumentos, accesorios y equipos de audio para quienes recién empiezan, para quienes ya tocan en tarima y para quienes producen desde casa. Te asesoramos para que elijas lo que de verdad necesitas, sin complicaciones. Entra, prueba, escucha y llévate tu próximo instrumento.', 'At Riffo Music we believe everyone has their own sound. That is why we bring together instruments, accessories and audio gear for beginners, for those already playing on stage and for home producers. We help you choose what you really need, with no hassle. Come in, try, listen and take your next instrument home.') }}
        </p>

        <ul appReveal class="reveal mx-auto mt-7 flex max-w-full flex-wrap justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70 text-sm text-zinc-200 sm:rounded-full" style="--i: 3" [attr.aria-label]="t('Lo que encontrarás', 'What you’ll find')">
          @for (label of aboutTags; track $index) {
            <li class="flex items-center gap-2 px-4 py-2.5 sm:px-5">
              <span class="size-1.5 rounded-full bg-accent" aria-hidden="true"></span>{{ label }}
            </li>
          }
        </ul>
      </div>

      <ul class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:grid-rows-2" [attr.aria-label]="t('Galería de la tienda', 'Store gallery')">
        @for (a of aboutPhotos; track a.id) {
          <li appReveal class="reveal group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900" [class]="a.cls" [style.--i]="$index + 1">
            <img [src]="img(a.id, 1000)" [alt]="a.alt" width="1000" height="750" loading="lazy" (error)="imgFail($event)" class="size-full min-h-48 bg-zinc-900 object-cover transition duration-700 ease-out group-hover:scale-105" />
            <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" aria-hidden="true"></div>
            <a [routerLink]="['/catalog']" [queryParams]="{ search: a.search }" class="absolute inset-0 flex flex-col justify-end p-4 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-accent-hover sm:p-5">
              <span class="text-xs font-medium uppercase tracking-[0.2em] text-accent">{{ a.tag }}</span>
              <span class="mt-1 font-display text-lg leading-tight text-zinc-50 sm:text-xl">{{ a.title }}</span>
              <span class="mt-1 text-sm text-zinc-200 opacity-100 transition duration-300 sm:translate-y-1 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100">{{ t('Ver en el catálogo →', 'View in catalog →') }}</span>
            </a>
          </li>
        }
      </ul>

      <ul class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        @for (v of values; track $index; let i = $index) {
          <li appReveal class="reveal group rounded-2xl border border-zinc-800 bg-zinc-900 p-5 transition duration-300 hover:-translate-y-1 hover:border-accent/60" [style.--i]="i + 2">
            <span class="grid size-10 place-items-center rounded-full bg-accent/15 font-display text-sm text-accent" aria-hidden="true">0{{ i + 1 }}</span>
            <h3 class="mt-4 font-display text-2xl text-zinc-50">{{ v.title }}</h3>
            <p class="mt-2 text-sm text-zinc-300">{{ v.text }}</p>
          </li>
        }
      </ul>

      <div appReveal class="reveal mt-6 overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-emerald-950/40 via-zinc-900 to-zinc-900 p-5 sm:p-7" style="--i: 6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 class="font-display text-2xl text-zinc-50">{{ t('¿Dudas? Hablemos', 'Questions? Let’s talk') }}</h3>
            <p class="mt-1 text-sm text-zinc-300">{{ t('Te ayudamos a elegir tu próximo instrumento.', 'We help you choose your next instrument.') }} <span class="text-zinc-400">{{ t('(Datos de ejemplo, editables.)', '(Sample data, editable.)') }}</span></p>
          </div>
          <a href="mailto:hola&#64;musicshop.example" class="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-hover sm:w-auto">{{ t('Escríbenos', 'Email us') }}</a>
        </div>
        <dl class="mt-5 grid gap-4 border-t border-zinc-800 pt-5 text-sm sm:grid-cols-3">
          <div><dt class="text-xs uppercase tracking-wide text-zinc-400">{{ t('Correo', 'Email') }}</dt><dd class="mt-1 text-zinc-100">hola&#64;musicshop.example</dd></div>
          <div><dt class="text-xs uppercase tracking-wide text-zinc-400">{{ t('Teléfono', 'Phone') }}</dt><dd class="mt-1 text-zinc-100">+00 000 000 000</dd></div>
          <div><dt class="text-xs uppercase tracking-wide text-zinc-400">{{ t('Horario', 'Hours') }}</dt><dd class="mt-1 text-zinc-100">{{ t('Lun–Vie 9:00–18:00 · Sáb 10:00–14:00', 'Mon–Fri 9:00–18:00 · Sat 10:00–14:00') }}</dd></div>
        </dl>
      </div>
    </section>

    <!-- 6. FINAL CTA -->
    <section appReveal class="cta group relative isolate mb-4 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 px-[clamp(1.25rem,4vw,4rem)] py-[clamp(3rem,8vw,7rem)] text-center" aria-labelledby="cta-title">
      <img [src]="img(photos.cta, 1400)" alt="" width="1400" height="700" loading="lazy" (error)="imgFail($event)" class="absolute inset-0 -z-20 size-full bg-zinc-900 object-cover" />
      <div class="absolute inset-0 -z-10 bg-linear-to-b from-black/80 via-black/60 to-black/85" aria-hidden="true"></div>
      <div class="cta-eq absolute inset-x-0 bottom-0 -z-10 flex h-2/5 items-end justify-between gap-1 px-[clamp(1rem,3vw,3rem)]" aria-hidden="true">
        @for (b of ctaBars; track $index) {
          <span class="bar2" [style.--d.s]="b.dur" [style.--dl.s]="b.delay" [style.--h]="b.peak"></span>
        }
      </div>
      <h2 id="cta-title" class="mx-auto max-w-3xl font-display text-[clamp(2.25rem,1.4rem+3.5vw,4.75rem)] leading-[1.05] text-zinc-50">{{ t('Sube el volumen a tu próximo proyecto', 'Turn up the volume on your next project') }}</h2>
      <p class="mx-auto mt-4 max-w-[48ch] text-zinc-300">{{ t('Mira todo el catálogo y encuentra el instrumento que te falta.', 'Explore the whole catalog and find the instrument you are missing.') }}</p>
      <a routerLink="/catalog" class="cta-btn mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-8 py-4 text-base font-semibold text-black hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-hover">
        {{ t('Ir al catálogo', 'Go to catalog') }} <span aria-hidden="true">→</span>
      </a>
    </section>
  `,
  styles: `
    :host {
      --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
      --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
      animation: page-in 240ms var(--ease-out) both;
    }
    @keyframes page-in {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: none; }
    }

    /* Generic one-shot reveal, staggered by --i (60ms) */
    .reveal {
      opacity: 0;
      transform: translateY(24px) scale(0.97);
      transition: opacity 600ms var(--ease-out), transform 600ms var(--ease-out);
      transition-delay: calc(var(--i, 0) * 60ms);
    }
    .reveal.in { opacity: 1; transform: none; }
    .bcard { transition: transform 260ms cubic-bezier(0.23, 1, 0.32, 1), border-color 200ms ease; }
    .bglow {
      position: absolute; inset: 0; opacity: 0; pointer-events: none;
      background: radial-gradient(120% 90% at 0% 0%, rgba(29, 185, 84, 0.22), transparent 60%);
      transition: opacity 300ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    .bicon { transition: transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1); }
    .bline {
      position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: #1db954;
      transform: scaleX(0); transform-origin: left; transition: transform 380ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    @media (hover: hover) and (pointer: fine) {
      .bcard:hover { transform: translateY(-6px); border-color: #1db954; }
      .bcard:hover .bglow { opacity: 1; }
      .bcard:hover .bicon { transform: translateY(-2px) rotate(-12deg) scale(1.12); }
      .bcard:hover .bline { transform: scaleX(1); }
    }
    .bcard:active { transform: translateY(-2px) scale(0.99); }
    @media (prefers-reduced-motion: reduce) {
      .bcard, .bicon, .bline { transition: none; }
      .bcard:hover, .bcard:hover .bicon { transform: none; }
    }

    /* Pause infinite animations off-screen */
    [data-vis='0'] .inf, [data-vis='0'] .bar, [data-vis='0'] .arm { animation-play-state: paused; }

    /* HERO */
    .mask { display: inline-block; overflow: hidden; vertical-align: top; padding-bottom: 0.12em; margin-bottom: -0.12em; }
    .word { display: inline-block; transform: translateY(110%); animation: word-in 700ms var(--ease-out) forwards; animation-delay: calc(150ms + var(--i) * 70ms); }
    @keyframes word-in { to { transform: none; } }
    .hero-fade { opacity: 0; transform: translateY(12px); animation: fade-up 600ms var(--ease-out) forwards; animation-delay: var(--dl, 0ms); }
    @keyframes fade-up { to { opacity: 1; transform: none; } }

    .eq .bar {
      flex: 1 1 0; height: 100%; min-width: 2px; border-radius: 3px 3px 0 0;
      background: linear-gradient(to top, rgba(29, 185, 84, 0.32), rgba(29, 185, 84, 0.04));
      transform-origin: bottom; transform: scaleY(0.12);
      will-change: transform;
      animation: eq var(--d, 1.2s) var(--ease-in-out) var(--dl, 0s) infinite;
    }
    @keyframes eq { 0%, 100% { transform: scaleY(0.12); } 50% { transform: scaleY(var(--h, 0.8)); } }

    .vinyl-stage { position: relative; width: min(78%, 21rem); aspect-ratio: 1; }
    .disc { position: absolute; inset: 0; border-radius: 9999px; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6); will-change: transform; animation: spin 8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .sheen {
      position: absolute; inset: 0; border-radius: 9999px; pointer-events: none;
      background: conic-gradient(from 20deg, transparent 0 10%, rgba(255, 255, 255, 0.16) 16%, transparent 24% 60%, rgba(255, 255, 255, 0.12) 66%, transparent 74%);
    }
    .arm {
      position: absolute; top: -4%; right: -12%; width: 38%; aspect-ratio: 120 / 220;
      transform-origin: 80% 11%; transform: rotate(-32deg);
      animation: needle 1.3s var(--ease-in-out) 0.9s forwards;
    }
    @keyframes needle { to { transform: rotate(8deg); } }

    .magnetic { transform: translate(var(--mx, 0px), var(--my, 0px)) scale(var(--s, 1)); transition: transform 200ms var(--ease-out), background-color 200ms var(--ease-out); }
    .magnetic:active, .cta-btn:active { --s: 0.97; transform: scale(0.97); }
    .cta-btn { transition: transform 160ms var(--ease-out), background-color 200ms var(--ease-out); }

    /* MARQUEE */
    .row { animation: marquee 45s linear infinite; will-change: transform; }
    .row.rev { animation-direction: reverse; animation-duration: 55s; }
    @keyframes marquee { to { transform: translateX(-50%); } }
    @media (hover: hover) and (pointer: fine) {
      .marquee:hover .row { animation-play-state: paused; }
    }
    .marquee { mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent); }

    /* WAVE */
    .wave path { stroke-dasharray: 1; stroke-dashoffset: 1; }

    /* CATEGORIES */
    .cat-img { transition: transform 500ms var(--ease-out); will-change: transform; }
    @media (hover: hover) and (pointer: fine) { .cat:hover .cat-img { transform: scale(1.06); } }
    .cat { transition: transform 220ms var(--ease-out), border-color 220ms var(--ease-out); }
    .mini-eq { position: absolute; right: 1rem; top: 1rem; display: flex; align-items: flex-end; gap: 3px; height: 28px; }
    .mini-eq span { width: 4px; height: 100%; border-radius: 2px; background: #1db954; transform-origin: bottom; transform: scaleY(0.2); opacity: 0.35; transition: opacity 200ms var(--ease-out); }
    @media (hover: hover) and (pointer: fine) {
      .cat:hover { transform: translateY(-4px); border-color: #1db954; }
      .cat:hover .mini-eq span { opacity: 1; animation: eq-mini 0.9s var(--ease-in-out) calc(var(--n) * -0.22s) infinite; }
    }
    .cat:focus-visible .mini-eq span { opacity: 1; animation: eq-mini 0.9s var(--ease-in-out) calc(var(--n) * -0.22s) infinite; }
    @keyframes eq-mini { 0%, 100% { transform: scaleY(0.2); } 50% { transform: scaleY(1); } }

    /* OFFERS */

    /* TILT */
    .tilt-wrap { perspective: 900px; }
    .tilt { transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform 250ms var(--ease-out); }

    /* FINAL CTA */
    .cta-eq .bar2 {
      flex: 1 1 0; max-width: 18px; height: 100%; border-radius: 4px 4px 0 0; background: rgba(29, 185, 84, 0.35);
      transform-origin: bottom; transform: scaleY(0.15);
      transition: transform 400ms var(--ease-out), background-color 300ms var(--ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .cta:hover .bar2 { animation: eq var(--d, 1.2s) var(--ease-in-out) var(--dl, 0s) infinite; background: rgba(29, 185, 84, 0.6); will-change: transform; }
    }
    .cta:focus-within .bar2 { animation: eq var(--d, 1.2s) var(--ease-in-out) var(--dl, 0s) infinite; }

    /* Reduced motion: gentle fades only, nothing moves or loops */
    @media (prefers-reduced-motion: reduce) {
      :host { animation: fade-only 200ms ease-out both; }
      @keyframes fade-only { from { opacity: 0; } to { opacity: 1; } }
      .reveal, .reveal.in { transform: none; transition: opacity 400ms ease-out; transition-delay: 0ms; }
      .word { transform: none; opacity: 0; animation: fade-only 500ms ease-out forwards; animation-delay: 0ms; }
      .hero-fade { transform: none; animation: fade-only 500ms ease-out forwards; animation-delay: 0ms; }
      .eq .bar { animation: none; transform: scaleY(var(--h, 0.5)); }
      .disc, .row, .row.rev { animation: none; }
      .arm { animation: none; transform: rotate(8deg); }
      .cat:hover { transform: none; }
      .cat:hover .cat-img { transform: none; }
      .cat:hover .mini-eq span, .cat:focus-visible .mini-eq span, .cta:hover .bar2, .cta:focus-within .bar2 { animation: none; transform: scaleY(0.6); }
      .tilt { transform: none; transition: none; }
      .magnetic, .cta-btn { transition: background-color 200ms ease-out; }
      .marquee { overflow-x: auto; }
    }
  `,
})
export class HomePage {
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly wavePath = viewChild<ElementRef<SVGPathElement>>('wavePath');
  private readonly waveSection = viewChild<ElementRef<HTMLElement>>('waveSection');

  protected readonly t = t;
  protected get titleWords() {
    return t('Encuentra tu sonido', 'Find your sound').split(' ');
  }
  protected readonly heroBars = bars(36, 3);
  protected readonly ctaBars = bars(26, 7);
  protected readonly grooves = [44, 50, 56, 62, 68, 74, 80, 86, 92, 96];
  protected get rows() {
    return [
      t('Guitarras,Teclados,Batería,Estudio,DJ,Vinilos,Bajos', 'Guitars,Keyboards,Drums,Studio,DJ,Vinyl,Basses').split(','),
      t('Cuerdas,Vientos,Micrófonos,Pedales,Monitores,Percusión,Accesorios', 'Strings,Winds,Microphones,Pedals,Monitors,Percussion,Accessories').split(','),
    ];
  }
  protected get benefits() {
    return [
    { icon: '♫', title: t('Selección con criterio', 'Carefully selected'), text: t('Instrumentos y equipo elegidos para músicos de todos los niveles, del primer acorde al escenario.', 'Instruments and gear chosen for musicians of every level, from the first chord to the stage.') },
    { icon: '♪', title: t('Precios claros', 'Clear prices'), text: t('El precio final se calcula siempre en servidor, con descuentos y cupones visibles antes de pagar.', 'The final price is always calculated on the server, with discounts and coupons shown before you pay.') },
    { icon: '♬', title: t('Pedido a tu ritmo', 'Order at your own pace'), text: t('Carrito guardado en tu cuenta y seguimiento de cada pedido desde tu perfil.', 'Your cart is saved to your account and you can track every order from your profile.') },
    ];
  }

  protected readonly photos = {
    hero: '1598488035139-bdbb2231ce04',
    cta: '1493225457124-a3eb161ffa5f',
    fallback: '1511671782779-c97d3d27a1d4',
  };
  private readonly catPhotos: [RegExp, string][] = [
    [/guitar|bajo|cuerda/i, '1516924962500-2b4b3b99ea02'],
    [/tecla|piano|synth|sinte/i, '1520523839897-bd0b52f945a0'],
    [/bater|drum|percu/i, '1519892300165-cb5542fb47c7'],
    [/dj|mezcl/i, '1470225620780-dba8ba36b745'],
    [/audio|estudio|studio|micr|monitor/i, '1563330232-57114bb0823c'],
    [/accesor|cable|pedal|funda/i, '1571330735066-03aaa9429d89'],
  ];
  protected get aboutTags() {
    return t('Guitarras,Teclados,Batería,Accesorios,Audio y estudio', 'Guitars,Keyboards,Drums,Accessories,Audio & studio').split(',');
  }
  protected get aboutPhotos() {
    return [
    { id: '1511379938547-c1f69419868d', alt: t('Sala luminosa con guitarras acústicas apoyadas junto a la ventana', 'Bright room with acoustic guitars leaning by the window'), cls: 'col-span-2 aspect-[4/3] sm:row-span-2 sm:aspect-auto', tag: t('Guitarras', 'Guitars'), title: t('Cuerdas para cada estilo', 'Strings for every style'), search: 'guitarra' },
    { id: '1598653222000-6b7b7a552625', alt: t('Teclado con auriculares y micrófono en un taller de grabación', 'Keyboard with headphones and microphone in a recording workshop'), cls: 'aspect-square sm:aspect-auto', tag: t('Teclados y estudio', 'Keyboards & studio'), title: t('Tu home studio', 'Your home studio'), search: 'teclado' },
    { id: '1525201548942-d8732f6617a0', alt: t('Músico tocando una guitarra acústica', 'Musician playing an acoustic guitar'), cls: 'aspect-square sm:aspect-auto', tag: t('Para tocar', 'To play'), title: t('Del ensayo al escenario', 'From rehearsal to stage'), search: 'guitarra acústica' },
    ];
  }
  protected img(id: string, w: number): string {
    return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
  }
  protected catPhoto(slug: string, name: string): string {
    const k = `${slug} ${name}`;
    return this.catPhotos.find(([re]) => re.test(k))?.[1] ?? this.photos.fallback;
  }
  protected imgFail(e: Event): void {
    (e.target as HTMLImageElement).style.display = 'none';
  }

  protected readonly addedMessage = signal('');
  protected readonly cartError = signal('');

  protected readonly categories = rxResource({ stream: () => this.catalog.getCategories() });
  protected readonly offers = rxResource({ stream: () => this.catalog.getProducts({ onSale: true, pageSize: 8 }) });
  protected readonly featured = rxResource({
    stream: () =>
      this.catalog.getProducts({ onSale: true, pageSize: 1 }).pipe(
        switchMap((r) => (r.items.length ? of(r.items[0]) : this.catalog.getProducts({ pageSize: 1 }).pipe(map((x) => x.items[0] ?? null)))),
      ),
  });
  protected get values() {
    return [
    { title: t('Envíos', 'Shipping'), text: t('Enviamos tu pedido con seguimiento desde tu cuenta.', 'We ship your order with tracking from your account.') },
    { title: t('Garantía', 'Warranty'), text: t('Cada instrumento incluye garantía (condiciones de ejemplo).', 'Every instrument includes a warranty (sample terms).') },
    { title: t('Asesoría', 'Advice'), text: t('Te ayudamos a elegir según tu nivel y presupuesto.', 'We help you choose based on your level and budget.') },
    { title: t('Ofertas', 'Deals'), text: t('Descuentos por producto y cupones que verás antes de pagar.', 'Product discounts and coupons you will see before paying.') },
    ];
  }
  protected featError = () => errorMessage(this.featured.error());
  protected catError =() => errorMessage(this.categories.error());
  protected offerError = () => errorMessage(this.offers.error());

  private msgTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.msgTimer));
    afterNextRender(() => this.initWave());
  }

  protected magnet(e: PointerEvent, el: HTMLElement): void {
    if (e.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.2;
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.25;
    el.style.setProperty('--mx', `${Math.max(-8, Math.min(8, dx))}px`);
    el.style.setProperty('--my', `${Math.max(-6, Math.min(6, dy))}px`);
  }

  protected tilt(e: PointerEvent, el: HTMLElement): void {
    if (e.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
  }

  protected untilt(el: HTMLElement): void {
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  }

  protected unmagnet(el: HTMLElement): void {
    el.style.setProperty('--mx', '0px');
    el.style.setProperty('--my', '0px');
  }

  protected addToCart(p: Product): void {
    this.cartError.set('');
    this.cart.add(p.id).subscribe({
      next: () => {
        this.addedMessage.set(t(`${p.name} añadido al carrito.`, `${p.name} added to cart.`));
        clearTimeout(this.msgTimer);
        this.msgTimer = setTimeout(() => this.addedMessage.set(''), 4000);
      },
      error: (e: unknown) => this.cartError.set(errorMessage(e, t('No se pudo añadir al carrito.', 'Couldn’t add to cart.'))),
    });
  }

  /** Draws the wave as the section scrolls through the viewport (stroke-dashoffset). */
  private initWave(): void {
    const path = this.wavePath()?.nativeElement;
    const section = this.waveSection()?.nativeElement;
    if (!path || !section) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      path.style.strokeDashoffset = '0';
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height * 0.8 + vh * 0.2)));
      path.style.strokeDashoffset = String(1 - p);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    });
  }
}
