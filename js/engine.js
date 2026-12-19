(function () {
  const { uid, nowIso, daysLaterIso, saveState } = window.AppStore;

  function getActiveClass(state) {
    return state.classes.find((c) => c.id === state.activeClassId) || state.classes[0];
  }

  function getClassStudents(state, classId) {
    return state.students
      .filter((s) => s.classId === classId && s.active)
      .sort((a, b) => a.number - b.number);
  }

  function getStudentById(state, studentId) {
    return state.students.find((s) => s.id === studentId);
  }

  function recordStudentTx(state, student, type, amount, memo) {
    const nextBalance = student.balance + amount;
    if (nextBalance < 0) {
      throw new Error(`${student.name} 학생의 잔액이 부족합니다.`);
    }
    student.balance = nextBalance;
    state.ledger.unshift({
      id: uid('tx'),
      classId: student.classId,
      studentId: student.id,
      accountType: 'STUDENT',
      type,
      amount,
      balanceAfter: nextBalance,
      memo,
      createdAt: nowIso(),
    });
  }

  function recordTreasuryTx(state, cls, type, amount, memo) {
    const nextBalance = cls.treasuryBalance + amount;
    if (nextBalance < 0) {
      throw new Error('학급 국고 잔액이 부족합니다.');
    }
    cls.treasuryBalance = nextBalance;
    state.ledger.unshift({
      id: uid('tx'),
      classId: cls.id,
      studentId: null,
      accountType: 'TREASURY',
      type,
      amount,
      balanceAfter: nextBalance,
      memo,
      createdAt: nowIso(),
    });
  }

  // --- Class & Settings ---
  function updateClassSettings(state, payload) {
    const cls = getActiveClass(state);
    cls.name = payload.name.trim() || cls.name;
    cls.currencyName = payload.currencyName.trim() || cls.currencyName;
    cls.incomeTaxRate = Math.max(0, Math.min(50, Number(payload.incomeTaxRate) || 0));
    cls.salesTaxRate = Math.max(0, Math.min(30, Number(payload.salesTaxRate) || 0));
    cls.allowTransfers = Boolean(payload.allowTransfers);
    cls.dailyTransferLimit = Math.max(0, Number(payload.dailyTransferLimit) || 0);
    if (payload.teacherPin && /^\d{4}$/.test(payload.teacherPin.trim())) {
      cls.teacherPin = payload.teacherPin.trim();
    }
    saveState(state);
  }

  function createNewClass(state, payload) {
    const id = uid('cls');
    const code = (payload.code || `CLS${Math.floor(100 + Math.random() * 900)}`).toUpperCase().trim();
    if (state.classes.some((c) => c.code === code)) {
      throw new Error('이미 사용 중인 학급 코드입니다.');
    }
    const newClass = {
      id,
      name: payload.name.trim(),
      code,
      teacherName: payload.teacherName.trim() || '담임선생님',
      teacherPin: /^\d{4}$/.test(payload.teacherPin) ? payload.teacherPin : '1234',
      currencyName: payload.currencyName.trim() || '미소',
      initialBalance: Math.max(0, Number(payload.initialBalance) || 1000),
      incomeTaxRate: 10,
      salesTaxRate: 5,
      allowTransfers: true,
      dailyTransferLimit: 1000,
      treasuryBalance: 0,
      createdAt: nowIso(),
    };
    state.classes.push(newClass);
    state.activeClassId = id;
    saveState(state);
    return newClass;
  }

  // --- Students ---
  function addStudent(state, { number, name, pin }) {
    const cls = getActiveClass(state);
    const num = Number(number);
    const cleanName = name.trim();
    const cleanPin = (pin || '0000').trim();
    if (!cleanName) throw new Error('학생 이름을 입력해 주세요.');
    if (!/^\d{4}$/.test(cleanPin)) throw new Error('PIN은 4자리 숫자여야 합니다.');
    const exists = state.students.some((s) => s.classId === cls.id && s.active && s.number === num);
    if (exists) throw new Error(`${num}번 학생이 이미 존재합니다.`);

    const student = {
      id: uid('stu'),
      classId: cls.id,
      number: num,
      name: cleanName,
      pin: cleanPin,
      jobId: null,
      balance: 0,
      creditScore: 100,
      active: true,
    };
    state.students.push(student);
    if (cls.initialBalance > 0) {
      recordStudentTx(state, student, 'INITIAL', cls.initialBalance, '학급 초기 지원금');
    }
    saveState(state);
    return student;
  }

  function bulkImportStudents(state, rawText) {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    let added = 0;
    for (const line of lines) {
      const parts = line.split(/[,\t]/).map((p) => p.trim());
      if (parts.length < 2) continue;
      const number = Number(parts[0]);
      const name = parts[1];
      const pin = parts[2] && /^\d{4}$/.test(parts[2]) ? parts[2] : '0000';
      if (!Number.isFinite(number) || !name) continue;
      try {
        addStudent(state, { number, name, pin });
        added += 1;
      } catch (_) {
        // skip duplicate number
      }
    }
    return added;
  }

  function resetStudentPin(state, studentId, newPin) {
    const student = getStudentById(state, studentId);
    if (!student) throw new Error('학생을 찾을 수 없습니다.');
    if (!/^\d{4}$/.test(newPin)) throw new Error('PIN은 4자리 숫자여야 합니다.');
    student.pin = newPin;
    saveState(state);
  }

  function removeStudent(state, studentId) {
    const student = getStudentById(state, studentId);
    if (!student) return;
    student.active = false;
    student.jobId = null;
    saveState(state);
  }

  // --- Jobs & Payroll ---
  function saveJob(state, payload) {
    const cls = getActiveClass(state);
    const salary = Math.max(0, Math.round(Number(payload.salary) || 0));
    const capacity = Math.max(1, Math.round(Number(payload.capacity) || 1));
    if (!payload.title.trim()) throw new Error('직업명을 입력해 주세요.');

    if (payload.id) {
      const job = state.jobs.find((j) => j.id === payload.id);
      if (!job) throw new Error('직업을 찾을 수 없습니다.');
      job.title = payload.title.trim();
      job.description = payload.description.trim();
      job.salary = salary;
      job.payCycle = payload.payCycle || '주급';
      job.capacity = capacity;
    } else {
      state.jobs.push({
        id: uid('job'),
        classId: cls.id,
        title: payload.title.trim(),
        description: payload.description.trim(),
        salary,
        payCycle: payload.payCycle || '주급',
        capacity,
      });
    }
    saveState(state);
  }

  function assignJob(state, studentId, jobId) {
    const student = getStudentById(state, studentId);
    if (!student) throw new Error('학생을 찾을 수 없습니다.');
    if (jobId) {
      const job = state.jobs.find((j) => j.id === jobId);
      if (!job) throw new Error('직업을 찾을 수 없습니다.');
      const currentCount = state.students.filter((s) => s.classId === student.classId && s.active && s.jobId === jobId && s.id !== studentId).length;
      if (currentCount >= job.capacity) {
        throw new Error(`'${job.title}' 정원(${job.capacity}명)이 가득 찼습니다.`);
      }
    }
    student.jobId = jobId || null;
    saveState(state);
  }

  function applyForJob(state, studentId, jobId, reason) {
    const student = getStudentById(state, studentId);
    if (!student) throw new Error('학생을 찾을 수 없습니다.');
    const pending = state.jobApplications.some(
      (a) => a.studentId === studentId && a.jobId === jobId && a.status === 'PENDING'
    );
    if (pending) throw new Error('이미 해당 직업에 신청 중입니다.');
    state.jobApplications.unshift({
      id: uid('app'),
      classId: student.classId,
      studentId,
      jobId,
      reason: (reason || '').trim() || '열심히 하겠습니다!',
      status: 'PENDING',
      createdAt: nowIso(),
    });
    saveState(state);
  }

  function resolveJobApplication(state, appId, approve) {
    const app = state.jobApplications.find((a) => a.id === appId);
    if (!app || app.status !== 'PENDING') return;
    if (approve) {
      assignJob(state, app.studentId, app.jobId);
      app.status = 'APPROVED';
    } else {
      app.status = 'REJECTED';
    }
    saveState(state);
  }

  function runBatchPayroll(state, excludedStudentIds = []) {
    const cls = getActiveClass(state);
    const students = getClassStudents(state, cls.id);
    const excluded = new Set(excludedStudentIds);
    let paidCount = 0;
    let totalGross = 0;
    let totalTax = 0;

    for (const s of students) {
      if (!s.jobId || excluded.has(s.id)) continue;
      const job = state.jobs.find((j) => j.id === s.jobId);
      if (!job || job.salary <= 0) continue;

      const gross = job.salary;
      const tax = Math.floor((gross * cls.incomeTaxRate) / 100);
      const net = gross - tax;

      recordStudentTx(state, s, 'PAYROLL', net, `${job.title} ${job.payCycle} (세전 ${gross}, 소득세 ${tax})`);
      paidCount += 1;
      totalGross += gross;
      totalTax += tax;
    }

    if (paidCount === 0) {
      throw new Error('급여를 지급할 대상 학생이 없습니다.');
    }

    if (totalTax > 0) {
      recordTreasuryTx(state, cls, 'TAX_INCOME', totalTax, `급여 소득세 원천징수 (${paidCount}명)`);
    }
    saveState(state);
    return { paidCount, totalGross, totalTax };
  }

  // --- Rewards, Fines, Transfers, Treasury ---
  function grantOrFineStudents(state, { studentIds, mode, amount, memo }) {
    const cls = getActiveClass(state);
    const cleanAmount = Math.round(Number(amount));
    if (!cleanAmount || cleanAmount <= 0) throw new Error('금액은 0보다 큰 숫자여야 합니다.');
    if (!studentIds || studentIds.length === 0) throw new Error('대상 학생을 1명 이상 선택해 주세요.');

    const cleanMemo = memo.trim() || (mode === 'BONUS' ? '선생님 칭찬 보너스' : '생활지도 벌금');
    const targets = studentIds.map((id) => getStudentById(state, id)).filter(Boolean);

    if (mode === 'FINE') {
      for (const s of targets) {
        if (s.balance < cleanAmount) {
          throw new Error(`${s.name} 학생의 잔액(${s.balance})이 벌금(${cleanAmount})보다 부족합니다.`);
        }
      }
      let totalFine = 0;
      for (const s of targets) {
        recordStudentTx(state, s, 'FINE', -cleanAmount, cleanMemo);
        totalFine += cleanAmount;
      }
      recordTreasuryTx(state, cls, 'FINE_INCOME', totalFine, `벌금 수납 (${targets.length}명): ${cleanMemo}`);
    } else {
      for (const s of targets) {
        recordStudentTx(state, s, 'BONUS', cleanAmount, cleanMemo);
      }
    }
    saveState(state);
    return targets.length;
  }

  function transferBetweenStudents(state, { fromStudentId, toStudentId, amount, memo }) {
    const cls = getActiveClass(state);
    if (!cls.allowTransfers) throw new Error('현재 학급 설정에서 개인 간 송금이 비활성화되어 있습니다.');
    if (fromStudentId === toStudentId) throw new Error('본인 계좌로는 송금할 수 없습니다.');

    const cleanAmount = Math.round(Number(amount));
    if (!cleanAmount || cleanAmount <= 0) throw new Error('송금 금액을 올바르게 입력해 주세요.');

    const from = getStudentById(state, fromStudentId);
    const to = getStudentById(state, toStudentId);
    if (!from || !to) throw new Error('계좌 정보를 찾을 수 없습니다.');
    if (from.balance < cleanAmount) throw new Error('잔액이 부족합니다.');

    // Check daily limit
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todaySent = state.ledger
      .filter((tx) => tx.studentId === from.id && tx.type === 'TRANSFER_OUT' && tx.createdAt.slice(0, 10) === todayPrefix)
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    if (cls.dailyTransferLimit > 0 && todaySent + cleanAmount > cls.dailyTransferLimit) {
      throw new Error(`1일 송금 한도(${cls.dailyTransferLimit} ${cls.currencyName})를 초과합니다.`);
    }

    const note = memo.trim() || '친구 송금';
    recordStudentTx(state, from, 'TRANSFER_OUT', -cleanAmount, `${to.name}에게 송금 (${note})`);
    recordStudentTx(state, to, 'TRANSFER_IN', cleanAmount, `${from.name}에게서 입금 (${note})`);
    saveState(state);
  }

  function spendTreasury(state, { amount, memo }) {
    const cls = getActiveClass(state);
    const cleanAmount = Math.round(Number(amount));
    if (!cleanAmount || cleanAmount <= 0) throw new Error('지출 금액을 올바르게 입력해 주세요.');
    if (!memo.trim()) throw new Error('국고 사용 내역을 입력해 주세요.');
    recordTreasuryTx(state, cls, 'TREASURY_SPEND', -cleanAmount, memo.trim());
    saveState(state);
  }

  // --- Savings ---
  function createSavingsProduct(state, payload) {
    const cls = getActiveClass(state);
    if (!payload.name.trim()) throw new Error('상품명을 입력해 주세요.');
    state.savingsProducts.push({
      id: uid('sav'),
      classId: cls.id,
      name: payload.name.trim(),
      interestRate: Math.max(0, Number(payload.interestRate) || 0),
      termDays: Math.max(1, Math.round(Number(payload.termDays) || 7)),
      minAmount: Math.max(1, Math.round(Number(payload.minAmount) || 100)),
      maxAmount: Math.max(100, Math.round(Number(payload.maxAmount) || 5000)),
      earlyRate: Math.max(0, Number(payload.earlyRate) || 0),
      active: true,
    });
    saveState(state);
  }

  function subscribeSavings(state, { studentId, productId, amount }) {
    const student = getStudentById(state, studentId);
    const product = state.savingsProducts.find((p) => p.id === productId && p.active);
    if (!student || !product) throw new Error('예·적금 상품을 찾을 수 없습니다.');
    const principal = Math.round(Number(amount));
    if (!principal || principal < product.minAmount || principal > product.maxAmount) {
      throw new Error(`가입 금액은 ${product.minAmount} ~ ${product.maxAmount} 사이여야 합니다.`);
    }
    if (student.balance < principal) throw new Error('잔액이 부족합니다.');

    recordStudentTx(state, student, 'SAVINGS_DEPOSIT', -principal, `${product.name} 가입`);
    state.savingsSubscriptions.unshift({
      id: uid('sub'),
      classId: student.classId,
      studentId: student.id,
      productId: product.id,
      productName: product.name,
      principal,
      interestRate: product.interestRate,
      earlyRate: product.earlyRate,
      startDate: nowIso(),
      maturityDate: daysLaterIso(product.termDays),
      status: 'ACTIVE',
    });
    saveState(state);
  }

  function claimOrCancelSavings(state, subId) {
    const sub = state.savingsSubscriptions.find((s) => s.id === subId);
    if (!sub || sub.status !== 'ACTIVE') throw new Error('처리할 수 없는 예금 계좌입니다.');
    const student = getStudentById(state, sub.studentId);
    if (!student) throw new Error('학생을 찾을 수 없습니다.');

    const isMatured = new Date(sub.maturityDate).getTime() <= Date.now();
    const rate = isMatured ? sub.interestRate : sub.earlyRate;
    const interest = Math.floor((sub.principal * rate) / 100);
    const payout = sub.principal + interest;

    sub.status = isMatured ? 'CLAIMED' : 'CANCELLED';
    recordStudentTx(
      state,
      student,
      'SAVINGS_PAYOUT',
      payout,
      `${sub.productName} ${isMatured ? '만기 해지' : '중도 해지'} (원금 ${sub.principal} + 이자 ${interest})`
    );
    saveState(state);
    return { isMatured, interest, payout };
  }

  // --- Store & Coupons ---
  function saveStoreItem(state, payload) {
    const cls = getActiveClass(state);
    if (!payload.name.trim()) throw new Error('상품명을 입력해 주세요.');
    const price = Math.max(1, Math.round(Number(payload.price) || 1));
    const stock = Math.max(0, Math.round(Number(payload.stock) || 0));
    const limitPerStudent = Math.max(1, Math.round(Number(payload.limitPerStudent) || 1));

    if (payload.id) {
      const item = state.storeItems.find((i) => i.id === payload.id);
      if (!item) throw new Error('상품을 찾을 수 없습니다.');
      item.name = payload.name.trim();
      item.description = payload.description.trim();
      item.price = price;
      item.stock = stock;
      item.limitPerStudent = limitPerStudent;
    } else {
      state.storeItems.push({
        id: uid('itm'),
        classId: cls.id,
        name: payload.name.trim(),
        description: payload.description.trim(),
        price,
        stock,
        limitPerStudent,
        active: true,
      });
    }
    saveState(state);
  }

  function purchaseStoreItem(state, { studentId, itemId }) {
    const cls = getActiveClass(state);
    const student = getStudentById(state, studentId);
    const item = state.storeItems.find((i) => i.id === itemId && i.active);
    if (!student || !item) throw new Error('상품을 찾을 수 없습니다.');
    if (item.stock <= 0) throw new Error('품절된 상품입니다.');

    const ownedCount = state.coupons.filter(
      (c) => c.studentId === studentId && c.itemId === itemId && c.status !== 'USED'
    ).length;
    if (ownedCount >= item.limitPerStudent) {
      throw new Error(`1인당 최대 ${item.limitPerStudent}개까지만 보유할 수 있습니다.`);
    }

    const salesTax = Math.floor((item.price * cls.salesTaxRate) / 100);
    const totalCost = item.price + salesTax;
    if (student.balance < totalCost) {
      throw new Error(`잔액이 부족합니다. (상품 ${item.price} + 소비세 ${salesTax} = ${totalCost})`);
    }

    item.stock -= 1;
    recordStudentTx(
      state,
      student,
      'STORE_BUY',
      -totalCost,
      `상점 구매: ${item.name}${salesTax > 0 ? ` (소비세 ${salesTax} 포함)` : ''}`
    );
    if (salesTax > 0) {
      recordTreasuryTx(state, cls, 'TAX_SALES', salesTax, `상점 소비세: ${item.name} (${student.name})`);
    }

    state.coupons.unshift({
      id: uid('cpn'),
      classId: cls.id,
      studentId: student.id,
      itemId: item.id,
      itemName: item.name,
      pricePaid: totalCost,
      status: 'OWNED',
      purchasedAt: nowIso(),
      requestedAt: null,
      usedAt: null,
    });
    saveState(state);
    return { totalCost, salesTax };
  }

  function requestCouponUse(state, couponId) {
    const cpn = state.coupons.find((c) => c.id === couponId);
    if (!cpn || cpn.status !== 'OWNED') throw new Error('사용 요청할 수 없는 쿠폰입니다.');
    cpn.status = 'REQUESTED';
    cpn.requestedAt = nowIso();
    saveState(state);
  }

  function approveCouponUse(state, couponId) {
    const cpn = state.coupons.find((c) => c.id === couponId);
    if (!cpn || cpn.status === 'USED') return;
    cpn.status = 'USED';
    cpn.usedAt = nowIso();
    saveState(state);
  }

  // --- Stocks & News ---
  function createOrUpdateStock(state, payload) {
    const cls = getActiveClass(state);
    const price = Math.max(1, Math.round(Number(payload.price) || 10));
    if (payload.id) {
      const stk = state.stocks.find((s) => s.id === payload.id);
      if (!stk) throw new Error('종목을 찾을 수 없습니다.');
      stk.prevPrice = stk.price;
      stk.price = price;
      stk.history = [...(stk.history || []), price].slice(-10);
      stk.updatedAt = nowIso();
    } else {
      if (!payload.name.trim()) throw new Error('종목명을 입력해 주세요.');
      state.stocks.push({
        id: uid('stk'),
        classId: cls.id,
        ticker: (payload.ticker || 'STK').toUpperCase().trim().slice(0, 8),
        name: payload.name.trim(),
        price,
        prevPrice: price,
        description: (payload.description || '').trim(),
        history: [price],
        updatedAt: nowIso(),
      });
    }
    saveState(state);
  }

  function tradeStock(state, { studentId, stockId, side, shares }) {
    const student = getStudentById(state, studentId);
    const stk = state.stocks.find((s) => s.id === stockId);
    const qty = Math.round(Number(shares));
    if (!student || !stk) throw new Error('종목 또는 학생을 찾을 수 없습니다.');
    if (!qty || qty <= 0) throw new Error('수량은 1주 이상이어야 합니다.');

    let holding = state.holdings.find((h) => h.studentId === studentId && h.stockId === stockId);
    const totalAmount = stk.price * qty;

    if (side === 'BUY') {
      if (student.balance < totalAmount) throw new Error('잔액이 부족합니다.');
      recordStudentTx(state, student, 'STOCK_BUY', -totalAmount, `주식 매수: ${stk.name} ${qty}주 (@${stk.price})`);
      if (holding) {
        const totalCost = holding.avgCost * holding.shares + totalAmount;
        holding.shares += qty;
        holding.avgCost = Math.round(totalCost / holding.shares);
      } else {
        state.holdings.push({
          id: uid('hld'),
          classId: student.classId,
          studentId,
          stockId,
          shares: qty,
          avgCost: stk.price,
        });
      }
    } else {
      if (!holding || holding.shares < qty) throw new Error('보유 수량이 부족합니다.');
      recordStudentTx(state, student, 'STOCK_SELL', totalAmount, `주식 매도: ${stk.name} ${qty}주 (@${stk.price})`);
      holding.shares -= qty;
      if (holding.shares === 0) {
        state.holdings = state.holdings.filter((h) => h.id !== holding.id);
      }
    }
    saveState(state);
  }

  function addNews(state, { title, content, category }) {
    const cls = getActiveClass(state);
    if (!title.trim() || !content.trim()) throw new Error('제목과 내용을 입력해 주세요.');
    state.news.unshift({
      id: uid('nws'),
      classId: cls.id,
      title: title.trim(),
      content: content.trim(),
      category: category || '공지',
      createdAt: nowIso(),
    });
    saveState(state);
  }

  // --- Analytics Helpers ---
  function getStudentTotalAssets(state, studentId) {
    const student = getStudentById(state, studentId);
    if (!student) return { cash: 0, savings: 0, stocks: 0, total: 0 };
    const savings = state.savingsSubscriptions
      .filter((s) => s.studentId === studentId && s.status === 'ACTIVE')
      .reduce((sum, s) => sum + s.principal, 0);
    const stocks = state.holdings
      .filter((h) => h.studentId === studentId)
      .reduce((sum, h) => {
        const stk = state.stocks.find((s) => s.id === h.stockId);
        return sum + (stk ? stk.price * h.shares : 0);
      }, 0);
    return {
      cash: student.balance,
      savings,
      stocks,
      total: student.balance + savings + stocks,
    };
  }

  window.EconomyEngine = {
    getActiveClass,
    getClassStudents,
    getStudentById,
    updateClassSettings,
    createNewClass,
    addStudent,
    bulkImportStudents,
    resetStudentPin,
    removeStudent,
    saveJob,
    assignJob,
    applyForJob,
    resolveJobApplication,
    runBatchPayroll,
    grantOrFineStudents,
    transferBetweenStudents,
    spendTreasury,
    createSavingsProduct,
    subscribeSavings,
    claimOrCancelSavings,
    saveStoreItem,
    purchaseStoreItem,
    requestCouponUse,
    approveCouponUse,
    createOrUpdateStock,
    tradeStock,
    addNews,
    getStudentTotalAssets,
  };
})();
