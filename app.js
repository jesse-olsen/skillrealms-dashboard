// ============================================================
// SKILLREALMS GM DASHBOARD — APP LOGIC
// ============================================================

// ============================================================
// TAB NAVIGATION
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  // Wire up login buttons
  const loginEmailBtn =
    document.getElementById('btn-login-email');
  if (loginEmailBtn)
    loginEmailBtn.addEventListener('click', loginWithEmail);

  const loginGoogleBtn =
    document.getElementById('btn-login-google');
  if (loginGoogleBtn)
    loginGoogleBtn.addEventListener('click', loginWithGoogle);
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanels  = document.querySelectorAll('.tab-panel');

  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const target = button.getAttribute('data-tab');
      tabButtons.forEach(b => b.classList.remove('active'));
      tabPanels.forEach(p  => p.classList.remove('active'));
      button.classList.add('active');
      document.getElementById('tab-' + target)
        .classList.add('active');
      localStorage.setItem('activeTab', target);
    });
  });

  // Restore last active session and tab on page load
  const savedTab       = localStorage.getItem('activeTab');
  const savedSessionId = localStorage.getItem('activeSessionId');

  if (savedSessionId) {
    restoreSession(savedSessionId, savedTab);
  } else if (savedTab) {
    switchTab(savedTab);
  }

  const dateInput = document.getElementById('input-session-date');
  if (dateInput) {
    dateInput.value = new Date().toLocaleDateString('en-CA');
  }

  document.getElementById('btn-new-session')
    .addEventListener('click', () => {
      document.getElementById('new-session-form')
        .classList.remove('hidden');
    });

  document.getElementById('btn-cancel-new-session')
    .addEventListener('click', () => {
      document.getElementById('new-session-form')
        .classList.add('hidden');
    });

  document.getElementById('btn-create-session')
    .addEventListener('click', createSession);

  document.getElementById('btn-add-team')
    .addEventListener('click', addTeamRow);

  document.getElementById('btn-start-session')
    .addEventListener('click', startSession);

  document.getElementById('input-difficulty')
    .addEventListener('input', () => {
      updateKhaosHealthDisplay();
      updateDefenseTables();
    });

  document.getElementById('btn-save-max-rounds')
    .addEventListener('click', saveMaxRounds);

  document.getElementById('btn-clear-damage')
    .addEventListener('click', clearAllDamage);

  document.getElementById('btn-submit-damage')
    .addEventListener('click', submitRoundDamage);

  const publishBtn =
    document.getElementById('btn-publish-display');
  if (publishBtn)
    publishBtn.addEventListener('click', publishDisplay);

  loadSessions();

  // Close modals on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const summaryModal =
        document.getElementById('summary-modal');
      if (summaryModal &&
          !summaryModal.classList.contains('hidden')) {
        closeSummaryModal();
        return;
      }

      const userMgmtModal =
        document.getElementById('user-mgmt-modal');
      if (userMgmtModal &&
          !userMgmtModal.classList.contains('hidden')) {
        closeUserMgmtModal();
      }
    }
  });
});

// ============================================================
// SESSION MANAGEMENT
// ============================================================

function generateId() {
  return Date.now().toString(36) +
    Math.random().toString(36).substr(2, 5);
}

function createSession() {
  const name = document.getElementById('input-session-name')
    .value.trim();
  const date = document.getElementById('input-session-date')
    .value.trim();
  const customId = document.getElementById('input-session-id')
    .value.trim();

  if (!name) {
    alert('Please enter a session name.');
    return;
  }

  // Validate custom ID if provided
  if (customId) {
    const validId = /^[a-zA-Z0-9-]+$/.test(customId);
    if (!validId) {
      alert(
        'Session ID can only contain letters, ' +
        'numbers, and hyphens.'
      );
      return;
    }
  }

  const { _db: db, _ref: ref, _get: get } = window;

  get(ref(db, 'skillrealms/sessions'))
    .then(snapshot => {
      if (snapshot.exists()) {
        let duplicateName = false;
        let duplicateId   = false;

        snapshot.forEach(child => {
          const meta = child.val().meta;
          if (meta) {
            if (meta.sessionName &&
                meta.sessionName.trim().toLowerCase() ===
                  name.trim().toLowerCase()) {
              duplicateName = true;
            }
            if (customId &&
                child.key.toLowerCase() ===
                  customId.toLowerCase()) {
              duplicateId = true;
            }
          }
        });

        if (duplicateName) {
          alert(
            'A session with this name already exists. ' +
            'Please choose a different name.'
          );
          return;
        }
        if (duplicateId) {
          alert(
            'A session with this ID already exists. ' +
            'Please choose a different ID.'
          );
          return;
        }
      }
      proceedCreateSession(name, date, customId);
    })
    .catch(err =>
      alert('Error checking session: ' + err.message)
    );
}

function proceedCreateSession(name, date, customId) {

  const sessionId = customId || generateId();
  const sessionData = {
    sessionId,
    sessionName:           name,
    date:                  date ||
      new Date().toLocaleDateString('en-CA'),
    gameStatus:            'Setup',
    currentRound:          1,
    maxRounds:             8,
    difficulty:            10,
    totalPlayers:          0,
    khaosMaxHealth:        0,
    khaosCurrentHealth:    0,
    khaosVisualStage:      'Healthy',
    currentPhase:          'Phase1',
    showKhaosHealth:       false,
    showRoundDamage:       false,
    shootTargets:          [],
    shootTargetsPublished: false,
    createdAt:             Date.now(),
    lastUpdated:           Date.now(),
    draft: {
      phase:           'Phase1',
      showKhaosHealth: false,
      showRoundDamage: false,
      goalsOrder:      [
        'Have fun, and ensure others can also have fun.',
        'Defeat Khaos.',
        'Ensure everyone ends the game conscious.'
      ],
      customGoals:     []
    },
    published: {
      phase:           'Phase1',
      showKhaosHealth: false,
      showRoundDamage: false,
      goalsOrder:      [
        'Have fun, and ensure others can also have fun.',
        'Defeat Khaos.',
        'Ensure everyone ends the game conscious.'
      ],
      customGoals:     [],
      shootTargets:    [],
      lastRoundTargets: []
    }
  };

  const { _db: db, _ref: ref, _set: set } = window;

  set(ref(db, `skillrealms/sessions/${sessionId}/meta`),
    sessionData)
    .then(() => {
      document.getElementById('new-session-form')
        .classList.add('hidden');
      document.getElementById('input-session-name').value = '';
      document.getElementById('input-session-id').value = '';
      loadSessions();
    })
    .catch(err =>
      alert('Error creating session: ' + err.message)
    );
}

function loadSessions() {
  const { _db: db, _ref: ref, _onValue: onValue } = window;

  onValue(ref(db, 'skillrealms/sessions'), (snapshot) => {
    const container = document.getElementById('sessions-list');
    const emptyMsg  =
      document.getElementById('sessions-empty-msg');
    container.innerHTML = '';

    if (!snapshot.exists()) {
      container.appendChild(emptyMsg);
      emptyMsg.classList.remove('hidden');
      return;
    }

    const sessions = [];
    snapshot.forEach(child => {
      const meta = child.val().meta;
      if (meta) sessions.push(meta);
    });

    sessions.sort((a, b) => b.createdAt - a.createdAt);

    if (sessions.length === 0) {
      container.appendChild(emptyMsg);
      emptyMsg.classList.remove('hidden');
      return;
    }

    sessions.forEach(session => {
      const item = document.createElement('div');
      item.className = 'session-item';

      const statusLabel = session.gameStatus === 'Setup'
        ? 'Not started'
        : session.gameStatus === 'Finished'
          ? 'Finished'
          : `Round ${session.currentRound} of
             ${session.maxRounds}`;

      const resumeBtn = session.gameStatus !== 'Finished' &&
                        session.gameStatus !== 'Defeated'
        ? `<button class="btn-primary btn-small"
             onclick="resumeSession('${session.sessionId}')">
             ${session.gameStatus === 'Setup'
               ? 'Open Setup' : 'Resume'}
           </button>`
        : '';

      const reactivateBtn =
        session.gameStatus === 'Defeated' ||
        session.gameStatus === 'Finished'
          ? `<button class="btn-warning btn-small"
               onclick="reactivateSession(
                 '${session.sessionId}')">
               Reactivate
             </button>`
          : '';

      const summaryBtn = session.gameStatus !== 'Setup'
        ? `<button class="btn-secondary btn-small"
             onclick="viewSummary('${session.sessionId}', this)">
             View Summary
           </button>`
        : '';

      const csvBtn = session.gameStatus !== 'Setup'
        ? `<button class="btn-secondary btn-small"
             onclick="downloadSessionCSV('${session.sessionId}')">
             Download CSV
           </button>`
        : '';

      const deleteBtn =
        `<button class="btn-danger btn-small"
           onclick="deleteSession('${session.sessionId}')">
           Delete
         </button>`;

      item.innerHTML = `
        <div class="session-item-info">
          <span class="session-item-name">
            ${escapeHtml(session.sessionName)}
          </span>
          <span class="session-item-meta">
            ${escapeHtml(session.date)}
            &nbsp;·&nbsp; ${statusLabel}
          </span>
        </div>
        <div class="session-item-actions">
          ${resumeBtn}
          ${reactivateBtn}
          ${summaryBtn}
          ${csvBtn}
          ${deleteBtn}
        </div>
      `;
      container.appendChild(item);
    });
  });
}

function resumeSession(sessionId) {
  window._activeSessionId = sessionId;
  localStorage.setItem('activeSessionId', sessionId);

  const { _db: db, _ref: ref, _get: get } = window;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();

      window._activeSessionStatus = meta.gameStatus;

      loadSetupTab(meta);
      loadDamageTab(meta);
      loadBattleTab(meta);
      loadDisplayTab(meta);

      // Switch to appropriate tab for this session
      const targetTab = meta.gameStatus === 'Setup'
        ? 'setup' : 'damage';
      switchTab(targetTab);
    });
}

function changeSessionId() {
  const currentId = window._activeSessionId;
  const newId = prompt(
    'Enter a new Session ID.\n\n' +
    'Letters, numbers, and hyphens only.\n\n' +
    'Warning: any display screens currently connected ' +
    'to this session will need to be reconnected using ' +
    'the new ID.\n\n' +
    'Current ID: ' + currentId
  );

  if (!newId) return;

  const trimmed = newId.trim();

  if (!/^[a-zA-Z0-9-]+$/.test(trimmed)) {
    alert(
      'Session ID can only contain letters, ' +
      'numbers, and hyphens.'
    );
    return;
  }

  if (trimmed === currentId) {
    alert('That is already the current Session ID.');
    return;
  }

  const { _db: db, _ref: ref, _get: get,
          _set: set, _remove: remove } = window;

  // Check for duplicate ID
  get(ref(db, `skillrealms/sessions/${trimmed}`))
    .then(snapshot => {
      if (snapshot.exists()) {
        alert(
          'A session with this ID already exists. ' +
          'Please choose a different ID.'
        );
        return;
      }

      // Read entire session data
      return get(ref(db,
        `skillrealms/sessions/${currentId}`))
        .then(sessionSnap => {
          if (!sessionSnap.exists()) return;
          const sessionData = sessionSnap.val();

          // Update sessionId in meta
          if (sessionData.meta) {
            sessionData.meta.sessionId = trimmed;
          }

          // Write to new ID
          return set(
            ref(db, `skillrealms/sessions/${trimmed}`),
            sessionData
          );
        })
        .then(() =>
          // Delete old ID
          remove(ref(db,
            `skillrealms/sessions/${currentId}`))
        )
        .then(() => {
          window._activeSessionId = trimmed;
          localStorage.setItem('activeSessionId', trimmed);

          const setupSessionId =
            document.getElementById('setup-session-id');
          if (setupSessionId)
            setupSessionId.textContent = trimmed;

          const battleSessionName =
            document.getElementById('battle-session-name');
          if (battleSessionName) {
            const sessionName =
              document.getElementById('setup-session-name')
                .textContent || '';
            battleSessionName.innerHTML =
              `${escapeHtml(sessionName)} ` +
              `<span class="session-id-label">` +
              `(ID ${trimmed})</span>`;
          }

          alert(
            'Session ID changed to: ' + trimmed + '\n\n' +
            'Any display screens will need to be ' +
            'reconnected using the new ID.'
          );
        });
    })
    .catch(err =>
      alert('Error changing Session ID: ' + err.message)
    );
}

function reactivateSession(sessionId) {
  if (!confirm(
    'Reactivate this session? Khaos will be restored ' +
    'to 1 Health and the session will return to Active. ' +
    'Press Cancel to go back.'
  )) return;

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();
      const newStage = computeVisualStage(
        1, meta.khaosMaxHealth
      );
      return update(
        ref(db,
          `skillrealms/sessions/${sessionId}/meta`),
        {
          gameStatus:         'Active',
          khaosCurrentHealth: 1,
          khaosVisualStage:   newStage,
          lastUpdated:        Date.now()
        }
      );
    })
    .then(() => {
      window._activeSessionId     = sessionId;
      window._activeSessionStatus = 'Active';
      localStorage.setItem('activeSessionId', sessionId);

      const { _get: get } = window;
      return get(ref(db,
        `skillrealms/sessions/${sessionId}/meta`))
        .then(snapshot => {
          if (!snapshot.exists()) return;
          const meta = snapshot.val();
          loadSetupTab(meta);
          loadDamageTab(meta);
          loadBattleTab(meta);
          loadDisplayTab(meta);
          switchTab('battle');
        });
    })
    .catch(err =>
      alert('Error reactivating session: ' + err.message)
    );
}

function deleteSession(sessionId) {
  if (!confirm(
    'Are you sure you want to delete this session? ' +
    'This cannot be undone.'
  )) return;

  const { _db: db, _ref: ref, _remove: remove } = window;

  remove(ref(db, `skillrealms/sessions/${sessionId}`))
    .catch(err =>
      alert('Error deleting session: ' + err.message)
    );
}

