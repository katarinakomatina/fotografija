import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Data } from '../core/data';
import { Photo } from '../core/models';
import { I18n } from '../core/i18n';
import { PhotoView } from '../shared/photo';
import { WorldMap } from '../shared/world-map';
import { LightboxService } from '../shared/lightbox';
import { Fx } from '../fx/fx';
import { FX } from '../fx';
import { fullUrl } from '../core/data';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PhotoView, WorldMap, ...FX],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly i18n = inject(I18n);
  protected readonly data = inject(Data);
  private readonly lb = inject(LightboxService);
  protected readonly fx = inject(Fx);
  /** slova imena, za animaciju naslova */
  protected readonly first = [...'Katarina'];
  protected readonly last = [...'Komatina'];

  readonly hero = computed(() => {
    const id = this.data.site()?.hero;
    return (id && this.data.photoById().get(id)) || this.data.photos()[0];
  });

  readonly featured = computed(() => {
    const f = this.data.photos().filter((p) => p.featured);
    return f.length ? f : this.data.photos().slice(0, 8);
  });

  /** sa efektima traka "stoji" dok klizi, pa je kraća (14 slika + "pogledaj sve") */
  readonly reelList = computed(() => (this.fx.on() ? this.featured().slice(0, 14) : this.featured()));

  /** mala polaroid slika u uglu naslovne */
  /** mala slika (polaroid) — bira se u adminu; ako nije izabrana, prva izdvojena */
  readonly small = computed(() => {
    const id = this.data.site()?.heroSmall;
    const chosen = id ? this.data.photoById().get(id) : undefined;
    return chosen ?? this.featured().find((p) => p.id !== this.hero()?.id);
  });

  readonly tagline = computed(() => {
    const s = this.data.site();
    return s ? (this.i18n.lang() === 'sr' ? s.taglineSr : s.taglineEn || s.taglineSr) : '';
  });

  readonly about = computed(() => {
    const s = this.data.site();
    const t = s ? (this.i18n.lang() === 'sr' ? s.aboutSr : s.aboutEn || s.aboutSr) : '';
    return t.split('\n')[0];
  });

  readonly postcards = computed(() => {
    const counts = this.data.countByCountry();
    return this.data
      .countries()
      .map((c, i) => ({
        id: c.id,
        iso: c.iso,
        name: this.i18n.pick(c.name),
        count: counts.get(c.id) ?? 0,
        ill: c.illustrations[0],
        rot: [-1.6, 1.2, -0.6, 1.8, -1.2, 0.8][i % 6],
      }))
      .filter((c) => c.count > 0);
  });

  /** adresa velike slike (za efekat mračne komore) */
  full(p: Photo): string {
    return fullUrl(p);
  }

  openFeatured(i: number): void {
    this.lb.open(this.featured(), i);
  }

  /** strelice za listanje izdvojenih slika */
  scrollReel(el: HTMLElement, dir: 1 | -1): void {
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' });
  }

  openSmall(): void {
    const s = this.small();
    if (s) this.lb.open([s, ...this.featured().filter((p) => p.id !== s.id)], 0);
  }

  openHero(): void {
    const h = this.hero();
    if (h) this.lb.open([h, ...this.featured().filter((p) => p.id !== h.id)], 0);
  }
}
