# Sebin Nidhiri's academic website

Quarto website targeting `https://sebinbn.github.io`, with rendered output in `docs/`.

## Build and preview

Requires Quarto. The build script uses `quarto` on PATH, then the Quarto bundled with macOS RStudio. Set `QUARTO_BIN` to use another executable. This migration was built with Quarto 1.9.38.

```sh
sh scripts/build.sh
python3 scripts/check_site.py
python3 -m http.server 8000 --directory docs
```

Open <http://localhost:8000>. With Quarto on PATH, `quarto preview` provides live reload. On this Mac, use `/Applications/RStudio.app/Contents/Resources/app/quarto/bin/quarto preview`.

## Authoring

Edit `index.qmd` and section `index.qmd` files; style changes belong in `styles.css`. Never edit generated HTML. The build creates `docs/.nojekyll` after every successful render. Keep `docs/` in version control when commits are requested.

Add posts at `blog/posts/<slug>/index.qmd` with YAML fields `title`, `date` (`YYYY-MM-DD`), `categories`, and `description`. Use `draft: true` until ready. No sample articles are published.

Public downloads belong in `files/`, photos in `images/`. Add each new public resource to `_quarto.yml`; its explicit render and resource lists exclude repository instructions, scripts, and notes from the output. Shiny apps run on separate hosting and are linked from Apps.

## Deployment status

Remote: `https://github.com/sebinbn/sebinbn.github.io.git`. GitHub Pages should use **Deploy from a branch**, branch **main**, folder **/docs** (repository Settings → Pages). Push the source and freshly rendered `docs/` together after running the build and checks above.

No CNAME is active. Domain cutover requires a separate request; then add a source CNAME for `www.sebinbn.com`, list it as a resource, and update `website.site-url`. Keep the custom domain and DNS unchanged during staging.

See [MIGRATION.md](MIGRATION.md) for source mappings, preserved links, and gaps.

## Course grade calculators

Fall 2026 calculators are linked beside each course's syllabus on Teaching. Edit the **source** policy files:

- `teaching/grade-policies/fall-2026/econ-4325.txt`
- `teaching/grade-policies/fall-2026/econ-3320.txt`

Both policies are currently `ready`, with homework and quiz totals configured under `[assignment_counts]`. Update these counts and the grading rules when course requirements change. Use `policy_status = draft` while a policy is awaiting verification. Draft pages show a setup notice without grading tables or student calculations. No calculator JavaScript changes are required for weights, counts, cutoffs, or additional weighted categories.

The files use a small INI-style format: section headings, `key = value` lines, and whole-line comments beginning with `#`. Use exactly these sections:

- `[course]`: `code`, `term`, and `policy_status` (`draft` or `ready`). The code and term must match the page.
- `[weights]`: numeric percentages from 0 to 100 totaling 100. Use `exams` for the combined exam category; do not include `exam1` or `exam2` here. Other lowercase keys, such as `homework`, `quizzes`, `projects`, `participation`, or `lab_work`, produce category-average and completion inputs. Zero-weight categories are hidden from the overview and inputs.
- `[exam_weights]`: exactly `exam1` and `exam2`. Each is a percentage of the **final course grade**, and their sum must equal `exams` in `[weights]`. For example, ECON 4325 has `exams = 45`, with each individual exam weighted at `22.5`. A zero-weight exam is hidden.
- `[assignment_counts]`: exactly `homework` and `quizzes`, with nonnegative whole-number totals. Active categories require positive totals when the policy is `ready`. Zero is allowed as a draft placeholder or for an inactive category. Headings use these totals: `Homework (10 homework)` and `Quizzes (8 quizzes)`.
- `[grade_cutoffs]`: letter labels and inclusive minimum percentages, strictly descending, ending at 0. Add/remove letter labels as needed. Letter grades use the score rounded upward to a whole percentage after any evaluation bonus and cap: 76.1% becomes 77%, while 76% stays 76%. The calculated score is displayed to two decimals alongside the rounded score.

