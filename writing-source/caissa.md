# The chess engine that benched its neural net

Caissa collected 229,582 self-play games to train a neural evaluator. The finished model still lost to the original in a 4,000-game test.

The shipping build starts with the classical evaluator. The neural one is included, but you have to opt in.

The model hadn’t failed to learn. It did better on held-out positions, where the target combines what happened in the game with what the classical engine predicted. It also ran inside the same C++ engine that generated the data. Then it played 4,000 games against the original evaluator: 1,274 wins, 746 draws, 1,980 losses. The numbers were good enough to settle what to ship. They weren’t enough to settle why it lost.

## What a number does inside a chess engine

Say a move wins a rook. To you the question is probably, “What’s the catch?” To an engine the trick is knowing how long to keep asking. The opponent might immediately take your queen, or the rook might only be safe because the next reply is forced. At some point the engine has to stop following moves and put a number on the board it has reached.

Caissa’s [classical evaluator](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/src/evaluation.cpp) uses rules written in code. It looks at things like material, how freely the pieces can move, and king safety. The importance of a feature can change as pieces come off: a king worth sheltering in the middle of the game can become an active piece in the ending. A separate score range is reserved for forced mate, so a big positional advantage can’t accidentally outrank checkmate.

The [search](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/src/search.cpp) follows promising moves deeper, remembers positions it’s already looked at, and stops exploring replies once it has enough evidence that they won’t change its choice. It also extends some tactical lines before trusting a static score. Otherwise it might stop right after the rook is taken and just before the queen is lost. A different evaluator changes which positions the engine gets around to seeing, even when the chess rules and search code stay the same.

## Teach it a correction

The training setup gives the network two targets: how an original self-play game ended, and what Caissa’s classical search thought of the position when given 2,000 nodes per move. The full collection held 229,582 games; the [training split](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/results/full-data-2026-10-25/README.md) used 10,578,434 distinct inputs, with validation and test examples held apart. Stockfish supplied neither the training moves nor the labels. It was an opponent in a separate experiment.

Caissa keeps its classical score and lets the model make a small correction. That sets up a testable question: does this correction help the existing engine choose moves?

At search speed, the price of one prediction matters. If a knight goes from g1 to f3, rebuilding the network’s view of every piece would repeat work already done before the move. Caissa keeps a running sum for each king’s point of view. A normal piece move removes the contribution from its old square and adds the one from its new square. If the king moves far enough to change which region it occupies, its side of the calculation can need a refresh. And when the search backs up to try another move, both the board and the running sums have to return to the same earlier position. The [native inference code](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/src/network.cpp) checks that the saved evaluation state belongs to the current board. A plausible number from the wrong board would be harder to spot than a crash.

## Give it a clock

A prediction test is tidy: you have a fixed set of positions and labels. A chess match is messier. Engines can get lucky with openings. A slow evaluator can use up time that would otherwise buy another layer of search. And a model can improve its average prediction while making a few close move choices worse. Those close choices are the ones the engine actually has to make.

The arena plays both colors from each opening, to avoid confusing a good starting position with a good evaluator. In the main test, both sides got 100 milliseconds per move, and the neural side assigned the model a 10% share of the score. You can check the headline result with a calculator: add half the 746 draws to the 1,274 wins, then divide by 4,000. That’s **41.175%**, or about **62 Elo below classical** in this matchup. The recorded interval was about 53 to 71 Elo below, resampling opening groups together rather than pretending each game was unrelated to the others. There were no crashes, illegal moves or time forfeits to explain the deficit.

This is a selection from the [independent verifier’s receipt](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/results/full-neural-v3-2026-10-25/INDEPENDENT.json), with unrelated fields omitted:

```json
{
  "status": "rejected",
  "reason": "full neural contribution failed its predeclared Elo endpoint",
  "observed": {
    "games": 4000,
    "unfinished_games": 0,
    "score": 0.41175,
    "elo_95": [-71.25118915211876, -52.86705335433566]
  }
}
```

“Rejected” didn’t mean the arena crashed or ran short. The protocol required at least +50 Elo with the lower end of the 95% interval above zero. The match finished and missed that bar.

A separate verifier reconstructed the games and checked the recorded moves, suggested lines, budget requests and terminal decisions. It also recomputed the result. The [experiment record](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/results/full-neural-v3-2026-10-25/README.md) records the failed target. Some older bulk evidence is [no longer available](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/ARTIFACT_RETENTION.md), so the surviving receipt isn’t a promise that you can reconstruct that historical campaign from a fresh clone today.

There was a genuine numerical improvement afterward. The first tested encoding of the selected model missed its error limit. A higher-precision encoding of the same checkpoint passed a fresh 100,000-position probe. That belongs in the [model card](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/MODEL_CARD.md). It doesn’t change the engine that played those 4,000 games, and the [later match](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/STRENGTH_V4.md) still gave no evidence of a gain. Classical led by roughly 64 Elo over the 3,997 games that finished. Three hit the move limit, so the full run didn’t clear the verification gate. I’d want to give both sides the same number of searched positions in one test and the same time in another. Fixed work makes it easier to see what the scores themselves change. The clock tells you if that change was worth paying for.

## The version you actually download

The release uses classical evaluation. Its public [strength archive](https://github.com/Aneesh495/caissa/releases/tag/v0.1.0) covers a separate test against Stockfish 19, with the game records and replay instructions. Four of Caissa’s 15 wins over unrestricted Stockfish were on the clock. The [report](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/RELEASE_STRENGTH.md) leaves them in and shows how the estimate changes if you score all four the other way: from about −286 to −346 relative Elo. Neither number is a human chess rating. The difference tells you how much four clock losses in one short match could move a headline.

The next experiment I’d run starts with positions where the two versions choose different moves. Give both the same number of searched positions first, then run the match on a clock. If a model helps at fixed search work but loses its lead at equal time, that’s evidence to look at the cost of evaluation. The existing match can’t tell those cases apart.

[Caissa source on GitHub](https://github.com/Aneesh495/caissa)
