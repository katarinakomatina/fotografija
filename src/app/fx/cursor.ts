import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, signal } from '@angular/core';
import { Fx } from './fx';
import { I18n } from '../core/i18n';

/** na čemu kursor postaje krug sa natpisom */
const VIEW = 'button.ph, .reel-item, .hero-img, .mini, .lb-thumb';
const OPEN = '.postcard, a.card, .flagchip';

/**
 * Prilagođeni kursor (samo računar): mala tačka koja prati miš sa zakašnjenjem,
 * a preko fotografija se raširi u krug "Pogledaj".
 */
@Component({
  selector: 'app-fx-cursor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="dot" [class.big]="label()"><span class="t">{{ label() }}</span></span>`,
  styles: `
    :host {
      position: fixed;
      left: 0;
      top: 0;
      z-index: 9999;
      pointer-events: none;
    }
    .dot {
      position: absolute;
      width: 12px;
      height: 12px;
      margin: -6px 0 0 -6px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: var(--rust, #a5532e);
      color: #fbf7ee;
      transition:
        width 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
        height 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
        margin 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
        opacity 0.2s;
      opacity: 0.9;
    }
    .dot.big {
      width: 84px;
      height: 84px;
      margin: -42px 0 0 -42px;
      background: rgba(45, 36, 28, 0.82);
      backdrop-filter: blur(2px);
    }
    .t {
      font-family: var(--type, monospace);
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0;
      transition: opacity 0.2s;
    }
    .big .t {
      opacity: 1;
    }
  `,
})
export class FxCursor {
  readonly label = signal('');

  constructor() {
    const fx = inject(Fx);
    const i18n = inject(I18n);
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    let x = -100, y = -100, cx = -100, cy = -100, raf = 0;
    const loop = () => {
      cx += (x - cx) * 0.22;
      cy += (y - cy) * 0.22;
      host.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(loop) : 0;
    };
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      const t = e.target as Element | null;
      this.label.set(t?.closest(VIEW) ? i18n.t('cursorView') : t?.closest(OPEN) ? i18n.t('cursorOpen') : '');
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const out = () => (x = y = -100);
    // posle skrola ispod miša je možda druga stvar → osveži natpis
    const scroll = () => {
      const t = document.elementFromPoint(x, y);
      this.label.set(t?.closest(VIEW) ? i18n.t('cursorView') : t?.closest(OPEN) ? i18n.t('cursorOpen') : '');
    };
    effect((onCleanup) => {
      const active = fx.on() && fx.finePointer;
      document.documentElement.classList.toggle('fx-cursor', active);
      host.style.display = active ? '' : 'none';
      if (!active) return;
      window.addEventListener('pointermove', move, { passive: true });
      document.addEventListener('pointerleave', out);
      window.addEventListener('scroll', scroll, { passive: true });
      onCleanup(() => {
        window.removeEventListener('scroll', scroll);
        window.removeEventListener('pointermove', move);
        document.removeEventListener('pointerleave', out);
      });
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(raf));
  }
}
