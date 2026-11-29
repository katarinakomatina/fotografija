import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  DestroyRef,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Photo } from '../core/models';
import { Data, thumbUrl } from '../core/data';
import { I18n } from '../core/i18n';
import { Fx, clamp } from './fx';

/** razmak između slika u dubinu (px) */
const GAP = 900;

/**
 * "Let kroz kadrove": sekcija stoji u mestu, a skrolovanjem kamera leti NAPRED kroz prostor
 * u kome lebde polaroidi. Svaki polaroid izroni iz magle, prođe pored tebe i nestane iza.
 * U pozadini se smenjuje veliko ime države slike kojoj se približavaš. Klik na sliku je otvara.
 * Sve je CSS 3D (perspective + translateZ), pa su slike prave, oštre i mogu da se kliknu.
 */
@Component({
  selector: 'app-fx-tunnel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="stage">
      <div class="bg-word" aria-hidden="true">
        @for (w of words(); track w.id) {
          <span [class.on]="w.id === activeCountry()">{{ w.name }}</span>
        }
      </div>

      <div class="intro" [style.opacity]="introOpacity()">
        <div class="label">{{ i18n.t('featured') }}</div>
        <h2>{{ i18n.t('tunnelTitle') }}</h2>
        <p class="hand">{{ i18n.t('tunnelHint') }} ↓</p>
      </div>

      <div class="world">
        @for (p of photos(); track p.id; let i = $index) {
          <button
            type="button"
            class="card"
            [style.--ar]="p.w / p.h"
            (click)="open.emit(i)"
            [attr.aria-label]="label(p)"
            [attr.tabindex]="i === active() ? 0 : -1"
          >
            <img [src]="thumb(p)" [alt]="label(p)" draggable="false" loading="eager" decoding="async" />
            <span class="cap hand">{{ i18n.pick(p.place) }}</span>
          </button>
        }
      </div>

      <a class="end" routerLink="/fotografije" [style.opacity]="endOpacity()" [style.pointer-events]="endOpacity() > 0.5 ? 'auto' : 'none'">
        <span class="hand">{{ i18n.t('explorePhotos') }}</span>
        <span class="arrow">→</span>
      </a>

      <div class="meta label" aria-hidden="true">
        <span>{{ counter() }}</span>
        <span class="line"><span class="bar" [style.transform]="'scaleX(' + progress() + ')'"></span></span>
      </div>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      margin: 40px 0 80px;
    }
    .stage {
      position: sticky;
      overflow: hidden;
      perspective: 1000px;
      perspective-origin: 50% 45%;
    }
    .world {
      position: absolute;
      inset: 0;
      z-index: 1;
      transform-style: preserve-3d;
      will-change: transform;
    }
    .card {
      position: absolute;
      left: 50%;
      top: 50%;
      --h: clamp(260px, 46vh, 520px);
      width: calc(var(--h) * var(--ar) + 20px);
      padding: 10px 10px 46px;
      margin: 0;
      border: 0;
      background: #fbf7ee;
      box-shadow:
        0 30px 60px rgba(45, 36, 28, 0.28),
        0 2px 6px rgba(45, 36, 28, 0.2);
      cursor: zoom-in;
      will-change: transform, opacity;
      backface-visibility: hidden;
    }
    .card img {
      display: block;
      width: 100%;
      aspect-ratio: var(--ar);
      object-fit: cover;
      background: #d9cbb0;
    }
    .cap {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 6px;
      font-size: 26px;
      text-align: center;
      color: var(--ink);
    }
    .bg-word {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      pointer-events: none;
    }
    .bg-word span {
      grid-area: 1 / 1;
      font-family: var(--serif, serif);
      font-style: italic;
      font-size: clamp(90px, 19vw, 300px);
      line-height: 1;
      color: transparent;
      -webkit-text-stroke: 1.5px rgba(165, 83, 46, 0.35);
      white-space: nowrap;
      opacity: 0;
      transform: scale(0.92);
      transition:
        opacity 0.7s,
        transform 1.2s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .bg-word span.on {
      opacity: 1;
      transform: scale(1);
    }
    .intro {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 0 var(--gutter);
      pointer-events: none;
      z-index: 3;
    }
    .intro h2 {
      margin: 10px 0 6px;
      font-size: clamp(48px, 7vw, 96px);
    }
    .intro p {
      font-size: 28px;
      color: var(--rust);
    }
    .end {
      position: absolute;
      left: 50%;
      top: 50%;
      translate: -50% -50%;
      z-index: 3;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 30px 46px;
      border: 2px dashed rgba(45, 36, 28, 0.4);
      background: rgba(247, 240, 225, 0.85);
      color: var(--ink);
      text-decoration: none;
      transition: opacity 0.3s;
    }
    .end .hand {
      font-size: 40px;
    }
    .end .arrow {
      font-size: 32px;
      color: var(--rust);
    }
    .meta {
      position: absolute;
      right: var(--gutter);
      bottom: 28px;
      z-index: 3;
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 12px;
    }
    .line {
      position: relative;
      width: 140px;
      height: 2px;
      background: rgba(45, 36, 28, 0.18);
      overflow: hidden;
    }
    .bar {
      position: absolute;
      inset: 0;
      background: var(--rust);
      transform-origin: left;
    }
    @media (max-width: 700px) {
      .card {
        --h: 40vh;
        padding: 7px 7px 36px;
      }
      .cap {
        font-size: 20px;
      }
      .line {
        width: 70px;
      }
    }
  `,
})
export class FxTunnel {
  protected readonly i18n = inject(I18n);
  private readonly data = inject(Data);
  readonly photos = input.required<Photo[]>();
  readonly open = output<number>();

  /** 0 = početak sekcije, 1 = kraj */
  readonly progress = signal(0);
  readonly active = signal(0);

  readonly words = computed(() => {
    const ids = [...new Set(this.photos().map((p) => p.country))];
    return ids.map((id) => ({ id, name: this.i18n.pick(this.data.country(id)?.name ?? { sr: id, en: id }) }));
  });
  readonly activeCountry = computed(() => (this.progress() < 0.04 ? '' : (this.photos()[this.active()]?.country ?? '')));
  readonly introOpacity = computed(() => clamp(1 - this.progress() * 14, 0, 1));
  readonly endOpacity = computed(() => clamp((this.progress() - 0.93) * 16, 0, 1));
  readonly counter = computed(() => {
    const n = this.photos().length;
    return `${String(this.active() + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  });

  label(p: Photo): string {
    return this.i18n.pick(p.place);
  }
  thumb(p: Photo): string {
    return thumbUrl(p);
  }

  constructor() {
    const fx = inject(Fx);
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const destroy = inject(DestroyRef);

    afterNextRender(() => {
      const stage = host.querySelector<HTMLElement>('.stage')!;
      const world = host.querySelector<HTMLElement>('.world')!;
      const cards = () => [...world.querySelectorAll<HTMLElement>('.card')];

      // raspored u prostoru: levo/desno naizmenično, malo gore/dole, blago nagnuto
      const place = (i: number) => {
        const side = i % 2 === 0 ? -1 : 1;
        const narrow = innerWidth < 700;
        return {
          x: side * (narrow ? 0.2 : 0.24) * innerWidth * (0.8 + ((i * 37) % 10) / 25),
          y: (((i * 53) % 7) - 3) * (narrow ? 14 : 22),
          z: -i * GAP - GAP * 1.6,
          rot: side * (4 + ((i * 29) % 5)),
          ry: -side * 14,
        };
      };

      let headerH = 0;
      let len = 0;
      const measure = () => {
        headerH = (document.querySelector('header') as HTMLElement | null)?.offsetHeight ?? 0;
        stage.style.top = headerH + 'px';
        stage.style.height = `calc(100vh - ${headerH}px)`;
        // dužina skrola: ~0,7 ekrana po slici
        len = Math.round(this.photos().length * innerHeight * 0.7);
        host.style.height = `calc(100vh - ${headerH}px + ${len}px)`;
      };
      measure();
      addEventListener('resize', measure);

      const stop = fx.each(() => {
        const r = host.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const p = len ? clamp((headerH - r.top) / len, 0, 1) : 0;
        const n = this.photos().length;
        const camZ = p * ((n - 1) * GAP + GAP * 2.3);
        // kamera blago prati miš
        const mx = fx.mouse.x * 6;
        const my = fx.mouse.y * -4;
        world.style.transform = `translateZ(${camZ.toFixed(1)}px) rotateY(${mx.toFixed(2)}deg) rotateX(${my.toFixed(2)}deg)`;

        let best = 0;
        let bestD = Infinity;
        cards().forEach((c, i) => {
          const s = place(i);
          const d = s.z + camZ; // koliko je slika daleko od kamere (0 = tu, pozitivno = prošla)
          // magla: daleke slike blede, a one koje prođu pored kamere nestaju
          const op = d > 0 ? clamp(1 - d / 260, 0, 1) : clamp((d + GAP * 3) / (GAP * 1.2), 0, 1);
          const dim = 0.2 + 0.8 * clamp(p * 14, 0, 1); // dok se vidi naslov, slike su prigušene
          c.style.opacity = (op * dim).toFixed(3);
          c.style.visibility = op < 0.01 ? 'hidden' : 'visible';
          c.style.transform = `translate(-50%, -50%) translate3d(${s.x.toFixed(1)}px, ${s.y}px, ${s.z}px) rotateY(${s.ry}deg) rotate(${s.rot}deg)`;
          const ad = Math.abs(d + 250);
          if (ad < bestD) {
            bestD = ad;
            best = i;
          }
        });
        this.progress.set(+p.toFixed(3));
        this.active.set(best);
      });

      destroy.onDestroy(() => {
        stop();
        removeEventListener('resize', measure);
      });
    });
  }
}