Unknown sections, duplicate keys, unsupported course settings, nonnumeric values, invalid totals, and invalid cutoffs disable the calculator with a useful message. Do not put special rules in comments and expect them to run. Dropped scores, replacement exams, extra credit, minimum-exam requirements, and alternative rounding rules are **not implemented**. Leave a policy in draft if it needs these rules until the calculation logic supports them.

Students enter category averages as percentages (0–100) and Exam 1 and Exam 2 marks out of 75 (0–75, including decimals). Exam marks are converted to percentages internally before applying course weights. Homework and quiz completed counts default to their course totals (100%); other completion inputs default to 100%. Counts remain editable. The calculator assumes equal assignment weights within homework and quizzes. All active scores are required, except categories with zero completion. Partial completion produces a current grade normalized over completed course weight; full completion produces an overall grade estimate. Blank is missing; zero is a valid score. Reset clears scores and restores full completion. No scores are stored or submitted.

After editing policies, run the normal build and checks:

```sh
sh scripts/build.sh
python3 scripts/check_site.py
```

Preview over HTTP with `quarto preview` or the server command above; opening HTML directly as a local file cannot reliably load policy files. Rebuild and publish updated `docs/` for live changes. Policies are public assets: do not include student records or private notes.

For a future course, copy a policy to a new term/course filename, add a Quarto page following the existing examples, and update its title, course name, syllabus, `data-policy`, `data-course`, and `data-term`. Add the new page/policy paths to `_quarto.yml` and link it from Teaching. The shared calculator stays unchanged.

Optional calculation regression checks can be run with an existing Node installation: `node scripts/check_grades.js`. Node is not required to build or use the site.

## Graphing ARMA series

The Apps page links to `/apps/graphing-arma-series/`. Edit its Quarto page, scoped CSS, browser controller (`simulator.js`), and numerical core (`statistics.mjs`) in that directory. Calculations run entirely in the browser with no external libraries, hosting service, or saved student data.

Six coefficient boxes infer orders from the highest nonzero AR and MA lags. All zeros start with white noise. **Graph it** applies edits using shared errors; **Use new white noise** redraws the applied model without applying pending edits. The simulation follows the direct-recursion examples in the ECON 4325 lecture source `6_ARMA/ARMA_simulations.qmd`: Gaussian errors with variance 4, 200 observations, 2,000 preliminary observations, and sample ACF/PACF at lags 1–15. The intercept is fixed at zero. Nonstationary AR examples instead start from zero with no burn-in; nonstationarity and noninvertibility produce information notices rather than blocking graphs. Numerical overflow retains and labels the previous result.

The order-identification exercise selects AR models 40% of the time, MA models 40%, ARMA models with both orders positive 10%, and white noise 10%. Orders 1–3 are uniform within each family (all nine positive-order pairs are equally likely for ARMA). These are independent selection probabilities, not fixed batch quotas. The verified stationary, invertible coefficient sets have active AR magnitudes strictly above 0.4 and active MA magnitudes strictly above 0.25; negative coefficients are allowed. Exploration inputs remain unrestricted. The exercise hides the generating equation and order until checking or revealing the answer. For ARMA models with both orders positive, **Cannot decide** is the supported inference; matching exact orders is not described as uniquely established by the plots. Exercise and exploration results survive switching modes. Nothing is persisted after reloading the page.

After changes, run the normal build and site check above. The optional dependency-free regression check requires base R plus an existing Node or Deno runtime:

```sh
node scripts/check_arma.mjs
# Alternatively, using the Deno bundled with Quarto on this Mac:
/Applications/quarto/bin/tools/aarch64/deno run --allow-read --allow-env --allow-run=Rscript scripts/check_arma.mjs
```

The check compares simulations, stationarity/invertibility classifications, and sample correlations with independent base-R calculations, and exercises controls and answer visibility using DOM stubs. These stubs do not replace a visual desktop/mobile browser check. Preview with `python3 -m http.server 8000 --directory docs`, then open <http://localhost:8000/apps/graphing-arma-series/>.

Each grade calculator includes a course-specific Access UH evaluation checkbox. Checking it adds 0.5 percentage points after normalizing the grade, including partial-completion estimates, capped at 100%. The adjusted score is rounded upward to a whole percentage before assigning the letter grade. Missing grades remain missing; Reset unchecks the bonus.
