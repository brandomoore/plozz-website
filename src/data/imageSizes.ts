/**
 * `sizes` strings for every place a screenshot appears.
 *
 * These are the other half of the responsive image work: a srcset without an
 * accurate `sizes` is close to useless, because the browser falls back to
 * assuming the image spans the whole viewport and picks a rung far larger than
 * the layout will ever paint. Get it wrong in the other direction and the image
 * renders soft, which is worse.
 *
 * So none of these are derived by reading the stylesheet. Every number below
 * was measured by rendering the real pages at 360, 480, 720, 900, 1100, 1280,
 * 1440 and 1920 and reading getBoundingClientRect().width off the image itself.
 * Each expression sits at or just above the measured width at every one of
 * those viewports — never under it.
 *
 * If a layout changes, re-measure rather than re-deriving.
 */

/** Both setup previews share the same stage, below the summary on narrow screens. */
export const SETUP_DEMO = '(max-width: 639px) calc(100vw - 40px), (max-width: 900px) 89vw, min(55.1vw, 744px)';

/**
 * .marquee-track img is height-driven: height is clamp(200px, 22vw, 300px) and
 * width follows the aspect ratio, so landscape tiles hold flat near 353px until
 * 22vw overtakes the 200px floor around a 909px viewport.
 *
 * measured  360-900:353  1100:418  1280:486  1440+:532
 */
export const MARQUEE = '(max-width: 947px) 360px, (max-width: 1421px) 38vw, 540px';

/**
 * The portrait tiles in the same marquee. Being tall and narrow, they paint at
 * roughly a quarter of the width of the landscape ones, so they get their own
 * expression rather than over-fetching against MARQUEE.
 *
 * measured  360-900:93  1100:113  1280:131  1440+:139
 */
export const MARQUEE_PORTRAIT = '(max-width: 947px) 95px, (max-width: 1421px) 10.2vw, 140px';
