(function () {
  const S = window.AppStore;
  const E = window.EconomyEngine;
  const { renderTeacherView, esc } = window.TeacherUI;
  const { renderStudentView } = window.StudentUI;

  const SESSION_KEY = 'classroom_economy_session_v1';

  let state = S.loadState();
  let session = loadSession();
  let loginTab = 'STUDENT'; // STUDENT | TEACHER
  let mobileMenuOpen = false;

  const TEACHER_TABS = [
    { id: 'dashboard', label: '대시보드', icon: '📊' },
    { id: 'students', label: '학생 관리', icon: '👩‍🎓' },
    { id: 'jobs', label: '직업 · 급여', icon: '💼' },
    { id: 'bank_tax', label: '은행 · 국고', icon: '🏦' },
    { id: 'store', label: '상점 · 쿠폰', icon: '🛒' },
    { id: 'stocks_news', label: '투자 · 신문', icon: '📈' },
    { id: 'settings', label: '학급 설정', icon: '⚙️' },
  ];

  const STUDENT_TABS = [
    { id: 'home', label: '내 지갑', icon: '💳' },
    { id: 'passbook', label: '통장 내역', icon: '📒' },
    { id: 'bank', label: '은행 · 송금', icon: '🏦' },
    { id: 'store', label: '상점 · 쿠폰함', icon: '🛍️' },
    { id: 'stocks', label: '모의 투자', icon: '📈' },
    { id: 'treasury_news', label: '국고 · 신문', icon: '📰' },
  ];

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(next) {
    session = next;
    if (next) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }

  function toast(message, type = 'info') {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function openModal(title, bodyHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-card" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3 class="modal-title">${esc(title)}</h3>
            <button class="btn btn-sm btn-ghost" id="modal-close-btn">✕</button>
          </div>
          <div>${bodyHtml}</div>
        </div>
      </div>
    `;
    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('modal-backdrop').onclick = (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    };
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
  }

  function render() {
    const appEl = document.getElementById('app');
    if (!session) {
      appEl.innerHTML = renderLogin();
      bindLoginEvents();
      return;
    }

    const cls = E.getActiveClass(state);
    const isTeacher = session.role === 'TEACHER';
    const tabs = isTeacher ? TEACHER_TABS : STUDENT_TABS;
    const currentTab = session.tab || (isTeacher ? 'dashboard' : 'home');
    const activeTabObj = tabs.find((t) => t.id === currentTab) || tabs[0];

    const student = !isTeacher ? E.getStudentById(state, session.studentId) : null;
    if (!isTeacher && !student) {
      saveSession(null);
      render();
      return;
    }

    const viewHtml = isTeacher
      ? renderTeacherView({ state, tab: currentTab, app: { toast, openModal, closeModal, render } })
      : renderStudentView({ state, tab: currentTab, studentId: session.studentId });

    appEl.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar ${mobileMenuOpen ? 'open' : ''}">
          <div class="brand">
            <div class="brand-icon">₩</div>
            <div>
              <div class="brand-title">${esc(cls.name)}</div>
              <div class="brand-sub">${isTeacher ? '교사 관리 모드' : `${student.number}번 ${esc(student.name)}`}</div>
            </div>
          </div>

          <nav class="nav-list">
            ${tabs.map((t) => `
              <button class="nav-item ${t.id === currentTab ? 'active' : ''}" data-nav-tab="${t.id}">
                <span class="nav-left"><span>${t.icon}</span><span>${t.label}</span></span>
              </button>
            `).join('')}
          </nav>

          <div class="sidebar-footer">
            <div class="text-muted" style="font-size:12px; padding:0 6px;">
              화폐: <strong>${esc(cls.currencyName)}</strong> · 코드: <strong>${esc(cls.code)}</strong>
            </div>
            <button class="btn btn-outline btn-sm" id="logout-btn">로그아웃 / 역할 전환</button>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div style="display:flex; align-items:center; gap:10px;">
              <button class="btn btn-outline btn-sm mobile-menu-btn" id="mobile-menu-toggle">☰</button>
              <h1 class="topbar-title">${activeTabObj.icon} ${activeTabObj.label}</h1>
            </div>
            <div class="topbar-meta">
              ${isTeacher
                ? `<span class="badge badge-teal">국고 ${S.formatMoney(cls.treasuryBalance, cls.currencyName)}</span>`
                : `<span class="badge badge-teal">보유 현금 ${S.formatMoney(student.balance, cls.currencyName)}</span>`}
            </div>
          </header>
          <main class="content">${viewHtml}</main>
        </div>
      </div>
    `;

    bindAppEvents();
  }

  function renderLogin() {
    const cls = E.getActiveClass(state);
    const demoStudents = E.getClassStudents(state, cls.id).slice(0, 4);

    return `
      <div class="login-page">
        <div class="login-box">
          <div class="login-hero">
            <div>
              <span class="badge" style="background:rgba(255,255,255,0.2); color:#fff; margin-bottom:14px;">금융경제교실 플랫폼</span>
              <h1>우리반 금융경제교실</h1>
              <p>직업, 급여, 세금, 저축, 투자, 상점까지.<br />교사와 학생이 함께 운영하는 학급 경제 시스템입니다.</p>
            </div>
            <div style="font-size:13px; opacity:0.9;">
              <div><strong>체험용 데모 학급</strong></div>
              <div>학급코드: <code>${esc(cls.code)}</code> · 교사 PIN: <code>${esc(cls.teacherPin)}</code> · 학생 PIN: <code>0000</code></div>
            </div>
          </div>

          <div class="login-form-area">
            <div class="tab-switch">
              <button class="tab-btn ${loginTab === 'STUDENT' ? 'active' : ''}" data-login-tab="STUDENT">학생 로그인</button>
              <button class="tab-btn ${loginTab === 'TEACHER' ? 'active' : ''}" data-login-tab="TEACHER">교사 로그인</button>
            </div>

            ${loginTab === 'STUDENT' ? `
              <form id="student-login-form" class="form-grid">
                <div class="field full">
                  <label>학급 참여 코드</label>
                  <input class="input" type="text" name="code" value="${esc(cls.code)}" required />
                </div>
                <div class="field">
                  <label>학생 이름</label>
                  <input class="input" type="text" name="name" placeholder="예: 김민준" required />
                </div>
                <div class="field">
                  <label>PIN (4자리)</label>
                  <input class="input" type="password" name="pin" maxlength="4" placeholder="0000" required />
                </div>
                <div class="field full">
                  <button class="btn btn-primary" type="submit" style="width:100%;">학생으로 입장하기</button>
                </div>
              </form>
              <div>
                <div class="text-muted" style="font-size:12px; margin-bottom:6px;">빠른 데모 체험 (원클릭 로그인)</div>
                <div class="quick-demo-list">
                  ${demoStudents.map((s) => `
                    <button class="btn btn-sm btn-outline" data-demo-student="${esc(s.id)}">${s.number}. ${esc(s.name)}</button>
                  `).join('')}
                </div>
              </div>
            ` : `
              <form id="teacher-login-form" class="form-grid">
                <div class="field full">
                  <label>학급 선택</label>
                  <select class="select" name="classId">
                    ${state.classes.map((c) => `<option value="${esc(c.id)}" ${c.id === cls.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.code)})</option>`).join('')}
                  </select>
                </div>
                <div class="field full">
                  <label>교사 PIN (4자리)</label>
                  <input class="input" type="password" name="pin" maxlength="4" placeholder="기본값: 1234" required />
                </div>
                <div class="field full">
                  <button class="btn btn-primary" type="submit" style="width:100%;">교사로 입장하기</button>
                </div>
              </form>
              <div>
                <button class="btn btn-sm btn-outline" id="demo-teacher-btn">데모 교사로 바로 입장 (PIN: 1234)</button>
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  }

  function bindLoginEvents() {
    document.querySelectorAll('[data-login-tab]').forEach((btn) => {
      btn.onclick = () => {
        loginTab = btn.dataset.loginTab;
        render();
      };
    });

    const stuForm = document.getElementById('student-login-form');
    if (stuForm) {
      stuForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(stuForm);
        const code = String(fd.get('code') || '').trim().toUpperCase();
        const name = String(fd.get('name') || '').trim();
        const pin = String(fd.get('pin') || '').trim();
        const cls = state.classes.find((c) => c.code === code);
        if (!cls) return toast('학급 코드를 찾을 수 없습니다.', 'error');
        const student = state.students.find((s) => s.classId === cls.id && s.active && s.name === name && s.pin === pin);
        if (!student) return toast('이름 또는 PIN이 올바르지 않습니다.', 'error');
        state.activeClassId = cls.id;
        S.saveState(state);
        saveSession({ role: 'STUDENT', studentId: student.id, tab: 'home' });
        render();
      };
    }

    document.querySelectorAll('[data-demo-student]').forEach((btn) => {
      btn.onclick = () => {
        saveSession({ role: 'STUDENT', studentId: btn.dataset.demoStudent, tab: 'home' });
        render();
      };
    });

    const teaForm = document.getElementById('teacher-login-form');
    if (teaForm) {
      teaForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(teaForm);
        const classId = String(fd.get('classId'));
        const pin = String(fd.get('pin') || '').trim();
        const cls = state.classes.find((c) => c.id === classId);
        if (!cls || cls.teacherPin !== pin) return toast('교사 PIN이 올바르지 않습니다.', 'error');
        state.activeClassId = cls.id;
        S.saveState(state);
        saveSession({ role: 'TEACHER', tab: 'dashboard' });
        render();
      };
    }

    const demoTeaBtn = document.getElementById('demo-teacher-btn');
    if (demoTeaBtn) {
      demoTeaBtn.onclick = () => {
        saveSession({ role: 'TEACHER', tab: 'dashboard' });
        render();
      };
    }
  }

  function bindAppEvents() {
    document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
      btn.onclick = () => {
        saveSession({ ...session, tab: btn.dataset.navTab });
        mobileMenuOpen = false;
        render();
      };
    });

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.onclick = () => {
        saveSession(null);
        render();
      };
    }

    const menuToggle = document.getElementById('mobile-menu-toggle');
    if (menuToggle) {
      menuToggle.onclick = () => {
        mobileMenuOpen = !mobileMenuOpen;
        document.querySelector('.sidebar').classList.toggle('open', mobileMenuOpen);
      };
    }

    // Teacher quick grant form
    const qgForm = document.getElementById('quick-grant-form');
    if (qgForm) {
      document.querySelectorAll('[data-preset-mode]').forEach((btn) => {
        btn.onclick = () => {
          document.getElementById('qg-mode').value = btn.dataset.presetMode;
          document.getElementById('qg-amount').value = btn.dataset.presetAmt;
          document.getElementById('qg-memo').value = btn.dataset.presetMemo;
        };
      });

      qgForm.onsubmit = (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(qgForm);
          const studentIds = fd.getAll('studentIds');
          const count = E.grantOrFineStudents(state, {
            studentIds,
            mode: fd.get('mode'),
            amount: fd.get('amount'),
            memo: fd.get('memo'),
          });
          toast(`${count}명의 학생에게 반영되었습니다.`, 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    // Treasury spend
    const tSpendForm = document.getElementById('treasury-spend-form');
    if (tSpendForm) {
      tSpendForm.onsubmit = (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(tSpendForm);
          E.spendTreasury(state, { amount: fd.get('amount'), memo: fd.get('memo') });
          toast('국고 지출이 기록되었습니다.', 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    // Add news
    const newsForm = document.getElementById('add-news-form');
    if (newsForm) {
      newsForm.onsubmit = (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(newsForm);
          E.addNews(state, {
            category: fd.get('category'),
            title: fd.get('title'),
            content: fd.get('content'),
          });
          toast('학급 경제 신문이 발행되었습니다.', 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    // Settings form
    const settingsForm = document.getElementById('class-settings-form');
    if (settingsForm) {
      settingsForm.onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(settingsForm);
        E.updateClassSettings(state, {
          name: fd.get('name'),
          currencyName: fd.get('currencyName'),
          incomeTaxRate: fd.get('incomeTaxRate'),
          salesTaxRate: fd.get('salesTaxRate'),
          allowTransfers: fd.get('allowTransfers') === 'true',
          dailyTransferLimit: fd.get('dailyTransferLimit'),
          teacherPin: fd.get('teacherPin'),
        });
        toast('학급 설정이 저장되었습니다.', 'success');
        render();
      };
    }

    // Import JSON
    const importInput = document.getElementById('import-json-input');
    if (importInput) {
      importInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            if (!parsed || !Array.isArray(parsed.classes)) throw new Error('올바른 백업 파일이 아닙니다.');
            state = parsed;
            S.saveState(state);
            toast('백업 데이터를 불러왔습니다.', 'success');
            render();
          } catch (err) {
            toast(err.message, 'error');
          }
        };
        reader.readAsText(file);
      };
    }

    // Student forms
    const jobApplyForm = document.getElementById('job-apply-form');
    if (jobApplyForm) {
      jobApplyForm.onsubmit = (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(jobApplyForm);
          E.applyForJob(state, session.studentId, fd.get('jobId'), fd.get('reason'));
          toast('직업 신청이 선생님께 전달되었습니다.', 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    document.querySelectorAll('.savings-subscribe-form').forEach((form) => {
      form.onsubmit = (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(form);
          E.subscribeSavings(state, {
            studentId: session.studentId,
            productId: form.dataset.productId,
            amount: fd.get('amount'),
          });
          toast('예·적금 가입이 완료되었습니다!', 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    });

    const transferForm = document.getElementById('student-transfer-form');
    if (transferForm) {
      transferForm.onsubmit = (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(transferForm);
          E.transferBetweenStudents(state, {
            fromStudentId: session.studentId,
            toStudentId: fd.get('toStudentId'),
            amount: fd.get('amount'),
            memo: fd.get('memo'),
          });
          toast('송금이 완료되었습니다.', 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    // Assign job select
    document.querySelectorAll('[data-action="assign-job"]').forEach((sel) => {
      sel.onchange = () => {
        try {
          E.assignJob(state, sel.dataset.studentId, sel.value);
          toast('직업이 배정되었습니다.', 'success');
          render();
        } catch (err) {
          toast(err.message, 'error');
          render();
        }
      };
    });

    // Click actions
    document.querySelectorAll('[data-action]').forEach((el) => {
      if (el.tagName === 'SELECT') return;
      el.onclick = () => handleAction(el);
    });
  }

  function handleAction(el) {
    const action = el.dataset.action;
    const id = el.dataset.id;
    const cls = E.getActiveClass(state);

    try {
      switch (action) {
        case 'select-all-students': {
          const boxes = Array.from(document.querySelectorAll('#quick-grant-form input[type="checkbox"]'));
          const allChecked = boxes.length > 0 && boxes.every((b) => b.checked);
          boxes.forEach((b) => { b.checked = !allChecked; });
          break;
        }
        case 'open-add-student': {
          const nextNum = E.getClassStudents(state, cls.id).reduce((m, s) => Math.max(m, s.number), 0) + 1;
          openModal('학생 추가', `
            <form id="modal-add-student" class="form-grid">
              <div class="field"><label>번호</label><input class="input" type="number" name="number" value="${nextNum}" min="1" required /></div>
              <div class="field"><label>이름</label><input class="input" type="text" name="name" required /></div>
              <div class="field full"><label>초기 PIN (4자리)</label><input class="input" type="text" name="pin" value="0000" maxlength="4" required /></div>
              <div class="modal-actions field full">
                <button type="submit" class="btn btn-primary">등록</button>
              </div>
            </form>
          `);
          document.getElementById('modal-add-student').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.addStudent(state, { number: fd.get('number'), name: fd.get('name'), pin: fd.get('pin') });
              closeModal();
              toast('학생이 등록되었습니다.', 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
        case 'open-bulk-import': {
          openModal('학생 일괄 등록', `
            <form id="modal-bulk-import" class="form-grid">
              <div class="field full">
                <label>형식: 번호,이름,PIN(선택) — 한 줄에 1명</label>
                <textarea class="textarea" name="raw" rows="6" placeholder="7,홍길동,0000&#10;8,김영희,1234"></textarea>
              </div>
              <div class="modal-actions field full">
                <button type="submit" class="btn btn-primary">일괄 등록</button>
              </div>
            </form>
          `);
          document.getElementById('modal-bulk-import').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const count = E.bulkImportStudents(state, String(fd.get('raw') || ''));
            closeModal();
            toast(`${count}명의 학생이 추가되었습니다.`, 'success');
            render();
          };
          break;
        }
        case 'view-passbook': {
          const st = E.getStudentById(state, id);
          const txs = state.ledger.filter((t) => t.studentId === id);
          openModal(`${st.number}. ${st.name} 통장 내역`, `
            <div class="table-wrap">
              <table>
                <thead><tr><th>일시</th><th>사유</th><th class="text-right">금액</th><th class="text-right">잔액</th></tr></thead>
                <tbody>
                  ${txs.length === 0 ? '<tr><td colspan="4" class="empty-state">내역 없음</td></tr>' : txs.map((t) => `
                    <tr>
                      <td>${S.formatDate(t.createdAt)}</td>
                      <td>${esc(t.memo)}</td>
                      <td class="text-right ${t.amount >= 0 ? 'text-teal' : 'text-danger'}">${t.amount >= 0 ? '+' : ''}${t.amount.toLocaleString()}</td>
                      <td class="text-right">${t.balanceAfter.toLocaleString()}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `);
          break;
        }
        case 'reset-pin': {
          const st = E.getStudentById(state, id);
          openModal(`${st.name} PIN 변경`, `
            <form id="modal-reset-pin" class="form-grid">
              <div class="field full"><label>새 PIN (4자리 숫자)</label><input class="input" type="text" name="pin" value="0000" maxlength="4" required /></div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">변경</button></div>
            </form>
          `);
          document.getElementById('modal-reset-pin').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.resetStudentPin(state, id, String(fd.get('pin')));
              closeModal();
              toast('PIN이 변경되었습니다.', 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
        case 'remove-student': {
          if (confirm('이 학생을 학급 명단에서 제외할까요?')) {
            E.removeStudent(state, id);
            toast('학생이 제외되었습니다.');
            render();
          }
          break;
        }
        case 'open-add-job': {
          openModal('새 직업 등록', `
            <form id="modal-add-job" class="form-grid">
              <div class="field"><label>직업명</label><input class="input" type="text" name="title" required /></div>
              <div class="field"><label>급여 주기</label><select class="select" name="payCycle"><option value="주급">주급</option><option value="월급">월급</option></select></div>
              <div class="field"><label>급여 (${esc(cls.currencyName)})</label><input class="input" type="number" name="salary" value="500" min="0" required /></div>
              <div class="field"><label>정원</label><input class="input" type="number" name="capacity" value="2" min="1" required /></div>
              <div class="field full"><label>역할 설명</label><input class="input" type="text" name="description" /></div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">등록</button></div>
            </form>
          `);
          document.getElementById('modal-add-job').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.saveJob(state, {
                title: fd.get('title'),
                payCycle: fd.get('payCycle'),
                salary: fd.get('salary'),
                capacity: fd.get('capacity'),
                description: fd.get('description'),
              });
              closeModal();
              toast('직업이 등록되었습니다.', 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
        case 'run-payroll': {
          const res = E.runBatchPayroll(state);
          toast(`${res.paidCount}명 급여 지급 완료 (소득세 ${res.totalTax} ${cls.currencyName} 징수)`, 'success');
          render();
          break;
        }
        case 'approve-job-app': {
          E.resolveJobApplication(state, id, true);
          toast('직업 신청을 승인했습니다.', 'success');
          render();
          break;
        }
        case 'reject-job-app': {
          E.resolveJobApplication(state, id, false);
          toast('직업 신청을 거절했습니다.');
          render();
          break;
        }
        case 'open-add-savings': {
          openModal('새 예·적금 상품', `
            <form id="modal-add-sav" class="form-grid">
              <div class="field full"><label>상품명</label><input class="input" type="text" name="name" placeholder="예: 알뜰 3주 적금" required /></div>
              <div class="field"><label>만기 이율 (%)</label><input class="input" type="number" name="interestRate" value="15" min="0" required /></div>
              <div class="field"><label>기간 (일)</label><input class="input" type="number" name="termDays" value="21" min="1" required /></div>
              <div class="field"><label>최소 금액</label><input class="input" type="number" name="minAmount" value="300" min="1" required /></div>
              <div class="field"><label>최대 금액</label><input class="input" type="number" name="maxAmount" value="3000" min="100" required /></div>
              <div class="field full"><label>중도해지 이율 (%)</label><input class="input" type="number" name="earlyRate" value="2" min="0" required /></div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">상품 등록</button></div>
            </form>
          `);
          document.getElementById('modal-add-sav').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.createSavingsProduct(state, Object.fromEntries(fd));
              closeModal();
              toast('예·적금 상품이 등록되었습니다.', 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
        case 'open-add-store-item': {
          openModal('상점 상품 등록', `
            <form id="modal-add-item" class="form-grid">
              <div class="field full"><label>상품명</label><input class="input" type="text" name="name" required /></div>
              <div class="field"><label>가격</label><input class="input" type="number" name="price" value="500" min="1" required /></div>
              <div class="field"><label>재고 수량</label><input class="input" type="number" name="stock" value="10" min="0" required /></div>
              <div class="field full"><label>1인당 보유 한도</label><input class="input" type="number" name="limitPerStudent" value="2" min="1" required /></div>
              <div class="field full"><label>설명</label><input class="input" type="text" name="description" /></div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">등록</button></div>
            </form>
          `);
          document.getElementById('modal-add-item').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.saveStoreItem(state, Object.fromEntries(fd));
              closeModal();
              toast('상점 상품이 등록되었습니다.', 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
        case 'approve-coupon': {
          E.approveCouponUse(state, id);
          toast('쿠폰 사용이 완료 처리되었습니다.', 'success');
          render();
          break;
        }
        case 'open-add-stock': {
          openModal('새 주식 종목 추가', `
            <form id="modal-add-stock" class="form-grid">
              <div class="field"><label>티커(영문)</label><input class="input" type="text" name="ticker" placeholder="TECH" required /></div>
              <div class="field"><label>시작 주가</label><input class="input" type="number" name="price" value="100" min="1" required /></div>
              <div class="field full"><label>종목명</label><input class="input" type="text" name="name" required /></div>
              <div class="field full"><label>설명</label><input class="input" type="text" name="description" /></div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">추가</button></div>
            </form>
          `);
          document.getElementById('modal-add-stock').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.createOrUpdateStock(state, Object.fromEntries(fd));
              closeModal();
              toast('종목이 추가되었습니다.', 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
        case 'update-stock-price': {
          const stk = state.stocks.find((s) => s.id === id);
          openModal(`${stk.name} 주가 변경`, `
            <form id="modal-upd-stock" class="form-grid">
              <div class="field full"><label>새 주가 (현재 ${stk.price})</label><input class="input" type="number" name="price" value="${stk.price}" min="1" required /></div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">반영</button></div>
            </form>
          `);
          document.getElementById('modal-upd-stock').onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            E.createOrUpdateStock(state, { id, price: fd.get('price') });
            closeModal();
            toast('주가가 업데이트되었습니다.', 'success');
            render();
          };
          break;
        }
        case 'export-json': {
          const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `classroom-economy-${cls.code}.json`;
          a.click();
          URL.revokeObjectURL(url);
          toast('백업 파일이 다운로드되었습니다.', 'success');
          break;
        }
        case 'reset-demo': {
          if (confirm('모든 변경사항이 데모 데이터로 초기화됩니다. 계속할까요?')) {
            state = S.resetToDemo();
            toast('데모 데이터로 초기화되었습니다.');
            render();
          }
          break;
        }
        // Student actions
        case 'claim-savings': {
          const res = E.claimOrCancelSavings(state, id);
          toast(`${res.isMatured ? '만기' : '중도'} 해지 완료! ${res.payout.toLocaleString()} ${cls.currencyName} 입금`, 'success');
          render();
          break;
        }
        case 'buy-item': {
          const res = E.purchaseStoreItem(state, { studentId: session.studentId, itemId: id });
          toast(`구매 완료! (${res.totalCost.toLocaleString()} ${cls.currencyName} 차감)`, 'success');
          render();
          break;
        }
        case 'request-coupon': {
          E.requestCouponUse(state, id);
          toast('선생님께 쿠폰 사용을 요청했습니다.', 'success');
          render();
          break;
        }
        case 'trade-stock': {
          const side = el.dataset.side;
          const stk = state.stocks.find((s) => s.id === id);
          openModal(`${stk.name} ${side === 'BUY' ? '매수' : '매도'}`, `
            <form id="modal-trade-stock" class="form-grid">
              <div class="field full">
                <label>수량 (현재가 ${stk.price.toLocaleString()} ${esc(cls.currencyName)} / 1주)</label>
                <input class="input" type="number" name="shares" value="1" min="1" required />
              </div>
              <div class="modal-actions field full"><button type="submit" class="btn btn-primary">${side === 'BUY' ? '매수하기' : '매도하기'}</button></div>
            </form>
          `);
          document.getElementById('modal-trade-stock').onsubmit = (e) => {
            e.preventDefault();
            try {
              const fd = new FormData(e.target);
              E.tradeStock(state, {
                studentId: session.studentId,
                stockId: id,
                side,
                shares: fd.get('shares'),
              });
              closeModal();
              toast(`${side === 'BUY' ? '매수' : '매도'}가 체결되었습니다!`, 'success');
              render();
            } catch (err) { toast(err.message, 'error'); }
          };
          break;
        }
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', render);
})();
