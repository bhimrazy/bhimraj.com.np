# Materials and lighting

Starting values that were checked by eye on this site's scenes with three.js r187, sRGB output. Change one thing at a time and look.

## Materials

Colours are what the camera sees, not what the paint is called. Real "black" plastic is about `0x232326`; pure black looks like a hole.

| Surface | Colour | Metalness | Roughness | Extra |
|---|---|---|---|---|
| Tinned lead, solder | `d6d8da` | 1 | 0.28 | |
| Steel, motor can | `b9bcc0` | 1 | 0.34 | |
| Brass, gold pins | `d9b25a`, `f2cd76` | 1 | 0.25–0.30 | |
| Black plastic, chip | `232326`, `26262a` | 0 | 0.50–0.66 | |
| Rubber | `232326` | 0 | 0.86 | |
| Moulded plastic | true hue, slightly dulled | 0 | 0.42–0.50 | |
| Lacquered resistor, bands | `d9b98a` | 0 | 0.34 | |
| Clear acrylic | `dfeef2` | 0 | 0.06 | opacity 0.3, `depthWrite: false`; draw its edge as a second, less clear material |
| Anodised heatsink | `3a3c41` | 0.7 | 0.42 | |

- Share materials through one cache. A second scene must not create a second copy.
- Use `MeshStandardMaterial` for everything. Clearcoat added about a third to the drawing cost in our test, and another shader to compile, and nobody could see it at lesson size.
- Don't use `transmission` for clear plastic: it draws the scene twice. Plain opacity is enough.

## Printed things

Draw labels, circuit boards, bands and wood on a canvas once and use it as a texture. Size the canvas from the part (about 110 px per cm for a breadboard), set `colorSpace = SRGBColorSpace` for colour maps only, anisotropy 8.

## Something to reflect

Metal shows its surroundings. With none, it goes black or flat grey. Build a small room of unlit boxes and bright panels, bake it once with `PMREMGenerator.fromScene`, then dispose of the room:

- one big warm panel overhead, a tall strip on each side (one warm, one cool), a small white one behind the camera
- strong contrast between panels and walls; even light is what makes metal look like paint
- `environmentIntensity` about 0.6

## Light, shadow, tone

- One warm key light from the back left with shadows (`fff1e0`, 2.7), one weak cool rim (`a9c8ff`, 0.5). No ambient light: the room does that.
- Fit the shadow camera to the subject on every camera move. A box around the whole scene gives blurry, floating shadows.
- `PCFShadowMap`, 1536 px, bias −0.0004, normalBias 0.02, radius 5.
- `NeutralToneMapping`, exposure 0.86. It keeps colours true, and learners have to read resistor bands. ACES shifts hues; AgX halves the saturation of orange and gold.
- Something that lights up has to look **off** first: the unlit red LED is `64120d`, not red. Then drive everything from the real current: plastic colour, emissive (tinted deeper than the plastic), a halo, a point light held well outside it, and the exposure, which drops by up to 40% as a camera's would. Check that every setting a learner can pick looks different from the next; ours were identical above the limit.
- Neutral shows warm light as orange wood. Keep lamps nearly white and put the warmth in the material.
- The bench fades by a radial falloff into a dim room (`2f271e`), and fog takes everything else there too. Never let black show: it reads as a hole in the world.
- Wood: boards of uneven width and tone, over a metre long, with few joints. Short boards look like parquet.

## Camera

- 32° field of view. Wider makes small parts look like toys.
- Give each view the area that must stay visible, in cm, and work out the distance from the window's shape. Give portrait phones their own area. A distance typed by hand always crops something somewhere.
- Look down at 35–45° for a bench, lower and from the side when the thing that matters is underneath.
