# Area — sdw-ship-pr-review-thread-fidelity
<!-- sdw-constitution:managed area:sdw-ship-pr-review-thread-fidelity -->
## Current state

The scm provider already fetches a review thread in full. `GitHubProvider.listReviewThreads` runs one GraphQL query that requests `reviewThreads(first: 50)` and, for each thread, `comments(first: 50)` with `id`, `databaseId`, `body`, `author`, and `createdAt`, and it maps every comment into the returned thread. The bodies arrive complete.

Two consumers throw that content away:

- `sdw-ship-pr list-threads` prints one line per thread built from `comments[0].body.split('\n')[0].slice(0, 80)`, so the operator sees the first line of the first comment, cut at 80 characters. The GitHub page for the same thread shows the whole message, including the suggested correction and the analysis block.
- The convergence loop builds the default fixer findings from `comments[0].body.slice(0, 500)`, so `sdw-fixer` receives one truncated paragraph of a thread whose later text names the defective line, the scenario, the missing protection, and the suggested fix.

The consequence is observable in this repository's own review history: a finding that explained the defect in four numbered points reached the operator as a single warning line, and a fixer would have worked from the first 500 characters of that line. Convergence quality depends on the reviewer's reasoning reaching the agent that applies the fix, and today only its title does.

This specification makes both consumers carry the whole thread. The provider query stays as it is, because it is already complete; the change is in what the CLI prints and what the fixer receives. No truncation, no first-comment-only rule, and no loss of the multi-comment exchange that shows what was already tried.

### Design Intent

Read one source and render it faithfully. The provider is the single fetch point, so a fidelity bug is a consumer bug: fix the consumers and keep one fetching path. Full bodies are worth the extra output because a review thread is the specification of a defect, and every cut removes the part that explains why the code is wrong.

## Delivered by

| Prefix | Slug |
|---|---|
| 00059 | 00059-sdw-ship-pr-review-thread-fidelity |
<!-- /sdw-constitution:managed -->
