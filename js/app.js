// Scroll spy for sidebar nav
document.addEventListener('DOMContentLoaded', function () {
  const sections = document.querySelectorAll('section[id]');
  const sidebarLinks = document.querySelectorAll('.sidebar-nav a[href^="#"]');
  if (!sections.length || !sidebarLinks.length) return;

  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        sidebarLinks.forEach(l => l.classList.remove('active'));
        const link = document.querySelector(`.sidebar-nav a[href="#${e.target.id}"]`);
        if (link) link.classList.add('active');
      }
    });
  }, { rootMargin: '-20% 0px -70% 0px' });

  sections.forEach(s => observer.observe(s));
});

// Checklist logic — progress persists in sessionStorage for this browser session
function toggleCheck(el) {
  const e = window.event;
  if (e && e.target.tagName === 'A') return;
  const cb = el.querySelector('input[type="checkbox"]');
  // A click directly on the checkbox already toggles it natively — don't undo it
  if (!e || e.target !== cb) cb.checked = !cb.checked;
  el.classList.toggle('checked', cb.checked);
  updateProgress();
  saveChecklist();
}

function updateProgress() {
  const total = document.querySelectorAll('.check-item').length;
  if (!total) return;
  const checked = document.querySelectorAll('.check-item input:checked').length;
  const pct = Math.round((checked / total) * 100);
  const fill = document.getElementById('progressFill');
  const text = document.getElementById('progressText');
  if (fill) fill.style.width = pct + '%';
  if (text) text.textContent = `${checked} of ${total} items checked (${pct}%)`;
}

function saveChecklist() {
  const states = Array.from(document.querySelectorAll('.check-item input[type="checkbox"]')).map(cb => cb.checked);
  try { sessionStorage.setItem('3pps-checklist', JSON.stringify(states)); } catch (e) {}
}

document.addEventListener('DOMContentLoaded', function () {
  const items = document.querySelectorAll('.check-item');
  if (!items.length) return;
  let states = [];
  try { states = JSON.parse(sessionStorage.getItem('3pps-checklist')) || []; } catch (e) {}
  items.forEach((el, i) => {
    if (states[i]) {
      el.querySelector('input[type="checkbox"]').checked = true;
      el.classList.add('checked');
    }
  });
  updateProgress();
});

// Glossary filter
function filterGlossary(query) {
  const q = query.toLowerCase().trim();
  document.querySelectorAll('.term-entry').forEach(entry => {
    entry.classList.toggle('hidden', q.length > 0 && !entry.textContent.toLowerCase().includes(q));
  });
}

