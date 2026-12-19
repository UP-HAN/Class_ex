(function () {
  const { formatMoney, formatDate, formatShortDate, resetToDemo } = window.AppStore;
  const E = window.EconomyEngine;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderTeacherView(ctx) {
    const { state, tab, app } = ctx;
    const cls = E.getActiveClass(state);
    const students = E.getClassStudents(state, cls.id);

    switch (tab) {
      case 'students':
        return renderStudentsTab(state, cls, students, app);
      case 'jobs':
        return renderJobsTab(state, cls, students, app);
      case 'bank_tax':
        return renderBankTaxTab(state, cls, app);
      case 'store':
        return renderStoreTab(state, cls, students, app);
      case 'stocks_news':
        return renderStocksNewsTab(state, cls, app);
      case 'settings':
        return renderSettingsTab(state, cls, app);
      case 'dashboard':
      default:
        return renderDashboardTab(state, cls, students, app);
    }
  }

  function renderDashboardTab(state, cls, students) {
    const totalCash = students.reduce((s, st) => s + st.balance, 0);
    const pendingCoupons = state.coupons.filter((c) => c.classId === cls.id && c.status === 'REQUESTED');
    const pendingApps = state.jobApplications.filter((a) => a.classId === cls.id && a.status === 'PENDING');
    const maxBal = Math.max(1, ...students.map((s) => s.balance));

    return `
      <div class="grid-4">
        <div class="card stat-card">
          <span class="stat-label">총 유통 현금 (학생 합계)</span>
          <span class="stat-value">${formatMoney(totalCash, cls.currencyName)}</span>
          <span class="stat-sub">학생 ${students.length}명 기준</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">학급 국고 잔액</span>
          <span class="stat-value text-teal">${formatMoney(cls.treasuryBalance, cls.currencyName)}</span>
          <span class="stat-sub">소득세 ${cls.incomeTaxRate}% · 소비세 ${cls.salesTaxRate}%</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">쿠폰 사용 대기</span>
          <span class="stat-value">${pendingCoupons.length}건</span>
          <span class="stat-sub">상점·쿠폰 탭에서 승인</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">직업 신청 대기</span>
          <span class="stat-value">${pendingApps.length}건</span>
          <span class="stat-sub">직업·급여 탭에서 검토</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">빠른 보상 / 벌금 부여</h3>
            <button class="btn btn-sm btn-outline" data-action="select-all-students">전체 선택/해제</button>
          </div>
          <form id="quick-grant-form">
            <div class="pill-list" style="margin-bottom:12px;">
              ${students.map((s) => `
                <label class="student-chip">
                  <input type="checkbox" name="studentIds" value="${esc(s.id)}" />
                  <span>${s.number}. ${esc(s.name)}</span>
                </label>
              `).join('')}
            </div>
            <div class="pill-list" style="margin-bottom:12px;">
              <button type="button" class="btn btn-sm btn-outline" data-preset-mode="BONUS" data-preset-amt="100" data-preset-memo="수업 발표 칭찬">+100 발표</button>
              <button type="button" class="btn btn-sm btn-outline" data-preset-mode="BONUS" data-preset-amt="200" data-preset-memo="과제 성실 제출">+200 과제</button>
              <button type="button" class="btn btn-sm btn-outline" data-preset-mode="FINE" data-preset-amt="100" data-preset-memo="정리정돈 미흡">-100 정리미흡</button>
            </div>
            <div class="form-grid">
              <div class="field">
                <label>구분</label>
                <select class="select" name="mode" id="qg-mode">
                  <option value="BONUS">보너스 지급 (+)</option>
                  <option value="FINE">벌금 부과 (- → 국고)</option>
                </select>
              </div>
              <div class="field">
                <label>금액 (${esc(cls.currencyName)})</label>
                <input class="input" type="number" name="amount" id="qg-amount" min="1" value="100" required />
              </div>
              <div class="field full">
                <label>사유</label>
                <input class="input" type="text" name="memo" id="qg-memo" placeholder="예: 모둠 협동 우수" />
              </div>
            </div>
            <div style="margin-top:12px; display:flex; justify-content:flex-end;">
              <button class="btn btn-primary" type="submit">적용하기</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">학생별 현금 분포</h3>
            <span class="badge badge-primary">참여코드: ${esc(cls.code)}</span>
          </div>
          ${students.length === 0 ? '<div class="empty-state">등록된 학생이 없습니다.</div>' : students.map((s) => {
            const pct = Math.round((s.balance / maxBal) * 100);
            return `
              <div class="bar-row">
                <span class="bar-label">${s.number}. ${esc(s.name)}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                <span class="bar-val">${s.balance.toLocaleString()}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${pendingCoupons.length > 0 ? `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">승인 대기 중인 쿠폰 사용 요청</h3>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>학생</th><th>쿠폰명</th><th>요청 시각</th><th class="text-right">처리</th></tr></thead>
              <tbody>
                ${pendingCoupons.map((c) => {
                  const st = E.getStudentById(state, c.studentId);
                  return `
                    <tr>
                      <td>${st ? `${st.number}. ${esc(st.name)}` : '-'}</td>
                      <td><strong>${esc(c.itemName)}</strong></td>
                      <td>${formatDate(c.requestedAt)}</td>
                      <td class="text-right">
                        <button class="btn btn-sm btn-teal" data-action="approve-coupon" data-id="${esc(c.id)}">사용 완료 승인</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;
  }

  function renderStudentsTab(state, cls, students) {
    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">학생 명단 (${students.length}명)</h3>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-outline" data-action="open-bulk-import">CSV/텍스트 일괄 등록</button>
            <button class="btn btn-primary" data-action="open-add-student">+ 학생 추가</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>번호</th>
                <th>이름</th>
                <th>직업</th>
                <th class="text-right">현금 잔액</th>
                <th class="text-right">총자산(예금·주식 포함)</th>
                <th>PIN</th>
                <th class="text-right">관리</th>
              </tr>
            </thead>
            <tbody>
              ${students.length === 0 ? `<tr><td colspan="7" class="empty-state">학생을 등록해 주세요.</td></tr>` : students.map((s) => {
                const job = state.jobs.find((j) => j.id === s.jobId);
                const assets = E.getStudentTotalAssets(state, s.id);
                return `
                  <tr>
                    <td>${s.number}</td>
                    <td><strong>${esc(s.name)}</strong></td>
                    <td>${job ? `<span class="badge badge-primary">${esc(job.title)}</span>` : '<span class="text-muted">미배정</span>'}</td>
                    <td class="text-right"><strong>${formatMoney(s.balance, cls.currencyName)}</strong></td>
                    <td class="text-right text-muted">${formatMoney(assets.total, cls.currencyName)}</td>
                    <td><code>${esc(s.pin)}</code></td>
                    <td class="text-right">
                      <button class="btn btn-sm btn-outline" data-action="view-passbook" data-id="${esc(s.id)}">통장</button>
                      <button class="btn btn-sm btn-outline" data-action="reset-pin" data-id="${esc(s.id)}">PIN변경</button>
                      <button class="btn btn-sm btn-ghost" data-action="remove-student" data-id="${esc(s.id)}">제외</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderJobsTab(state, cls, students) {
    const jobs = state.jobs.filter((j) => j.classId === cls.id);
    const pendingApps = state.jobApplications.filter((a) => a.classId === cls.id && a.status === 'PENDING');

    const payrollPreview = students.reduce((acc, s) => {
      if (!s.jobId) return acc;
      const job = jobs.find((j) => j.id === s.jobId);
      if (!job) return acc;
      const tax = Math.floor((job.salary * cls.incomeTaxRate) / 100);
      acc.count += 1;
      acc.gross += job.salary;
      acc.tax += tax;
      return acc;
    }, { count: 0, gross: 0, tax: 0 });

    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">정기 급여 일괄 지급</h3>
            <span class="badge badge-amber">소득세율 ${cls.incomeTaxRate}%</span>
          </div>
          <p class="text-muted" style="margin-top:0; font-size:13.5px;">
            직업이 배정된 학생 <strong>${payrollPreview.count}명</strong>에게 급여를 지급합니다.<br />
            세전 총액 <strong>${formatMoney(payrollPreview.gross, cls.currencyName)}</strong> 중
            소득세 <strong>${formatMoney(payrollPreview.tax, cls.currencyName)}</strong>가 국고로 원천징수됩니다.
          </p>
          <button class="btn btn-teal" data-action="run-payroll">지금 급여 일괄 지급하기</button>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">직업 지원 신청 (${pendingApps.length}건)</h3>
          </div>
          ${pendingApps.length === 0 ? '<div class="empty-state">대기 중인 직업 신청이 없습니다.</div>' : `
            <div class="table-wrap">
              <table>
                <thead><tr><th>학생</th><th>희망 직업</th><th>지원 사유</th><th class="text-right">처리</th></tr></thead>
                <tbody>
                  ${pendingApps.map((a) => {
                    const st = E.getStudentById(state, a.studentId);
                    const jb = jobs.find((j) => j.id === a.jobId);
                    return `
                      <tr>
                        <td>${st ? esc(st.name) : '-'}</td>
                        <td><strong>${jb ? esc(jb.title) : '-'}</strong></td>
                        <td class="text-muted">${esc(a.reason)}</td>
                        <td class="text-right">
                          <button class="btn btn-sm btn-teal" data-action="approve-job-app" data-id="${esc(a.id)}">승인</button>
                          <button class="btn btn-sm btn-outline" data-action="reject-job-app" data-id="${esc(a.id)}">거절</button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">학급 직업 목록 (${jobs.length}개)</h3>
          <button class="btn btn-primary" data-action="open-add-job">+ 직업 추가</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>직업명</th><th>역할</th><th>주기</th><th class="text-right">급여</th><th>정원</th><th>배정된 학생</th></tr></thead>
            <tbody>
              ${jobs.map((j) => {
                const assigned = students.filter((s) => s.jobId === j.id);
                return `
                  <tr>
                    <td><strong>${esc(j.title)}</strong></td>
                    <td class="text-muted">${esc(j.description)}</td>
                    <td><span class="badge badge-gray">${esc(j.payCycle)}</span></td>
                    <td class="text-right"><strong>${formatMoney(j.salary, cls.currencyName)}</strong></td>
                    <td>${assigned.length} / ${j.capacity}명</td>
                    <td>${assigned.map((s) => esc(s.name)).join(', ') || '<span class="text-muted">공석</span>'}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">학생별 직업 직접 배정</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>번호</th><th>이름</th><th>현재 직업</th><th>변경</th></tr></thead>
            <tbody>
              ${students.map((s) => `
                <tr>
                  <td>${s.number}</td>
                  <td><strong>${esc(s.name)}</strong></td>
                  <td>${(jobs.find((j) => j.id === s.jobId) || {}).title || '<span class="text-muted">미배정</span>'}</td>
                  <td>
                    <select class="select" style="max-width:220px;" data-action="assign-job" data-student-id="${esc(s.id)}">
                      <option value="">-- 미배정 --</option>
                      ${jobs.map((j) => `<option value="${esc(j.id)}" ${s.jobId === j.id ? 'selected' : ''}>${esc(j.title)} (${j.salary})</option>`).join('')}
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderBankTaxTab(state, cls) {
    const products = state.savingsProducts.filter((p) => p.classId === cls.id && p.active);
    const treasuryTx = state.ledger.filter((t) => t.classId === cls.id && t.accountType === 'TREASURY');

    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">학급 국고 관리</h3>
            <span class="stat-value text-teal" style="font-size:20px;">${formatMoney(cls.treasuryBalance, cls.currencyName)}</span>
          </div>
          <form id="treasury-spend-form" class="form-grid">
            <div class="field">
              <label>지출 금액 (${esc(cls.currencyName)})</label>
              <input class="input" type="number" name="amount" min="1" placeholder="예: 500" required />
            </div>
            <div class="field">
              <label>지출 사유</label>
              <input class="input" type="text" name="memo" placeholder="예: 학급 간식 파티 구매" required />
            </div>
            <div class="field full" style="align-items:flex-end;">
              <button class="btn btn-primary" type="submit">국고 지출 기록</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">예·적금 상품 (${products.length}개)</h3>
            <button class="btn btn-primary btn-sm" data-action="open-add-savings">+ 상품 추가</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>상품명</th><th>만기이율</th><th>기간</th><th>가입한도</th></tr></thead>
              <tbody>
                ${products.map((p) => `
                  <tr>
                    <td><strong>${esc(p.name)}</strong></td>
                    <td><span class="badge badge-teal">${p.interestRate}%</span></td>
                    <td>${p.termDays}일</td>
                    <td>${p.minAmount.toLocaleString()} ~ ${p.maxAmount.toLocaleString()}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">국고 세입·세출 장부</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>일시</th><th>사유</th><th class="text-right">금액</th><th class="text-right">국고 잔액</th></tr></thead>
            <tbody>
              ${treasuryTx.length === 0 ? '<tr><td colspan="4" class="empty-state">국고 거래 내역이 없습니다.</td></tr>' : treasuryTx.map((tx) => `
                <tr>
                  <td>${formatDate(tx.createdAt)}</td>
                  <td>${esc(tx.memo)}</td>
                  <td class="text-right ${tx.amount >= 0 ? 'text-teal' : 'text-danger'}">${tx.amount >= 0 ? '+' : ''}${tx.amount.toLocaleString()}</td>
                  <td class="text-right">${tx.balanceAfter.toLocaleString()}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderStoreTab(state, cls) {
    const items = state.storeItems.filter((i) => i.classId === cls.id && i.active);
    const coupons = state.coupons.filter((c) => c.classId === cls.id);

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">학급 상점 상품 (${items.length}개)</h3>
          <button class="btn btn-primary" data-action="open-add-store-item">+ 상품 등록</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>상품명</th><th>설명</th><th class="text-right">가격</th><th>재고</th><th>1인 한도</th></tr></thead>
            <tbody>
              ${items.map((i) => `
                <tr>
                  <td><strong>${esc(i.name)}</strong></td>
                  <td class="text-muted">${esc(i.description)}</td>
                  <td class="text-right"><strong>${formatMoney(i.price, cls.currencyName)}</strong></td>
                  <td>${i.stock > 0 ? `<span class="badge badge-teal">${i.stock}개</span>` : '<span class="badge badge-danger">품절</span>'}</td>
                  <td>${i.limitPerStudent}개</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">학생 쿠폰 발급 및 사용 현황</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>학생</th><th>쿠폰명</th><th>상태</th><th>구매일</th><th class="text-right">처리</th></tr></thead>
            <tbody>
              ${coupons.length === 0 ? '<tr><td colspan="5" class="empty-state">발급된 쿠폰이 없습니다.</td></tr>' : coupons.map((c) => {
                const st = E.getStudentById(state, c.studentId);
                const badge = c.status === 'REQUESTED'
                  ? '<span class="badge badge-amber">사용 요청됨</span>'
                  : c.status === 'USED'
                    ? '<span class="badge badge-gray">사용 완료</span>'
                    : '<span class="badge badge-primary">보유 중</span>';
                return `
                  <tr>
                    <td>${st ? esc(st.name) : '-'}</td>
                    <td><strong>${esc(c.itemName)}</strong></td>
                    <td>${badge}</td>
                    <td>${formatDate(c.purchasedAt)}</td>
                    <td class="text-right">
                      ${c.status !== 'USED' ? `<button class="btn btn-sm btn-teal" data-action="approve-coupon" data-id="${esc(c.id)}">사용 완료</button>` : '<span class="text-muted">완료</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderStocksNewsTab(state, cls) {
    const stocks = state.stocks.filter((s) => s.classId === cls.id);
    const newsList = state.news.filter((n) => n.classId === cls.id);

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">모의 주식 종목 관리</h3>
          <button class="btn btn-primary" data-action="open-add-stock">+ 종목 추가</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>티커</th><th>종목명</th><th>설명</th><th class="text-right">현재가</th><th>등락</th><th class="text-right">주가 조정</th></tr></thead>
            <tbody>
              ${stocks.map((s) => {
                const diff = s.price - s.prevPrice;
                const diffPct = s.prevPrice ? ((diff / s.prevPrice) * 100).toFixed(1) : '0.0';
                return `
                  <tr>
                    <td><code>${esc(s.ticker)}</code></td>
                    <td><strong>${esc(s.name)}</strong></td>
                    <td class="text-muted">${esc(s.description)}</td>
                    <td class="text-right"><strong>${formatMoney(s.price, cls.currencyName)}</strong></td>
                    <td><span class="${diff >= 0 ? 'text-teal' : 'text-danger'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)} (${diffPct}%)</span></td>
                    <td class="text-right">
                      <button class="btn btn-sm btn-outline" data-action="update-stock-price" data-id="${esc(s.id)}">가격 변경</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">학급 경제 신문 발행</h3></div>
          <form id="add-news-form" class="form-grid">
            <div class="field">
              <label>분류</label>
              <select class="select" name="category">
                <option value="공지">공지</option>
                <option value="증시">증시</option>
                <option value="국고">국고</option>
                <option value="상점">상점</option>
              </select>
            </div>
            <div class="field">
              <label>제목</label>
              <input class="input" type="text" name="title" placeholder="예: 이번 주 상점 신상품 입고!" required />
            </div>
            <div class="field full">
              <label>내용</label>
              <textarea class="textarea" name="content" rows="3" placeholder="학생들에게 알릴 경제 소식을 입력하세요." required></textarea>
            </div>
            <div class="field full" style="align-items:flex-end;">
              <button class="btn btn-primary" type="submit">기사 발행</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">최근 발행 기사</h3></div>
          ${newsList.map((n) => `
            <div style="padding:10px 0; border-bottom:1px solid var(--border);">
              <div style="display:flex; justify-content:space-between; gap:8px;">
                <span class="badge badge-primary">${esc(n.category)}</span>
                <span class="text-muted" style="font-size:12px;">${formatShortDate(n.createdAt)}</span>
              </div>
              <div style="font-weight:700; margin-top:4px;">${esc(n.title)}</div>
              <div class="text-muted" style="font-size:13px;">${esc(n.content)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderSettingsTab(state, cls) {
    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">학급 및 경제 정책 설정</h3></div>
          <form id="class-settings-form" class="form-grid">
            <div class="field">
              <label>학급명</label>
              <input class="input" type="text" name="name" value="${esc(cls.name)}" required />
            </div>
            <div class="field">
              <label>화폐 단위명</label>
              <input class="input" type="text" name="currencyName" value="${esc(cls.currencyName)}" required />
            </div>
            <div class="field">
              <label>소득세율 (%)</label>
              <input class="input" type="number" name="incomeTaxRate" min="0" max="50" value="${cls.incomeTaxRate}" />
            </div>
            <div class="field">
              <label>상점 소비세율 (%)</label>
              <input class="input" type="number" name="salesTaxRate" min="0" max="30" value="${cls.salesTaxRate}" />
            </div>
            <div class="field">
              <label>개인 간 송금 허용</label>
              <select class="select" name="allowTransfers">
                <option value="true" ${cls.allowTransfers ? 'selected' : ''}>허용</option>
                <option value="false" ${!cls.allowTransfers ? 'selected' : ''}>비활성화</option>
              </select>
            </div>
            <div class="field">
              <label>1일 송금 한도</label>
              <input class="input" type="number" name="dailyTransferLimit" min="0" value="${cls.dailyTransferLimit}" />
            </div>
            <div class="field full">
              <label>교사 로그인 PIN 변경 (4자리, 비워두면 유지)</label>
              <input class="input" type="password" name="teacherPin" maxlength="4" placeholder="새 4자리 숫자" />
            </div>
            <div class="field full" style="align-items:flex-end;">
              <button class="btn btn-primary" type="submit">설정 저장</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">데이터 백업 및 초기화</h3></div>
          <p class="text-muted" style="font-size:13.5px; margin-top:0;">
            모든 학급 데이터는 현재 브라우저에 자동 저장됩니다. 다른 PC로 옮기거나 학기 말 보관 시 JSON 파일로 내보내기 할 수 있습니다.
          </p>
          <div style="display:flex; flex-direction:column; gap:10px;">
            <button class="btn btn-outline" data-action="export-json">JSON 데이터 백업 다운로드</button>
            <label class="btn btn-outline" style="cursor:pointer;">
              JSON 백업 파일 불러오기
              <input type="file" id="import-json-input" accept=".json" style="display:none;" />
            </label>
            <button class="btn btn-danger" data-action="reset-demo">데모 데이터로 초기화</button>
          </div>
        </div>
      </div>
    `;
  }

  window.TeacherUI = { renderTeacherView, esc };
})();
