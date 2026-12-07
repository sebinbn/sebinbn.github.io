/* Optional standalone checks: node scripts/check_grades.js. No dependencies. */
function checkGrades(api, policyText) {
  let checks = 0;
  const assert = (ok, message) => { checks++; if (!ok) throw new Error(message); };
  assert(api.examPercentage(75) === 100, 'Maximum exam marks');
  assert(api.examPercentage(60) === 80, 'Exam conversion');
  assert(api.examPercentage(37.5) === 50, 'Decimal exam marks');
  assert(api.examPercentage(0) === 0, 'Zero exam marks');
  assert(api.examPercentage(null) === null, 'Blank remains missing');
  for (const marks of [-1, 75.01, NaN]) { let failed=false; try { api.examPercentage(marks); } catch (_) {failed=true;} assert(failed,'Invalid exam marks'); }
  assert(api.evaluationBonus(89.8, false) === 89.8, 'Unchecked leaves grade unchanged');
  assert(api.evaluationBonus(89.8, true) === 90.3, 'Bonus adds percentage points');
  assert(api.evaluationBonus(99.8, true) === 100, 'Bonus capped at 100');
  assert(api.evaluationBonus(100, true) === 100, 'Maximum remains 100');
  assert(api.evaluationBonus(null, true) === null, 'Bonus cannot create a missing grade');
  const partial = api.calculate([{weight:100,completion:50,average:80}]);
  assert(api.evaluationBonus(partial.current,true) === 80.5, 'Bonus applies after normalization');
  assert(api.roundedScore(76.1) === 77, 'Fractional score rounds upward');
  assert(api.roundedScore(76) === 76, 'Integer unchanged');
  assert(api.roundedScore(0) === 0 && api.roundedScore(100) === 100, 'Endpoints unchanged');
  assert(api.roundedScore(null) === null, 'Missing score remains missing');
  assert(api.roundedScore(76.001) === 77, 'Round original value, not displayed decimals');
  assert(api.roundedScore(api.evaluationBonus(76.8,true)) === 78, 'Bonus before rounding');
  assert(api.roundedScore(api.evaluationBonus(99.8,true)) === 100, 'Cap before rounding');
  assert(api.roundedScore(api.calculate([{weight:100,completion:50,average:76.1}]).current) === 77, 'Partial completion rounds upward');
  const p = api.parsePolicy(policyText);
  const top = p.cutoffs[0];
  assert(api.letter(top.minimum - 0.9,p) === top.label, 'Rounding changes letter grade at boundary');
  const boundary = p.cutoffs[0].minimum;
  assert(api.letter(api.evaluationBonus(boundary - 0.2, true),p) === p.cutoffs[0].label, 'Adjusted grade determines letter');
  const convertedRows = [...api.visibleWeights(p).filter(x => x.key !== 'exams').map(x => ({weight:x.weight,completion:100,average:80})), ...p.exams.filter(x => x.weight > 0).map(x => ({weight:x.weight,completion:100,average:api.examPercentage(60)}))];
  assert(Math.abs(api.calculate(convertedRows).current - 80) < 1e-8, 'Course weights applied after exam conversion');
  const rows = [...api.visibleWeights(p).filter(x => x.key !== 'exams'), ...p.exams.filter(x => x.weight > 0)].map(x => ({weight:x.weight, completion:100, average:80}));
  assert(Math.abs(api.calculate(rows).current - 80) < 1e-8, 'Full weighted grade');
  assert(api.calculate(rows).completed === 100, 'Full completion');
  rows[0].average = null;
  assert(api.calculate(rows).current === null, 'Missing score blocks estimate');
  rows[0].average = 0;
  assert(api.calculate(rows).current < 80, 'Zero is valid');
  rows[0].completion = 0; rows[0].average = null;
  assert(Math.abs(api.calculate(rows).current - 80) < 1e-8, 'Incomplete work excluded and normalized');
  assert(api.calculate([{weight:100, completion:0, average:null}]).current === null, 'No completed work');
  assert(api.calculate([{weight:40, completion:100, average:80},{weight:60, completion:100, average:90}]).current === 86, 'Unequal exam weights');
  assert(api.countCompletion(3, 6) === 50, 'Count conversion');
  for (const n of [-1, 7, 1.5]) { let failed=false; try { api.countCompletion(n,6); } catch (_) { failed=true; } assert(failed,'Invalid count'); }
  for (const score of [-1,101,NaN]) { let failed=false; try { api.calculate([{weight:100,completion:100,average:score}]); } catch (_) {failed=true;} assert(failed,'Invalid score'); }
  for (const cutoff of p.cutoffs) assert(api.letter(cutoff.minimum,p) === cutoff.label, 'Inclusive cutoff');
  return checks;
}
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const root = path.resolve(__dirname, '..');
  const api = vm.runInNewContext(fs.readFileSync(path.join(root, 'teaching/grade-calculator/calculator.js'), 'utf8'));
  let total = 0;
  for (const code of ['4325', '3320']) {
    total += checkGrades(api, fs.readFileSync(path.join(root, 'teaching/grade-policies/fall-2026/econ-' + code + '.txt'), 'utf8'));
  }
  console.log('Passed ' + total + ' grade policy and calculation checks.');
}
