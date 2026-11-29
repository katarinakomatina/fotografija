import { Directive, ElementRef, effect, inject } from '@angular/core';
import { Fx } from './fx';

/**
 * 3D naginjanje: slika se nagne prema mišu, uz odsjaj kao na sjajnoj fotografiji.
 * Samo na računaru (miš); na telefonu ne radi ništa.
 */
@Directive({ selector: '[fxTilt]' })
export class FxTilt {
  constructor() {
    const fx = inject(Fx);
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    effect((onCleanup) => {
      if (!fx.on() || !fx.finePointer) return;
      const glare = document.createElement('span');
      glare.className = 'fx-glare';
      el.appendChild(glare);
      el.classList.add('fx-tilt');
      const parent = el.parentElement;
      if (parent) parent.style.perspective = '1100px'; // dubina za 3D
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.rotate = `${(-y).toFixed(3)} ${x.toFixed(3)} 0 ${(Math.hypot(x, y) * 14).toFixed(2)}deg`;
        glare.style.background = `radial-gradient(circle at ${(x + 0.5) * 100}% ${(y + 0.5) * 100}%, rgba(255,255,255,.35), rgba(255,255,255,0) 55%)`;
        glare.style.opacity = '1';
      };
      const leave = () => {
        el.style.rotate = '';
        glare.style.opacity = '0';
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      onCleanup(() => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
        glare.remove();
        el.classList.remove('fx-tilt');
        if (parent) parent.style.perspective = '';
        el.style.rotate = '';
      });
    });
  }
}
