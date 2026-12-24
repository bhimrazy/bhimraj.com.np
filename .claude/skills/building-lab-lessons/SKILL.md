---
name: building-lab-lessons
description: Builds hands-on lab lessons for this site's /learn section, where a learner picks up real-looking parts, connects them, and sees a truthful result. Covers the simulation, the 3D scene, the lesson text, access, speed and tests. Use when adding or changing a lab, lab step, simulation or its physics (line follower, drone, computer building, transformers), or when checking a lab for correctness, performance or accessibility.
---

# Building lab lessons

The learner does the work with their hands and the bench answers. If a step could be a quiz with a picture beside it, it isn't finished.

## What makes a step

Every step asks **one question the learner can get wrong**, and has:

1. **A thing to do in the scene.** Pick up, connect, swap, slide. The scene is the control; the text is its caption. No list of answer buttons and no slider in a corner: our sensor position was a slider, and nobody could find the part it moved. It became a bar you lift into one of five holes, the same gesture as every other step.
2. **A start that isn't the answer**, with exactly one thing wrong. The default setting fails or does nothing; two faults at once can't be worked out by trying. The part to change is in plain view at the start. If pressing the main button straight away passes the step, the step teaches nothing.
3. **A commitment before the result.** Wire it, then switch on. Guess, then run. A result that appears by itself while they fiddle gets clicked past.
4. **A wrong choice that visibly fails**, in the way the real thing fails: a silent wheel, a spin on the spot, a wider and wider swing. Different mistakes look different, and the picture alone tells them apart: put the outcomes side by side without their text and check.
5. **The reason, after they've seen it.** One or two sentences, with the number that decides it.
6. **A way on only from a working state**, and a way to undo everything.

Introduce a part when the project needs it, not in a list of parts first. Put the idea before or after the handling, never on the same screen as "which hole".

## Truth comes first

- **The result is computed, never scripted.** Joins go into a list of connections; the outcome is worked out from that list; the scene draws its wires from the same list. A picture then can't disagree with its result.
- **Every number and every "because" has a source**: a datasheet, a formula, or our own simulation (and then say so). Common advice in this field is often wrong. Check [facts.md](references/facts.md) before writing, and add to it.
- **The physics runs the parts on the bench.** Before writing any outcome, compare every default in the model (driver, battery, motor, wheel, sensors) with what the scene draws and the text names. Ours once drew one motor driver and simulated a better one; with the drawn one, the lesson's "wrong" answer worked. Set those values in one place and test it.
- **Judge every reachable state from causes, not a list of known cases.** Give each point a voltage and work from that. Ours matched patterns and called two live circuits dead. Test every place each lead can go.
- **A result holds for the setup it was run with.** Say "at this speed", and re-run every outcome after changing any part, speed or setting.
- **Say only what the model knows.** "Four times over the pin's limit" is computed. "It smokes" and "it hums" are guesses. Say what the model leaves out when it matters to the result.
- **Supply, ground and signal must all be there**, even when the step is about something else. Learners copy what they see.
- **Safety text belongs in the step**, not a footer. Never invite someone to try the failing case for real. No mains voltage. See facts.md.

## Build order

1. **Write the step on paper:** question, what they do, each wrong path and what it looks like, the reason, the source.
2. **Pure model first**, with no three.js, React or DOM, in `lib/`, with tests. See [simulation.md](references/simulation.md).
3. **Parts** with the `modelling-lab-parts` skill.
4. **Scene and hands.** Everything that can be dragged can also be tapped and worked from the keyboard. See [interaction.md](references/interaction.md).
5. **Words.** Short, plain, for a 14-year-old and an adult at once. Heading is the question. Name controls by what they do ("how hard it steers", "looks every 50 ms"), not by the term; give the term ("engineers call this gain") once they've felt it. Say what happened before why.
6. **Fit into the site.** See [site.md](references/site.md).
7. **Check**, below. Then ask for an independent review of the electronics and of the design; both have found serious errors in work that looked finished.

## Checks before calling it done

Act out **every path, right and wrong**, headless, by drag, by tap and by keyboard. Read the pictures at full size at 1280×800, 390×844 and 844×390.

- [ ] Every wrong path fails visibly and the text gives the true cause
- [ ] The step can't be passed by pressing the main button alone
- [ ] The whole action stays in frame, at every size, from start to end
- [ ] A newcomer can tell, without reading, what can be picked up and where it could go
- [ ] No label covers another label or the thing it names, and none sits on a part it doesn't name
- [ ] Lines, rings, trails and focus marks have 3:1 contrast on wood, on paper **and** on dark parts; text 4.5:1. Measure it on a screenshot
- [ ] Nothing is drawn while nothing moves
- [ ] Memory is the same after six full rounds of all steps, and after closing and reopening
- [ ] The result is the same at 20 and 144 frames per second
- [ ] Reduced motion: no camera flights, no smoke, same information. Nothing ever flashes more than three times a second
- [ ] No WebGL: a message in place of the scene, no blank page
- [ ] Weight and first-frame time measured, with the device named. A laptop slowed down is not a phone; say which one it was

## Budget

Measured on the first lab, five steps with the whole robot. A new lab that costs more needs a reason.

| | |
|---|---|
| Script, three.js included | 180 KB gzip (149 KB brotli), loaded only when the lab opens. Of that, three.js is about 124 KB brotli; a further lesson should add under 10 |
| Images and models | none |
| Draw calls and triangles, driving | 175 and 160,000 with shadows |
| First frame, already downloaded | 306 ms on an M4 Mac, 630 ms with its processor slowed 6× |
| Frames while idle | 0 |

Pixel ratio is the strongest lever: 1.5 on phones costs about 40% less than 2. Drop it further when frames run long; never slow the simulation.