// ─── § 122(e) window logic — shared by the full calculator and the homepage widget ───
// Returns null if no publication date; otherwise an object describing the window.
function computeWindow(pubVal, rejVal) {
  if (!pubVal) return null;
  const pub = new Date(pubVal + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sixMonths = new Date(pub);
  sixMonths.setMonth(sixMonths.getMonth() + 6);

  let deadline = sixMonths;
  let logic = '6 months after publication date.';
  let oaControls = false;

  if (rejVal) {
    const rej = new Date(rejVal + 'T00:00:00');
    if (rej > sixMonths) {
      deadline = rej;
      oaControls = true;
      logic = 'First Office Action date (later than 6-month post-publication deadline).';
    } else {
      logic = '6 months after publication (First OA was within the 6-month window — no extension).';
    }
  }

  const daysRemaining = Math.floor((deadline - today) / (1000 * 60 * 60 * 24));
  return {
    pub, sixMonths, deadline, logic, oaControls,
    rej: rejVal ? new Date(rejVal + 'T00:00:00') : null,
    daysRemaining,
    open: daysRemaining >= 0
  };
}

function fmtDate(d) {
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

// Full calculator page
document.addEventListener('DOMContentLoaded', function () {
  const noaCb = document.getElementById('noaIssued');
  if (!noaCb) return;

  noaCb.addEventListener('change', function () {
    const form = document.getElementById('calcForm');
    const result = document.getElementById('calc-result');
    if (this.checked) {
      form.style.opacity = '0.4';
      form.style.pointerEvents = 'none';
      result.className = 'show';
      document.getElementById('result-header').className = 'result-header closed';
      document.getElementById('result-header').textContent = '✗ Window Closed';
      document.getElementById('result-rows').innerHTML = `
        <tr><td>Status</td><td>NOA has been issued</td></tr>
        <tr><td>Action</td><td>No 3PPS can be filed after a Notice of Allowance</td></tr>`;
      document.getElementById('result-note').textContent =
        'Consider whether an Inter Partes Review (IPR) post-grant is appropriate. See the Strategic Risks section.';
    } else {
      form.style.opacity = '';
      form.style.pointerEvents = '';
      result.className = '';
    }
  });
});

function calculateDeadline() {
  const pubVal = document.getElementById('pubDate').value;
  const rejVal = document.getElementById('rejDate').value;
  if (!pubVal) { alert('Please enter the publication date.'); return; }

  const w = computeWindow(pubVal, rejVal);
  const resultEl = document.getElementById('calc-result');
  const headerEl = document.getElementById('result-header');
  const rowsEl = document.getElementById('result-rows');
  const noteEl = document.getElementById('result-note');

  resultEl.className = 'show';

  if (w.open) {
    headerEl.className = 'result-header open';
    headerEl.textContent = `✓ Window Open — ${w.daysRemaining} day${w.daysRemaining !== 1 ? 's' : ''} remaining`;
    rowsEl.innerHTML = `
      <tr><td>Publication Date</td><td>${fmtDate(w.pub)}</td></tr>
      <tr><td>6-Month Deadline</td><td>${fmtDate(w.sixMonths)}</td></tr>
      ${w.rej ? `<tr><td>First OA Date</td><td>${fmtDate(w.rej)}</td></tr>` : ''}
      <tr><td>Filing Deadline</td><td style="color:var(--ok);font-weight:600;">${fmtDate(w.deadline)}</td></tr>
      <tr><td>Days Remaining</td><td style="font-weight:600;">${w.daysRemaining}</td></tr>`;
    noteEl.textContent = `Logic: ${w.logic} Note: This deadline can be cut short at any time by a Notice of Allowance. Monitor the file wrapper.`;
  } else if (!rejVal) {
    // Past the 6-month mark but no first OA yet — the "later of" clause keeps the window open
    headerEl.className = 'result-header open';
    headerEl.textContent = '✓ Window Still Open — closes on the first Office Action';
    rowsEl.innerHTML = `
      <tr><td>Publication Date</td><td>${fmtDate(w.pub)}</td></tr>
      <tr><td>6-Month Prong</td><td>${fmtDate(w.sixMonths)} (passed)</td></tr>
      <tr><td>Filing Deadline</td><td style="font-weight:600;">Date of the first Office Action — not yet issued</td></tr>`;
    noteEl.innerHTML = 'The 6-month prong passed, but § 122(e) keeps the window open until the <em>later</em> of 6 months or the first rejection. If no first Office Action on the merits has issued, the window remains open and closes the day one mails (or the moment an NOA issues). Verify in the file wrapper that no OA or NOA exists. This extended state is the norm for applications claiming an earlier priority date — see <a href="/timing">Strategic Timing</a>.';
  } else {
    headerEl.className = 'result-header closed';
    headerEl.textContent = `✗ Window Closed — ${Math.abs(w.daysRemaining)} day${Math.abs(w.daysRemaining) !== 1 ? 's' : ''} ago`;
    rowsEl.innerHTML = `
      <tr><td>Deadline Was</td><td>${fmtDate(w.deadline)}</td></tr>
      <tr><td>Status</td><td style="color:var(--fail);">Filing window has passed</td></tr>`;
    noteEl.textContent = 'The statutory deadline has passed. Post-grant options (IPR, PGR) may still be available.';
  }
}

// Homepage hero window-check widget
document.addEventListener('DOMContentLoaded', function () {
  const btn = document.getElementById('heroCheckBtn');
  if (!btn) return;

  const out = document.getElementById('heroResult');

  function render() {
    const noa = document.getElementById('heroNoa').checked;
    const pubVal = document.getElementById('heroPub').value;
    const rejVal = document.getElementById('heroOa').value;

    if (noa) {
      out.className = 'hero-result closed show';
      out.innerHTML = '<strong>✗ Window closed.</strong> Once a Notice of Allowance is mailed, no 3PPS can be filed. See <a href="/strategy">post-grant options</a>.';
      return;
    }
    if (!pubVal) {
      out.className = 'hero-result show';
      out.textContent = 'Enter the publication date to check the window.';
      return;
    }
    const w = computeWindow(pubVal, rejVal);
    if (w.open) {
      out.className = 'hero-result open show';
      out.innerHTML = `<strong>✓ Window open — ${w.daysRemaining} day${w.daysRemaining !== 1 ? 's' : ''} remaining.</strong> Deadline: ${fmtDate(w.deadline)}. An NOA can close it at any time — <a href="/checklist">start the checklist</a>.`;
    } else if (!rejVal) {
      out.className = 'hero-result open show';
      out.innerHTML = `<strong>✓ Likely still open.</strong> The 6-month prong passed (${fmtDate(w.deadline)}), but with no first Office Action the "later of" clause keeps the window open until one issues. Verify in the file wrapper — see the <a href="/calculator">full calculator</a>.`;
    } else {
      out.className = 'hero-result closed show';
      out.innerHTML = `<strong>✗ Window closed</strong> ${Math.abs(w.daysRemaining)} days ago (${fmtDate(w.deadline)}). <a href="/strategy">Post-grant options</a> may remain.`;
    }
  }

  btn.addEventListener('click', render);
});
