# Workflow

askada follows trunk-based development. `main` is the only long-lived branch and must always work.

## Branches

- One task, one branch, one pull request
- Created from an updated `main`, merged within one day
- Name: the branch written in the task's `subtasks.md`, such as `feat/05-test-engine`
- Only one task branch open at a time

## Commits

- [Conventional Commits](https://www.conventionalcommits.org) in English, such as `feat(engine): detect cross-tenant reads`
- One logical change per commit, together with its tests
- Every commit passes `npm run verify`

The commits in `subtasks.md` are a plan. Split or reorder them when the work requires it.

## From branch to main

1. **Update:** `git switch main && git pull --ff-only`
2. **Branch:** `git switch -c <branch>`
3. **Build:** implement one subtask, run `npm run verify`, commit, repeat
4. **Integrate locally:** `git fetch origin && git merge origin/main`, then run `npm run verify` on the merged result
5. **Push:** `git push -u origin <branch>`
6. **Open the pull request** with the template filled in and a Conventional Commits title
7. **Review:** read the complete diff against the task spec and fix what does not match
8. **Wait for CI.** A failure is fixed on the branch, never bypassed
9. **Merge on GitHub** with a merge commit and delete the branch
10. **Check main:** pull it and run `npm run verify` again

`main` is never merged by hand. Step 4 tests the same combination that GitHub will create, without letting the local `main` drift from the remote.

A merge commit is used instead of a squash, so atomic commits survive in the history.

## Definition of done

- Every acceptance criterion in the task spec is met and tested
- `npm run verify` passes on the branch and on `main` after the merge
- Subtasks are checked and the calendar row is updated in the same pull request
- Documents match the behavior

## If main breaks

Stop new work. Revert the merge through a pull request with a `revert:` commit, confirm that `main` works, then fix the problem on a new branch.
