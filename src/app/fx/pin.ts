import { Directive, ElementRef, effect, inject } from '@angular/core';
import { Fx, clamp } from './fx';

/**
 * "Zakačeni" vodoravni niz: dok skroluješ NADOLE, sekcija stoji u mestu,
 * a slike u njoj klize ULEVO (kao filmska traka). Kad prođu sve, stranica ide dalje.
 *
 * Očekuje u sebi:  .pin-sticky (deo koji stoji)  >  .reel (traka koja klizi)
 * Opcioni brojač:  .pin-count  (npr. "03 / 12") i  .pin-bar  (linija napretka)
 */
@Directive({ selector: '[fxPin]' })
export class FxPin {
  constructor() {
    const fx = inject(Fx);
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    effect((onCleanup) => {
      if (!fx.on()) return;
      const sticky = host.querySelector<HTMLElement>('.pin-sticky');
      const track = host.querySelector<HTMLElement>('.reel');
      if (!sticky || !track) return;
      const count = host.querySelector<HTMLElement>('.pin-count');
      const bar = host.querySelector<HTMLElement>('.pin-bar');
      host.classList.add('fx-pin');

      let dist = 0; // koliko traka treba da se pomeri
      let headerH = 0;
      const measure = () => {
        headerH = (document.querySelector('header') as HTMLElement | null)?.offsetHeight ?? 0;
        sticky.style.top = headerH + 'px';
        sticky.style.height = `calc(100vh - ${headerH}px)`;
        // kraj trake = desna ivica poslednje kartice + desni razmak
        const last = track.lastElementChild as HTMLElement | null;
        const end = last ? last.offsetLeft + last.offsetWidth + parseFloat(getComputedStyle(track).paddingRight) : 0;
        dist = Math.max(0, end - track.clientWidth);
        host.style.height = `calc(100vh - ${headerH}px + ${dist}px)`;
      };
      const ro = new ResizeObserver(measure);
      ro.observe(track);
      measure();

      const items = () => track.children.length;
      const stop = fx.each(() => {
        const r = host.getBoundingClientRect();
        const p = dist ? clamp((headerH - r.top) / dist, 0, 1) : 0;
        track.style.translate = `${(-p * dist).toFixed(1)}px 0`;
        track.style.setProperty('--p', p.toFixed(3));
        if (bar) bar.style.transform = `scaleX(${p})`;
        if (count) {
          const n = items();
          count.textContent = `${String(Math.min(n, Math.round(p * (n - 1)) + 1)).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
        }
      });

      onCleanup(() => {
        stop();
        ro.disconnect();
        host.classList.remove('fx-pin');
        host.style.height = sticky.style.top = sticky.style.height = track.style.translate = '';
      });
    });
  }
}
