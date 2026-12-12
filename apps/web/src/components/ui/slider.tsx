"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

/* Single-thumb slider in the figure style: hairline track, amber thumb. */

function Slider<Value extends number | readonly number[]>({
  className,
  "aria-label": ariaLabel,
  "aria-valuetext": ariaValueText,
  ...props
}: Omit<SliderPrimitive.Root.Props<Value>, "className"> & {
  className?: string;
}) {
  return (
    <SliderPrimitive.Root
      thumbAlignment="edge"
      // PageUp and Shift+Arrow move ten steps, as in Radix. Base UI's default
      // is 10 value units, which can land off the step grid.
      largeStep={(props.step ?? 1) * 10}
      className={className}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-8 w-full touch-none select-none items-center">
        <SliderPrimitive.Track className="relative h-0.5 grow rounded-full bg-site-border-hover">
          <SliderPrimitive.Indicator className="absolute h-full rounded-full bg-site-accent/60" />
        </SliderPrimitive.Track>
        {/* Focus lands on the thumb's hidden range input, hence has-focus-visible. */}
        <SliderPrimitive.Thumb
          aria-label={ariaLabel}
          aria-valuetext={ariaValueText}
          className="block size-3.5 cursor-grab rounded-full border-2 border-site-card bg-site-accent transition-transform hover:scale-110 active:cursor-grabbing has-focus-visible:outline-2 has-focus-visible:outline-site-accent has-focus-visible:outline-offset-2 motion-reduce:transition-none"
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
