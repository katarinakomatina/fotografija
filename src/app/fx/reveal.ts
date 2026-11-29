import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { Fx } from './fx';

let io: IntersectionObserver | null = null;
function observer(): IntersectionObserver {
  return (io ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('fx-in');
          io!.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  ));
}

/**
 * Pojavljivanje: element "uleti" (izroni + blago se ispravi) kad dođe na ekran.
 *   fxReveal            → osnovno
 *   fxReveal="deal"     → kao karta koja se baca na sto (za razglednice)
 *   [fxDelay]="i"       → redni broj, za talas (jedan za drugim)
 * Izgled je u styles.scss (.fx-r).
 */
@Directive({ selector: '[fxReveal]' })
export class FxReveal {
  readonly fxReveal = input<'' | 'deal' | 'zoom'>('');
  readonly fxDelay = input(0);

  constructor() {
    const fx = inject(Fx);
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    effect((onCleanup) => {
      if (!fx.on()) return;
      el.classList.add('fx-r');
      if (this.fxReveal()) el.classList.add('fx-' + this.fxReveal());
      el.style.setProperty('--fx-d', `${(this.fxDelay() % 8) * 70}ms`);
      observer().observe(el);
      onCleanup(() => {
        observer().unobserve(el);
        el.classList.remove('fx-r', 'fx-in', 'fx-deal', 'fx-zoom');
      });
    });
  }
}
