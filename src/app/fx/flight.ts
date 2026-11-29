import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { Fx, clamp } from './fx';

/**
 * Avion koji leti preko sekcije po isprekidanoj liniji — koliko si skrolovala, toliko je preleteo.
 * Stavlja se unutar sekcije koja ima position: relative.
 */
@Component({
  selector: 'app-fx-flight',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
      <path #path d="M -20 250 C 180 60, 380 40, 520 150 S 820 270, 1020 40" />
    </svg>
    <img #plane src="img/ukrasi/avion.webp" alt="" />
  `,
  styles: `
    :host {
      position: absolute;
      inset: -40px 0 auto 0;
      height: 300px;
      pointer-events: none;
      z-index: 0;
    }
    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    path {
      fill: none;
      stroke: var(--rust, #a5532e);
      stroke-width: 2;
      stroke-dasharray: 2 9;
      stroke-linecap: round;
      vector-effect: non-scaling-stroke;
      opacity: 0.55;
    }
    img {
      position: absolute;
      left: 0;
      top: 0;
      width: 70px;
      translate: -50% -50%;
      filter: drop-shadow(0 6px 6px rgba(45, 36, 28, 0.25));
    }
    @media (max-width: 700px) {
      img {
        width: 44px;
      }
    }
  `,
})
export class FxFlight {
  private readonly path = viewChild.required<ElementRef<SVGPathElement>>('path');
  private readonly plane = viewChild.required<ElementRef<HTMLImageElement>>('plane');

  constructor() {
    const fx = inject(Fx);
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    effect((onCleanup) => {
      const path = this.path().nativeElement;
      const plane = this.plane().nativeElement;
      const len = path.getTotalLength();
      // linija se "iscrtava" iza aviona: maska preko dužine linije
      path.style.strokeDasharray = `2 9`;
      const stop = fx.each(() => {
        const r = host.parentElement!.getBoundingClientRect();
        const H = innerHeight;
        const p = clamp((H - r.top) / (r.height + H * 0.6), 0, 1);
        const at = p * len;
        const a = path.getPointAtLength(at);
        const b = path.getPointAtLength(Math.min(len, at + 1));
        const sx = host.clientWidth / 1000;
        const sy = host.clientHeight / 300;
        const ang = (Math.atan2((b.y - a.y) * sy, (b.x - a.x) * sx) * 180) / Math.PI;
        plane.style.left = `${a.x * sx}px`;
        plane.style.top = `${a.y * sy}px`;
        plane.style.rotate = `${ang.toFixed(1)}deg`;
        // prikaži samo pređeni deo linije
        path.style.clipPath = `inset(0 ${(100 - (a.x / 10)).toFixed(2)}% 0 0)`;
      });
      onCleanup(stop);
    });
  }
}
