# The function call a compiler can’t finish

Follow 42 through a compiler that writes its own machine code, then see what it leaves for the linker.

The call instruction Cinder wrote was five bytes:

```text
ca: e8 00 00 00 00    callq 0xcf <main+0xcf>
```

Four of those bytes are zero because this is an object file, not a program to run. In this file the processor would appear to call the next instruction. A separate record tells the linker what belongs in that field before the program can use it.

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

Now try the same thought experiment with `volatile int n`. The number may still be 42, but the fact that the program reads and writes its storage matters. The trace from the pinned compiler shows which operations changed. Below are the beginnings of the actual serialized instructions; trailing fields are omitted.

```text
ordinary, before:  inst mul   1 1 none 2 0 1 …
ordinary, after:   inst const 1 1 none 2 none none 000000000000002a …
volatile, after:   inst const 1 1 none 2 none none 000000000000002a …
                   inst local.init 2 none none none 3 none …
                   inst local.load 2 none none 4 none none …
```

The multiply disappears in both runs. The memory write and read survive in the volatile run. Testing only that a multiply became a constant would miss the second half of that contract.

Cinder records the state before and after each named pass. A typed verifier checks the representation at those boundaries. It can catch certain structural mistakes, but it cannot tell you all by itself that an optimization kept the program’s meaning. The [pass tests](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/docs/PASS_PIPELINE.md) look for both a case the pass should change and one it should leave alone. They also compare what the intermediate program does and, on the native target, run the resulting objects after linking. Checking that the output still works is necessary. Checking that the proposed rewrite actually happened is what stops an optimizer that does nothing from passing the same test.

## Finally, leave a blank a linker can fill

C knows that `add_one` takes an integer; the machine needs a more specific instruction. On the Linux x86-64 calling convention Cinder targets, the first ordinary integer argument travels in the RDI register family and the integer return comes back in the RAX family. Cinder’s [machine-selection stage](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/docs/MACHINE_SELECTION.md) records the argument transfers and which registers the call is free to overwrite. That last part matters when a value must survive the call. Knowing which register is empty now doesn’t tell you what will still be there afterward.

The encoder writes the actual x86-64 instruction bytes. The [ELF writer](https://github.com/Aneesh495/cinder/blob/fdd97e5c341d531219c5349bba8e937f60fa180c/source/elf64.c) then packages the bytes, a symbol entry for the unresolved name and a relocation that points at the call’s displacement. Think of the relocation as a margin note with a byte offset: “Once you know where this name lands, fix up the call here.” Here is the one relevant row from `llvm-readelf -Wr main.o` on the object above:

```text
    Offset             Info             Type               Symbol's Value  Symbol's Name + Addend
00000000000000cb  0000000200000004 R_X86_64_PLT32         0000000000000000 add_one - 4
```

The instruction starts at `0xca`; the four-byte displacement starts just after the opcode at `0xcb`. The processor measures the relative call from the end of that field, not its start. That is the four-byte difference reflected by the `-4` addend. Cinder writes the instruction and relocation directly; the platform linker supplies the final displacement. No external assembler is involved in `-c`.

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

The useful stopping point in this example is `main.o`. Its call field is intentionally incomplete, while its relocation is already specific enough for an ordinary linker. If the final program is wrong, look at those two things separately: whether the argument made it into the right register and whether the linker patched the right four bytes.

[Browse Cinder on GitHub](https://github.com/Aneesh495/cinder)
