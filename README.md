# BranchLab

An offline, interactive branch-and-bound solver for linear integer programs. Open `index.html` in a browser.

## Enter a model

Choose **Edit problem** and provide the direction, objective, constraints, and variable domains.

- Write linear expressions such as `8x1 + 11x2` or `3a - 2b`.
- Put one constraint per line. Use `<=`, `>=`, or `=`. Chained bounds such as `0 <= x <= 6` are supported.
- Variables default to continuous and nonnegative. Declare `integer x1, x2`, `binary y`, or `continuous t` on separate lines in Variable restrictions.
- Declare `free x` to allow a variable to be negative.
- Use **Load assignment** to restore the original homework model.

The solver displays the continuous relaxation, then steps through a dynamically generated search tree with bounds and pruning decisions.

