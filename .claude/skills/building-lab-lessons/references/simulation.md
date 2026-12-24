# Simulation

## Shape

`step(state, input, params, dt)` returns the next state. No clock, no random numbers without a seed, no DOM. SI units inside; convert to centimetres and scene axes in one adapter file and nowhere else.

- **Fixed step** (1 ms works for the robot and the drone). The frame loop hands over elapsed time, the adapter runs whole steps and keeps the remainder. Clamp a long frame to 50 ms so a hidden tab doesn't jump.
- **The controller runs at its own rate** (100 Hz for the robot), not once per frame. Half of what goes wrong in real robots is that rate.
- **Circuits:** a list of joins between named pins, grouped into points at the same voltage. Work out the outcome from the groups: open, shorted, no supply, no shared ground, overloaded, running. Formulas are enough until a lesson lets people wire anything they like.
- **Ratings sit beside the maths.** Ideal equations happily push 1.5 A through a part rated 0.6 A. Compare every result with the part's limit.

## Tests

Name them so the file reads like the lesson. Cover:

- each path a learner can take, and what it gives
- the drawn circuit itself: no shorted supply, shared ground present, every sensor powered
- the same result at different frame rates, and with a step four times smaller
- facts the model was **not** fitted to: weight equals hover thrust, free fall, a maker's own table

Tests written after looking at the output only pin behaviour. Say so, and find at least one independent check.

## Assumptions

Keep a list of constants with their source or the word "assumed". Sweep the assumed ones and see whether the lesson's conclusion survives. If it flips, the lesson can't claim it.