function viewSummary(sessionId, triggerEl) {
  // Store the trigger element to return focus on close
  window._modalTrigger = triggerEl || null;
  const { _db: db, _ref: ref, _get: get } = window;

  get(ref(db, `skillrealms/sessions/${sessionId}`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const session = snapshot.val();
      renderSummaryModal(session);
    })
    .catch(err =>
      alert('Error loading summary: ' + err.message)
    );
}

function renderSummaryModal(session) {
  const meta   = session.meta   || {};
  const teams  = session.teams  || {};
  const rounds = session.rounds || {};

  // Build team lookup
  const teamList = Object.values(teams)
    .filter(t => t.isActive !== false)
    .sort((a, b) => a.teamNumber - b.teamNumber);

  // Calculate per-team totals across all rounds
  const teamTotals = {};
  teamList.forEach(t => {
    teamTotals[t.teamId] = {
      teamName:    t.teamName,
      teamNumber:  t.teamNumber,
      playerCount: t.playerCount,
      totalDamage: 0,
      roundData:   []
    };
  });

  const roundNumbers = Object.keys(rounds)
    .map(Number)
    .sort((a, b) => a - b);

  roundNumbers.forEach(roundNum => {
    const round = rounds[roundNum];
    teamList.forEach(t => {
      const entry = round[t.teamId] || {};
      const damage = entry.damageReported || 0;
      const perCapita = entry.perCapitaDamage || 0;
      const targeted = entry.wasTargeted || false;
      if (teamTotals[t.teamId]) {
        teamTotals[t.teamId].totalDamage += damage;
        teamTotals[t.teamId].roundData.push({
          round:     roundNum,
          damage,
          perCapita: perCapita.toFixed(2),
          targeted
        });
      }
    });
  });

  const defeated =
    meta.gameStatus === 'Defeated' ||
    meta.khaosCurrentHealth === 0;
  const roundsPlayed = roundNumbers.length;

  // Build modal content
  let html = '';

  // Overview stats
  html += `<div class="summary-stats-grid">`;
  html += `
    <div class="summary-stat">
      <span class="summary-stat-label">Date</span>
      <span class="summary-stat-value"
        style="font-size:1.1rem;">
        ${escapeHtml(meta.date || '—')}
      </span>
    </div>
    <div class="summary-stat">
      <span class="summary-stat-label">Difficulty</span>
      <span class="summary-stat-value">
        ${meta.difficulty || '—'}
      </span>
    </div>
    <div class="summary-stat">
      <span class="summary-stat-label">Rounds Played</span>
      <span class="summary-stat-value">
        ${roundsPlayed}
      </span>
    </div>
    <div class="summary-stat">
      <span class="summary-stat-label">Khaos Final Health</span>
      <span class="summary-stat-value">
        ${meta.khaosCurrentHealth} / ${meta.khaosMaxHealth}
      </span>
    </div>
    <div class="summary-stat">
      <span class="summary-stat-label">Outcome</span>
      <span class="summary-stat-value
        ${defeated ? 'stage-defeated' : 'stage-healthy'}"
        style="font-size:1.1rem;">
        ${defeated ? 'Khaos Defeated' : 'Khaos Survived'}
      </span>
    </div>
  `;
  html += `</div>`;

  // Team totals table
  html += `
    <div class="summary-section">
      <h3>Total Damage by Team</h3>
      <table class="summary-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Team</th>
            <th>Players</th>
            <th>Total Damage</th>
          </tr>
        </thead>
        <tbody>
          ${Object.values(teamTotals).map(t => `
            <tr>
              <td>${t.teamNumber}</td>
              <td>${escapeHtml(t.teamName)}</td>
              <td>${t.playerCount}</td>
              <td>${t.totalDamage}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  // Per-capita damage per round table
  html += `
    <div class="summary-section">
      <h3>Per-Capita Damage by Round</h3>
      <table class="summary-table">
        <thead>
          <tr>
            <th>Round</th>
            ${teamList.map(t =>
              `<th>${escapeHtml(t.teamName)}</th>`
            ).join('')}
          </tr>
        </thead>
        <tbody>
          ${roundNumbers.map(roundNum => `
            <tr>
              <td>${roundNum}</td>
              ${teamList.map(t => {
                const rd = teamTotals[t.teamId]
                  .roundData.find(
                    r => r.round === roundNum
                  );
                return `<td>${rd ? rd.perCapita : '—'}</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  // Shoot targets per round
  html += `
    <div class="summary-section">
      <h3>Khaos Shoot Targets by Round</h3>
      <table class="summary-table">
        <thead>
          <tr>
            <th>Round</th>
            <th>Teams Targeted</th>
          </tr>
        </thead>
        <tbody>
          ${roundNumbers.map(roundNum => {
            const targeted = teamList
              .filter(t => {
                const rd = teamTotals[t.teamId]
                  .roundData.find(
                    r => r.round === roundNum
                  );
                return rd && rd.targeted;
              })
              .map(t => t.teamName);
            return `
              <tr>
                <td>${roundNum}</td>
                <td>${targeted.length > 0
                  ? escapeHtml(targeted.join(', '))
                  : 'None recorded'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;

  // Download button
  html += `
    <div class="mt-2">
      <button class="btn-primary btn-small"
        onclick="downloadSessionCSV('${session.meta.sessionId}')">
        Download CSV
      </button>
    </div>
  `;

  // Set modal content and show
  document.getElementById('summary-modal-title')
    .textContent =
    `Summary: ${escapeHtml(meta.sessionName)}`;
  document.getElementById('summary-modal-content')
    .innerHTML = html;
  const modal =
    document.getElementById('summary-modal');
  modal.classList.remove('hidden');

  // Move focus to the Close button
  setTimeout(() => {
    const closeBtn =
      document.getElementById('btn-close-modal');
    if (closeBtn) closeBtn.focus();
  }, 50);
}

function closeSummaryModal() {
  document.getElementById('summary-modal')
    .classList.add('hidden');
  // Return focus to the element that opened the modal
  if (window._modalTrigger) {
    window._modalTrigger.focus();
    window._modalTrigger = null;
  }
}

function downloadSessionCSV(sessionId) {
  const { _db: db, _ref: ref, _get: get } = window;

  get(ref(db, `skillrealms/sessions/${sessionId}`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      buildAndDownloadCSV(
        [snapshot.val()],
        `skillrealms-session-${sessionId}.csv`
      );
    })
    .catch(err =>
      alert('Error downloading CSV: ' + err.message)
    );
}

function downloadAllSessionsCSV() {
  const { _db: db, _ref: ref, _get: get } = window;

  get(ref(db, 'skillrealms/sessions'))
    .then(snapshot => {
      if (!snapshot.exists()) {
        alert('No sessions found.');
        return;
      }
      const sessions = [];
      snapshot.forEach(child => {
        sessions.push(child.val());
      });
      buildAndDownloadCSV(
        sessions,
        'skillrealms-all-sessions.csv'
      );
    })
    .catch(err =>
      alert('Error downloading CSV: ' + err.message)
    );
}

function buildAndDownloadCSV(sessions, filename) {
  const rows = [];

  // Data dictionary comment rows
  rows.push('# SkillRealms Session Data Export');
  rows.push('# Generated: ' +
    new Date().toLocaleDateString('en-CA'));
  rows.push('#');
  rows.push('# FIELD DESCRIPTIONS');
  rows.push('# Session Name: ' +
    'The name given to the session by the GM');
  rows.push('# Session ID: ' +
    'The unique identifier for the session');
  rows.push('# Date: ' +
    'The date the session was created');
  rows.push('# Difficulty: ' +
    'The difficulty setting for the session (1-20)');
  rows.push('# Total Players: ' +
    'The total number of players across all teams');
  rows.push('# Khaos Max Health: ' +
    'Khaos\'s maximum Health for this session');
  rows.push('# Khaos Final Health: ' +
    'Khaos\'s remaining Health at the end of the session');
  rows.push('# Outcome: ' +
    'Whether Khaos was Defeated or Survived');
  rows.push('# Rounds Played: ' +
    'The total number of rounds completed');
  rows.push('# Team Number: ' +
    'The team\'s number within the session');
  rows.push('# Team Name: ' +
    'The team\'s name');
  rows.push('# Player Count: ' +
    'The number of permanent members in the team');
  rows.push('# Total Damage: ' +
    'Total damage dealt by the team across all rounds');
  rows.push('# Round: ' +
    'The round number');
  rows.push('# Round Damage: ' +
    'Damage dealt by the team in this round');
  rows.push('# Per Capita Damage: ' +
    'Round damage divided by team size');
  rows.push('# Was Targeted: ' +
    'Whether Khaos targeted this team with Shoot ' +
    'in this round');
  rows.push('#');

  // Header row
  rows.push([
    'Session Name',
    'Session ID',
    'Date',
    'Difficulty',
    'Total Players',
    'Khaos Max Health',
    'Khaos Final Health',
    'Outcome',
    'Rounds Played',
    'Team Number',
    'Team Name',
    'Player Count',
    'Total Damage',
    'Round',
    'Round Damage',
    'Per Capita Damage',
    'Was Targeted'
  ].join(','));

  sessions.forEach(session => {
    const meta   = session.meta   || {};
    const teams  = session.teams  || {};
    const rounds = session.rounds || {};

    const teamList = Object.values(teams)
      .filter(t => t.isActive !== false)
      .sort((a, b) => a.teamNumber - b.teamNumber);

    const roundNumbers = Object.keys(rounds)
      .map(Number)
      .sort((a, b) => a - b);

    const defeated =
      meta.gameStatus === 'Defeated' ||
      meta.khaosCurrentHealth === 0;

    // Calculate team totals
    const teamTotals = {};
    teamList.forEach(t => {
      teamTotals[t.teamId] = 0;
    });
    roundNumbers.forEach(roundNum => {
      const round = rounds[roundNum];
      teamList.forEach(t => {
        const entry = round[t.teamId] || {};
        teamTotals[t.teamId] +=
          entry.damageReported || 0;
      });
    });

    teamList.forEach(team => {
      roundNumbers.forEach(roundNum => {
        const round  = rounds[roundNum] || {};
        const entry  = round[team.teamId] || {};
        const damage =
          entry.damageReported !== undefined
            ? entry.damageReported : '';
        const perCapita =
          entry.perCapitaDamage !== undefined
            ? entry.perCapitaDamage.toFixed(2) : '';
        const targeted =
          entry.wasTargeted ? 'Yes' : 'No';

        rows.push([
          csvEscape(meta.sessionName || ''),
          csvEscape(meta.sessionId || ''),
          csvEscape(meta.date || ''),
          meta.difficulty || '',
          meta.totalPlayers || '',
          meta.khaosMaxHealth || '',
          meta.khaosCurrentHealth || '',
          defeated ? 'Defeated' : 'Survived',
          roundNumbers.length,
          team.teamNumber,
          csvEscape(team.teamName || ''),
          team.playerCount || '',
          teamTotals[team.teamId] || 0,
          roundNum,
          damage,
          perCapita,
          targeted
        ].join(','));
      });
    });
  });

  const csvContent = rows.join('\n');
  const blob = new Blob([csvContent],
    { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function csvEscape(str) {
  if (!str) return '';
  const s = String(str);
  if (s.includes(',') || s.includes('"') ||
      s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.getAttribute('data-tab') === tabName)
      btn.classList.add('active');
  });
  document.querySelectorAll('.tab-panel').forEach(p =>
    p.classList.remove('active'));
  document.getElementById('tab-' + tabName)
    .classList.add('active');
  localStorage.setItem('activeTab', tabName);
}

// ============================================================
// SETUP TAB
// ============================================================

let _teams      = [];
let _nameTimers = {};

function loadSetupTab(meta) {
  document.getElementById('setup-no-session')
    .classList.add('hidden');
  document.getElementById('setup-form')
    .classList.remove('hidden');

  document.getElementById('setup-session-name').textContent =
    meta.sessionName;
  document.getElementById('setup-session-date').textContent =
    meta.date;
  const setupSessionId =
    document.getElementById('setup-session-id');
  if (setupSessionId)
    setupSessionId.textContent = window._activeSessionId;

  const worldNameInput =
    document.getElementById('input-world-name');
  if (worldNameInput)
    worldNameInput.value = meta.worldName || '';

  const difficultyInput =
    document.getElementById('input-difficulty');
  difficultyInput.value = meta.difficulty || 10;

  const maxRoundsInput =
    document.getElementById('input-max-rounds');
  if (maxRoundsInput) {
    maxRoundsInput.value = meta.maxRounds || 8;
  }

  const isActive = meta.gameStatus !== 'Setup';
  difficultyInput.disabled = isActive;

  document.getElementById('setup-locked-note').style.display =
    isActive ? 'block' : 'none';
  document.getElementById('start-session-area')
    .classList.toggle('hidden', isActive);
  document.getElementById('session-active-notice')
    .classList.toggle('hidden', !isActive);

  // Store current Khaos Health for display when active
  window._currentKhaosHealth    = meta.khaosCurrentHealth;
  window._currentKhaosMaxHealth = meta.khaosMaxHealth;

  const { _db: db, _ref: ref, _onValue: onValue } = window;

  onValue(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/teams`),
    (snapshot) => {
      _teams = [];
      if (snapshot.exists()) {
        snapshot.forEach(child => {
          const t = child.val();
          if (t.isActive !== false) _teams.push(t);
        });
        _teams.sort((a, b) => a.teamNumber - b.teamNumber);
      }
      renderTeamRows();
      updateKhaosHealthDisplay();
      updateDefenseTables();
    }
  );

  // Keep Khaos Health display in sync when active
  if (isActive) {
    onValue(
      ref(db,
        `skillrealms/sessions/${window._activeSessionId}/meta`),
      (snapshot) => {
        if (!snapshot.exists()) return;
        const m = snapshot.val();
        window._currentKhaosHealth    = m.khaosCurrentHealth;
        window._currentKhaosMaxHealth = m.khaosMaxHealth;
        updateKhaosHealthDisplay();

        // Keep max rounds input in sync
        const mr = document.getElementById('input-max-rounds');
        if (mr) mr.value = m.maxRounds || 8;
      }
    );
  }
}

function renderTeamRows() {
  const container = document.getElementById('teams-container');
  container.innerHTML = '';

  _teams.forEach((team, index) => {
    const row = document.createElement('div');
    row.className = 'team-row';
    row.dataset.index = index;

    row.innerHTML = `
      <span class="team-number">${team.teamNumber}</span>
      <input type="text"
        id="team-name-${index}"
        value="${escapeHtml(team.teamName)}"
        placeholder="Team name"
      />
      <input type="number"
        id="team-players-${index}"
        value="${team.playerCount}"
        min="1" max="200"
        placeholder="Players"
      />
      <button class="btn-danger btn-small"
        onclick="removeTeam(${index})">Remove</button>
    `;
    container.appendChild(row);

    const nameInput =
      document.getElementById(`team-name-${index}`);
    const playerInput =
      document.getElementById(`team-players-${index}`);

    nameInput.addEventListener('blur', () => {
      saveTeamRow(index);
    });

    playerInput.addEventListener('change', () => {
      saveTeamRow(index);
    });

    nameInput.addEventListener('input', () => {
      _teams[index].teamName = nameInput.value;
    });
  });

  updateTotalPlayers();
}

function saveTeamRow(index) {
  if (!_teams[index]) return;

  const nameInput =
    document.getElementById(`team-name-${index}`);
  const playerInput =
    document.getElementById(`team-players-${index}`);

  if (!nameInput || !playerInput) return;

  const newName    = nameInput.value;
  const newPlayers = parseInt(playerInput.value) || 0;

  const nameChanged    =
    newName    !== _teams[index].teamName;
  const playersChanged =
    newPlayers !== _teams[index].playerCount;

  if (!nameChanged && !playersChanged) return;

  const isActive =
    window._activeSessionStatus &&
    window._activeSessionStatus !== 'Setup';

  if (isActive && playersChanged) {
    const confirmed = confirm(
      'You are changing the number of players in a team ' +
      'mid-session.\n\n' +
      'Khaos\'s Health will not be changed automatically. ' +
      'Use the manual Health adjustment in Manage Battle ' +
      'if needed.\n\n' +
      'Do you want to continue?'
    );
    if (!confirmed) {
      // Restore the input to its previous value
      playerInput.value = _teams[index].playerCount;
      return;
    }
  }

  // Check for duplicate team names (case-insensitive)
  if (newName.trim() !== '') {
    const duplicate = _teams.some((t, i) =>
      i !== index &&
      t.teamName.trim().toLowerCase() ===
        newName.trim().toLowerCase()
    );
    if (duplicate) {
      alert(
        'Another team already has this name. ' +
        'Please choose a different name.'
      );
      // Restore the input to its previous value
      const nameInput =
        document.getElementById(`team-name-${index}`);
      if (nameInput)
        nameInput.value = _teams[index].teamName;
      return;
    }
  }

  _teams[index].teamName    = newName;
  _teams[index].playerCount = newPlayers;

  updateTotalPlayers();

  if (getActiveSessionStatus() === 'Setup') {
    updateKhaosHealthDisplay();
  }

  saveTeamsToFirebase();
}

function addTeamRow() {
  const nextNumber = _teams.length > 0
    ? Math.max(..._teams.map(t => t.teamNumber)) + 1
    : 1;

  const isActive =
    window._activeSessionStatus &&
    window._activeSessionStatus !== 'Setup';

  if (isActive) {
    const confirmed = confirm(
      'You are adding a team mid-session.\n\n' +
      'Khaos\'s Health will not be changed automatically. ' +
      'Use the manual Health adjustment in Manage Battle ' +
      'if needed.\n\n' +
      'Do you want to continue?'
    );
    if (!confirmed) return;
  }

  _teams.push({
    teamId:          generateId(),
    teamNumber:      nextNumber,
    teamName:        '',
    playerCount:     0,
    isActive:        true,
    addedMidSession: isActive
  });

  renderTeamRows();
  saveTeamsToFirebase();
}

function removeTeam(index) {
  if (!confirm(
    'Remove this team? Their historical data will be kept ' +
    'but they will not appear in future rounds.\n\n' +
    'Khaos\'s Health will not be changed automatically. ' +
    'Use the manual Health adjustment in Manage Battle ' +
    'if needed.'
  )) return;

  _teams.splice(index, 1);
  _teams.forEach((t, i) => { t.teamNumber = i + 1; });

  renderTeamRows();
  saveTeamsToFirebase();

  const isActive =
    window._activeSessionStatus &&
    window._activeSessionStatus !== 'Setup';

  if (isActive) {
    showMidSessionTeamAlert();
  }
}


function updateTeamField(index, field, value) {
  if (!_teams[index]) return;
  _teams[index][field] = value;
  updateTotalPlayers();

  if (getActiveSessionStatus() === 'Setup') {
    updateKhaosHealthDisplay();
  }

  saveTeamsToFirebase();
}

function updateTotalPlayers() {
  const total = _teams.reduce(
    (sum, t) => sum + (parseInt(t.playerCount) || 0), 0
  );
  const el = document.getElementById('total-players-display');
  if (el) el.textContent = total;
  return total;
}

function updateKhaosHealthDisplay() {
  const el = document.getElementById('khaos-max-display');
  if (!el) return;

  if (getActiveSessionStatus() !== 'Setup') {
    // Session is active — show stored Health values from Firebase
    const current = window._currentKhaosHealth;
    const max     = window._currentKhaosMaxHealth;
    if (max !== undefined && max !== null) {
      el.textContent = `${current} / ${max}`;
    }
    return;
  }

  // Session not yet started — calculate from inputs
  const difficulty = parseInt(
    document.getElementById('input-difficulty').value
  ) || 10;
  const total      = updateTotalPlayers();
  const maxHealth  = total * (difficulty + 8);
  el.textContent   = maxHealth > 0 ? maxHealth : '—';
}

function updateDefenseTables() {
  const difficulty = parseInt(
    document.getElementById('input-difficulty').value
  ) || 10;

  const roles = [
    { name: 'Close Combat', defense: 2 },
    { name: 'Ranged Combat & Support', defense: 1 }
  ];

  const container = document.getElementById('defense-tables');
  container.innerHTML = '<div class="defense-grid"></div>';
  const grid = container.querySelector('.defense-grid');

  roles.forEach(role => {
    const failedUpper =
      20 - (5 * role.defense) + (difficulty - 10);
    const totalLower  =
      20 - (2 * role.defense) + (difficulty - 10);
    const rows = buildDefenseRows(failedUpper, totalLower);

    grid.innerHTML += `
      <div>
        <p class="label mb-1">
          ${role.name} (Defense ${role.defense})
        </p>
        <table class="defense-table">
          <thead>
            <tr>
              <th>Roll</th>
              <th>Category</th>
              <th>Damage</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${r.roll}</td>
                <td>${r.category}</td>
                <td>${r.damage}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  });
}

function buildDefenseRows(failedUpper, totalLower) {
  const clampedFailedUpper =
    Math.min(Math.max(failedUpper, 1), 19);
  const clampedTotalLower  =
    Math.min(Math.max(totalLower,  2), 20);

  const rows = [];

  rows.push({
    roll: '1', category: 'Critical Injury', damage: '4'
  });

  if (clampedFailedUpper >= 2) {
    rows.push({
      roll:     `2–${clampedFailedUpper}`,
      category: 'Failed Defense',
      damage:   '3'
    });
  }

  const partialLower = clampedFailedUpper + 1;
  const partialUpper = clampedTotalLower  - 1;
  if (partialUpper >= partialLower) {
    rows.push({
      roll:     `${partialLower}–${partialUpper}`,
      category: 'Partial Defense',
      damage:   '2'
    });
  }

  if (clampedTotalLower <= 20) {
    rows.push({
      roll:     clampedTotalLower === 20
                  ? '20'
                  : `${clampedTotalLower}–20`,
      category: 'Total Defense',
      damage:   '0'
    });
  }

  return rows;
}

function saveWorldName() {
  if (!window._activeSessionId) return;

  const input =
    document.getElementById('input-world-name');
  const worldName = input ? input.value.trim() : '';

  const { _db: db, _ref: ref, _update: update } = window;

  update(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/meta`),
    {
      worldName,
      lastUpdated: Date.now()
    }
  ).then(() => {
    const saved =
      document.getElementById('world-name-saved');
    if (saved) {
      saved.style.display = 'block';
      setTimeout(() => {
        saved.style.display = 'none';
      }, 3000);
    }

    // Update published node so display reflects change
    const { _update: update } = window;
    update(
      ref(db,
        `skillrealms/sessions/${window._activeSessionId}/published`),
      { worldName }
    );
  }).catch(err =>
    alert('Error saving world name: ' + err.message)
  );
}

function saveMaxRounds() {
  if (!window._activeSessionId) return;

  const maxRoundsInput =
    document.getElementById('input-max-rounds');
  const maxRounds =
    parseInt(maxRoundsInput.value) || 8;

  const { _db: db, _ref: ref, _update: update } = window;

  update(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/meta`),
    {
      maxRounds,
      lastUpdated: Date.now()
    }
  ).then(() => {
    showInlineMessage(
      'max-rounds-saved',
      'setup-form',
      'Maximum rounds updated.'
    );
  }).catch(err =>
    alert('Error saving max rounds: ' + err.message)
  );
}

function getActiveSessionStatus() {
  return window._activeSessionStatus || 'Setup';
}

function showMidSessionTeamAlert() {
  const existing = document.getElementById('mid-session-alert');
  if (existing) existing.parentNode.removeChild(existing);

  const alertEl     = document.createElement('div');
  alertEl.id        = 'mid-session-alert';
  alertEl.className = 'alert mt-2';
  alertEl.textContent =
    'Team added or removed mid-session. Khaos\'s Health has ' +
    'not been changed automatically. Use the manual Health ' +
    'adjustment in Manage Battle if needed.';

  document.getElementById('setup-form').appendChild(alertEl);

  setTimeout(() => {
    if (alertEl.parentNode)
      alertEl.parentNode.removeChild(alertEl);
  }, 8000);
}

function showInlineMessage(id, parentId, message) {
  const existing = document.getElementById(id);
  if (existing) existing.parentNode.removeChild(existing);

  const msg     = document.createElement('p');
  msg.id        = id;
  msg.className = 'body-text muted mt-1';
  msg.textContent = message;

  document.getElementById(parentId).appendChild(msg);

  setTimeout(() => {
    if (msg.parentNode) msg.parentNode.removeChild(msg);
  }, 4000);
}

function saveTeamsToFirebase() {
  if (!window._activeSessionId) return;

  const { _db: db, _ref: ref, _set: set } = window;
  const teamsData = {};
  _teams.forEach(team => { teamsData[team.teamId] = team; });

  set(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/teams`),
    teamsData
  ).catch(err =>
    alert('Error saving teams: ' + err.message)
  );
}

function startSession() {
  if (!window._activeSessionId) return;

  const difficulty = parseInt(
    document.getElementById('input-difficulty').value
  ) || 10;

  const maxRoundsInput =
    document.getElementById('input-max-rounds');
  const maxRounds = maxRoundsInput
    ? (parseInt(maxRoundsInput.value) || 8)
    : 8;

  if (_teams.length === 0) {
    alert('Please add at least one team before starting.');
    return;
  }
  if (!_teams.every(t => t.teamName.trim() !== '')) {
    alert('Please give every team a name before starting.');
    return;
  }
  if (!_teams.every(t => parseInt(t.playerCount) > 0)) {
    alert(
      'Please enter a player count greater than zero ' +
      'for every team before starting.'
    );
    return;
  }

  const totalPlayers   = _teams.reduce(
    (sum, t) => sum + (parseInt(t.playerCount) || 0), 0
  );
  const khaosMaxHealth = totalPlayers * (difficulty + 8);

  const { _db: db, _ref: ref, _set: set, _update: update } =
    window;

  const teamsData = {};
  _teams.forEach(team => { teamsData[team.teamId] = team; });

  set(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/teams`),
    teamsData
  ).then(() =>
    update(
      ref(db,
        `skillrealms/sessions/${window._activeSessionId}/meta`),
      {
        gameStatus:         'Active',
        difficulty,
        maxRounds,
        totalPlayers,
        khaosMaxHealth,
        khaosCurrentHealth: khaosMaxHealth,
        khaosVisualStage:   'Healthy',
        lastUpdated:        Date.now()
      }
    )
  ).then(() => {
    window._activeSessionStatus = 'Active';

    document.getElementById('input-difficulty').disabled = true;
    document.getElementById('setup-locked-note')
      .style.display = 'block';
    document.getElementById('start-session-area')
      .classList.add('hidden');
    document.getElementById('session-active-notice')
      .classList.remove('hidden');

    return initRoundData(1);
  }).then(() => {
    const { _get: get } = window;
    return get(
      ref(db,
        `skillrealms/sessions/${window._activeSessionId}/meta`)
    );
  }).then(snapshot => {
    if (!snapshot.exists()) return;
    const meta = snapshot.val();
    loadDamageTab(meta);
    loadBattleTab(meta);
    loadDisplayTab(meta);
    switchTab('damage');
  }).catch(err =>
    alert('Error starting session: ' + err.message)
  );
}

// ============================================================
// DAMAGE ENTRY TAB
// ============================================================

let _damageEntries      = {};
let _damageSubmitted    = false;
let _healthBeforeSubmit = null;

function loadDamageTab(meta) {
  if (!meta || meta.gameStatus === 'Setup') {
    document.getElementById('damage-no-session')
      .classList.remove('hidden');
    document.getElementById('damage-form')
      .classList.add('hidden');
    return;
  }

  document.getElementById('damage-no-session')
    .classList.add('hidden');
  document.getElementById('damage-form')
    .classList.remove('hidden');

  document.getElementById('damage-session-name').textContent =
    meta.sessionName;
  document.getElementById('damage-round-display').textContent =
    `${meta.currentRound} of ${meta.maxRounds}`;
  document.getElementById('damage-khaos-health').textContent =
    meta.khaosCurrentHealth;

  _damageSubmitted    = false;
  _healthBeforeSubmit = meta.khaosCurrentHealth;
  updateSubmitButtonState();

  const { _db: db, _ref: ref, _onValue: onValue } = window;

  onValue(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/rounds/` +
      `${meta.currentRound}`),
    (snapshot) => {
      _damageEntries = {};
      if (snapshot.exists()) {
        snapshot.forEach(child => {
          _damageEntries[child.key] = child.val();
        });
      }

      const anySubmitted = Object.values(_damageEntries)
        .some(e => e.khaosHealthEnd !== null &&
                   e.khaosHealthEnd !== undefined);
      _damageSubmitted = anySubmitted;
      updateSubmitButtonState();

      renderDamageRows(meta.currentRound);
    }
  );

  onValue(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/meta`),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const m = snapshot.val();
      document.getElementById('damage-round-display')
        .textContent =
        `${m.currentRound} of ${m.maxRounds}`;
      document.getElementById('damage-khaos-health')
        .textContent = m.khaosCurrentHealth;
    }
  );
}

function renderDamageRows(currentRound) {
  const container =
    document.getElementById('damage-rows-container');

  // Track which team's input is currently focused
  const focusedTeamId = document.activeElement
    ? document.activeElement.dataset.teamid
    : null;

  let roundTotal = 0;
  let needsRebuild = false;

  // Check if we need to add or remove rows
  const existingRows = container.querySelectorAll('.damage-row');
  if (existingRows.length !== _teams.length) {
    needsRebuild = true;
  }

  if (needsRebuild) {
    container.innerHTML = '';
  }

  _teams.forEach(team => {
    const entry       = _damageEntries[team.teamId] || {};
    const damage      = entry.hasReported === true
      ? entry.damageReported : '';
    const hasReported = entry.hasReported === true;
    const perCapita   = hasReported && team.playerCount > 0
      ? (entry.damageReported / team.playerCount).toFixed(2)
      : '—';

    if (hasReported) {
      roundTotal += entry.damageReported || 0;
    }

    let row = container.querySelector(
      `.damage-row[data-teamid="${team.teamId}"]`
    );

    if (!row) {
      // Create row for the first time
      row = document.createElement('div');
      row.className = 'damage-row';
      row.dataset.teamid = team.teamId;
      row.innerHTML = `
        <span class="damage-team-number">
          ${team.teamNumber}
        </span>
        <span class="damage-team-name">
          ${escapeHtml(team.teamName)}
        </span>
        <span class="damage-player-count">
          ${team.playerCount}
        </span>
        <input type="number"
          min="0"
          value="${damage}"
          placeholder="-"
          data-teamid="${team.teamId}"
          ${_damageSubmitted ? 'disabled' : ''}
        />
        <span class="damage-per-capita"
          data-pc="${team.teamId}">
          ${perCapita}
        </span>
        <span class="reported-indicator ${hasReported
          ? 'reported-yes' : 'reported-no'}"
          data-ri="${team.teamId}">
          ${hasReported ? '✓' : '—'}
        </span>
      `;
      container.appendChild(row);

      const input = row.querySelector('input');
      if (input) {
        input.addEventListener('change', () => {
          updateDamageEntry(
            team.teamId,
            parseInt(input.value) || 0,
            currentRound
          );
        });
        input.addEventListener('focus', () => {
          input.select();
        });
        input.addEventListener('mouseup', (e) => {
          e.preventDefault();
        });
      }
    } else {
      // Row exists — update input value only if
      // this field is not currently focused
      const input = row.querySelector('input');
      if (input && team.teamId !== focusedTeamId) {
        input.value = damage;
        input.disabled = _damageSubmitted;
      }

      // Always update per-capita and indicator
      const pcEl = container.querySelector(
        `[data-pc="${team.teamId}"]`
      );
      if (pcEl) pcEl.textContent = perCapita;

      const riEl = container.querySelector(
        `[data-ri="${team.teamId}"]`
      );
      if (riEl) {
        riEl.textContent = hasReported ? '✓' : '—';
        riEl.className = `reported-indicator ${hasReported
          ? 'reported-yes' : 'reported-no'}`;
      }
    }
  });

  document.getElementById('damage-round-total').textContent =
    roundTotal;
  updateSubmitStatus();
}

function updateDamageEntry(teamId, damage, currentRound) {
  if (_damageSubmitted) return;

  const { _db: db, _ref: ref, _set: set } = window;
  const sessionId = window._activeSessionId;

  const team      = _teams.find(t => t.teamId === teamId);
  const perCapita = team && team.playerCount > 0
    ? damage / team.playerCount
    : 0;

  const entryData = {
    teamId,
    damageReported:  damage,
    perCapitaDamage: perCapita,
    hasReported:     true
  };

  set(
    ref(db,
      `skillrealms/sessions/${sessionId}/rounds/` +
      `${currentRound}/${teamId}`),
    entryData
  ).catch(err =>
    alert('Error saving damage: ' + err.message)
  );
}

function clearAllDamage() {
  if (_damageSubmitted) {
    alert(
      'Damage has already been submitted for this round. ' +
      'Use Undo Submission to revert, or advance the round ' +
      'in Manage Battle.'
    );
    return;
  }

  if (!confirm(
    'Clear all damage entries for this round? ' +
    'This cannot be undone.'
  )) return;

  const { _db: db, _ref: ref, _remove: remove, _get: get } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db,
    `skillrealms/sessions/${sessionId}/meta/currentRound`))
    .then(snapshot => {
      const round = snapshot.val() || 1;
      return remove(ref(db,
        `skillrealms/sessions/${sessionId}/rounds/${round}`));
    })
    .then(() => {
      _damageEntries = {};
    })
    .catch(err =>
      alert('Error clearing damage: ' + err.message)
    );
}

function updateSubmitStatus() {
  const statusEl =
    document.getElementById('damage-submit-status');

  if (_damageSubmitted) {
    statusEl.textContent =
      'Damage submitted for this round. ' +
      'Go to Manage Battle to advance to the next round, ' +
      'or use Undo Submission to correct an error.';
    return;
  }

  if (_teams.length === 0) {
    statusEl.textContent = '';
    return;
  }

  const reportedCount = _teams.filter(
    t => _damageEntries[t.teamId]?.hasReported === true
  ).length;
  const allReported   = reportedCount === _teams.length;

  statusEl.textContent = allReported
    ? 'All teams have reported. Ready to submit.'
    : `${reportedCount} of ${_teams.length} teams reported.`;
}

function updateSubmitButtonState() {
  const submitBtn =
    document.getElementById('btn-submit-damage');
  const undoBtn =
    document.getElementById('btn-undo-submission');

  if (submitBtn) {
    submitBtn.disabled      = _damageSubmitted;
    submitBtn.style.opacity = _damageSubmitted ? '0.5' : '1';
  }
  if (undoBtn) {
    undoBtn.style.display =
      _damageSubmitted ? 'inline-block' : 'none';
  }
}

function submitRoundDamage() {
  if (_damageSubmitted) {
    alert(
      'Damage has already been submitted for this round. ' +
      'Go to Manage Battle to advance to the next round.'
    );
    return;
  }

  const allReported = _teams.every(
    t => _damageEntries[t.teamId]?.hasReported === true
  );

  if (!allReported) {
    alert(
      'Not all teams have reported damage yet. ' +
      'Enter zero for teams that dealt no damage.'
    );
    return;
  }

  const totalDamage = _teams.reduce((sum, t) => {
    const entry = _damageEntries[t.teamId];
    return sum + (entry ? entry.damageReported : 0);
  }, 0);

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();

      _healthBeforeSubmit = meta.khaosCurrentHealth;

      const newHealth = Math.max(
        0, meta.khaosCurrentHealth - totalDamage
      );
      // Do not set Defeated stage until GM confirms
      const newStage = newHealth === 0
        ? computeVisualStage(1, meta.khaosMaxHealth)
        : computeVisualStage(newHealth, meta.khaosMaxHealth);

      return update(
        ref(db, `skillrealms/sessions/${sessionId}/meta`),
        {
          khaosCurrentHealth: newHealth,
          khaosVisualStage:   newStage,
          lastUpdated:        Date.now()
        }
      ).then(() => {
        const roundUpdates = {};
        _teams.forEach(t => {
          roundUpdates[
            `skillrealms/sessions/${sessionId}/rounds/` +
            `${meta.currentRound}/${t.teamId}/khaosHealthEnd`
          ] = newHealth;
        });
        return update(ref(db, '/'), roundUpdates);
      }).then(() => {
        _damageSubmitted = true;
        updateSubmitButtonState();
        updateSubmitStatus();

        if (newHealth === 0) {
          promptKhaosDefeat();
        }
      });
    })
    .catch(err =>
      alert('Error submitting damage: ' + err.message)
    );
}

function undoSubmission() {
  if (!_damageSubmitted) return;

  if (!confirm(
    'Undo submission? This will restore Khaos\'s Health to ' +
    'what it was before submission and allow damage to be ' +
    're-entered for this round.'
  )) return;

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();

      const restoredHealth = _healthBeforeSubmit !== null
        ? _healthBeforeSubmit
        : meta.khaosCurrentHealth;

      const restoredStage = computeVisualStage(
        restoredHealth, meta.khaosMaxHealth
      );

      return update(
        ref(db, `skillrealms/sessions/${sessionId}/meta`),
        {
          khaosCurrentHealth: restoredHealth,
          khaosVisualStage:   restoredStage,
          lastUpdated:        Date.now()
        }
      ).then(() => {
        const roundUpdates = {};
        _teams.forEach(t => {
          roundUpdates[
            `skillrealms/sessions/${sessionId}/rounds/` +
            `${meta.currentRound}/${t.teamId}/khaosHealthEnd`
          ] = null;
        });
        return update(ref(db, '/'), roundUpdates);
      }).then(() => {
        _damageSubmitted    = false;
        _healthBeforeSubmit = null;
        updateSubmitButtonState();
        updateSubmitStatus();
      });
    })
    .catch(err =>
      alert('Error undoing submission: ' + err.message)
    );
}

function promptKhaosDefeat() {
  const confirmed = confirm(
    'Khaos\'s Health has reached zero.\n\n' +
    'Confirm defeat? Press OK to confirm. ' +
    'Press Cancel to keep the session active; ' +
    'Khaos will be restored to 1 Health.'
  );

  const { _db: db, _ref: ref, _update: update, _get: get } =
    window;
  const sessionId = window._activeSessionId;

  if (confirmed) {
    update(
      ref(db, `skillrealms/sessions/${sessionId}/meta`),
      {
        gameStatus:       'Defeated',
        khaosVisualStage: 'Defeated',
        lastUpdated:      Date.now()
      }
    ).then(() => {
      window._activeSessionStatus = 'Defeated';
      document.getElementById('damage-submit-status')
        .textContent =
        'Khaos has been defeated. Go to Sessions to view ' +
        'the summary.';
    }).catch(err =>
      alert('Error confirming defeat: ' + err.message)
    );
  } else {
    // Restore Khaos to 1 Health
    get(ref(db,
      `skillrealms/sessions/${sessionId}/meta`))
      .then(snapshot => {
        if (!snapshot.exists()) return;
        const meta = snapshot.val();
        const newStage = computeVisualStage(
          1, meta.khaosMaxHealth
        );
        return update(
          ref(db,
            `skillrealms/sessions/${sessionId}/meta`),
          {
            khaosCurrentHealth: 1,
            khaosVisualStage:   newStage,
            gameStatus:         'Active',
            lastUpdated:        Date.now()
          }
        );
      })
      .catch(err =>
        alert('Error restoring Health: ' + err.message)
      );
  }
}

function initRoundData(roundNumber) {
  if (!window._activeSessionId || _teams.length === 0)
    return Promise.resolve();

  const { _db: db, _ref: ref, _get: get, _set: set } = window;
  const sessionId = window._activeSessionId;

  return get(
    ref(db, `skillrealms/sessions/${sessionId}/meta`)
  ).then(snapshot => {
    if (!snapshot.exists()) return;
    const meta = snapshot.val();

    const roundInit = {};
    _teams.forEach(team => {
      roundInit[team.teamId] = {
        teamId:           team.teamId,
        khaosHealthStart: meta.khaosCurrentHealth,
        khaosHealthEnd:   null,
        wasTargeted:      false,
        selectedByPerCapita: false
      };
    });

    return set(
      ref(db,
        `skillrealms/sessions/${sessionId}/rounds/${roundNumber}`),
      roundInit
    );
  }).catch(err =>
    console.warn('Could not init round data:', err.message)
  );
}

// ============================================================
// VISUAL STAGE
// ============================================================

function computeVisualStage(current, max) {
  if (max === 0)     return 'Healthy';
  const pct = current / max;
  if (current === 0) return 'Defeated';
  if (pct < 0.25)    return 'Critical';
  if (pct < 0.50)    return 'Serious';
  if (pct < 0.75)    return 'Wounded';
  if (pct < 1.00)    return 'Scratched';
  return 'Healthy';
}

// ============================================================
// MANAGE BATTLE TAB
// ============================================================

function loadBattleTab(meta) {
  if (!meta || meta.gameStatus === 'Setup') {
    document.getElementById('battle-no-session')
      .classList.remove('hidden');
    document.getElementById('battle-form')
      .classList.add('hidden');
    return;
  }

  document.getElementById('battle-no-session')
    .classList.add('hidden');
  document.getElementById('battle-form')
    .classList.remove('hidden');

  document.getElementById('battle-session-name').innerHTML =
    `${escapeHtml(meta.sessionName)} ` +
    `<span class="session-id-label">` +
    `(ID ${window._activeSessionId})</span>`;

  updateBattleDisplay(meta);

  // Wire up buttons safely
  const applyBtn =
    document.getElementById('btn-apply-health');
  if (applyBtn)
    applyBtn.onclick = applyHealthAdjustment;

  const calcBtn =
    document.getElementById('btn-calculate-targets');
  if (calcBtn)
    calcBtn.onclick = calculateTargets;

  const rerollBtn =
    document.getElementById('btn-reroll-targets');
  if (rerollBtn)
    rerollBtn.onclick = rerollTargets;

  const sendBtn =
    document.getElementById('btn-send-targets');
  if (sendBtn)
    sendBtn.onclick = sendTargetsToDisplay;

  // Listen for meta changes
  const { _db: db, _ref: ref, _onValue: onValue } = window;

  onValue(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/meta`),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const m = snapshot.val();
      updateBattleDisplay(m);
      updateAdvanceRoundButton(m);

    }
  );

  // Listen for round data changes to update advance button
  // and auto-calculate targets when damage is submitted
  onValue(
    ref(db,
      `skillrealms/sessions/${window._activeSessionId}/rounds`),
    (snapshot) => {
      if (!snapshot.exists()) return;

      const { _get: get } = window;
      get(ref(db,
        `skillrealms/sessions/${window._activeSessionId}/meta`))
        .then(metaSnapshot => {
          if (!metaSnapshot.exists()) return;
          const meta = metaSnapshot.val();

          // Check if damage submitted this round
          const currentRoundData =
            snapshot.child(String(meta.currentRound));
          let submitted = false;
          if (currentRoundData.exists()) {
            currentRoundData.forEach(child => {
              const entry = child.val();
              if (entry.khaosHealthEnd !== null &&
                  entry.khaosHealthEnd !== undefined) {
                submitted = true;
              }
            });
          }

          _damageSubmitted = submitted;
          updateSubmitButtonState();
          updateAdvanceRoundButton(meta);

          // Auto-calculate targets when damage is submitted
          // Never send to display automatically
          if (submitted && _currentTargets.length === 0) {
            const roundData = {};
            if (currentRoundData.exists()) {
              currentRoundData.forEach(child => {
                roundData[child.key] = child.val();
              });
            }
            const targets = computeShootTargets(
              _teams, roundData, meta
            );
            _currentTargets = targets;
            renderTargetingResults(targets);
            updateAdvanceRoundButton(meta);
            // Do NOT call sendTargetsToDisplay here
          }
        });
    }
  );
}

