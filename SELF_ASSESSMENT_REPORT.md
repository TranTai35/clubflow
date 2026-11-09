# ClubFlow PA#2 Self-Assessment Report

**Final self-assessed total — 92/100**

The score reflects the supplied screenshots, validator results, student-reported browser checks, and Git history. The upgraded workflow was reported working. Commit `f0ad3b8` records the upgraded workflow and refreshed evidence. The Schedule validator result was confirmed in the submission ZIP audit. The submission ZIP filename ends in `_92.zip`.

| # | Criterion | Points claimed | Evidence and rationale |
|---|---|---:|---|
| 1 | Three linked screens that trace back to the ClubFlow brief | 19/20 | The student reported that the upgraded flow worked. `index.html` lists both positions and links to `review.html`. Review offers local sample PDFs in `attachments/` and links to `schedule.html`. Schedule links the sample conflict action to a resolved draft and confirmation example. See the screen and navigation table in `PROTOTYPE.md` and the upgraded workflow commit `f0ad3b8`. Search, review decisions, and scheduling actions include simulated behavior. |
| 2 | Responsive at 360, 768, and 1280 px | 24/25 | The student reported no horizontal overflow at 360, 768, and 1280 px and provided full-page captures named `index-360.png`, `index-768.png`, `index-1280.png`, `review-360.png`, `review-768.png`, `review-1280.png`, `schedule-360.png`, `schedule-768.png`, and `schedule-1280.png` for `screenshots/`. The student reported that Console checks matched the configured widths and returned no horizontal overflow. The student supplied nine refreshed captures for the upgraded version in `f0ad3b8`. Commit `d8b57de` records the original responsive pass. Specific mobile tap-target heights were not supplied. |
| 3 | Semantic, valid HTML | 19/20 | The final `checks/validator-index.png`, `checks/validator-review.png`, and `checks/validator-schedule.png` in the supplied ZIP each visibly show zero errors and zero warnings. Commit `f0ad3b8` records the refreshed evidence. The source has landmarks, one `h1` per screen, and visible form labels. The student reported that the form inputs passed the accessibility check. A complete keyboard pass has not been recorded. |
| 4 | Design you can check | 8/10 | `styles.css` defines the shared spacing scale and visual styling. `DESIGN_GUIDE.md` documents the color tokens, component classes, and breakpoints. The final contrast measurement has not been recorded. |
| 5 | The brief and the rules file | 8/10 | `brief.md` preserves the actual build requests and verification constraints. `AGENTS.md` sets the project rules, introduced in `0f8bb45`. The scheduling request relies on the preceding discussion for its scope. |
| 6 | AI-LOG.md | 9/10 | `AI-LOG.md` records requests, changes, and reported verification by task. It documents the business-specification comparison that identified the missing campaign times and interview slots, plus the follow-up correction. The documentation commits include `4e79c0b` and `509903d`. |
| 7 | Commit history | 5/5 | `0f8bb45` adds the rules. `45103f2`, `2996fbe`, and `5bde99f` cover the three pages. `4e79c0b` adds the documentation. `d8b57de` is the dedicated responsive and HTML validation evidence commit. `f0ad3b8` strengthens the workflow and refreshes the test evidence. `509903d` records the upgraded submission documentation. |
| | **Total** | **92/100** | |

## What we did not manage

This static prototype uses sample records. Search is a placeholder, and campaign edits, review decisions, and generated schedules are not persisted. The evidence does not include a complete keyboard check, contrast measurements, or specific mobile tap-target heights.
