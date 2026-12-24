# Facts and folklore

Check here before writing a claim. **[data]** read in a datasheet, **[sim]** from our own simulation, **[calc]** arithmetic, **[common]** general knowledge not yet looked up.

## Contents

- Numbers used in lessons
- Said everywhere, but wrong or half true
- Safety

## Numbers used in lessons

- ATmega328P pin: 40 mA absolute maximum, characterised at 20 mA; 200 mA for the supply pins [data: Microchip DS40002061B]. Other boards are far lower: Uno R4, 8 mA [data: ABX00080].
- Yellow TT gear motor at 6 V: 160 mA free, 1.5 A stalled, about 250 rpm, 1:48 [data: Adafruit 3777]. 1.5 A is the **stalled** figure, not the running one.
- That motor on a 5 V pin: about 170 mA and the wheel doesn't turn [sim: 4 Ω motor behind a 26 Ω pin].
- Red 5 mm LED: about 2 V, 20 mA. 220 Ω on 5 V gives 13.6 mA [calc]. On a 7.4 V pack the same resistor is over the limit.
- L298 driver loses 1.8–3.2 V at 1 A [data: ST]; TB6612 about 0.5 V [data: Toshiba]. A stalled TT motor is above the TB6612's 1.2 A average rating.
- TCRT5000 line sensor: best at 2.5 mm from the paper, useful to 15 mm [data: Vishay].
- Transistor legs differ by part: 2N3904 and PN2222A are E-B-C, P2N2222A and BC547 are C-B-E, flat side towards you [data: onsemi].
- Resistor colours follow IEC 60062. Many charts give the wrong tolerance for grey. Show the letter code (BK BN RD OG YE GN BU VT GY WH) as well as the colour: about 4–5% of boys in Nepali school studies are colour-blind.

## Said everywhere, but wrong or half true

- "A motor on a pin burns the chip." It is over the limit and may be damaged, now or later; what you see is nothing. Don't promise smoke.
- "Sensors too far forward lose the line." Too **close** loses it. Far forward keeps the line and cuts corners. Stable when distance ahead of the axle > speed × motor lag [sim and derivation; no published source found, needs a check on a real robot].
- "Too much gain makes it weave." Low gain swings widest. High gain with a slow loop is what throws it off [sim].
- "One propeller upside down flips a drone." With thrust to spare it lurches, then hovers on about 40% more current [sim]. A wrong-**handed** propeller does flip it, within about a second.
- "Neighbouring motors turning the same way make it spin." Hover holds; what you lose is yaw control [sim].
- Current isn't used up around a loop, and a battery doesn't always give the same current. Both are common beliefs: show the same current on both sides of a part.

## Safety

- Offer 4 × AA as the beginner's supply. Lithium cells: protected ones, in a holder, never shorted, charged with the right charger and someone there. Stop using a swollen or dented cell.
- Unplug USB and take out the batteries before changing wires.
- Propellers off for every wiring, direction and setup check.
- Nothing that plugs into the wall is ever opened. Transformers and motors for mains are shown, never built.
- "Over the rated limit, may be damaged", never "try it and see".
- Drone rules in Nepal: link to CAAN, don't summarise them.
