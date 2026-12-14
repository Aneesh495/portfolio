# What does it take to compile one function call?

Follow 42 through a compiler that writes its own machine code, then see what it leaves for the linker.

A C compiler can know exactly which function you want and still have no idea where that function will end up. That gap is where Cinder, my C compiler, got interesting.

Consider two files:

```c
/* main.c */
extern int add_one(int n);

int main(void) {
    int n = 6 * 7;
    return add_one(n);
}
```

```c
/* add.c */
int add_one(int n) {
    return n + 1;
}
```

The answer is 43. But that answer hides almost all the work. Someone has to decide that `6 * 7` can be replaced by 42. Someone has to put 42 where a separately compiled function expects its first argument. And someone has to leave enough information in the object file for a linker to find `add_one` later. Those are three different problems. A decent compiler ought to let you see where it solved each one.

## First, make the program explicit

The frontend begins by handling includes, macros and tokens. Its parser builds a tree, and its semantic checks work out what the names mean and which types and conversions the program requires. The declaration of `add_one` matters even though its body is absent: it tells Cinder the type of the argument and what it should expect back.

The next representation is where a subtle decision shows up. A source-level variable can mean a place you could write to, or the value you get by reading that place. Those look nearly identical on the page. In Cinder’s [typed intermediate representation](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/docs/HIR.md), they are different operations. That distinction is useful when expressions get less polite than this one. In `a[i++] += 2`, for example, there’s one target place, and finding it must increment `i` only once. The representation gives the compiler somewhere to keep that place rather than asking a later stage to rediscover it from the text.

This layer owns the information it needs. One of the tests changes and destroys the original syntax tree before lowering the program. That’s a much better test of which layer owns the data than reading a diagram with an arrow between two boxes. If the later stage is still reaching back into the old tree, the test is built to find out.

## Then, change as little as you can get away with

Once a function is represented as blocks that lead to other blocks, the compiler can follow values through the program. In this example, nothing takes the address of `n`, so keeping a memory slot around merely to store a number and load it back buys nothing. And folding `6 * 7` to 42 leaves the compiler with a number it can pass to the call.

Now try the same thought experiment with `volatile int n`. The number may still be 42, but the fact that the program reads and writes its storage matters. You can’t substitute a register and congratulate yourself for making the code smaller. The interesting part of an optimization is usually the condition under which you *don’t* run it.

Cinder records the state before and after each named pass. A typed verifier checks the representation at those boundaries. It can catch certain structural mistakes, but it cannot tell you all by itself that an optimization kept the program’s meaning. The [pass tests](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/docs/PASS_PIPELINE.md) look for both a case the pass should change and one it should leave alone. They also compare what the intermediate program does and, on the native target, run the resulting objects after linking. Checking that the output still works is necessary. Checking that the proposed rewrite actually happened is what stops an optimizer that does nothing from passing the same test.

## Finally, leave a blank a linker can fill

C knows that `add_one` takes an integer; the machine needs a more specific instruction. On the Linux x86-64 calling convention Cinder targets, the first ordinary integer argument travels in the RDI register family and the integer return comes back in the RAX family. Cinder’s [machine-selection stage](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/docs/MACHINE_SELECTION.md) records the argument transfers and which registers the call is free to overwrite. That last part matters when a value must survive the call. Knowing which register is empty now doesn’t tell you what will still be there afterward.

The encoder writes the actual x86-64 instruction bytes. The [ELF writer](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/source/elf64.c) then packages the bytes, a symbol entry for the unresolved name and a relocation that points at the call’s displacement. Think of the relocation as a margin note with a byte offset: “Once you know where this name lands, fix up the call here.” Cinder emits those records directly. The host assembler isn’t needed for `-c`. The platform linker is; keeping that boundary visible makes it clear which part this project owns.

On Linux x86-64, you can follow both trails, the optimization and the unresolved call:

```sh
make build
mkdir -p trace
build/cindercc -O2 --pass-trace trace --serialize-ir main.c -o main.cir
build/cindercc -O2 -c main.c -o main.o
build/cindercc -O2 -c add.c -o add.o
readelf -r main.o
cc -no-pie main.o add.o -o demo
./demo; printf 'exit: %s\n' "$?"
```

In the trace, compare `01-constant-fold.before.cir` with `01-constant-fold.after.cir`: the multiply becomes a constant ending in `2a`, hexadecimal for 42. In `main.o`, look for the `R_X86_64_PLT32` relocation naming `add_one`. After linking, the program exits with status 43. The `cc` command gets two object files and no C source; it’s acting as the linker driver. Cinder implements a documented C17 core, not all of C17. It emits Linux ELF even when built on macOS, where producing the file and running it natively are different claims.

The answer was always going to be 43. The interesting question is whether you can say where the 42 came from, how it got into the calling convention, and why the call instruction was allowed to leave the compiler unfinished. With Cinder, you can open a file for each answer.

[Browse Cinder on GitHub](https://github.com/Aneesh495/cinder)