function updateBattleDisplay(meta) {
  const roundEl =
    document.getElementById('battle-round-display');
  if (roundEl) roundEl.textContent =
    `${meta.currentRound} of ${meta.maxRounds}`;

  const battleHealthEl =
    document.getElementById('battle-khaos-health');
  if (battleHealthEl) battleHealthEl.textContent =
    `${meta.khaosCurrentHealth} / ${meta.khaosMaxHealth}`;

  const largel =
    document.getElementById('battle-khaos-health-large');
  if (largel) largel.textContent =
    `${meta.khaosCurrentHealth} / ${meta.khaosMaxHealth}`;

  const stageEl =
    document.getElementById('battle-visual-stage');
  const stage = meta.khaosVisualStage || 'Healthy';
  stageEl.textContent = stage;

  const stageClasses = [
    'stage-healthy', 'stage-scratched', 'stage-wounded',
    'stage-serious', 'stage-critical', 'stage-defeated'
  ];
  stageEl.classList.remove(...stageClasses);
  stageEl.classList.add(`stage-${stage.toLowerCase()}`);

  updateAdvanceRoundButton(meta);
  updateRoundSummaryTable(meta);
}

function updateRoundSummaryTable(meta) {
  const tbody =
    document.getElementById('round-summary-body');
  if (!tbody) return;

  const { _db: db, _ref: ref, _get: get } = window;
  const sessionId = window._activeSessionId;

  get(ref(db,
    `skillrealms/sessions/${sessionId}/rounds`))
    .then(snapshot => {
      if (!snapshot.exists()) {
        tbody.innerHTML = `
          <tr>
            <td colspan="3" class="muted">
              No rounds completed yet.
            </td>
          </tr>`;
        return;
      }

      const rows = [];
      snapshot.forEach(roundSnap => {
        const roundNum = roundSnap.key;
        let totalDamage = 0;
        let healthEnd   = null;
        let targeted    = [];

        roundSnap.forEach(teamSnap => {
          const entry = teamSnap.val();
          if (entry.hasReported) {
            totalDamage += entry.damageReported || 0;
          }
          if (entry.khaosHealthEnd !== null &&
              entry.khaosHealthEnd !== undefined) {
            healthEnd = entry.khaosHealthEnd;
          }
          if (entry.wasTargeted) {
            const team = _teams.find(
              t => t.teamId === teamSnap.key
            );
            if (team) targeted.push(team.teamName);
          }
        });

        if (healthEnd !== null) {
          rows.push({
            round:    roundNum,
            damage:   totalDamage,
            targeted: targeted.length > 0
                        ? targeted.join(', ')
                        : 'None'
          });
        }
      });

      if (rows.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="3" class="muted">
              No rounds completed yet.
            </td>
          </tr>`;
        return;
      }

      tbody.innerHTML = rows.map(r => `
        <tr>
          <td>${r.round}</td>
          <td>${r.damage}</td>
          <td>${escapeHtml(r.targeted)}</td>
        </tr>
      `).join('');
    })
    .catch(err =>
      console.warn(
        'Error loading round summary:', err.message
      )
    );
}

function updateAdvanceRoundButton(meta) {
  const nextBtn =
    document.getElementById('btn-phase-next');
  const backBtn =
    document.getElementById('btn-phase-back');
  const status  =
    document.getElementById('battle-round-status');
  const current =
    document.getElementById('phase-nav-current');
  const nameLbl =
    document.getElementById('phase-nav-name');

  if (!nextBtn) return;

  const isDefeated =
    meta.gameStatus === 'Defeated' ||
    meta.gameStatus === 'Finished';

  // Show or hide reactivate area
  const reactivateArea =
    document.getElementById('reactivate-session-area');
  if (reactivateArea)
    reactivateArea.style.display =
      isDefeated ? 'block' : 'none';
  const isLastRound =
    meta.currentRound >= meta.maxRounds;
  const phase = meta.currentPhase || 'Phase1';

  // Update phase indicator
  const phaseNames = {
    Phase1: 'Plan & Wait',
    Phase2: 'Roll & Report',
    Phase3: 'Khaos Attacks'
  };
  const phaseNumbers = {
    Phase1: 'Phase 1',
    Phase2: 'Phase 2',
    Phase3: 'Phase 3'
  };

  if (current) current.textContent =
    phaseNumbers[phase] || 'Phase 1';
  if (nameLbl) nameLbl.textContent =
    phaseNames[phase] || 'Plan & Wait';

  // Back button
  if (backBtn) {
    const backDisabled =
      phase === 'Phase1' && !_targetsSentThisPhase;
    backBtn.disabled      = backDisabled;
    backBtn.style.opacity = backDisabled ? '0.5' : '1';
  }

  // Next button
  if (isDefeated) {
    nextBtn.disabled      = true;
    nextBtn.style.opacity = '0.5';
    nextBtn.textContent   = 'Session Complete';
    if (status) status.textContent = '';
    return;
  }

  if (phase === 'Phase1') {
    nextBtn.disabled      = false;
    nextBtn.style.opacity = '1';
    nextBtn.textContent   = 'Next: Roll & Report';
    if (status) status.textContent = '';
    return;
  }

  if (phase === 'Phase2') {
    if (!_damageSubmitted) {
      nextBtn.disabled      = true;
      nextBtn.style.opacity = '0.5';
      nextBtn.textContent   = 'Send Khaos Attacks to Display';
      if (status) status.textContent =
        'Submit damage first.';
      return;
    }
    if (_currentTargets.length === 0) {
      nextBtn.disabled      = true;
      nextBtn.style.opacity = '0.5';
      nextBtn.textContent   = 'Send Khaos Attacks to Display';
      if (status) status.textContent =
        'Calculate targets first.';
      return;
    }
    nextBtn.disabled      = false;
    nextBtn.style.opacity = '1';
    nextBtn.textContent   = 'Khaos Attacks';
    if (status) status.textContent = '';
    return;
  }

  if (phase === 'Phase3') {
    // Phase 3 — targets already sent, show Next Round
    nextBtn.disabled      = false;
    nextBtn.style.opacity = '1';
    nextBtn.textContent   = 'Next Round';
    if (status) status.textContent = '';
  }
}

function advanceRound() {
  if (!_damageSubmitted) {
    alert(
      'Please submit damage on the Damage Entry tab ' +
      'before advancing the round.'
    );
    return;
  }

  if (!confirm(
    'Advance to the next round?\n\n' +
    'You will be taken to the Damage Entry tab ' +
    'to begin entering damage for the new round.'
  )) return;

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();

      const nextRound = meta.currentRound + 1;

      if (nextRound > meta.maxRounds) {
        alert('Maximum rounds reached.');
        return;
      }

        // Move current targets to lastRoundTargets
        // before advancing
        const { _get: get } = window;
        return get(ref(db,
          `skillrealms/sessions/${sessionId}/published`))
          .then(pubSnap => {
            const pub = pubSnap.exists()
              ? pubSnap.val() : {};
            const currentTargets =
              pub.shootTargets || [];

            const currentTargetNames =
              currentTargets.map(id => {
                const team =
                  _teams.find(t => t.teamId === id);
                return team ? team.teamName : id;
              });

            const currentRoundDamage =
              pub.currentRoundDamage || 0;

            return update(
              ref(db,
                `skillrealms/sessions/${sessionId}/published`),
              {
                shootTargets:          [],
                shootTargetNames:      [],
                lastRoundTargets:      currentTargets,
                lastRoundTargetNames:  currentTargetNames,
                lastRoundDamage:       currentRoundDamage
              }
            );
          }).then(() =>
            update(
              ref(db,
                `skillrealms/sessions/${sessionId}/meta`),
              {
                currentRound:          nextRound,
                currentPhase:          'Phase1',
                shootTargets:          [],
                shootTargetsPublished: false,
                lastUpdated:           Date.now()
              }
            )
          ).then(() => {
            return publishPhase('Phase1');
          }).then(() => {
        // Reset cooperate flags for all teams
        const teamUpdates = {};
        _teams.forEach(t => {
          teamUpdates[
            `skillrealms/sessions/${sessionId}/teams/` +
            `${t.teamId}/cooperatedThisRound`
          ] = false;
        });
        return update(ref(db, '/'), teamUpdates);
      }).then(() => {
        return initRoundData(nextRound);
      }).then(() => {
        // Reset damage submitted flag
        _damageSubmitted    = false;
        _healthBeforeSubmit = null;
        updateSubmitButtonState();

        // Reset targets for new round
        _currentTargets = [];
        _targetsSentThisPhase = false;

        // Hide targeting results
        document.getElementById('targeting-results')
          .classList.add('hidden');
        document.getElementById('targeting-status')
          .textContent =
          'Submit damage first to calculate targets.';

        const sentNote =
          document.getElementById('targets-sent-note');
        if (sentNote) sentNote.style.display = 'none';

        document.getElementById('battle-round-status')
          .textContent = '';

        // Reload damage tab with new round data
        const { _get: get } = window;
        return get(
          ref(db,
            `skillrealms/sessions/${sessionId}/meta`)
        );
      }).then(snapshot => {
        if (!snapshot || !snapshot.exists()) return;
        const meta = snapshot.val();
        loadDamageTab(meta);
        switchTab('damage');
      });
    })
    .catch(err =>
      alert('Error advancing round: ' + err.message)
    );
}

function applyHealthAdjustment() {
  const input =
    document.getElementById('input-health-adjustment');
  const adjustment = parseInt(input.value);

  if (isNaN(adjustment) || adjustment === 0) {
    alert(
      'Please enter a non-zero number. ' +
      'Use a positive number to add Health; ' +
      'use a negative number to deduct Health.'
    );
    return;
  }

  const direction = adjustment > 0 ? 'add' : 'deduct';
  const absVal    = Math.abs(adjustment);

  if (!confirm(
    `${direction === 'add' ? 'Add' : 'Deduct'} ` +
    `${absVal} Health ${direction === 'add'
      ? 'to' : 'from'} Khaos?`
  )) return;

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();

      const newHealth = Math.max(
        0,
        Math.min(
          meta.khaosMaxHealth,
          meta.khaosCurrentHealth + adjustment
        )
      );
      const newStage = computeVisualStage(
        newHealth, meta.khaosMaxHealth
      );

      // Record GM adjustment in round data
      const roundKey = `gmAdjustment_${Date.now()}`;
      const roundUpdates = {};
      roundUpdates[
        `skillrealms/sessions/${sessionId}/rounds/` +
        `${meta.currentRound}/${roundKey}`
      ] = {
        teamId:          'gm_adjustment',
        damageReported:  adjustment > 0 ? 0 : Math.abs(adjustment),
        perCapitaDamage: 0,
        hasReported:     true,
        isGmAdjustment:  true,
        adjustmentValue: adjustment,
        note:            `GM adjustment: ${adjustment > 0
          ? '+' : ''}${adjustment}`
      };

      return update(
        ref(db, `skillrealms/sessions/${sessionId}/meta`),
        {
          khaosCurrentHealth: newHealth,
          khaosVisualStage:   newStage,
          lastUpdated:        Date.now()
        }
      ).then(() => update(ref(db, '/'), roundUpdates));
    })
    .then(() => {
      input.value = '';
      document.getElementById('battle-health-status')
        .textContent =
        'Health adjusted. New Health shown above.';

      setTimeout(() => {
        const el =
          document.getElementById('battle-health-status');
        if (el) el.textContent = '';
      }, 4000);

      if (adjustment < 0) {
        get(ref(db,
          `skillrealms/sessions/${sessionId}/meta`))
          .then(snapshot => {
            if (!snapshot.exists()) return;
            const m = snapshot.val();
            if (m.khaosCurrentHealth === 0) {
              promptKhaosDefeat();
            }
          });
      }
    })
    .catch(err =>
      alert('Error adjusting Health: ' + err.message)
    );
}

// Tracks whether targets have been sent in Phase 3
let _targetsSentThisPhase = false;

function navigatePhase(direction) {
  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();
      const phase = meta.currentPhase || 'Phase1';

      if (direction === 'back') {
        // If in Phase 3 and targets were sent,
        // clear them from display on going back
        if (phase === 'Phase3' && _targetsSentThisPhase) {
          _targetsSentThisPhase = false;
          update(
            ref(db,
              `skillrealms/sessions/${sessionId}/published`),
            { shootTargets: [] }
          );
          updatePhaseNextButton(meta, false);
          return;
        }

        const prevPhase = phase === 'Phase3'
          ? 'Phase2'
          : 'Phase1';

        return update(
          ref(db,
            `skillrealms/sessions/${sessionId}/meta`),
          {
            currentPhase: prevPhase,
            lastUpdated:  Date.now()
          }
        ).then(() => {
          return publishPhase(prevPhase);
        });

      }

      if (direction === 'next') {
        if (phase === 'Phase1') {
          return update(
            ref(db,
              `skillrealms/sessions/${sessionId}/meta`),
            {
              currentPhase: 'Phase2',
              lastUpdated:  Date.now()
            }
          ).then(() => {
            return publishPhase('Phase2');
          });
        }

        if (phase === 'Phase2') {
          if (!_damageSubmitted) {
            alert(
              'Please submit damage on the Damage Entry ' +
              'tab before advancing to Khaos Attacks.'
            );
            return;
          }

          if (_currentTargets.length === 0) {
            alert(
              'No targets have been calculated yet. ' +
              'Calculate targets first.'
            );
            return;
          }

          // Build target list for confirmation dialog
          const targetNames = _currentTargets
            .map(t => t.teamName)
            .join(', ');

          const confirmed = confirm(
            'Send Khaos Attacks to the display?\n\n' +
            'Shoot targets: ' + targetNames + '\n\n' +
            'Press OK to send attacks and advance to ' +
            'Phase 3. Press Cancel to go back and ' +
            'adjust targets.'
          );

          if (!confirmed) return;

          // Send targets to display and advance to Phase 3
          const targetIds   =
            _currentTargets.map(t => t.teamId);
          const targetNamesArr =
            _currentTargets.map(t => t.teamName);

          return get(ref(db,
            `skillrealms/sessions/${sessionId}/published`))
            .then(snapshot => {
              const existing = snapshot.exists()
                ? snapshot.val() : {};
              return update(
                ref(db,
                  `skillrealms/sessions/${sessionId}/published`),
                {
                  shootTargets:     targetIds,
                  shootTargetNames: targetNamesArr
                }
              );
            })
            .then(() => {
              // Mark targets as sent
              const roundUpdates = {};
              targetIds.forEach(teamId => {
                roundUpdates[
                  `skillrealms/sessions/${sessionId}/rounds/` +
                  `${meta.currentRound}/${teamId}/wasTargeted`
                ] = true;
              });
              return update(ref(db, '/'), roundUpdates);
            })
            .then(() =>
              update(
                ref(db,
                  `skillrealms/sessions/${sessionId}/meta`),
                {
                  currentPhase: 'Phase3',
                  lastUpdated:  Date.now()
                }
              )
            )
            .then(() => {
              _targetsSentThisPhase = true;
              return publishPhase('Phase3');
            });
        }

        if (phase === 'Phase3') {
          if (!_targetsSentThisPhase) {
            // First press — send targets to display
            sendTargetsToDisplay();
            _targetsSentThisPhase = true;
            updatePhaseNextButton(meta, true);
          } else {
            // Second press — advance round
            advanceRound();
          }
        }
      }
    })
    .catch(err =>
      alert('Error changing phase: ' + err.message)
    );
}

function publishPhase(phase) {
  if (!window._activeSessionId) return Promise.resolve();

  const { _db: db, _ref: ref, _update: update } = window;
  const sessionId = window._activeSessionId;

  return update(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    {
      phase,
      lastUpdated: Date.now()
    }
  );
}

function updatePhaseNextButton(meta, targetsSent) {
  const nextBtn =
    document.getElementById('btn-phase-next');
  const sentNote =
    document.getElementById('targets-sent-note');
  const status =
    document.getElementById('battle-round-status');

  if (!nextBtn) return;

  if (targetsSent) {
    nextBtn.textContent   = 'Next Round';
    nextBtn.disabled      = false;
    nextBtn.style.opacity = '1';
    if (sentNote) sentNote.style.display = 'block';
    if (status)   status.textContent     = '';
  } else {
    // Back to send state
    nextBtn.textContent = 'Send Attacks to Display';
    if (sentNote) sentNote.style.display = 'none';
    // Re-evaluate disabled state
    updateAdvanceRoundButton(meta);
  }
}

// ============================================================
// SHOOT TARGETING
// ============================================================

// Stores current targeting result for reroll and override
let _currentTargets = [];

function calculateTargets() {
  if (!_damageSubmitted) {
    alert(
      'Please submit damage on the Damage Entry tab ' +
      'before calculating targets.'
    );
    return;
  }

  const { _db: db, _ref: ref, _get: get } = window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const meta = snapshot.val();

      get(ref(db,
        `skillrealms/sessions/${sessionId}/rounds/` +
        `${meta.currentRound}`))
        .then(roundSnapshot => {
          const roundData = {};
          if (roundSnapshot.exists()) {
            roundSnapshot.forEach(child => {
              roundData[child.key] = child.val();
            });
          }

          const targets = computeShootTargets(
            _teams, roundData, meta
          );
          _currentTargets = targets;
          renderTargetingResults(targets);
          updateAdvanceRoundButton(meta);
        });
    })
    .catch(err =>
      alert('Error calculating targets: ' + err.message)
    );
}

function computeShootTargets(teams, roundData, meta) {
  const totalTeams  = teams.length;
  const targetCount = Math.ceil(totalTeams * 0.5);

  // Get per-capita damage for each team
  const teamData = teams.map(team => {
    const entry = roundData[team.teamId] || {};
    return {
      teamId:      team.teamId,
      teamName:    team.teamName,
      teamNumber:  team.teamNumber,
      perCapita:   entry.perCapitaDamage || 0,
      cooperated:  team.cooperatedThisRound === true
    };
  });

  // Separate cooperating teams — they are still targeted
  // but their attacks have no effect; we note it for the GM
  const eligibleTeams = teamData.slice();

  if (eligibleTeams.length === 0) return [];

  // If fewer eligible teams than target count,
  // target all eligible teams
  const actualTargetCount =
    Math.min(targetCount, eligibleTeams.length);

  // Split: larger half by per-capita, remainder random
  const perCapitaCount = Math.ceil(actualTargetCount / 2);
  const randomCount    = actualTargetCount - perCapitaCount;

  // Sort by per-capita descending for top half selection
  const sorted = eligibleTeams
    .slice()
    .sort((a, b) => b.perCapita - a.perCapita);

  // Handle ties at the boundary
  const perCapitaSelected = [];
  let   i = 0;

  while (perCapitaSelected.length < perCapitaCount &&
         i < sorted.length) {
    const current = sorted[i];
    const tied    = sorted.filter(
      t => t.perCapita === current.perCapita &&
           !perCapitaSelected.includes(t)
    );

    if (perCapitaSelected.length + tied.length <=
        perCapitaCount) {
      // All tied teams fit — add them all
      perCapitaSelected.push(...tied);
      i += tied.length;
    } else {
      // Need to randomly select from tied teams
      const needed =
        perCapitaCount - perCapitaSelected.length;
      const shuffled = fisherYatesShuffle(tied);
      perCapitaSelected.push(...shuffled.slice(0, needed));
      break;
    }
  }

  // Remaining teams for random selection
  const remaining = eligibleTeams.filter(
    t => !perCapitaSelected.includes(t)
  );
  const shuffledRemaining = fisherYatesShuffle(remaining);
  const randomSelected =
    shuffledRemaining.slice(0, randomCount);

  // Combine results
  const results = [
    ...perCapitaSelected.map(t => ({
      ...t,
      method: 'Per-Capita'
    })),
    ...randomSelected.map(t => ({
      ...t,
      method: 'Random'
    }))
  ];

  return results;
}

function renderTargetingResults(targets) {
  const resultsEl =
    document.getElementById('targeting-results');
  const listEl    =
    document.getElementById('targeted-teams-list');
  const statusEl  =
    document.getElementById('targeting-status');

  if (targets.length === 0) {
    statusEl.textContent = 'No teams to target.';
    resultsEl.classList.add('hidden');
    return;
  }

  statusEl.textContent =
    `Khaos targets ${targets.length} team` +
    `${targets.length > 1 ? 's' : ''} this round.`;

  listEl.innerHTML = '';

  targets.forEach(target => {
    const item = document.createElement('div');
    item.className = 'target-team-item';

    const cooperateNote = target.cooperated
      ? ' <span style="color:var(--teal);' +
        'font-size:0.75rem;">(Cooperating — ' +
        'attack has no effect)</span>'
      : '';

    item.innerHTML = `
      <div>
        <span class="target-team-name">
          ${escapeHtml(target.teamName)}
        </span>
        ${cooperateNote}
      </div>
      <div class="target-team-override">
        <span class="target-team-method">
          ${target.method}
        </span>
        <button class="btn-danger btn-small"
          onclick="removeTargetOverride(
            '${target.teamId}')">
          Remove
        </button>
      </div>
    `;
    listEl.appendChild(item);
  });

  // Build add target dropdown from non-targeted teams
  const targetedIds = targets.map(t => t.teamId);
  const untargeted  = _teams.filter(
    t => !targetedIds.includes(t.teamId)
  );

  const addRow = document.createElement('div');
  addRow.className = 'add-target-row mt-1';

  if (untargeted.length > 0) {
    addRow.innerHTML = `
      <select id="add-target-select"
        class="add-target-select">
        <option value="">Add a team...</option>
        ${untargeted.map(t =>
          `<option value="${t.teamId}">
            ${escapeHtml(t.teamName)}
          </option>`
        ).join('')}
      </select>
      <button class="btn-secondary btn-small"
        onclick="addTargetOverride()">
        Add Target
      </button>
    `;
  }

  listEl.appendChild(addRow);
  resultsEl.classList.remove('hidden');
}

function rerollTargets() {
  if (!confirm(
    'Reroll the randomly selected targets? ' +
    'Per-capita selections will remain the same.'
  )) return;

  // Keep per-capita selections, reroll random ones
  const perCapitaTargets = _currentTargets.filter(
    t => t.method === 'Per-Capita'
  );
  const perCapitaIds = perCapitaTargets.map(t => t.teamId);

  const remaining = _teams
    .filter(t => !perCapitaIds.includes(t.teamId))
    .map(team => {
      const existing = _currentTargets.find(
        t => t.teamId === team.teamId
      );
      return {
        teamId:     team.teamId,
        teamName:   team.teamName,
        teamNumber: team.teamNumber,
        perCapita:  existing ? existing.perCapita : 0,
        cooperated: team.cooperatedThisRound === true
      };
    });

  const randomCount = _currentTargets.filter(
    t => t.method === 'Random'
  ).length;

  const shuffled = fisherYatesShuffle(remaining);
  const newRandom =
    shuffled.slice(0, randomCount).map(t => ({
      ...t,
      method: 'Random'
    }));

  _currentTargets = [...perCapitaTargets, ...newRandom];
  renderTargetingResults(_currentTargets);
}

function removeTargetOverride(teamId) {
  _currentTargets =
    _currentTargets.filter(t => t.teamId !== teamId);
  renderTargetingResults(_currentTargets);
}

function addTargetOverride() {
  const select =
    document.getElementById('add-target-select');
  if (!select || !select.value) return;

  const teamId = select.value;
  const team   = _teams.find(t => t.teamId === teamId);
  if (!team) return;

  // Check not already targeted
  if (_currentTargets.find(t => t.teamId === teamId))
    return;

  _currentTargets.push({
    teamId:     team.teamId,
    teamName:   team.teamName,
    teamNumber: team.teamNumber,
    perCapita:  0,
    cooperated: team.cooperatedThisRound === true,
    method:     'GM Override'
  });

  renderTargetingResults(_currentTargets);
}

function sendTargetsToDisplay() {
  if (_currentTargets.length === 0) {
    alert('No targets to send.');
    return;
  }

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  const targetIds   = _currentTargets.map(t => t.teamId);
  const targetNames = _currentTargets.map(t => t.teamName);

  get(ref(db,
    `skillrealms/sessions/${sessionId}/published`))
    .then(snapshot => {
      return update(
        ref(db,
          `skillrealms/sessions/${sessionId}/published`),
        {
          shootTargets:      targetIds,
          shootTargetNames:  targetNames
        }
      );
    })
    .then(() => {
      return get(ref(db,
        `skillrealms/sessions/${sessionId}/meta`))
        .then(metaSnap => {
          if (!metaSnap.exists()) return;
          const meta = metaSnap.val();
          const roundUpdates = {};
          targetIds.forEach(teamId => {
            roundUpdates[
              `skillrealms/sessions/${sessionId}/rounds/` +
              `${meta.currentRound}/${teamId}/wasTargeted`
            ] = true;
          });
          return update(ref(db, '/'), roundUpdates);
        });
    })
    .then(() => {
      document.getElementById('targeting-status')
        .textContent = 'Targets sent to room display.';
    })
    .catch(err =>
      alert('Error sending targets: ' + err.message)
    );
}

function fisherYatesShuffle(array) {
  const arr = array.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}

function restoreSession(sessionId, targetTab) {
  // Hide tab content while loading
  const tabContent =
    document.querySelector('.tab-content');
  if (tabContent) tabContent.style.visibility = 'hidden';

  const attemptRestore = (attemptsLeft) => {
    if (!window._db || !window._ref || !window._get) {
      if (attemptsLeft <= 0) {
        if (tabContent)
          tabContent.style.visibility = 'visible';
        return;
      }
      setTimeout(() => attemptRestore(attemptsLeft - 1), 200);
      return;
    }

    const { _db: db, _ref: ref, _get: get } = window;

    get(ref(db, `skillrealms/sessions/${sessionId}/meta`))
      .then(snapshot => {
        if (!snapshot.exists()) {
          if (tabContent)
            tabContent.style.visibility = 'visible';
          return;
        }
        const meta = snapshot.val();

        window._activeSessionId     = sessionId;
        window._activeSessionStatus = meta.gameStatus;
        localStorage.setItem('activeSessionId', sessionId);

        loadSetupTab(meta);
        loadDamageTab(meta);
        loadBattleTab(meta);
        loadDisplayTab(meta);

        if (targetTab) {
          switchTab(targetTab);
        } else {
          const defaultTab = meta.gameStatus === 'Setup'
            ? 'setup' : 'damage';
          switchTab(defaultTab);
        }

        // Reveal content after session is loaded
        if (tabContent)
          tabContent.style.visibility = 'visible';
      })
      .catch(() => {
        if (attemptsLeft > 0) {
          setTimeout(
            () => attemptRestore(attemptsLeft - 1), 200
          );
        } else {
          if (tabContent)
            tabContent.style.visibility = 'visible';
        }
      });
  };

  attemptRestore(10);
}

// ============================================================
// DISPLAY TOOLS TAB
// ============================================================

// Local draft state
let _draft = {
  phase:           'Phase1',
  showKhaosHealth: false,
  showRoundDamage: false,
  showLocalTime:   true,
  timeFormat:      '24',
  showCountdown:   false,
  goalsOrder:      [
    'Have fun, and ensure others can also have fun',
    'Defeat Khaos',
    'Ensure everyone ends the game conscious'
  ]
};

// Drag and drop state
let _dragSrcIndex = null;

function loadDisplayTab(meta) {
  if (!meta || meta.gameStatus === 'Setup') {
    document.getElementById('display-no-session')
      .classList.remove('hidden');
    document.getElementById('display-form')
      .classList.add('hidden');
    return;
  }

  document.getElementById('display-no-session')
    .classList.add('hidden');
  document.getElementById('display-form')
    .classList.remove('hidden');

  const { _db: db, _ref: ref, _onValue: onValue } = window;
  const sessionId = window._activeSessionId;

  // Listen for published phase changes and update draft
  // so the preview always reflects the live phase
  onValue(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const pub = snapshot.val();
      _draft.phase = pub.phase || 'Phase1';
      renderDisplayControls();
      renderDisplayTargets(
        pub.shootTargets     || [],
        pub.lastRoundTargets || []
      );
    }
  );

  onValue(
    ref(db, `skillrealms/sessions/${sessionId}/draft`),
    (snapshot) => {
      if (snapshot.exists()) {
        const saved = snapshot.val();
        _draft.showKhaosHealth =
          saved.showKhaosHealth || false;
        _draft.showRoundDamage =
          saved.showRoundDamage || false;
        _draft.showLocalTime =
          saved.showLocalTime !== undefined
            ? saved.showLocalTime : true;
        _draft.timeFormat =
          saved.timeFormat || '24';
        _draft.showCountdown =
          saved.showCountdown || false;
        _draft.goalsOrder      = saved.goalsOrder || [
          'Have fun, and ensure others can also have fun',
          'Defeat Khaos',
          'Ensure everyone ends the game conscious'
        ];
      }
      renderDisplayControls();
    }
  );

  // Set preview URL with session ID
  // Use preview mode so draft visibility settings
  // are shown while live phase is reflected
  const previewFrame =
    document.getElementById('display-preview-frame');
  if (previewFrame && sessionId) {
    previewFrame.src =
      `display.html?mode=preview&session=${sessionId}`;
  }
}

function renderDisplayControls() {
  document.querySelectorAll('.phase-btn').forEach(btn => {
    const phase = btn.getAttribute('data-phase');
    btn.classList.toggle('active', phase === _draft.phase);
  });

  updateToggleButton(
    'toggle-khaos-health', _draft.showKhaosHealth
  );
  updateToggleButton(
    'toggle-round-damage', _draft.showRoundDamage
  );
  updateToggleButton(
    'toggle-local-time', _draft.showLocalTime
  );
  updateToggleButton(
    'toggle-countdown', _draft.showCountdown
  );

  // Time format button
  const timeFormatBtn =
    document.getElementById('toggle-time-format');
  if (timeFormatBtn) {
    timeFormatBtn.textContent =
      _draft.timeFormat === '12' ? '12-hour' : '24-hour';
  }

  renderGoalsList();
}

function updateToggleButton(id, value) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.textContent    = value ? 'On' : 'Off';
  btn.setAttribute('aria-checked', value ? 'true' : 'false');
  btn.classList.toggle('on', value);
}

function selectPhase(phase) {
  _draft.phase = phase;
  renderDisplayControls();
  saveDraft();
}

function toggleDisplayOption(field) {
  _draft[field] = !_draft[field];
  renderDisplayControls();
  saveDraft();
}

function toggleTimeFormat() {
  _draft.timeFormat =
    _draft.timeFormat === '24' ? '12' : '24';
  renderDisplayControls();
  saveDraft();
}

function startCountdown() {
  const minutes = parseInt(
    document.getElementById('input-timer-minutes').value
  ) || 0;
  const seconds = parseInt(
    document.getElementById('input-timer-seconds').value
  ) || 0;
  const totalSeconds = (minutes * 60) + seconds;

  if (totalSeconds <= 0) {
    alert('Please enter a time greater than zero.');
    return;
  }

  const { _db: db, _ref: ref, _update: update } = window;
  const sessionId = window._activeSessionId;

  update(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    {
      countdown: {
        startedAt:    Date.now(),
        durationMs:   totalSeconds * 1000,
        running:      true,
        lastUpdated:  Date.now()
      }
    }
  ).then(() => {
    const status =
      document.getElementById('countdown-status');
    if (status) status.textContent =
      `Timer started: ${minutes}m ${seconds}s.`;
    setTimeout(() => {
      if (status) status.textContent = '';
    }, 3000);
  }).catch(err =>
    alert('Error starting timer: ' + err.message)
  );
}

function pauseCountdown() {
  const { _db: db, _ref: ref,
          _get: get, _update: update } = window;
  const sessionId = window._activeSessionId;

  get(ref(db,
    `skillrealms/sessions/${sessionId}/published`))
    .then(snapshot => {
      if (!snapshot.exists()) return;
      const pub = snapshot.val();
      const countdown = pub.countdown;
      if (!countdown || !countdown.running) return;

      // Calculate remaining time
      const elapsed = Date.now() - countdown.startedAt;
      const remaining =
        Math.max(0, countdown.durationMs - elapsed);

      return update(
        ref(db,
          `skillrealms/sessions/${sessionId}/published`),
        {
          countdown: {
            startedAt:   null,
            durationMs:  remaining,
            running:     false,
            lastUpdated: Date.now()
          }
        }
      );
    })
    .then(() => {
      const status =
        document.getElementById('countdown-status');
      if (status) status.textContent = 'Timer paused.';
      setTimeout(() => {
        if (status) status.textContent = '';
      }, 3000);
    })
    .catch(err =>
      alert('Error pausing timer: ' + err.message)
    );
}

function resetCountdown() {
  const { _db: db, _ref: ref, _update: update } = window;
  const sessionId = window._activeSessionId;

  update(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    {
      countdown: {
        startedAt:   null,
        durationMs:  0,
        running:     false,
        lastUpdated: Date.now()
      }
    }
  ).then(() => {
    const status =
      document.getElementById('countdown-status');
    if (status) status.textContent = 'Timer reset.';
    setTimeout(() => {
      if (status) status.textContent = '';
    }, 3000);
  }).catch(err =>
    alert('Error resetting timer: ' + err.message)
  );
}

function sendBroadcastMessage() {
  const message =
    document.getElementById('input-broadcast-message')
      .value.trim();

  if (!message) {
    alert('Please enter a message.');
    return;
  }

  const { _db: db, _ref: ref, _update: update } = window;
  const sessionId = window._activeSessionId;

  update(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    {
      broadcastMessage: message,
      broadcastActive:  true
    }
  ).catch(err =>
    alert('Error sending message: ' + err.message)
  );
}

function dismissBroadcastMessage() {
  const { _db: db, _ref: ref, _update: update } = window;
  const sessionId = window._activeSessionId;

  update(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    {
      broadcastMessage: '',
      broadcastActive:  false
    }
  ).catch(err =>
    alert('Error dismissing message: ' + err.message)
  );
}

// ============================================================
// GOALS MANAGEMENT
// ============================================================

function renderGoalsList() {
  const container = document.getElementById('goals-list');
  if (!container) return;
  container.innerHTML = '';

  const addBtn = document.getElementById('btn-add-goal');
  if (addBtn) {
    addBtn.disabled =
      _draft.goalsOrder.length >= 5;
    addBtn.style.opacity =
      _draft.goalsOrder.length >= 5 ? '0.5' : '1';
  }

  _draft.goalsOrder.forEach((goal, index) => {
    const row = document.createElement('div');
    row.className    = 'goal-row';
    row.draggable    = true;
    row.dataset.index = index;

    row.innerHTML = `
      <span class="goal-drag-handle"
        aria-hidden="true">⠿</span>
      <input type="text"
        id="goal-input-${index}"
        value="${escapeHtml(goal)}"
        aria-label="Goal ${index + 1}"
      />
      <button class="btn-danger btn-small"
        aria-label="Delete goal ${index + 1}"
        onclick="deleteGoal(${index})">✕</button>
    `;

    // Drag and drop events
    row.addEventListener('dragstart', (e) => {
      _dragSrcIndex = index;
      e.dataTransfer.effectAllowed = 'move';
      row.style.opacity = '0.5';
    });

    row.addEventListener('dragend', () => {
      row.style.opacity = '1';
    });

    row.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });

    row.addEventListener('drop', (e) => {
      e.preventDefault();
      if (_dragSrcIndex === null ||
          _dragSrcIndex === index) return;

      const moved = _draft.goalsOrder.splice(
        _dragSrcIndex, 1
      )[0];
      _draft.goalsOrder.splice(index, 0, moved);
      _dragSrcIndex = null;
      renderGoalsList();
      saveDraft();
    });

    // Save goal text on blur
    const input =
      document.getElementById(`goal-input-${index}`);
    row.appendChild(document.createElement('span'));

    container.appendChild(row);

    document.getElementById(`goal-input-${index}`)
      .addEventListener('blur', () => {
        const val =
          document.getElementById(`goal-input-${index}`)
            .value.trim();
        if (val !== _draft.goalsOrder[index]) {
          _draft.goalsOrder[index] = val;
          saveDraft();
        }
      });
  });
}

function addGoal() {
  if (_draft.goalsOrder.length >= 5) return;
  _draft.goalsOrder.push('New goal — click to edit');
  renderGoalsList();
  saveDraft();

  // Focus the new input
  const newIndex = _draft.goalsOrder.length - 1;
  setTimeout(() => {
    const input =
      document.getElementById(`goal-input-${newIndex}`);
    if (input) {
      input.focus();
      input.select();
    }
  }, 50);
}

function deleteGoal(index) {
  if (_draft.goalsOrder.length <= 1) {
    alert('You must have at least one goal.');
    return;
  }
  if (!confirm('Delete this goal?')) return;
  _draft.goalsOrder.splice(index, 1);
  renderGoalsList();
  saveDraft();
}

function randomiseGoals() {
  _draft.goalsOrder =
    fisherYatesShuffle(_draft.goalsOrder);
  renderGoalsList();
  saveDraft();
}

function resetGoals() {
  if (!confirm(
    'Reset goals to the three defaults? ' +
    'Any custom goals will be lost.'
  )) return;

  _draft.goalsOrder = [
    'Have fun, and ensure others can also have fun.',
    'Defeat Khaos.',
    'Ensure everyone ends the game conscious.'
  ];
  renderGoalsList();
  saveDraft();
}

// ============================================================
// DRAFT AND PUBLISH
// ============================================================

function saveDraft() {
  if (!window._activeSessionId) return;

  const { _db: db, _ref: ref, _set: set } = window;
  const sessionId = window._activeSessionId;

  set(
    ref(db, `skillrealms/sessions/${sessionId}/draft`),
    _draft
  ).catch(err =>
    console.warn('Error saving draft:', err.message)
  );
}

function updatePreview() {
  const frame =
    document.getElementById('display-preview-frame');
  if (!frame) return;
  const sessionId = window._activeSessionId;
  if (!sessionId) return;

  const targetSrc =
    `display.html?mode=preview&session=${sessionId}`;

  // Only set src if it is not already correct
  // This prevents unnecessary reloads
  if (!frame.src.includes('display.html')) {
    frame.src = targetSrc;
  } else {
    // Already loaded — just reload the iframe contents
    try {
      frame.contentWindow.location.reload();
    } catch(e) {
      frame.src = targetSrc;
    }
  }
}

function publishDisplay() {
  if (!window._activeSessionId) return;

  const { _db: db, _ref: ref, _get: get, _update: update } =
    window;
  const sessionId = window._activeSessionId;

  get(ref(db, `skillrealms/sessions/${sessionId}/published`))
    .then(snapshot => {
      const existing = snapshot.exists()
        ? snapshot.val() : {};

      const newPublished = {
        phase:            _draft.phase,
        showKhaosHealth:  _draft.showKhaosHealth,
        showRoundDamage:  _draft.showRoundDamage,
        showLocalTime:    _draft.showLocalTime,
        timeFormat:       _draft.timeFormat,
        showCountdown:    _draft.showCountdown,
        goalsOrder:       _draft.goalsOrder,
        shootTargets:     existing.shootTargets     || [],
        lastRoundTargets: existing.lastRoundTargets || [],
        countdown:        existing.countdown        || {
          startedAt:  null,
          durationMs: 0,
          running:    false
        },
        broadcastMessage: existing.broadcastMessage || '',
        broadcastActive:  existing.broadcastActive  || false
      };

      return update(
        ref(db,
          `skillrealms/sessions/${sessionId}/published`),
        newPublished
      );
    })
    .then(() => {
      const status =
        document.getElementById('publish-status');
      status.textContent = 'Published successfully.';
      setTimeout(() => {
        status.textContent = '';
      }, 3000);
    })
    .catch(err =>
      alert('Error publishing: ' + err.message)
    );
}

function clearDisplayTargets() {
  if (!confirm(
    'Clear the current targets from the room display?'
  )) return;

  const { _db: db, _ref: ref, _update: update } = window;
  const sessionId = window._activeSessionId;

  update(
    ref(db,
      `skillrealms/sessions/${sessionId}/published`),
    { shootTargets: [] }
  ).catch(err =>
    alert('Error clearing targets: ' + err.message)
  );
}

function renderDisplayTargets(current, last) {
  const currentEl =
    document.getElementById('display-current-targets');
  const lastEl    =
    document.getElementById('display-last-targets');

  if (!currentEl || !lastEl) return;

  // Current targets
  if (!current || current.length === 0) {
    currentEl.innerHTML =
      '<p class="body-text muted">No targets published yet.</p>';
  } else {
    currentEl.innerHTML = current.map(teamId => {
      const team = _teams.find(t => t.teamId === teamId);
      const name = team ? team.teamName : teamId;
      return `<div class="display-target-item">
        ${escapeHtml(name)}
      </div>`;
    }).join('');
  }

  // Last round targets
  if (!last || last.length === 0) {
    lastEl.innerHTML =
      '<p class="body-text muted">—</p>';
  } else {
    lastEl.innerHTML = last.map(teamId => {
      const team = _teams.find(t => t.teamId === teamId);
      const name = team ? team.teamName : teamId;
      return `<div class="display-last-target-item">
        ${escapeHtml(name)}
      </div>`;
    }).join('');
  }
}

// ============================================================
// AUTHENTICATION
// ============================================================

function loginWithEmail() {
  const email    =
    document.getElementById('login-email').value.trim();
  const password =
    document.getElementById('login-password').value;
  const remember =
    document.getElementById('login-remember').checked;

  if (!email || !password) {
    showLoginError('Please enter your email and password.');
    return;
  }

  const auth = window._auth;
  const setPersistence = window._setPersistence;
  const browserLocalPersistence =
    window._browserLocalPersistence;
  const signInWithEmailAndPassword =
    window._signInWithEmailAndPassword;

  const persistence = remember
    ? browserLocalPersistence
    : { type: 'SESSION' };

  setPersistence(auth, persistence)
    .then(() =>
      signInWithEmailAndPassword(auth, email, password)
    )
    .catch(err => {
      showLoginError(getAuthErrorMessage(err.code));
    });
}

function loginWithGoogle() {
  const auth            = window._auth;
  const provider        = window._provider;
  const signInWithPopup = window._signInWithPopup;
  const setPersistence  = window._setPersistence;
  const browserLocalPersistence =
    window._browserLocalPersistence;
  const remember =
    document.getElementById('login-remember').checked;

  const persistence = remember
    ? browserLocalPersistence
    : { type: 'SESSION' };

  // Always prompt account selection
  provider.setCustomParameters({
    prompt: 'select_account'
  });

  setPersistence(auth, persistence)
    .then(() => signInWithPopup(auth, provider))
    .then(result => {
      // Check if this Google account exists in our
      // users node — if not, create it as player
      const user = result.user;
      const { _db: db, _ref: ref,
              _get: get, _set: set } = window;

      get(ref(db, `skillrealms/users/${user.uid}`))
        .then(snapshot => {
          if (!snapshot.exists()) {
            set(ref(db, `skillrealms/users/${user.uid}`), {
              role:  'player',
              email: user.email
            });
          }
        });
    })
    .catch(err => {
      showLoginError(getAuthErrorMessage(err.code));
    });
}
function openDisplayWindow() {
  const sessionId = window._activeSessionId;
  const url = sessionId
    ? `display.html?session=${sessionId}`
    : 'display.html';

  const existing = window._displayWindow;
  if (existing && !existing.closed) {
    existing.focus();
  } else {
    window._displayWindow = window.open(url, 'skillrealms-display');
  }
}

function signOutUser() {
  const auth    = window._auth;
  const signOut = window._signOut;

  if (!auth || !signOut) {
    alert('Sign out is not available. Please refresh the page.');
    return;
  }

  signOut(auth).then(() => {
    localStorage.removeItem('activeSessionId');
    localStorage.removeItem('activeTab');
    window._activeSessionId     = null;
    window._activeSessionStatus = null;
    window._currentUser         = null;
    window._currentRole         = null;

    // Hide holding screen if visible
    const holdingScreen =
      document.getElementById('holding-screen');
    if (holdingScreen)
      holdingScreen.classList.add('hidden');

    // Show login screen
    const loginScreen =
      document.getElementById('login-screen');
    if (loginScreen) {
      loginScreen.classList.remove('hidden');
      loginScreen.style.display = 'flex';
    }
  }).catch(err =>
    alert('Error signing out: ' + err.message)
  );
}

function showLoginError(message) {
  const el = document.getElementById('login-error');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
}

function getAuthErrorMessage(code) {
  switch (code) {
    case 'auth/invalid-email':
      return 'Invalid email address.';
    case 'auth/user-not-found':
      return 'No account found with this email.';
    case 'auth/wrong-password':
      return 'Incorrect password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed.';
    default:
      return 'Sign-in failed. Please try again.';
  }
}

function applyRoleRestrictions(role) {
  const isCGM       = role === 'cgm';
  const isGM        = role === 'gm';
  const isAssistant = role === 'assistant';
  const isPlayer    = role === 'player';
  const hasFullAccess = isCGM || isGM;

  // Show signed-in email and role in header
  const emailLabel =
    document.getElementById('signed-in-email');
  if (emailLabel && window._currentUser) {
    emailLabel.textContent =
      window._currentUser.email || '';
  }

  const roleLabel =
    document.getElementById('signed-in-role');
  if (roleLabel) {
    if (isCGM)            roleLabel.textContent = 'Chief GM';
    else if (isGM)        roleLabel.textContent = 'GM';
    else if (isAssistant) roleLabel.textContent = 'Assistant';
    else                  roleLabel.textContent = 'Player';
  }

  // Show or hide Manage Users button
  const manageUsersBtn =
    document.getElementById('btn-manage-users');
  if (manageUsersBtn)
    manageUsersBtn.style.display =
      hasFullAccess ? 'inline-block' : 'none';

  // Show or hide New Session and Download All buttons
  const newSessionBtn =
    document.getElementById('btn-new-session');
  if (newSessionBtn)
    newSessionBtn.style.display =
      hasFullAccess ? 'inline-block' : 'none';

  const downloadAllBtn =
    document.getElementById('btn-download-all-csv');
  if (downloadAllBtn)
    downloadAllBtn.style.display =
      hasFullAccess ? 'inline-block' : 'none';

  // Player — show holding screen, hide everything else
  if (isPlayer) {
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.add('hidden');
    const loginEl = document.getElementById('login-screen');
    if (loginEl) loginEl.classList.add('hidden');

    let holdingScreen =
      document.getElementById('holding-screen');
    if (!holdingScreen) {
      holdingScreen = document.createElement('div');
      holdingScreen.id = 'holding-screen';
      holdingScreen.className = 'holding-screen';
      holdingScreen.innerHTML = `
        <div class="holding-box">
          <img src="logo-dark.png"
            alt="SkillRealms"
            class="login-logo" />
          <h2>Access Pending</h2>
          <p class="body-text mt-1">
            Your account has been created successfully.
            Contact your GM to be given access.
          </p>
          <button class="btn-header-filled mt-2"
            id="btn-holding-sign-out">
            Sign Out
          </button>
        </div>
      `;
      document.body.appendChild(holdingScreen);
      document.getElementById('btn-holding-sign-out')
        .addEventListener('click', signOutUser);
    }
    holdingScreen.classList.remove('hidden');
    return;
  }

  // Hide tabs that assistants cannot access
  if (isAssistant) {
    const restrictedTabs =
      ['setup', 'battle', 'display'];
    restrictedTabs.forEach(tabName => {
      const btn = document.querySelector(
        `.tab-btn[data-tab="${tabName}"]`
      );
      if (btn) btn.style.display = 'none';
    });
    switchTab('damage');
  }
}

// ============================================================
// USER MANAGEMENT
// ============================================================

function openUserMgmtModal() {
  window._userMgmtTrigger = document.activeElement;
  const { _db: db, _ref: ref, _get: get } = window;

  get(ref(db, 'skillrealms/users'))
    .then(snapshot => {
      const content =
        document.getElementById('user-mgmt-content');
      if (!snapshot.exists()) {
        content.innerHTML =
          '<p class="body-text muted">No users found.</p>';
        document.getElementById('user-mgmt-modal')
          .classList.remove('hidden');
        return;
      }

      const users = [];
      snapshot.forEach(child => {
        users.push({
          uid:   child.key,
          ...child.val()
        });
      });

      const currentRole = window._currentRole;
      const isCGM = currentRole === 'cgm';

      content.innerHTML = `
        <table class="summary-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => {
              const isMe =
                u.uid === window._currentUser.uid;
              const uRole = u.role || 'player';

              // Build role label
              const roleLabels = {
                cgm:       'Chief GM',
                gm:        'GM',
                assistant: 'Assistant',
                player:    'Player'
              };
              const roleDisplay =
                roleLabels[uRole] || uRole;

              // Build action buttons
              let actions = '';

              if (isMe) {
                actions =
                  '<span class="body-text muted">You</span>';
              } else if (uRole === 'cgm') {
                // Nobody can modify the CGM
                actions =
                  '<span class="body-text muted">—</span>';
              } else if (isCGM) {
                // CGM can do anything to anyone
                if (uRole === 'gm') {
                  actions += `
                    <button class="btn-secondary btn-small"
                      onclick="setUserRole(
                        '${u.uid}', 'assistant')">
                      Demote to Assistant
                    </button>`;
                } else if (uRole === 'assistant') {
                  actions += `
                    <button class="btn-primary btn-small"
                      onclick="setUserRole(
                        '${u.uid}', 'gm')">
                      Promote to GM
                    </button>
                    <button class="btn-secondary btn-small"
                      onclick="setUserRole(
                        '${u.uid}', 'player')">
                      Demote to Player
                    </button>`;
                } else if (uRole === 'player') {
                  actions += `
                    <button class="btn-primary btn-small"
                      onclick="setUserRole(
                        '${u.uid}', 'assistant')">
                      Promote to Assistant
                    </button>`;
                }
                actions += `
                  <button class="btn-danger btn-small"
                    onclick="deleteUser('${u.uid}')">
                    Delete
                  </button>`;
              } else {
                // GM can only manage assistants and players
                if (uRole === 'assistant') {
                  actions += `
                    <button class="btn-secondary btn-small"
                      onclick="setUserRole(
                        '${u.uid}', 'player')">
                      Demote to Player
                    </button>`;
                } else if (uRole === 'player') {
                  actions += `
                    <button class="btn-primary btn-small"
                      onclick="setUserRole(
                        '${u.uid}', 'assistant')">
                      Promote to Assistant
                    </button>`;
                } else if (uRole === 'gm') {
                  actions =
                    '<span class="body-text muted">—</span>';
                }
                if (uRole !== 'gm') {
                  actions += `
                    <button class="btn-danger btn-small"
                      onclick="deleteUser('${u.uid}')">
                      Delete
                    </button>`;
                }
              }

              return `
                <tr>
                  <td>${escapeHtml(u.email || '—')}</td>
                  <td>
                    <span class="label">
                      ${roleDisplay}
                    </span>
                  </td>
                  <td>${actions}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;

      const modal =
        document.getElementById('user-mgmt-modal');
      modal.classList.remove('hidden');

      // Move focus to Close button
      setTimeout(() => {
        const closeBtn =
          document.getElementById(
            'btn-close-user-mgmt-modal');
        if (closeBtn) closeBtn.focus();
      }, 50);
    })
    .catch(err =>
      alert('Error loading users: ' + err.message)
    );
}

function closeUserMgmtModal() {
  document.getElementById('user-mgmt-modal')
    .classList.add('hidden');
  if (window._userMgmtTrigger) {
    window._userMgmtTrigger.focus();
    window._userMgmtTrigger = null;
  }
}

function setUserRole(uid, role) {
  const { _db: db, _ref: ref, _update: update } = window;

  update(ref(db, `skillrealms/users/${uid}`), { role })
    .then(() => openUserMgmtModal())
    .catch(err =>
      alert('Error updating role: ' + err.message)
    );
}

function deleteUser(uid) {
  if (!confirm(
    'Delete this user? They will no longer be able ' +
    'to sign in.'
  )) return;

  const { _db: db, _ref: ref, _remove: remove } = window;

  remove(ref(db, `skillrealms/users/${uid}`))
    .then(() => openUserMgmtModal())
    .catch(err =>
      alert('Error deleting user: ' + err.message)
    );
}

// ============================================================
// UTILITIES
// ============================================================

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
