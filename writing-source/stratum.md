# The work behind “saved”

*Inside Stratum, from the last call to the firmware to the first record that survives a reboot.*

Two lines from the [Stratum QEMU smoke log](https://github.com/Aneesh495/stratum/actions/runs/49090358088/job/151005206747), with the runner’s timestamps removed:

```text
[PASS] WAL replay, checksum rejection, and preservation of corrupt volumes
[PASS] TCP ledger requests, duplicate/conflict handling, and durability across VM interruption
```

Those are two different checks. One exercises the disk journal; the other speaks TCP to a service in the VM, interrupts the VM and tests the same record after reboot. The service’s reply, `OK durable`, is only meaningful if both layers agree about what has reached disk.

Stratum is an x86-64 operating system with its own bootloader, scheduler, filesystem and network stack. Follow one saved record through it and the question at each boundary becomes specific: what owns this piece of state now, and what evidence does the next layer get before it relies on it?

## The firmware gets one last call

Before Stratum owns the machine, its loader runs as a UEFI application. It loads the kernel and the initial archive of files the kernel needs to start up. It also asks the firmware for a memory map: an inventory of which physical addresses are usable and which already belong to something.

The firmware gives that map a key. If the map changes, the key goes stale. Even an allocation made by the loader can change the map, so you can't take a snapshot early and assume it will still be good when you leave. Stratum's [loader](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/boot/uefi/main.c#L320-L426) sets up memory before the final handoff and, when the key is rejected, takes another map and retries. After a successful exit, it stops asking the firmware's boot services for help.

The kernel still [checks what it was handed](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/kernel/core/boot_check.c#L13-L77). For example, it rejects a region marked usable if that region overlaps the kernel or the initial file archive. Otherwise the memory allocator might hand out a page the system is already using, and you'd be debugging whatever got overwritten later. A serial error at boot is a much better deal.

## The prompt is a program, not a print statement

The kernel mounts that initial archive and loads a program called init into its own address space. [Init starts the shell](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/user/apps/init.c#L43-L74). The shell runs with ordinary user privileges. When it needs to read a file or write to the terminal, it asks the kernel to do it. By the time the prompt appears, the system has done more than print a string from privileged code: it has loaded and run a separate program and serviced its requests.

Running several programs makes the word “ownership” more literal. On a timer interrupt the [scheduler](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/kernel/sched/sched.c) can replace the running thread with another. Threads can move between CPUs, but an idle CPU may take only a ready, unpinned thread that is already off its old CPU. And a thread that has exited can't free the kernel stack it is still standing on. The incoming context finishes the switch before that memory can be reclaimed. Free that stack too early and you pull away the memory the cleanup code is still using.

That same discipline matters when nobody has anything to run. A pipe reader with no bytes to read goes to sleep. It must put itself on the waiting list *before* letting go of the lock that protects the pipe. Get the order wrong and a writer can put data in the pipe, look for someone to wake, find no one, and leave. The reader then goes to sleep beside a perfectly good pile of bytes. The [pipe and scheduler code](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/docs/WALKTHROUGHS.md#blocking-pipe-transfer) close that gap.

## The disk has a point of no return

A disk operation that changes several blocks can get interrupted halfway through. Think of replacing a file by writing a temporary copy and renaming it over the old one. The application can flush the temporary file first, but the rename still changes filesystem bookkeeping. If only half that bookkeeping makes it to disk, rebooting leaves you with something worse than either complete version.

[StrataFS's journal](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/kernel/fs/journal.c#L252-L318) writes down the planned changes and flushes them, then writes and flushes a commit record. There's another step that's easy to miss: publishing the range the recovery code should replay. Only after that publication does it update the blocks at their normal disk addresses. If the machine stops before publication, the old state is still there. If it stops afterward, recovery can finish the published work. When the disk can't confirm a flush, StrataFS refuses further mutations until remount rather than burying an uncertain transaction under newer writes.

You can read that sequence and nod along. It's more convincing to stop the machine. The [crash campaign](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/scripts/test_wal_crash.py) stops QEMU at ten named stages and reboots the same disk. The original line has to survive every restart. The appended line may appear only after publication, and the test checks when recovery actually replayed the journal. A crash immediately after the commit record is flushed is still on the old side of that test. The commit record and publication are two different events. The [commit routine](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/kernel/fs/journal.c#L252-L313) makes the difference visible as two disk structures:

```text
journal slots       descriptor, payload blocks, commit marker
journal superblock  head (oldest replayable slot), tail (end of replay range)
```

The descriptor names the destination blocks. The commit marker records the payload checksum. Persisting the new tail is what makes those slots reachable to recovery. After the normal blocks are updated, the checkpoint moves the head up to that tail.

## Try the promise

Follow the [source quickstart](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/README.md), then start the VM with an explicit data disk:

```sh
make run LEDGER_PORT=9090 STATE_DISK=var/article-ledger.img
```

At the guest prompt, enter `ledgerd` and wait for it to report that it’s listening. From the host, Python can send the same two requests as the [automated smoke test](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/scripts/test_ledger.py). Close the writing half of the socket after sending each line so the service knows the request is complete:

```python
from socket import create_connection, SHUT_WR

def ask(command):
    with create_connection(("127.0.0.1", 9090), timeout=5) as conn:
        conn.sendall((command + "\n").encode())
        conn.shutdown(SHUT_WR)
        with conn.makefile("rb") as reply:
            return reply.readline(257).decode().strip()

print(ask("APPEND demo hello"))  # OK durable
print(ask("GET demo"))           # OK hello
```

Quit QEMU with Ctrl+A, then X. Run the same make command and start `ledgerd` again. Repeat only the `GET`: it should still return `OK hello`. The [pinned hosted smoke run](https://github.com/Aneesh495/stratum/actions/runs/49090358088) exercised that reboot path. You can also repeat the append: the same ID and value succeed, but the same ID with a different value returns an error. That distinction matters if the guest saves a record but the reply never reaches you. You shouldn't have to guess whether retrying will create another record. With a replica configured, the [service](https://github.com/Aneesh495/stratum/blob/1f23e6810cbc2a21f826fb485e7f390e9593ce92/user/apps/ledgerd.c#L151-L188) waits for the peer's durable reply before it reports success to the client.

The supported target is QEMU on x86-64 with virtual devices. Killing a VM mid-write doesn't establish what an arbitrary physical drive does during a power cut. It does give this project a concrete claim worth testing: on its supported machine, one short reply ties together firmware handoff, user-mode execution, networking, and storage recovery. You can read the reply in one second and spend an afternoon finding out what makes it true.
