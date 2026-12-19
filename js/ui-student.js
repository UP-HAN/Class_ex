(function () {
  const { formatMoney, formatDate, formatShortDate } = window.AppStore;
  const E = window.EconomyEngine;
  const { esc } = window.TeacherUI;

  function renderStudentView(ctx) {
    const { state, tab, studentId } = ctx;
    const cls = E.getActiveClass(state);
    const student = E.getStudentById(state, studentId);
    if (!student) return '<div class="empty-state">학생 정보를 찾을 수 없습니다.</div>';

    switch (tab) {
      case 'passbook':
        return renderPassbookTab(state, cls, student);
      case 'bank':
        return renderBankTab(state, cls, student);
      case 'store':
        return renderStoreTab(state, cls, student);
      case 'stocks':
        return renderStocksTab(state, cls, student);
      case 'treasury_news':
        return renderTreasuryNewsTab(state, cls);
      case 'home':
      default:
        return renderHomeTab(state, cls, student);
    }
  }

  function renderHomeTab(state, cls, student) {
    const assets = E.getStudentTotalAssets(state, student.id);
    const job = state.jobs.find((j) => j.id === student.jobId);
    const jobs = state.jobs.filter((j) => j.classId === cls.id);
    const recentTx = state.ledger.filter((t) => t.studentId === student.id).slice(0, 6);

    return `
      <div class="grid-4">
        <div class="card stat-card">
          <span class="stat-label">내 총자산</span>
          <span class="stat-value">${formatMoney(assets.total, cls.currencyName)}</span>
          <span class="stat-sub">현금 + 예금 + 투자 합계</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">사용 가능 현금</span>
          <span class="stat-value text-teal">${formatMoney(assets.cash, cls.currencyName)}</span>
          <span class="stat-sub">상점·송금·투자 가능</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">예·적금 잔액</span>
          <span class="stat-value">${formatMoney(assets.savings, cls.currencyName)}</span>
          <span class="stat-sub">만기 시 이자 지급</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">주식 평가금</span>
          <span class="stat-value">${formatMoney(assets.stocks, cls.currencyName)}</span>
          <span class="stat-sub">보유 종목 현재 가치</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">내 직업 정보</h3>
            ${job ? `<span class="badge badge-primary">${esc(job.payCycle)} ${formatMoney(job.salary, cls.currencyName)}</span>` : '<span class="badge badge-gray">미배정</span>'}
          </div>
          ${job ? `
            <p style="margin:0 0 12px;"><strong>${esc(job.title)}</strong> — <span class="text-muted">${esc(job.description)}</span></p>
          ` : `
            <p class="text-muted" style="margin:0 0 12px;">아직 배정된 직업이 없습니다. 아래에서 희망 직업을 신청해 보세요!</p>
          `}
          <form id="job-apply-form" class="form-grid">
            <div class="field">
              <label>희망 직업 선택</label>
              <select class="select" name="jobId" required>
                ${jobs.map((j) => `<option value="${esc(j.id)}">${esc(j.title)} (${j.payCycle} ${j.salary})</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>지원 한마디</label>
              <input class="input" type="text" name="reason" placeholder="열심히 하겠습니다!" />
            </div>
            <div class="field full" style="align-items:flex-end;">
              <button class="btn btn-outline btn-sm" type="submit">직업 신청하기</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">최근 통장 내역</h3></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>일시</th><th>내용</th><th class="text-right">금액</th></tr></thead>
              <tbody>
                ${recentTx.length === 0 ? '<tr><td colspan="3" class="empty-state">거래 내역이 없습니다.</td></tr>' : recentTx.map((tx) => `
                  <tr>
                    <td class="text-muted">${formatDate(tx.createdAt)}</td>
                    <td>${esc(tx.memo)}</td>
                    <td class="text-right ${tx.amount >= 0 ? 'text-teal' : 'text-danger'}">${tx.amount >= 0 ? '+' : ''}${tx.amount.toLocaleString()}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderPassbookTab(state, cls, student) {
    const allTx = state.ledger.filter((t) => t.studentId === student.id);
    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${esc(student.name)}의 디지털 통장</h3>
          <span class="badge badge-teal">현재 잔액: ${formatMoney(student.balance, cls.currencyName)}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>일시</th><th>내용</th><th class="text-right">입출금</th><th class="text-right">거래 후 잔액</th></tr></thead>
            <tbody>
              ${allTx.length === 0 ? '<tr><td colspan="4" class="empty-state">거래 내역이 없습니다.</td></tr>' : allTx.map((tx) => `
                <tr>
                  <td>${formatDate(tx.createdAt)}</td>
                  <td>${esc(tx.memo)}</td>
                  <td class="text-right ${tx.amount >= 0 ? 'text-teal' : 'text-danger'}">${tx.amount >= 0 ? '+' : ''}${tx.amount.toLocaleString()}</td>
                  <td class="text-right"><strong>${tx.balanceAfter.toLocaleString()}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderBankTab(state, cls, student) {
    const products = state.savingsProducts.filter((p) => p.classId === cls.id && p.active);
    const mySubs = state.savingsSubscriptions.filter((s) => s.studentId === student.id && s.status === 'ACTIVE');
    const classmates = E.getClassStudents(state, cls.id).filter((s) => s.id !== student.id);

    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">예·적금 가입하기</h3></div>
          ${products.length === 0 ? '<div class="empty-state">가입 가능한 상품이 없습니다.</div>' : products.map((p) => `
            <form class="savings-subscribe-form" data-product-id="${esc(p.id)}" style="padding:12px 0; border-bottom:1px solid var(--border);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <strong>${esc(p.name)}</strong>
                <span class="badge badge-teal">만기 이자 ${p.interestRate}%</span>
              </div>
              <div class="text-muted" style="font-size:12.5px; margin-bottom:8px;">
                기간 ${p.termDays}일 · 한도 ${p.minAmount.toLocaleString()}~${p.maxAmount.toLocaleString()} · 중도해지 ${p.earlyRate}%
              </div>
              <div style="display:flex; gap:8px;">
                <input class="input" type="number" name="amount" min="${p.minAmount}" max="${p.maxAmount}" value="${p.minAmount}" required />
                <button class="btn btn-primary" type="submit">가입</button>
              </div>
            </form>
          `).join('')}
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">친구에게 송금하기</h3></div>
          ${!cls.allowTransfers ? '<div class="empty-state">선생님이 개인 간 송금을 비활성화했습니다.</div>' : `
            <form id="student-transfer-form" class="form-grid">
              <div class="field">
                <label>받는 친구</label>
                <select class="select" name="toStudentId" required>
                  ${classmates.map((c) => `<option value="${esc(c.id)}">${c.number}. ${esc(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label>금액 (1일 한도 ${cls.dailyTransferLimit})</label>
                <input class="input" type="number" name="amount" min="1" placeholder="금액" required />
              </div>
              <div class="field full">
                <label>메모</label>
                <input class="input" type="text" name="memo" placeholder="예: 간식비 정산" />
              </div>
              <div class="field full" style="align-items:flex-end;">
                <button class="btn btn-teal" type="submit">송금하기</button>
              </div>
            </form>
          `}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">내가 가입한 예·적금</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>상품명</th><th class="text-right">원금</th><th>만기 이율</th><th>만기일</th><th class="text-right">해지/수령</th></tr></thead>
            <tbody>
              ${mySubs.length === 0 ? '<tr><td colspan="5" class="empty-state">가입 중인 예·적금이 없습니다.</td></tr>' : mySubs.map((sub) => {
                const matured = new Date(sub.maturityDate).getTime() <= Date.now();
                return `
                  <tr>
                    <td><strong>${esc(sub.productName)}</strong></td>
                    <td class="text-right">${formatMoney(sub.principal, cls.currencyName)}</td>
                    <td>${sub.interestRate}%</td>
                    <td>${formatShortDate(sub.maturityDate)} ${matured ? '<span class="badge badge-teal">만기!</span>' : '<span class="badge badge-gray">진행 중</span>'}</td>
                    <td class="text-right">
                      <button class="btn btn-sm ${matured ? 'btn-teal' : 'btn-outline'}" data-action="claim-savings" data-id="${esc(sub.id)}">
                        ${matured ? '만기 원금+이자 수령' : '중도 해지'}
                      </button>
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

  function renderStoreTab(state, cls, student) {
    const items = state.storeItems.filter((i) => i.classId === cls.id && i.active);
    const myCoupons = state.coupons.filter((c) => c.studentId === student.id);

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">학급 상점</h3>
          <span class="badge badge-amber">소비세 ${cls.salesTaxRate}% 별도 적용</span>
        </div>
        <div class="grid-3">
          ${items.map((item) => {
            const tax = Math.floor((item.price * cls.salesTaxRate) / 100);
            const total = item.price + tax;
            return `
              <div class="card" style="box-shadow:none; background:var(--surface-alt);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                  <strong>${esc(item.name)}</strong>
                  ${item.stock > 0 ? `<span class="badge badge-teal">재고 ${item.stock}</span>` : '<span class="badge badge-danger">품절</span>'}
                </div>
                <p class="text-muted" style="font-size:13px; min-height:38px;">${esc(item.description)}</p>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:800; font-size:16px;">${formatMoney(total, cls.currencyName)}</div>
                    ${tax > 0 ? `<div class="text-muted" style="font-size:11.5px;">상품 ${item.price} + 세금 ${tax}</div>` : ''}
                  </div>
                  <button class="btn btn-sm btn-primary" data-action="buy-item" data-id="${esc(item.id)}" ${item.stock <= 0 ? 'disabled' : ''}>구매</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">내 쿠폰함 (${myCoupons.length}개)</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>쿠폰명</th><th>구매일</th><th>상태</th><th class="text-right">사용</th></tr></thead>
            <tbody>
              ${myCoupons.length === 0 ? '<tr><td colspan="4" class="empty-state">보유한 쿠폰이 없습니다.</td></tr>' : myCoupons.map((c) => {
                const badge = c.status === 'REQUESTED'
                  ? '<span class="badge badge-amber">선생님 승인 대기</span>'
                  : c.status === 'USED'
                    ? '<span class="badge badge-gray">사용 완료</span>'
                    : '<span class="badge badge-teal">사용 가능</span>';
                return `
                  <tr>
                    <td><strong>${esc(c.itemName)}</strong></td>
                    <td>${formatDate(c.purchasedAt)}</td>
                    <td>${badge}</td>
                    <td class="text-right">
                      ${c.status === 'OWNED' ? `<button class="btn btn-sm btn-primary" data-action="request-coupon" data-id="${esc(c.id)}">사용 요청</button>` : '-'}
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

  function renderStocksTab(state, cls, student) {
    const stocks = state.stocks.filter((s) => s.classId === cls.id);
    const myHoldings = state.holdings.filter((h) => h.studentId === student.id);

    return `
      <div class="card">
        <div class="card-header"><h3 class="card-title">우리반 모의 주식 시장</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>종목명</th><th>설명</th><th class="text-right">현재가</th><th>등락</th><th class="text-right">매수/매도</th></tr></thead>
            <tbody>
              ${stocks.map((s) => {
                const diff = s.price - s.prevPrice;
                const diffPct = s.prevPrice ? ((diff / s.prevPrice) * 100).toFixed(1) : '0.0';
                return `
                  <tr>
                    <td><strong>${esc(s.name)}</strong> <code class="text-muted">${esc(s.ticker)}</code></td>
                    <td class="text-muted">${esc(s.description)}</td>
                    <td class="text-right"><strong>${formatMoney(s.price, cls.currencyName)}</strong></td>
                    <td><span class="${diff >= 0 ? 'text-teal' : 'text-danger'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)} (${diffPct}%)</span></td>
                    <td class="text-right">
                      <button class="btn btn-sm btn-primary" data-action="trade-stock" data-side="BUY" data-id="${esc(s.id)}">매수</button>
                      <button class="btn btn-sm btn-outline" data-action="trade-stock" data-side="SELL" data-id="${esc(s.id)}">매도</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">내 보유 주식</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>종목명</th><th class="text-right">보유 수량</th><th class="text-right">평균 매수가</th><th class="text-right">현재 평가액</th><th class="text-right">평가 손익</th></tr></thead>
            <tbody>
              ${myHoldings.length === 0 ? '<tr><td colspan="5" class="empty-state">보유 중인 주식이 없습니다.</td></tr>' : myHoldings.map((h) => {
                const stk = stocks.find((s) => s.id === h.stockId);
                if (!stk) return '';
                const curVal = stk.price * h.shares;
                const costVal = h.avgCost * h.shares;
                const pnl = curVal - costVal;
                return `
                  <tr>
                    <td><strong>${esc(stk.name)}</strong></td>
                    <td class="text-right">${h.shares}주</td>
                    <td class="text-right">${h.avgCost.toLocaleString()}</td>
                    <td class="text-right"><strong>${formatMoney(curVal, cls.currencyName)}</strong></td>
                    <td class="text-right ${pnl >= 0 ? 'text-teal' : 'text-danger'}">${pnl >= 0 ? '+' : ''}${pnl.toLocaleString()}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTreasuryNewsTab(state, cls) {
    const treasuryTx = state.ledger.filter((t) => t.classId === cls.id && t.accountType === 'TREASURY');
    const newsList = state.news.filter((n) => n.classId === cls.id);

    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">우리반 국고 (세금 장부)</h3>
            <span class="badge badge-teal">잔액 ${formatMoney(cls.treasuryBalance, cls.currencyName)}</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>일시</th><th>내역</th><th class="text-right">금액</th></tr></thead>
              <tbody>
                ${treasuryTx.map((tx) => `
                  <tr>
                    <td class="text-muted">${formatDate(tx.createdAt)}</td>
                    <td>${esc(tx.memo)}</td>
                    <td class="text-right ${tx.amount >= 0 ? 'text-teal' : 'text-danger'}">${tx.amount >= 0 ? '+' : ''}${tx.amount.toLocaleString()}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">학급 경제 신문</h3></div>
          ${newsList.length === 0 ? '<div class="empty-state">등록된 기사가 없습니다.</div>' : newsList.map((n) => `
            <div style="padding:10px 0; border-bottom:1px solid var(--border);">
              <div style="display:flex; justify-content:space-between;">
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

  window.StudentUI = { renderStudentView };
})();
