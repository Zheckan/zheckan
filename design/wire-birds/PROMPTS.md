# Barn swallow generation notes

The built-in image generator returned two transparent sprite sheets. The existing skylark sheet and sitting sprite supplied the style. The flight pass also used the first swallow's perch as a character reference.

## Perch sheet

References were `../bird-frames/sheet.png` and `../bird-frames/sit.png`, in that order. The call used `transparent_background: true`.

```text
Create a production sprite sheet for a tiny stop-motion icon of a barn swallow perching on an invisible power line. Use reference image 1, the accepted skylark sprite sheet, for the pure-black faceted silhouette style and grid clarity. Use reference image 2, the skylark sitting frame, only for how angular the outline and foot shapes are. Draw an original BARN SWALLOW in that family: no crest, short wedge beak, flat little forehead, compact slim chest, long pointed folded wings, and a deeply forked tail with TWO conspicuous sharp streamers. For the perched pose both streamers slant down-left at different angles, with a large open triangular gap. The fork should remain unmistakable when the whole bird is shrunk to twenty pixels. Feet grip one invisible horizontal wire. Do not draw the wire.

Draw four columns by two rows of eight separate, complete sprites on real transparency. No text, numbers, watermarks, registration marks or grid lines. Generous equal gutters, no overlaps or clipping. Each sprite is one connected solid black silhouette, no eye or white marks, no outline or shading. All heads have the same head mass and small beak. All torsos have the same anatomical body length from beak tip to rump. Keep exact model and scale from cell to cell, the same imaginary wire baseline across each row. Body always in right-facing side profile. Specific cells, left to right:
Top row, 1: PERCH. Compact at rest, long folded wing pointing left over the forked tail, two distinct long downward streamers. Tiny feet at one spot. 2: LOOK BACK. Exact same body, tail, feet and folded wing as 1, but head is fully reversed and the short beak points left, with a clear notch beneath it. 3: PREEN. Same body, folded wing, tail and feet as 1, head bowed into the right breast, the beak points down and inward. 4: FLUFF. At rest like 1 with identically sized head and same tail; chest and shoulders puff a little, making a fuller angular body and a small feather point along the back.
Bottom row, 5: STEP. Same swallow at the wire, torso tilted forward to the right, one gripping foot takes weight and the other toes move close by. 6: CROUCH. Same swallow compresses its legs and lowers its body to take off. Its folded wings and fork remain distinct, head faces right. 7: TAKEOFF. Feet still grip the invisible wire, both long angular wings thrown upward into a wide V. The short head and beak are exposed on the right, two narrow tail streamers angle down-left, both wings have unmistakable sharp points. 8: PERCH ALTERNATIVE. Same pose and body as cell 1, with a more deeply split, slightly wider fork on the tail and a bold pointed folded wing.
```

Source PNG `/Users/zheckan/.codex/generated_images/01a2377c-012c-7bd3-b27c-8841dc2f4e1a/exec-289aa003-f801-40e5-97cb-271552ba0306.png`.

I kept cells 1–7 in reading order. Cell 1 had the same down-left streamer angles as the idle poses. The alternative in cell 8 opened the fork a little more and lengthened one streamer, which made the tail jump when the bird looked back. I kept the head and neck from the generated `look` and `preen`, and used the resting sprite for their folded wing, tail and feet.

## Flight sheet

The first reference was the upper-left perch cell cropped to `(0, 0, 443, 443)` from the generated perch sheet. The second was `../bird-frames/sheet.png`. The call used `transparent_background: true`.

