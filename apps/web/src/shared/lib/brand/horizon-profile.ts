/**
 * The skyline of the brand mark: the highest horizon elevation in each of 36 azimuth bins
 * (10 deg wide, bin 0 starts at north) of Peak near Shackleton, 88.811 deg S, 123.69 deg E.
 *
 * CALC: the service's terrain horizon (a ray march over LOLA LDEM_75S_240M, 1440 azimuths, eye
 * 2 m above the ground), read from /v1/sites/{id}/timeline. Written by scripts/build-brand.mjs;
 * do not edit by hand. The mark stretches these heights and starts at a rotated azimuth, so the
 * ridge sits left of centre; the 10 deg spacing between bins is real.
 */
export const HORIZON_SITE = "Peak near Shackleton";
export const HORIZON_BINS_DEG: readonly number[] = [
  -0.372, -0.163, 0.006, -0.172, -0.67, -1.146, -1.582, -1.96, -2.084, -2.213, -1.34, -2.32, -2.084, -2.02, -0.941, -0.27, -0.444, -0.485, -0.916,
  -0.934, -1.821, -1.533, -0.955, -1.605, -0.859, -0.375, -0.546, -1.364, -1.792, -1.704, -1.593, -1.274, -0.844, -0.532, -0.564, -0.513,
];
