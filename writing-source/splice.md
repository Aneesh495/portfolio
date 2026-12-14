# Move two characters, change where the bytes go

Splice is a Unix shell built from scratch. The shortest way to see why it was worth building is to take one pipeline apart, then ask what happens when thousands of its children quit.

In an empty directory, run this twice. On the second run, swap the two redirections:

```sh
label="north wing"
sh -c 'printf "%s\n" "$1"; printf "%s\n" "note" >&2' worker "$label" >run.log 2>&1 | wc -l
cat run.log

sh -c 'printf "%s\n" "$1"; printf "%s\n" "note" >&2' worker "$label" 2>&1 >run.log | wc -l
cat run.log
```

The first pipeline counts zero lines. The file contains `north wing` and `note`. The second pipeline counts one line, and the file contains only `north wing`. Nothing changed inside the worker. It printed the same two lines, one on its regular output and one on its error output. The shell changed where one line went.

Here’s the move that makes this work: `2>&1` makes error output a copy of **where regular output goes right now**. A pipeline initially connects the first program’s regular output to the next program. In the first command, `>run.log` replaces that connection before the copy, so both outputs go to the file. In the second, the copy happens first. Error output keeps its connection to the pipe even after regular output moves to the file. `wc` counts the note.

This is the kind of tiny promise that makes writing a shell interesting. The answer depends on remembering what happened a few characters earlier. It also depends on remembering the right things at every step after that.

## Remember the quotes long enough

The same command has an earlier trap: `"$label"` contributes one argument, even though its value contains a space. Meanwhile, the single quotes around the worker’s script are why `"$1"` reaches the inner shell instead of being expanded by the outer one. A lexer that throws away its quote information too soon can produce something that looks like the right text but no longer knows what to do with it.

Splice keeps those distinctions visible. The [lexer](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/src/syntax/lexer.cpp#L329-L398) retains quoted and escaped pieces of words. The [parser](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/src/syntax/parser.cpp#L186-L240) records redirections in the order they appear. The [expander](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/src/expand/expander.cpp#L1390-L1531) can then turn a word into the arguments the process should actually receive. Even an empty quoted argument matters: handing a program an empty string is different from handing it nothing.

The [planner](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/src/plan/plan.cpp#L46-L131) keeps another kind of memory: a list of actions, in order. It doesn’t store `run.log` as a final destination for both streams and call it a day. For the second command, the instruction really is “copy 1 to 2, then open the file on 1.” The execution layer can apply those actions without having to rediscover syntax rules while someone is waiting for a process to start.

There’s a useful debugging payoff. If `north wing` arrives as two arguments, I know to look at expansion. If the note makes it into the wrong place, I can look at the ordered actions and their application. Those are different failures, even if the user’s report for both is simply “the command doesn’t work.”

## When the last process isn't the one that finishes last

Once the pipes are connected and the programs are running, a different kind of order takes over: the order in which the operating system reports what happened. It has no reason to match the order you typed.

Try `/bin/sleep 1 | /usr/bin/true`. The program on the right can finish well before the one on the left. Now replace the sleeper with a program that waits and exits with status 7. The ordinary result of the pipeline is still the result from the right-hand program: success. With `pipefail` enabled, the result is 7. Neither behavior can be implemented by returning the last exit status the shell happened to hear about.

Splice [stores a status for each stage](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/src/runtime/runtime.cpp#L526-L589), then decides the pipeline’s result when all its stages have finished. The same runtime handles status notifications for background jobs. For interactive foreground jobs, there’s also a terminal to hand off and take back: the [launcher](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/src/runtime/runtime.cpp#L698-L837) tracks processes as one group, and the foreground wait returns control of the terminal to the shell.

File handles have their own version of this problem. A reader only sees the end of a pipe after the last copy of its writing end is closed. If the parent keeps an unnecessary copy, a downstream program can wait for more input even after the producer finishes. Closing what the shell no longer owns is part of delivering the correct answer, not cleanup to do afterward.

## How to make the dull parts fail

For ordinary scripts, the [differential runner](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/tools/differential.py) compares behavior with Dash and Bash in POSIX mode. The recorded run matched 100 cases. That’s a useful check on assumptions about shell behavior. It doesn’t tell you whether an interactive editor will redraw after a command or whether a busy shell will keep up with short-lived children. The [terminal test](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/tests/pty_cases.py) drives a pseudo-terminal, checks for real command output and the next prompt, then checks that the command went into history.

The [stress driver](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/tools/stress.py) feeds one shell a long script of external `/usr/bin/true` commands. There’s very little to measure inside `true`; the point is what the shell has to do around it, over and over. The [historical acceptance record](https://github.com/Aneesh495/splice/blob/68426e729a81a07c41b36d3c1ef411c957cc0c8a/acceptance/ACCEPTANCE.json) records a separate 180,000-cycle campaign. The fast driver explicitly says it doesn’t observe persistent zombies. A successful run is workload evidence, not proof that every process interleaving is clean.

The test I keep coming back to is the first one: two commands that differ only in the order of two redirections. You can explain the result with a pencil. The shell still has to get it right with real files, real pipes, and real processes.

[Explore Splice on GitHub](https://github.com/Aneesh495/splice)
