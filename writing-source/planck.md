# How a label became four bytes

Planck assembles RISC-V code inside an x86-64 program written in assembly. A branch that skips one instruction is enough to see where the hard parts are.

The first four bytes of the file are the checkpoint:

```text
63 d4 c3 01 13 00 00 00 13 00 00 00
```

That is actual `od -An -tx1` output from the three instructions below. Read the first four bytes as one word and the branch is there. The name `done` isn't.

This is the entire input:

```asm
    bge t2, t3, done
    nop
done:
    nop
```

The first line says: if the signed number in `t2` is at least the signed number in `t3`, skip to `done`. There's no address in that line. There's not even a guarantee, as the assembler reads it, that `done` exists. Yet the machine needs a particular four bytes: `63 d4 c3 01`. And when the machine gets them, it has to make that jump without knowing what the word “done” ever meant.

That gap is the interesting part of building an assembler. Looking up `bge` is the easy bit. The real work is keeping track of information that arrives at different times, getting it into the right places, and deciding which conveniences the source language can offer without making the layout unpredictable.

## Read it twice

Planck is a Linux x86-64 program written in NASM assembly, with no C runtime. NASM builds the **host** program. Once it is running, Planck translates a different language, 32-bit RISC-V assembly, into bytes for its simulated **guest**. The host can write those bytes to a file or copy them straight into simulated memory. NASM doesn't take part in that translation.

The [lexer](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/src/asm/lexer.asm) handles the small pieces of source text: names, numbers, commas, colons, and so on. The [instruction table](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/src/asm/tables.asm) says that `bge` takes two source registers and a target. It also supplies the bits identifying a signed greater-than-or-equal branch, so the branch parser can share its machinery with other comparisons.

The [assembler](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/src/asm/compile.asm) then reads the source twice. On the first pass it counts the bytes the program will occupy. Both the branch and the first `nop` take four, even though the assembler can't yet put a meaningful destination into the branch. When the parser reaches `done:`, the count is eight. It records the label at guest address `0x80000008`. The label itself takes up no space.

On the second pass the assembler starts from `0x80000000` again. This time the lookup for `done` works. Subtracting the branch's address from the target yields a displacement of **eight bytes**. The subtraction is from the branch itself, not the instruction after it. Getting that wrong would send the guest to the very instruction the branch was supposed to skip.

Two reads buy a small implementation. The first pass uses the same routes through the parser to count bytes that the second pass uses to emit them. There's no need to save a second copy of the whole program as parsed instructions and no linker that can promise to sort it out later. The responsibility that comes with that choice is straightforward: the two passes have to agree on how much room every line takes.

One place the size decision gets interesting is `li`, shorthand for putting a number in a register. A small literal fits in one instruction. A literal like `0x1800` takes two. The first loads `0x2000`; the second adds `-2048`. That looks like a strange route to `0x1800` until you notice that the add treats its twelve-bit operand as signed: the bottom twelve bits `0x800` mean minus 2048, not plus 2048. Starting from `0x1000` would land at `0x0800`. For a known literal, Planck makes the same size decision each time it reads the line. Put that literal between the branch and `done`, and the label moves by eight bytes, although the source only grew by one line.

## Eight, scattered across a word

The guest recognizes `t2` and `t3` only as register numbers 7 and 28. The [branch packer](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/src/core/bits.asm#L224-L252) puts those numbers and the branch selector into a 32-bit instruction. The offset gets the spaces that are left. This is the B-type layout, from the high end of the word to the low end:

```text
word bits  31   30:25   24:20  19:15  14:12   11:8    7    6:0
field      i12  i10:5    rs2    rs1   funct3  i4:1   i11  opcode
```

The `i` fields are pieces of the signed byte offset. Offset bit 0 is always zero, so it isn't stored. For +8, only input bit 3 is set. It goes into word bit 10, in the `i4:1` field.

The whole word is `0x01c3d463`. Planck writes the least significant byte first, hence `63 d4 c3 01`. The two `nop`s follow, each as `13 00 00 00`, the encoding for adding zero to `x0` and throwing the result away. Try it on x86-64 Linux with NASM and GNU `ld` installed. From the [repository](https://github.com/Aneesh495/planck):

```sh
make
cat > /tmp/planck-branch.s <<'ASM'
bge t2, t3, done
nop
done:
nop
ASM
./bin/planck asm -o /tmp/planck-branch.bin /tmp/planck-branch.s
od -An -tx1 /tmp/planck-branch.bin
```

The program above is deliberately an encoding example, not a guest with an exit. For one you can run through the simulator, use `./bin/planck run programs/fib.s`.

## A bug you could see in the bytes

Planck's [assembler test](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/tests/test_asm.asm) uses the same branch pattern, with extra instructions before it and loads and stores afterward. It checks the total image size and compares selected words with the output of the packers given known register numbers and offsets. That's a focused check that the parser delivers the right inputs to its encoders. It isn't an independent check of the packers themselves; the byte calculation above is a way to cross-check one of them by hand.

This matters because the assembler has to keep two sets of registers straight. Guest `t2` is an operand in the program being assembled. Host `r8` is a register the assembler itself uses while it is running. Planck's [assembler notes](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/docs/ASSEMBLER.md) document a bug where a lookup overwrote a host register still holding a guest operand. The branch parser now saves both guest register numbers in scratch memory before resolving the label. A source line can be perfectly valid, the label can be found, and the result can still encode a comparison between the wrong two numbers. A test that only checks that an output file exists misses all of that.

The output is a flat image, not an ELF object for a separate linker. That boundary makes the simulator useful as a check: the bytes you inspect are the bytes the guest fetches. In the [timing path](https://github.com/Aneesh495/planck/blob/605cffaf52d67a5f29db4128f2aa821ac202c6d3/src/ooo/pipeline.asm), the same functional execution step still determines what the instruction does while the model accounts for things like instruction-cache latency and branch prediction. If the bytes above differ on your build, check two things separately: the pass-one address recorded for `done`, and the value in the encoded `rs1` field. A misplaced label and a clobbered operand produce different wrong words.
