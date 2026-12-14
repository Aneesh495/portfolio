# A graphics engine for a terminal that thinks it’s a TV

Cathode draws triangles on the CPU, packs their color into a simulated television signal, then unpacks it again. The tricky part was deciding which part of that trip was worth writing in assembly.

---

On Apple Silicon, Cathode’s benchmark spends 0.83 milliseconds drawing its solids scene at 320 × 240 and 2.13 milliseconds making it look like it came out of a television. The triangles are already finished before most of the work starts.

That split is what makes Cathode interesting to me. It’s a CPU graphics engine for Apple Silicon, with hand-written ARM NEON in places where it helps. It can put full-color animation in a terminal or render to an image without a terminal attached. In between drawing and displaying, it can take a detour through a simulated analog video signal. Bright color can bleed into a neighboring region, and a pixel can keep some of the light left by the previous frame. Those are two different effects, produced in two different places in the pipeline.

## First, draw the triangle

A triangle starts as three points in a scene. The renderer transforms those points to the camera’s view and projects them onto the screen. For a pixel covered by the triangle, it works out how much of each corner contributes and uses those weights to interpolate values for shading. A depth buffer remembers how far away the surface already drawn at each pixel was. If the next triangle is farther away there, it can’t paint over the nearer one.

The [rasterizer](https://github.com/Aneesh495/cathode/blob/961b415ee7b477eb0d3a3541c53a4c7b9f226baa/src/render/raster.c) is software all the way down. Its output is a buffer of red, green, and blue values in linear light. That matters when mixing two light intensities or letting a bright spot spill into its neighbors. It’s easier to do the math on quantities that represent light than on numbers already adjusted for a display. The engine defers the final display mapping until output.

The matrix work is a good example of where assembly helps. A four-number column of the result can be built by taking four columns of the first matrix, scaling each by one number from the second matrix, and adding them. Cathode stores matrices so that the four numbers in a column sit together. NEON can hold those four numbers in one register and update them together. The [assembly](https://github.com/Aneesh495/cathode/blob/961b415ee7b477eb0d3a3541c53a4c7b9f226baa/src/asm/simd_neon.s) uses a fused multiply-add: multiply a column by a number and add it to the running result in the same instruction. If the four values you want are scattered across memory, you can burn time gathering them before the arithmetic even starts.

## Four pixels at once, and then one more

Imagine five pixels in memory, each stored as a group of three numbers:

    R0 G0 B0 | R1 G1 B1 | R2 G2 B2 | R3 G3 B3 | R4 G4 B4

The [color kernel](https://github.com/Aneesh495/cathode/blob/961b415ee7b477eb0d3a3541c53a4c7b9f226baa/src/asm/dsp_neon.s) uses an ARM instruction called `ld3` to read the first twelve numbers and split them into three registers: four reds, four greens, and four blues. Each position in those registers is now one pixel. The same arithmetic runs across all four positions, and `st3` puts the results back in pixel order. Pixel five goes through a scalar path. It gets the same conversion without the kernel reading three pixels that do not exist.

You can see why this produces tidy assembly. You might also expect it to run much faster than C. The [published benchmark](https://github.com/Aneesh495/cathode/blob/961b415ee7b477eb0d3a3541c53a4c7b9f226baa/docs/BENCHMARKS.md) reports that the two versions essentially tie for RGB-to-YIQ. The compiler’s optimized C is already good at running the arithmetic in groups, and both versions still have to move the same data. The same benchmark puts the hand-written matrix multiply around seven times faster than its C reference, while a hand-written gravity kernel loses to optimized C. All three results can be true on the same machine.

## Give the colors one wire to share

A framebuffer can keep brightness and color in separate numbers. A composite television signal gives them one wire. Cathode first turns RGB into YIQ: a brightness-like signal and two color signals. At each sample, the encoder adds brightness to two waves whose amplitudes carry the color:

    sample = Y + I × cos(phase) + Q × sin(phase)

The decoder only gets the combined samples. It estimates which part came from brightness and which part came from color. Around a sharp edge, that separation can be imperfect. A pattern in the picture can contaminate the color estimate. A scanline overlay could draw stripes across the same scene, but it would have no reason to make that particular edge change color.

The [CRT processing code](https://github.com/Aneesh495/cathode/blob/961b415ee7b477eb0d3a3541c53a4c7b9f226baa/src/render/crt.c) also models what happens after decoding. Phosphor persistence blends some of the previous frame into the current one. Bloom spreads light from bright areas into their surroundings. These stages have different inputs: the composite decoder works on a signal within a picture; persistence depends on a picture that’s already gone. Keeping them separate makes it possible to tune and test them separately.

## The whole frame gets the last word

For the `solids` scene on Apple Silicon, the repository reports roughly **172 ms** per single-threaded 1440p frame: 21 ms drawing the scene, then 151 ms for the CRT pass. That is one scene at one resolution with the full effect on. Even a hypothetical renderer that drew the triangles instantly would leave almost 90% of the full-frame work on the table. At the smallest benchmark size, 96 × 72, drawing actually takes slightly longer than the CRT pass. The place to spend another afternoon depends on which frame you’re trying to finish.

On Apple Silicon, run `make bench` to compare the kernels and `make test-all` to exercise the engine. The [tests](https://github.com/Aneesh495/cathode/blob/961b415ee7b477eb0d3a3541c53a4c7b9f226baa/docs/TESTING.md) compare NEON against portable references and check deterministic outputs from scenes. To see the result instead, build the project and run:

    build/bin/capture --gif demoscene 150 cathode.gif 320 240

![Frame 150 of Cathode’s demoscene rendered through its CRT pipeline at 480 × 360.](./demoscene.png)

The next time you see a tiny bright shape leave a trail across a Cathode frame, you can follow it all the way back: a few triangles, some numbers on a simulated wire, then light from a frame you’re no longer looking at.

[Explore Cathode on GitHub](https://github.com/Aneesh495/cathode)
