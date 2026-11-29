import { FxParallax } from './parallax';
import { FxReveal } from './reveal';
import { FxTilt } from './tilt';
import { FxPin } from './pin';
import { FxFlight } from './flight';

/** sve direktive efekata odjednom: imports: [...FX] */
export const FX = [FxParallax, FxReveal, FxTilt, FxPin, FxFlight] as const;
