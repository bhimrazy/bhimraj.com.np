# Interaction

## Picking up and connecting

- Things you can move have a label that is a real `<button>` in the DOM, placed over the scene. That one element gives touch, keyboard and screen-reader access.
- Three ways to do every act: drag the thing or its label; tap it, then tap where it goes; Tab and Enter for both. Escape lets go and brings back the last result. On pick-up from the keyboard, focus jumps to the first place it fits.
- **Show it before it is touched.** Empty places have a dashed ring from the start. Things you can carry have a grip mark on their label, which plain names and readings don't. Once something is picked up, the places it fits light up and show their names. The first instruction says it in words: "Drag it to the ring, or tap it and then tap where it goes."
- Don't demonstrate with the right answer.
- Accept a drop on the hole **or** its label, within about 50 px. Real terminals are 5 px wide on a phone.
- Dropped nowhere: it returns to where it came from. Dropped on a taken place: the two swap.
- After a keyboard drop, focus returns to the thing that was moved. When a button is replaced, focus goes to its replacement; it must never fall back to the page.
- The name read aloud says where a thing is: "Red lead, in Driver out 3".
- A finger's drag ends without a click, a mouse's ends with one. A guard that waits for "the next click" eats a phone user's first tap. Test with real touch events.
- Labels that would overlap slide apart; check on a phone, where a covered label can't be tapped. When a part leaves the picture its name goes too, or it ends up naming something else.
- Focus ring in two tones (accent with a dark band round it). One colour always vanishes on something: amber on our wood was 1.03:1.
- Only a drag that starts on a part moves it. Anything else turns the camera. Listen in the capture phase, before the camera controls.

## The caption

- Heading (the question), instruction, result, then at most two buttons. Same place in every step.
- Fixed height on phones. If it grows with the text, the picture jumps.
- The result area is a live region (`role="status"`). Everything the scene shows must also be said there, including numbers.
- On a step change: move focus to the heading, update the page title and the address.
- The canvas is hidden from assistive tech and is not a tab stop.

## Camera

- Fixed, framed views. A chase camera hid the two things people needed to see: the wheels and the line.
- Close for wiring, wide for a run, with the start and the end of the run both in frame. If nothing travels, stay close.
- **Portrait phones get their own angle, not a smaller picture.** A wide bench seen from its short end runs up the screen, and every part doubled in size without moving anything.
- After the learner turns the camera, offer "Reset view".
- Let the run leave a trace (the robot draws its path on the paper, the last run stays in grey). A result you can compare teaches more than a number. Leave other traces too: the burned LED stays on the bench.
- Finished steps get a tick, and the last step ends with what they worked out.

## Life cycle

- Starting returns a way to stop. Stopping removes listeners, frees geometry, materials and textures, and releases the WebGL context. React runs effects twice in development: create the canvas inside the start function, not in JSX.
- Draw only while something moves, and stop when the tab is hidden.
- After a lost context, rebuild anything drawn on the graphics card at start-up, the reflections above all, and say what happened meanwhile.
- Without WebGL, show each step's question and answer as text. Old school computers are where it is missing.
