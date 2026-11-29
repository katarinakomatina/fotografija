import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { Fx } from './fx';

/**
 * Paralaksa: element se pri skrolu pomera brže ili sporije od stranice,
 * a (na računaru) i blago prati miš — kao da su slojevi na različitoj dubini.
 *
 *   fxParallax="0.2"   → pomera se 20% (pozitivno = sporije, negativno = brže)
 *   [fxDepth]="12"     → koliko px prati miš
 *   [fxSpin]="6"       → koliko stepeni se okrene dok prolazi kroz ekran
 *   [fxFade]="true"    → bledi dok odlazi gore
 *
 * Koristi CSS svojstva translate/rotate/opacity, pa ne kvari postojeći transform elementa.
 */
@Directive({ selector: '[fxParallax]' })
export class FxParallax {
  readonly fxParallax = input(0, { transform: (v: string | number) => +v || 0 });
  readonly fxDepth = input(0);
  readonly fxSpin = input(0);
  readonly fxFade = input(false);

  constructor() {
    const fx = inject(Fx);
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    effect((onCleanup) => {
      if (!fx.on()) {
        el.style.translate = el.style.rotate = el.style.opacity = '';
        return;
      }
      const ref = el.parentElement ?? el; // roditelj se ne pomera → mirno merenje
      const stop = fx.each(() => {
        const r = ref.getBoundingClientRect();
        const H = innerHeight;
        if (r.bottom < -H || r.top > 2 * H) return; // daleko van ekrana
        const p = (r.top + r.height / 2 - H / 2) / H; // 0 = centar ekrana
        const y = p * this.fxParallax() * H * 0.5 + fx.mouse.y * this.fxDepth();
        const x = fx.mouse.x * this.fxDepth();
        el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
        if (this.fxSpin()) el.style.rotate = `${(p * this.fxSpin()).toFixed(2)}deg`;
        if (this.fxFade()) el.style.opacity = String(Math.max(0, Math.min(1, 1 + (p + 0.1) * 1.6)));
      });
      onCleanup(() => {
        stop();
        el.style.translate = el.style.rotate = el.style.opacity = '';
      });
    });
  }
}
