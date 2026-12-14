# The chess engine that benched its neural net

Caissa collected 229,582 self-play games to train a neural evaluator. The finished model still lost to the original in a 4,000-game test.

The shipping build starts with the classical evaluator. The neural one is included, but you have to opt in.

The model scored better on held-out positions, where the target combines the game result with the classical engine’s prediction. Against the original evaluator it went 1,274 wins, 746 draws, and 1,980 losses. Both versions used the same search code.

## What a number does inside a chess engine

Say a move wins a rook. To you the question is probably, “What’s the catch?” To an engine the trick is knowing how long to keep asking. The opponent might immediately take your queen, or the rook might only be safe because the next reply is forced. At some point the engine has to stop following moves and put a number on the board it has reached.

Caissa’s [classical evaluator](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/src/evaluation.cpp) uses rules written in code. It looks at things like material, how freely the pieces can move, and king safety. The importance of a feature can change as pieces come off: a king worth sheltering in the middle of the game can become an active piece in the ending. A separate score range is reserved for forced mate, so a big positional advantage can’t accidentally outrank checkmate.

The [search](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/src/search.cpp) follows promising moves deeper, remembers positions it’s already looked at, and stops exploring replies once it has enough evidence that they won’t change its choice. It also extends some tactical lines before trusting a static score. Otherwise it might stop right after the rook is taken and just before the queen is lost. A different evaluator changes which positions the engine gets around to seeing, even when the chess rules and search code stay the same.

## Teach it a correction

The training setup gives the network two targets: how an original self-play game ended, and what Caissa’s classical search thought of the position when given 2,000 nodes per move. The full collection held 229,582 games; the [training split](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/results/full-data-2026-10-25/README.md) used 10,578,434 distinct inputs, with validation and test examples held apart. Stockfish supplied neither the training moves nor the labels. It was an opponent in a separate experiment.

Caissa keeps its classical score and lets the model make a small correction. That sets up a testable question: does this correction help the existing engine choose moves?

At search speed, the price of one prediction matters. If a knight goes from g1 to f3, rebuilding the network’s view of every piece would repeat work already done before the move. Caissa keeps a running sum for each king’s point of view. A normal piece move removes the contribution from its old square and adds the one from its new square. If the king moves far enough to change which region it occupies, its side of the calculation can need a refresh. And when the search backs up to try another move, both the board and the running sums have to return to the same earlier position. The [native inference code](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/src/network.cpp) checks that the saved evaluation state belongs to the current board.

## Give it a clock

The prediction test gives both evaluators the same positions. A timed match doesn’t: a slower evaluator can leave the engine with fewer positions searched, and a small change in score can send it down a different line.

The arena plays both colors from each opening, to avoid confusing a good starting position with a good evaluator. In the main test, both sides got 100 milliseconds per move, and the neural side assigned the model a 10% share of the score. You can check the headline result with a calculator: add half the 746 draws to the 1,274 wins, then divide by 4,000. That’s **41.175%**, or about **62 Elo below classical** in this matchup. The recorded interval was about 53 to 71 Elo below, resampling opening groups together rather than pretending each game was unrelated to the others. There were no crashes, illegal moves or time forfeits to explain the deficit.

This is a selection from the [independent verifier’s receipt](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/results/full-neural-v3-2026-10-25/INDEPENDENT.json), with unrelated fields omitted:

```json
{
  "status": "rejected",
  "reason": "full neural contribution failed its predeclared Elo endpoint",
  "observed": {
    "games": 4000,
    "wins": 1274,
    "draws": 746,
    "losses": 1980,
    "unfinished_games": 0,
    "score": 0.41175,
    "elo_difference": -61.97133120250674,
    "elo_95": [-71.25118915211876, -52.86705335433566]
  }
}
```

The protocol required at least +50 Elo, with the lower end of the 95% interval above zero. All 4,000 games finished.

A separate verifier reconstructed the games and checked the recorded moves, suggested lines, budget requests and terminal decisions. It also recomputed the result. The [experiment record](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/results/full-neural-v3-2026-10-25/README.md) records the failed target. Some older bulk evidence is [no longer available](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/ARTIFACT_RETENTION.md), so the surviving receipt isn’t a promise that you can reconstruct that historical campaign from a fresh clone today.

There was a genuine numerical improvement afterward. The first tested encoding of the selected model missed its error limit. A higher-precision encoding of the same checkpoint passed a fresh 100,000-position probe. That belongs in the [model card](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/MODEL_CARD.md). It doesn’t change the engine that played those 4,000 games, and the [later match](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/STRENGTH_V4.md) still gave no evidence of a gain. Classical led by roughly 64 Elo over the 3,997 games that finished. Three hit the move limit, so the full run didn’t clear the verification gate.

## The version you actually download

The release uses classical evaluation. Its public [strength archive](https://github.com/Aneesh495/caissa/releases/tag/v0.1.0) covers a separate test against Stockfish 19, with the game records and replay instructions. In 96 games against unrestricted Stockfish, each engine had 50 milliseconds per move. Four of Caissa’s 15 wins were Stockfish time forfeits. The [report](https://github.com/Aneesh495/caissa/blob/0cff34274526f2ccb3f5e8c3a70b7f84815f7d94/docs/RELEASE_STRENGTH.md) leaves them in and shows how the estimate changes if you score all four the other way: from about −286 to −346 relative Elo. Both estimates are relative to that Stockfish configuration.

For the next test I’d use the same opening pairs twice: once with equal node budgets and once with equal time. Record nodes per second alongside the match scores. That would help separate the cost of running the model from the value of its move choices.
