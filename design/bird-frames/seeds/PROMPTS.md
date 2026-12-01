# Seed sprites

## Image generation

I made one built-in ImageGen call per variant. The prompts describe the angular style of `img/logo.svg`, which I rendered and inspected separately.

### wheat-1

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one centered tiny website seed icon as an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Use a simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Make it legible at 6 pixels long. Keep the whole seed in frame with ample clear space. Side view of one wheat kernel, nearly horizontal and left-to-right. Make it a plump elongated oval about twice as long as it is wide, rounded and slightly broad at the left shoulder, tapering to a slightly pointed right end. Add just a faint tapered lengthwise crease as a small fully transparent slit.",
  "transparent_background": true
});
```

### wheat-2

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one centered tiny website seed icon as an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Use a simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Make it legible at 6 pixels long. Keep the whole seed in frame with ample clear space. One wheat kernel turned to show the crease face, angled upward to the right. Give it a compact, plump asymmetrical oval with a slightly pointed end. Show a narrow tapered lengthwise crease as a fully transparent slit. The silhouette must remain continuous around the crease.",
  "transparent_background": true
});
```

### wheat-3

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One single wheat kernel in side view, horizontal, plump with proportions about 1.8:1, broad blunt right end and softly pointed left end. Solid shape with no crease.",
  "transparent_background": true
});
```

### wheat-4

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One elongated wheat kernel in horizontal side view, length a little more than twice the width, with a blunt left heel and a pointed right tip that bends slightly upward. A short, hairline transparent crease.",
  "transparent_background": true
});
```

### wheat-5

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One single squat wheat kernel seen from the crease face, angled lightly upward to the left, gently tapered at both ends, with a short tapered transparent crease. Keep the silhouette connected around the slit.",
  "transparent_background": true
});
```

### wheat-6

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One single elongated wheat kernel, slanting slightly down toward a softly pointed right end. A slightly convex upper edge and a straighter lower edge. Compact 2:1 proportions. Solid silhouette without a crease.",
  "transparent_background": true
});
```

### knotgrass-1

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one centered tiny website seed icon as an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Use a simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Make it legible at 6 pixels long. Keep the whole seed in frame with ample clear space. One knotgrass seed, a compact, three-sided slightly asymmetric teardrop or arrowhead, with one clear sharp point, two gently rounded shoulders and a slightly bowed base. Angle the point upward to the right. Use a single solid shape.",
  "transparent_background": true
});
```

### knotgrass-2

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One knotgrass seed, compact three-sided asymmetrical arrowhead, broad at its slightly bowed base and tapering strongly to a single tip angled upward to the left. The other corners are blunt. A single solid shape.",
  "transparent_background": true
});
```

### knotgrass-3

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One knotgrass seed. A short, plump three-sided teardrop with a sharp point on the right, a broad, softly angular left edge, and one shallow concave flank. A single solid shape.",
  "transparent_background": true
});
```

### chickweed-1

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one centered tiny website seed icon as an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Use a simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Make it legible at 6 pixels long. Keep the whole seed in frame with ample clear space. One chickweed seed, nearly round and slightly kidney-shaped with a shallow notch on one edge and three or four subtle blunt bumps along the opposite edge. Keep it compact and solid.",
  "transparent_background": true
});
```

### chickweed-2

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One chickweed seed, near-round with a kidney notch on the bottom right and three or four shallow blunt bumps on the far edge. Keep its silhouette solid, compact, and just slightly flattened.",
  "transparent_background": true
});
```

### chickweed-3

```js
await tools.image_gen__imagegen({
  "prompt": "Generate one tiny website icon, an isolated pure black silhouette on a genuinely transparent background. No text, frame, gradient, color, outline, texture or shadow. Simple, slightly angular cut-paper contour with a few facets, like the sharp polygonal shards of a geometric skylark logo. Strong silhouette at 6 pixels. Keep the whole seed in frame. One chickweed seed, a compact rounded kidney shape with a clearly scooped notch on the right and a few small facets and blunt bumps on its outer left curve. Solid pure black shape with no holes.",
  "transparent_background": true
});
```

## Post-processing

I decoded each generated PNG to RGBA with sharp. I computed effective ink coverage as `alpha * (255 - max(red, green, blue)) / 255`, thresholded it at 128, and set RGB to pure black. This removed faint alpha outside the seeds and kept the transparent wheat creases. I cropped to the resulting ink bounds, resampled with Lanczos3 to a 60 px long side, and added 2 transparent pixels on every edge for a 64 px long side including padding.

I adjusted four horizontal wheat crops to keep their body visible at small sizes. Their artwork dimensions are 60 × 32 px for wheat-1, 60 × 34 px for wheat-3, 60 × 26 px for wheat-4, and 60 × 27 px for wheat-6. I hand-traced each cleaned contour with a single SVG path and fitted its viewBox to the ink. The creased wheat paths use even-odd fill.

For the comparison sheet, I removed the transparent padding before resampling so the row labels measure the artwork. I composited the PNGs at 64 px on light gray and at 12, 6, and 5 px on white and near-black. I used white RGB with the same alpha on the near-black rows.

The `file` entries in `seeds.json` point to the SVG masks relative to the manifest. Each SVG has a PNG with the same basename. The integer weights sum to 100, with species totals of 70 for wheat, 20 for knotgrass, and 10 for chickweed.

## Rejected attempts

I rejected the first aspect-preserving reduction of wheat-1. Its 60 × 24 px content reduced to a dash at 6 px. The adjusted version has a rounder body. I thickened three other horizontal wheat variants during cleanup for the same reason. All twelve generated images supplied usable contours.