```text
Create a matching flight sprite sheet for the exact tiny barn swallow in reference image 1, the perched silhouette. Reference image 2 shows the stylistic family, an accepted angular skylark keyframe sheet. It is also a guide to the wingbeat stages only. The new bird is the barn swallow from reference 1 in every cell: short low wedge beak, matching uncrested faceted forehead and head size, slim torso, visibly split forked tail with two sharp long streamers. The tail has a wide negative-space wedge separating the streamers. One pure black silhouette per pose on a real transparent background, no internal marks. Crisp, angular, generously separated shapes readable on a 20 pixel icon.

Use a 3-column by 2-row grid with padded invisible cells. Six isolated complete birds, no labels, wire, registration lines or other marks. Each bird points RIGHT in side profile, with the head seen from the side in every cell. Across the six poses and reference 1, match the head and beak proportions and the beak-to-rump anatomical length. Pose changes are primarily in the wings. Show a long, sharp, tapered swallow wing and at most one broad geometric cut per wing. Wing tips can be spread diagonally for a readable arc, and their vertical projection must be at most about 90% of the beak-to-rump length, so the sprites will fit a square at full body scale. In the first five cells use a flight-horizontal body, a tail fork still visible at left and feet tucked entirely out of sight. Arrange in this exact order:
Top left: WINGS UP, two pointed wings held high in a V above the back. The nearer wing is broad at its base and reaches diagonally backward and up to the left. The second wing also rises, its point nearer the head. 
Top middle: MID-DOWNSTROKE. The nearer wing points diagonally down and forward, ending below the breast; only a sliver of the far wing may show. The wing's main axis is a shallow diagonal and its tip is significantly higher than in the next frame.
Top right: WINGS FULLY DOWN. The near wing has its tip well below the body and sweeps a little backward. The far wing is visible beside it with clear negative space. Back and head are unobstructed.
Bottom left: MID-UPSTROKE. A clearly bent, narrow near wing reaches diagonally up-left at about 30 degrees. The near wing tip should be halfway to the height it reaches in the top-left pose. The tail remains in near-horizontal flight position.
Bottom middle: GLIDE. The long scythe-shaped wings sweep back almost horizontally in a crescent. The wingtip is above and behind the shoulder, so the separate tail fork is visible below it. An angular outline like a pair of pointed sickles, with a slim low torso. 
Bottom right: LANDING BRAKE. Bird matches the perched reference in head size and beak-to-feet distance. The torso is more upright, wings cupped up and back with a strong wrist kink, two sharp wing tips above the head. Keep the two long tail streamers below and to the left of the torso. Small bold avian feet reach down and a little forward, toes open to receive the same invisible wire as the perched bird. All parts stay inside their cell.
```

Source PNG `/Users/zheckan/.codex/generated_images/01a2377c-012c-7bd3-b27c-8841dc2f4e1a/exec-4efe7fb0-a5bb-4f92-b496-b5b8771de2a5.png`.

I kept all six cells. The downstroke poses have different wing angles and tip heights. The return stroke exposes a second wingtip, while the glide has a single swept crescent above the fork. The landing pose's bent wing and reaching toes read differently from the takeoff V.

## Post-processing

I split the original PNG alpha into equal grid cells with integer crop boundaries. At alpha 128 I kept the largest connected silhouette in each cell, filled enclosed holes and retained the antialiased edge within two pixels. I mapped alpha 20–235 onto 0–255 and made the interior opaque. I sampled the scaled and locally adjusted masks at 3× output resolution with bilinear interpolation, then downsampled to 256 × 256 with Lanczos. A final alpha pass removed specks beyond the edge halo and filled small interior holes. All RGB channels are zero, including on transparent pixels.

I scaled each extended pose to a 120 px beak-to-rump span in the plane of the sprite. I used the resting body scale for the head-turn, preen and fluff. The look and preen share the exact resting pixels below row 149. I widened the fluff's chest to line up its beak and keep the extra bulk inside the same beak-to-rump span. A separate local head adjustment held the beak tip in place and faded out towards the shoulder. The factors below give the geometric scale of each source cell and the additional local head correction applied after it.

