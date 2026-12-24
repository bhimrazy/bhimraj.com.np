---
name: modelling-lab-parts
description: Models realistic 3D parts in three.js code for this site's labs (electronics, robot, drone, computer, machines) and checks them against real references with headless screenshots. Use when adding or improving a part, material, texture, light or camera view in a lab scene, or when a render looks fake, flat, washed out or toy-like.
---

# Modelling lab parts

A learner should be able to pick the real part out of a drawer after seeing ours. Everything is built in code: no model files, no image downloads.

## Rules

1. **Real sizes, in centimetres.** Take them from a datasheet or a measured part and keep the source in a short comment. A part drawn to the wrong scale teaches the wrong thing.
2. **What a learner reads must be right and sharp:** pin order, polarity marks, colour bands, printed labels, the flat on an LED, the stripe on a capacitor. Check these against the datasheet before any polish.
3. **Build in this order:** outline and proportion, then edges, then material, then markings, then light. A wrong outline can't be saved by a texture.
4. **Every edge that catches light is rounded** by a fraction of a millimetre. Perfectly sharp edges are the main reason a model looks computer-made. Skip it below 3 mm, where nobody can see it and it costs triangles.
5. **A part says where wires go.** Return named pins with a position, the direction a wire leaves, and how it is held (hole, header, screw, tab). Nothing outside the part may type a coordinate for a wire end. Our first two prototypes did, and nearly every wire was wrong.
6. **Join what stays still.** Merge a part's meshes by material when it is finished; keep apart only what turns, lights up or gets picked.
7. **Seed the randomness.** Wood grain, scratches and labels use a seeded generator, so a screenshot today matches one next month.

## What a part returns

```ts
export function driver() {
  // … meshes in cm, y up, resting on y = 0 …
  return { group: weld(g), pins, lamp }; // plus whatever moves or lights: shaft, bands, glow()
}
type Pin = { at: V3; dir: V3; hold: "hole" | "header" | "screw" | "tab" };
```

Put behaviour the scene needs behind a small method (`glow(0..1)`, `burn()`, `set(band, colour)`), not behind mesh names.

## Loop

1. **Collect facts.** Dimensions, pinout and two or three photos from different angles. Look at the photos; don't model from memory. Don't commit photos without a licence.
2. **List the details** that make it recognisable, most important first. Five is usually enough: for a gear motor that is the yellow gearbox, the silver can with two flats, the white end cap, the double-ended shaft and the clear strap.
3. **Block it out**, then add detail in the order of the list.
4. **Look at it.** What the lesson is about has to be visible from the lesson's own angle: a motor whose windings show only from straight above can't teach windings. Render a contact sheet: two angles close up, and once at the size it has in the lesson. Read the picture at full size, beside the reference.
5. **Fix the worst thing, at most three rounds.** Then stop and say plainly what is still off.

Take screenshots headless with the GPU on (see [pitfalls](references/pitfalls.md)). Never judge a part from the code or from one angle.

## Fails if

- a pin, polarity mark or label disagrees with the datasheet
- text is mirrored, stretched or upside down where the real one isn't
- anything floats, sinks into the bench or passes through something else
- a wire ends in mid-air or beside its terminal
- it is recognisable only with its label on
- metal reads as grey paint, or black plastic as a hole
- it costs much more than its neighbours. Ours run from 300 to 8,000 triangles and 2 to 16 draw calls each; the whole robot is 74,000 and 84. Curves are where triangles hide: 9 to 26 segments were enough everywhere, and halving them changed nothing anyone could see

## References

- [materials-and-lighting.md](references/materials-and-lighting.md): material values, the studio to reflect, light, shadow and tone settings that work here. Read before touching a material or light.
- [pitfalls.md](references/pitfalls.md): mistakes already made once, with the cause. Read when something looks wrong.
