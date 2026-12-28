import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/**
 * Observes the host: adds `.in` the first time it enters the viewport (one-shot reveal)
 * and keeps `data-vis="1|0"` in sync so infinite animations can pause off-screen.
 */
@Directive({ selector: '[appReveal]' })
export class RevealDirective implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private io?: IntersectionObserver;

  ngOnInit(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.el.classList.add('in');
      this.el.dataset['vis'] = '1';
      return;
    }
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          this.el.dataset['vis'] = e.isIntersecting ? '1' : '0';
          if (e.isIntersecting) this.el.classList.add('in');
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
    );
    this.io.observe(this.el);
  }

  ngOnDestroy(): void {
    this.io?.disconnect();
  }
}