| Frame | Source feet or beak x, y | Whole-sprite factor | Local head factor |
| --- | --- | ---: | ---: |
| perch | feet 264, 294 | 0.6078 | 1.0000 |
| look | feet 707, 294 | 0.6078 | 0.9741 |
| preen | feet 1151, 294 | 0.6078 | 0.8741 |
| fluff | feet 1595, 294 | 0.6078 | 1.0584 |
| step | feet 262, 741 | 0.6196 | 1.0513 |
| crouch | feet 705, 745 | 0.6724 | 0.9484 |
| takeoff | feet 1135, 746 | 0.6197 | 1.1309 |
| flap-1 | beak 421, 259 | 0.6052 | 0.9659 |
| flap-2 | beak 933, 258 | 0.6037 | 0.9601 |
| flap-3 | beak 1446, 257 | 0.5824 | 0.9928 |
| flap-4 | beak 422, 769 | 0.6061 | 0.9540 |
| glide | beak 934, 769 | 0.6020 | 0.9568 |
| land | beak 1426, 759 | 0.6859 | 0.8090 |

I compressed the bottom of the full downstroke and the far-left tip of the glide to clear the canvas edges. For landing, I compressed the tallest wing tips and the far-left edge, and extended the legs to the wire contact. These adjustments preserve the head and torso scale. The wire is drawn only in the contact sheet's large perch previews. The suggested durations in `frames.json` follow the timing of the skylark flight cycle, with longer holds for idle poses.

## Output measurements

I used pixel coordinates from the final alpha masks at threshold 128. For each pose I identified the beak tip, a crown corner and the upper and lower roots of the beak. I measured the three distances from the tip to those landmarks, then fit a single scale against the same three distances in `perch` by least squares. The distances let the head turn or tilt without changing the measure of its size. The scale target was 0.95–1.05. The beak-to-rump span is the diagonal from the tip to the point where the belly joins the tail. For the two poses that turn or tuck the head, I checked the shared torso pixels instead of measuring that diagonal.

| Frame | Beak tip | Crown | Upper root | Lower root | Rump | Head and beak scale | Beak-to-rump span |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| perch | 190, 91 | 155, 77 | 181, 87 | 179, 94 | 99, 167 | 1.000× | 118.6 px |
| look | 111, 83 | 146, 72 | 121, 80 | 123, 87 | 99, 167 | 0.989× | Shared torso |
| preen | 160, 131 | 156, 93 | 162, 123 | 156, 123 | 99, 167 | 0.985× | Shared torso |
| fluff | 190, 91 | 155, 76 | 180, 87 | 178, 95 | 99, 167 | 1.023× | 118.6 px |
| step | 198, 103 | 162, 91 | 189, 100 | 186, 107 | 97, 167 | 1.012× | 119.6 px |
| crouch | 197, 116 | 162, 103 | 187, 113 | 184, 121 | 90, 168 | 1.013× | 119.0 px |
| takeoff | 197, 109 | 161, 97 | 186, 105 | 185, 113 | 94, 169 | 1.025× | 119.2 px |
| flap-1 | 219, 119 | 183, 107 | 211, 116 | 207, 122 | 106, 155 | 1.005× | 118.6 px |
| flap-2 | 219, 119 | 183, 107 | 211, 116 | 205, 123 | 104, 152 | 1.020× | 119.6 px |
| flap-3 | 219, 119 | 183, 107 | 210, 116 | 207, 122 | 104, 152 | 1.010× | 119.6 px |
| flap-4 | 219, 119 | 183, 107 | 210, 116 | 207, 122 | 105, 154 | 1.010× | 119.3 px |
| glide | 219, 119 | 183, 107 | 210, 116 | 206, 122 | 105, 153 | 1.017× | 119.0 px |
| land | 204, 93 | 168, 83 | 195, 90 | 193, 96 | 99, 150 | 0.990× | 119.5 px |

The perch group's wire contact is `(128, 176)`. All flight frames use the body-centre anchor `(154, 135)`. The wire contact in `land` is `(142, 178)`, an offset of `(-12, +43)` from its anchor. Both `perch` and `land` touch the wire 62 px left and 85 px below their beak tip. Switching from `land` to `perch` with that contact fixed keeps the beak and contact stationary.

The large views on `sheet.png` use a common scale. One bottom strip fits the visible silhouette of each of `perch`, `land` and `glide` to 20 px high. The other shows all three at a common scale where the perched silhouette is 20 px wide. Wing angle and tail fork distinguish the landing pose from the glide at this size. The landing claws merge into a single grip and the preen beak is partly hidden in the chest.
