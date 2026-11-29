import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { Photo } from '../core/models';
import { thumbUrl } from '../core/data';
import { Fx } from './fx';
import { start } from './darkroom';

/**
 * Voda na svakoj slici: kad pređeš mišem preko fotografije u galeriji,
 * ona se talasa kao površina vode (isti efekat kao glavna slika na početnoj, bez razvijanja).
 * Samo na računaru; platno se pravi kad uđeš mišem i briše kad izađeš, pa ne opterećuje stranu.
 */
@Directive({ selector: '[fxWater]' })
export class FxWater {
  readonly fxWater = input.required<Photo>();

  constructor() {
    const fx = inject(Fx);
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    effect((onCleanup) => {
      if (!fx.on() || !fx.finePointer) return;
      let layer: HTMLElement | null = null;
      let stop: (() => void) | null = null;
      let timer = 0;

      const enter = () => {
        clearTimeout(timer);
        if (layer) {
          layer.style.opacity = '1';
          return;
        }
        layer = document.createElement('div');
        layer.className = 'fx-water';
        const canvas = document.createElement('canvas');
        layer.appendChild(canvas);
        el.appendChild(layer);
        stop = start(layer, canvas, thumbUrl(this.fxWater()), { develop: false, ambient: false });
      };
      const leave = () => {
        if (!layer) return;
        // pusti talase da se smire, pa ukloni platno
        timer = window.setTimeout(() => {
          if (layer) layer.style.opacity = '0';
          timer = window.setTimeout(clear, 400);
        }, 700);
      };
      const clear = () => {
        stop?.();
        layer?.remove();
        layer = null;
        stop = null;
      };
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointerleave', leave);
      onCleanup(() => {
        clearTimeout(timer);
        el.removeEventListener('pointerenter', enter);
        el.removeEventListener('pointerleave', leave);
        clear();
      });
    });
  }
}
