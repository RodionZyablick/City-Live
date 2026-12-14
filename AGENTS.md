# Repository Guidelines

## Project Structure

This workspace starts with only `AGENTS.md`. Use the chosen framework's standard layout. If it leaves the layout open, use these defaults as files are added.

- `src/` holds application code grouped by feature.
- `tests/` mirrors the source tree. Keep sample inputs in `tests/fixtures/`.
- `assets/` holds static files shipped with the application.

## Setup and Development

When adding the first runnable feature, create a root `README.md` with the required runtime version and the commands to install dependencies, start the application, build it if needed, and run tests. Verify the instructions from a fresh checkout and add the working commands to this guide.

## Coding Style and Naming

Use the language's standard formatter for indentation and line wrapping. Commit any shared formatter or linter configuration alongside the code it governs. Name functions after their actions and use the language's usual casing, such as `parseDate` or `parse_date`.

## Testing

Use the selected test runner's discovery pattern. Name each test for the behavior it verifies, such as “rejects an empty date.” For a bug fix, reproduce the failure in a test before changing the implementation, then run the full suite.

## Commits and Pull Requests

Until a Git history establishes local conventions, use short imperative subjects such as `Reject empty date inputs`. After staging changes, run `git diff --cached --check` to catch whitespace errors and conflict markers.

Describe the change, link any related issue, and include the verification commands and results. Attach screenshots for visible interface changes.
