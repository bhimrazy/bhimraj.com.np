# Pitfalls

Each of these happened. Symptom first.

**Looks faceted or creased.** Extrusions come out flat-shaded. Run them through `toCreasedNormals(geometry, 0.5)`.

**Washed out, milky.** Exposure or tone mapping, not materials. Go back to the values in materials-and-lighting.md before touching colours.

**Text mirrored or running the wrong way round a cylinder.** Swap or flip the UVs on that geometry; don't draw the text backwards. Check with a word, not a number.

**A part is black.** No environment map, or normals point inward. Give it the environment first.

**The page freezes when a scene opens.** Shaders are compiling. Call `compileAsync` and draw the first frame when it resolves: the longest freeze fell from 704 to 131 ms in our tests.

**Hundreds of draw calls.** Meshes were added after `weld`, or a wire is several meshes. Join wires that never move as well.

**Memory climbs each time a step opens.** Geometry, unshared materials and canvas textures are not freed when removed from the scene. Dispose of them, and compare `renderer.info.memory` after several full rounds: it must be the same number every time.

**Shader error after a three.js upgrade.** We patch one built-in shader (the bench falloff, in `opaque_fragment` and `fog_fragment`). Vertex colours are a `vec4` there: use `vColor.r`, not `vColor`. Fog comes after tone mapping, so mix with it there, not before. Re-check patches on every upgrade. `PCFSoftShadowMap` is gone in r187; use `PCFShadowMap`.

**Screenshots are blank, slow or unlike the browser.** Headless Chrome falls back to software rendering, which also hides cost. Launch with `--use-angle=metal --enable-gpu` on a Mac, wait for a "ready" flag set after the first real frame, and set the device pixel ratio yourself. Take several pages in parallel with short timeouts, so one broken step fails quickly.

**A part looks right alone and wrong in the lesson.** It was judged too close. Look at it at lesson size on a 390 px wide screen too.
