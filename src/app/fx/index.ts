import { FxParallax } from './parallax';
import { FxReveal } from './reveal';
import { FxTilt } from './tilt';
import { FxFlight } from './flight';
import { FxTunnel } from './tunnel';
import { FxDarkroom } from './darkroom';

/** sve direktive i komponente efekata odjednom: imports: [...FX] */
export const FX = [FxParallax, FxReveal, FxTilt, FxFlight, FxTunnel, FxDarkroom] as const;
