/* Shared policy reader and calculations. No scores leave the browser. */
(function () {
  'use strict';
  const EPS = 1e-8;
  function parsePolicy(text) {
    const sections = new Map();
    let section;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const heading = line.match(/^\[([a-z_]+)\]$/);
      if (heading) {
        section = heading[1];
        if (!['course', 'weights', 'exam_weights', 'assignment_counts', 'grade_cutoffs'].includes(section) || sections.has(section)) {
          throw new Error('Unknown or duplicate policy section: ' + section);
        }
        sections.set(section, new Map());
        continue;
      }
      const pair = line.match(/^([^=]+?)\s*=\s*(.+)$/);
      if (!section || !pair) throw new Error('Invalid policy line: ' + line);
      const key = pair[1].trim(), value = pair[2].trim();
      if (sections.get(section).has(key)) throw new Error('Duplicate setting: ' + key);
      sections.get(section).set(key, value);
    }
    if (sections.size !== 5) throw new Error('Policy needs course, weights, exam_weights, assignment_counts, and grade_cutoffs sections.');
    const course = Object.fromEntries(sections.get('course'));
    if (Object.keys(course).some(key => !['code', 'term', 'policy_status'].includes(key)) ||
        !course.code || !course.term || !['draft', 'ready'].includes(course.policy_status)) {
      throw new Error('Course settings require code, term, and policy_status (draft or ready).');
    }
    const percentage = value => {
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) throw new Error('Percentages must be numeric.');
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error('Percentages must be from 0 to 100.');
      return number;
    };
    const weights = [...sections.get('weights')].map(([key, value]) => {
      if (!/^[a-z][a-z0-9_]*$/.test(key) || ['exam1', 'exam2'].includes(key)) throw new Error('Component keys must use lowercase letters, numbers, and underscores.');
      return { key, weight: percentage(value) };
    });
    if (Math.abs(weights.reduce((sum, item) => sum + item.weight, 0) - 100) > EPS) {
      throw new Error('Component weights must total 100%.');
    }
    const examCategory = weights.find(item => item.key === 'exams');
    if (!examCategory) throw new Error('Include a combined exams weight (zero is allowed).');
    const examSettings = sections.get('exam_weights');
    if (examSettings.size !== 2 || !examSettings.has('exam1') || !examSettings.has('exam2')) {
      throw new Error('exam_weights must contain exam1 and exam2 only.');
    }
    const exams = [...examSettings].map(([key, value]) => ({ key, weight: percentage(value) }))
      .sort((a, b) => a.key.localeCompare(b.key));
    if (Math.abs(exams.reduce((sum, item) => sum + item.weight, 0) - examCategory.weight) > EPS) {
      throw new Error('Exam 1 and Exam 2 weights must sum to the combined exams weight.');
    }
    const countSettings = sections.get('assignment_counts');
    if (countSettings.size !== 2 || !countSettings.has('homework') || !countSettings.has('quizzes')) {
      throw new Error('assignment_counts must contain homework and quizzes only.');
    }
    const counts = {};
    for (const [key, value] of countSettings) {
      const total = Number(value);
      if (!/^\d+$/.test(value) || !Number.isSafeInteger(total)) {
        throw new Error('Assignment totals must be nonnegative whole numbers.');
      }
      if (course.policy_status === 'ready' && weights.some(item => item.key === key && item.weight > 0) && total === 0) {
        throw new Error('Enter a positive assignment total for ' + key + ' before marking the policy ready.');
      }
      counts[key] = total;
    }
    const cutoffs = [...sections.get('grade_cutoffs')].map(([label, value]) => ({ label, minimum: percentage(value) }));
    if (!cutoffs.length || cutoffs[cutoffs.length - 1].minimum !== 0 ||
        cutoffs.some((item, i) => i && item.minimum >= cutoffs[i - 1].minimum)) {
      throw new Error('Grade cutoffs must descend strictly and end at 0.');
    }
    return { course, weights, exams, counts, cutoffs };
  }
  function roundedScore(score) {
    return score === null ? null : Math.ceil(score);
  }
  function letter(score, policy) {
    return policy.cutoffs.find(item => roundedScore(score) >= item.minimum).label;
  }
  function calculate(rows) {
    let earned = 0, completed = 0;
    for (const row of rows) {
      if (row.completion === null || !Number.isFinite(row.completion) || row.completion < 0 || row.completion > 100) throw new Error('Enter valid completion percentages.');
      if (row.average !== null && (!Number.isFinite(row.average) || row.average < 0 || row.average > 100)) throw new Error('Enter scores from 0 to 100.');
      if (row.completion > 0 && row.average === null) return { current: null, completed: null };
      const done = row.weight * row.completion / 100;
      completed += done;
      earned += done * (row.average ?? 0);
    }
    return { current: completed > 0 ? earned / completed : null, completed };
  }
  const labelFor = key => ({ exam1: 'Exam 1', exam2: 'Exam 2', exams: 'Exam', participation: 'Class participation' }[key] ||
    key.replace(/_/g, ' ').replace(/^./, ch => ch.toUpperCase()));
  function componentLabel(key, policy) {
    return ['homework', 'quizzes'].includes(key) ? labelFor(key) + ' (' + policy.counts[key] + ' ' + key + ')' : labelFor(key);
  }
  const visibleWeights = policy => policy.weights.filter(item => item.weight > 0);
  function countCompletion(completed, total) {
    if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(completed) || completed < 0 || completed > total) {
      throw new Error('Completed assignment counts must be whole numbers from 0 to the course total.');
    }
    return completed / total * 100;
  }
  const EXAM_MAX = 75;
  function examPercentage(marks) {
    if (marks === null) return null;
    if (!Number.isFinite(marks) || marks < 0 || marks > EXAM_MAX) throw new Error('Enter exam marks from 0 to 75.');
    return marks / EXAM_MAX * 100;
  }
  function evaluationBonus(score, checked) {
    return score === null ? null : checked ? Math.min(100, score + 0.5) : score;
  }
  // Expose pure functions for lightweight checks without a test framework.
  const api = { parsePolicy, letter, calculate, componentLabel, visibleWeights, countCompletion, examPercentage, evaluationBonus, roundedScore };
  if (typeof document === 'undefined') return api;

  function node(tag, text, parent, className) {
    const element = document.createElement(tag);
    if (text !== null) element.textContent = text;
    if (className) element.className = className;
    if (parent) parent.append(element);
    return element;
  }
  const fmt = value => value.toFixed(2) + '%';
  function policyTable(parent, caption, headers, rows) {
    const wrapper = node('div', null, parent, 'grade-table-wrap');
    const table = node('table', null, wrapper, 'table');
    node('caption', caption, table);
    const heading = node('tr', null, node('thead', null, table));
    headers.forEach(text => node('th', text, heading).scope = 'col');
    const body = node('tbody', null, table);
    rows.forEach(values => {
      const row = node('tr', null, body);
      values.forEach((value, i) => {
        const cell = node(i ? 'td' : 'th', value, row);
        if (!i) cell.scope = 'row';
      });
    });
  }
  function mount(root) {
    const status = root.querySelector('.policy-status');
    let policy;
    try {
      const embedded = root.querySelector('.grade-policy');
      if (!embedded) throw new Error('The embedded course policy is missing.');
      policy = parsePolicy(embedded.textContent);
      if (policy.course.code !== root.dataset.course || policy.course.term !== root.dataset.term) {
        throw new Error('The policy does not match this course and term.');
      }
    } catch (error) {
      status.textContent = 'Calculator unavailable: ' + error.message + ' Please contact the instructor.';
      status.classList.add('grade-notice');
      return;
    }
    if (policy.course.policy_status === 'draft') {
      status.textContent = 'Calculator not yet available. Assignment totals or grading details are awaiting instructor verification. Refer to the syllabus for grading details.';
      status.classList.add('grade-notice');
      return;
    }
    status.textContent = 'Grading policy loaded for ' + policy.course.code + ' · ' + policy.course.term + '.';
    node('h2', 'Grading overview', root);
    const tables = node('div', null, root, 'grade-policy-tables');
    policyTable(tables, 'Course component weights', ['Component', 'Weight'], visibleWeights(policy).map(item => [componentLabel(item.key, policy), item.weight + '%']));
    policyTable(tables, 'Letter-grade minimums', ['Letter grade', 'Minimum score'], policy.cutoffs.map(item => [item.label, item.minimum + '%']));
    node('p', 'Enter exam marks out of 75 and other category averages as percentages (0–100). The calculated score is rounded upward to the next whole percentage before assigning a letter grade: 76.1% becomes 77%, while 76% stays 76%. Any course evaluation bonus is applied before rounding. Calculated scores are displayed to two decimal places. This calculator uses weighted averages only, without dropped scores, extra credit, or exam replacement rules.', root);
    const form = node('form', null, root);
    form.addEventListener('submit', event => event.preventDefault());
    node('h2', 'Enter your grades', form);
    node('p', 'Enter category averages as percentages and exam marks out of 75. Completion defaults to 100% and can be adjusted. Unfinished work is excluded from the current grade; blank scores are missing, while zero is a valid score.', form);
    node('p', 'Homework and quizzes are treated as equally weighted within each category. Small differences in homework weights may affect your official grade.', form, 'grade-assumption');
    const controls = [];
    function input(parent, caption, id, value = '') {
      const label = node('label', caption, parent);
      label.htmlFor = id;
      const element = node('input', null, parent);
      Object.assign(element, { id, type: 'number', min: '0', max: '100', step: 'any', value, inputMode: 'decimal' });
      element.defaultValue = value;
      return element;
    }
    for (const item of visibleWeights(policy)) {
      const fieldset = node('fieldset', null, form, 'grade-component');
      node('legend', componentLabel(item.key, policy) + ' · ' + item.weight + '% of course', fieldset);
      if (item.key === 'exams') {
        const grid = node('div', null, fieldset, 'grade-exam-fields');
        for (const exam of policy.exams.filter(exam => exam.weight > 0)) {
          const group = node('div', null, grid);
          const score = input(group, labelFor(exam.key) + ' (out of 75) · ' + exam.weight + '% of course', exam.key + '-score');
          score.max = String(EXAM_MAX);
          controls.push({ ...exam, average: score, completion: null, exam: true });
        }
        continue;
      }
      const grid = node('div', null, fieldset, 'grade-fields');
      const average = input(node('div', null, grid), 'Current average (%)', item.key + '-average');
      const counted = ['homework', 'quizzes'].includes(item.key);
      const progressGroup = node('div', null, grid);
      const completion = input(progressGroup, counted ? 'Number of ' + item.key + ' completed' : 'Category completed (%)', item.key + '-completion', counted ? String(policy.counts[item.key]) : '100');
      let progress = null;
      if (counted) {
        Object.assign(completion, { max: String(policy.counts[item.key]), step: '1', inputMode: 'numeric' });
        progress = node('p', null, progressGroup, 'grade-progress');
        progress.id = item.key + '-progress';
        completion.setAttribute('aria-describedby', progress.id);
      }
      controls.push({ ...item, average, completion, counted, progress, exam: false });
    }
    const bonusLabel = node('label', null, form, 'grade-evaluation');
    const bonus = node('input', null, bonusLabel);
    bonus.type = 'checkbox';
    bonus.defaultChecked = false;
    bonusLabel.append(document.createTextNode(' Completed course evaluation for ' + policy.course.code + ' in Access UH'));
    const bonusHelp = node('p', 'Adds 0.5 percentage points to the grade estimate, capped at 100%, including estimates on partially completed work.', form, 'grade-assumption');
    bonusHelp.id = 'evaluation-bonus-help';
    bonus.setAttribute('aria-describedby', bonusHelp.id);
    node('h2', 'Your results', form);
    const gradePanel = node('section', null, form, 'grade-result');
    node('h3', 'Grade estimate', gradePanel);
    const current = node('p', null, gradePanel);
    const error = node('p', null, form, 'grade-error');
    error.setAttribute('role', 'alert');
    // A short announcement avoids reading the entire form on every keystroke.
    const announcement = node('p', null, form, 'visually-hidden');
    announcement.setAttribute('role', 'status');
    const reset = node('button', 'Reset all scores', form, 'btn btn-outline-secondary');
    reset.type = 'reset';
    let timer;
    function update() {
      clearTimeout(timer);
      try {
        const read = el => el.value === '' ? null : Number(el.value);
        const rows = controls.map(item => {
          if (item.exam) return { weight: item.weight, average: examPercentage(read(item.average)), completion: 100 };
          const average = read(item.average);
          let completion = read(item.completion);
          if (item.counted) {
            item.progress.textContent = 'Completion: —';
            completion = countCompletion(completion, policy.counts[item.key]);
            item.progress.textContent = 'Completion: ' + fmt(completion);
          }
          return { weight: item.weight, average, completion };
        });
        if (controls.some(item => [item.average, item.completion].some(el => el && !el.disabled && !el.validity.valid))) {
          throw new Error('Enter exam marks from 0 to 75, category percentages from 0 to 100, and whole-number completed counts within the course totals.');
        }
        const result = calculate(rows);
        const adjusted = evaluationBonus(result.current, bonus.checked);
        error.textContent = '';
        current.textContent = result.completed === null ? 'Enter all required scores to see your grade estimate.' : result.current === null ? 'No completed work entered.' :
          (result.completed >= 100 - EPS ? 'Overall grade estimate: ' : 'Current grade on completed work: ') + 'Calculated score: ' + fmt(adjusted) + '. Rounded score used for letter grade: ' + roundedScore(adjusted) + '% (' + letter(adjusted, policy) + ').' + (result.completed < 100 - EPS ? ' Unfinished work is excluded.' : '') + (bonus.checked ? ' Course evaluation bonus included (capped at 100%).' : '');
        timer = setTimeout(() => { announcement.textContent = current.textContent; }, 400);
      } catch (problem) {
        error.textContent = problem.message;
        current.textContent = 'Current grade: resolve the input errors to calculate.';
        announcement.textContent = '';
      }
    }
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('reset', () => setTimeout(update, 0));
    update();
  }
  document.querySelectorAll('.grade-calculator').forEach(mount);
})();
