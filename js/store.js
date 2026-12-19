(function () {
  const STORAGE_KEY = 'classroom_economy_v1';

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function daysAgoIso(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }

  function daysLaterIso(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString();
  }

  function createDemoData() {
    const classId = 'cls_demo_52';
    const students = [
      { id: 'stu_1', classId, number: 1, name: '김민준', pin: '0000', jobId: 'job_1', balance: 1850, creditScore: 100, active: true },
      { id: 'stu_2', classId, number: 2, name: '이서연', pin: '0000', jobId: 'job_2', balance: 2400, creditScore: 100, active: true },
      { id: 'stu_3', classId, number: 3, name: '박도윤', pin: '0000', jobId: 'job_3', balance: 1320, creditScore: 95, active: true },
      { id: 'stu_4', classId, number: 4, name: '최지우', pin: '0000', jobId: 'job_4', balance: 3100, creditScore: 100, active: true },
      { id: 'stu_5', classId, number: 5, name: '정하은', pin: '0000', jobId: 'job_5', balance: 950, creditScore: 90, active: true },
      { id: 'stu_6', classId, number: 6, name: '강현우', pin: '0000', jobId: null, balance: 1500, creditScore: 100, active: true },
    ];

    const jobs = [
      { id: 'job_1', classId, title: '환경미화원', description: '교실 청소 및 분리수거 점검', salary: 500, payCycle: '주급', capacity: 2 },
      { id: 'job_2', classId, title: '은행원', description: '예·적금 안내 및 통장 정리 도우미', salary: 550, payCycle: '주급', capacity: 1 },
      { id: 'job_3', classId, title: '우체부', description: '가정통신문 및 학습지 배부', salary: 450, payCycle: '주급', capacity: 2 },
      { id: 'job_4', classId, title: '학급기자', description: '학급 신문 작성 및 경제 뉴스 취재', salary: 500, payCycle: '주급', capacity: 1 },
      { id: 'job_5', classId, title: '에너지지킴이', description: '이동 수업 시 소등 및 전자기기 관리', salary: 400, payCycle: '주급', capacity: 2 },
    ];

    const savingsProducts = [
      {
        id: 'sav_1',
        classId,
        name: '새싹 정기예금 (2주)',
        interestRate: 10,
        termDays: 14,
        minAmount: 300,
        maxAmount: 3000,
        earlyRate: 2,
        active: true,
      },
      {
        id: 'sav_2',
        classId,
        name: '든든 만기적금 (4주)',
        interestRate: 20,
        termDays: 28,
        minAmount: 500,
        maxAmount: 5000,
        earlyRate: 3,
        active: true,
      },
    ];

    const savingsSubscriptions = [
      {
        id: 'sub_1',
        classId,
        studentId: 'stu_2',
        productId: 'sav_1',
        productName: '새싹 정기예금 (2주)',
        principal: 1000,
        interestRate: 10,
        earlyRate: 2,
        startDate: daysAgoIso(15),
        maturityDate: daysAgoIso(1),
        status: 'ACTIVE', // ACTIVE, CLAIMED, CANCELLED
      },
      {
        id: 'sub_2',
        classId,
        studentId: 'stu_1',
        productId: 'sav_1',
        productName: '새싹 정기예금 (2주)',
        principal: 500,
        interestRate: 10,
        earlyRate: 2,
        startDate: daysAgoIso(5),
        maturityDate: daysLaterIso(9),
        status: 'ACTIVE',
      },
    ];

    const storeItems = [
      { id: 'itm_1', classId, name: '자리 바꾸기 우선권', description: '다음 자리 배치 시 원하는 자리 선택', price: 1500, stock: 5, limitPerStudent: 1, active: true },
      { id: 'itm_2', classId, name: '숙제 1회 면제권', description: '단기 과제 1회 면제 (수행평가 제외)', price: 2000, stock: 3, limitPerStudent: 1, active: true },
      { id: 'itm_3', classId, name: '보드게임 자유시간 20분', description: '점심/창체 시간 보드게임 이용권', price: 800, stock: 10, limitPerStudent: 3, active: true },
      { id: 'itm_4', classId, name: '칭찬 간식 쿠폰', description: '학급 간식 창고에서 간식 1개 교환', price: 400, stock: 20, limitPerStudent: 5, active: true },
      { id: 'itm_5', classId, name: '1일 급식 먼저 먹기권', description: '점심시간 우선 배식권', price: 600, stock: 6, limitPerStudent: 2, active: true },
    ];

    const coupons = [
      {
        id: 'cpn_1',
        classId,
        studentId: 'stu_1',
        itemId: 'itm_4',
        itemName: '칭찬 간식 쿠폰',
        pricePaid: 400,
        status: 'REQUESTED', // OWNED, REQUESTED, USED
        purchasedAt: daysAgoIso(2),
        requestedAt: daysAgoIso(1),
        usedAt: null,
      },
      {
        id: 'cpn_2',
        classId,
        studentId: 'stu_4',
        itemId: 'itm_3',
        itemName: '보드게임 자유시간 20분',
        pricePaid: 800,
        status: 'OWNED',
        purchasedAt: daysAgoIso(1),
        requestedAt: null,
        usedAt: null,
      },
    ];

    const stocks = [
      {
        id: 'stk_1',
        classId,
        ticker: 'HOMEWORK',
        name: '우리반 과제완주 지수',
        price: 120,
        prevPrice: 100,
        description: '학급 전체 숙제 제출률에 따라 변동',
        history: [100, 105, 110, 120],
        updatedAt: daysAgoIso(1),
      },
      {
        id: 'stk_2',
        classId,
        ticker: 'CLEAN',
        name: '깨끗한 교실 에너지',
        price: 85,
        prevPrice: 95,
        description: '교실 청결·분리수거 점수 연동',
        history: [90, 95, 95, 85],
        updatedAt: daysAgoIso(1),
      },
      {
        id: 'stk_3',
        classId,
        ticker: 'BOOK',
        name: '아침독서 출판사',
        price: 150,
        prevPrice: 140,
        description: '아침 독서 및 독후감 참여도 연동',
        history: [130, 135, 140, 150],
        updatedAt: daysAgoIso(1),
      },
    ];

    const holdings = [
      { id: 'hld_1', classId, studentId: 'stu_4', stockId: 'stk_1', shares: 5, avgCost: 105 },
      { id: 'hld_2', classId, studentId: 'stu_2', stockId: 'stk_3', shares: 3, avgCost: 140 },
    ];

    const news = [
      {
        id: 'nws_1',
        classId,
        title: '이번 주 과제 제출률 96% 달성! 과제완주 지수 상승',
        content: '모든 친구들이 알림장을 잘 챙겨서 과제완주 지수가 20% 올랐습니다. 다음 주에도 꾸준히 참여해 주세요!',
        category: '증시',
        createdAt: daysAgoIso(1),
      },
      {
        id: 'nws_2',
        classId,
        title: '국고 활용 안내: 월말 학급 간식 파티 예정',
        content: '현재까지 모인 세금으로 다음 주 금요일 학급 간식 파티를 진행할 예정입니다.',
        category: '국고',
        createdAt: daysAgoIso(3),
      },
    ];

    const ledger = [
      { id: 'tx_1', classId, studentId: 'stu_1', accountType: 'STUDENT', type: 'INITIAL', amount: 1500, balanceAfter: 1500, memo: '학기 초 초기 지원금', createdAt: daysAgoIso(10) },
      { id: 'tx_2', classId, studentId: 'stu_1', accountType: 'STUDENT', type: 'PAYROLL', amount: 450, balanceAfter: 1950, memo: '환경미화원 주급 (세후)', createdAt: daysAgoIso(7) },
      { id: 'tx_3', classId, studentId: 'stu_1', accountType: 'STUDENT', type: 'SAVINGS_DEPOSIT', amount: -500, balanceAfter: 1450, memo: '새싹 정기예금 (2주) 가입', createdAt: daysAgoIso(5) },
      { id: 'tx_4', classId, studentId: 'stu_1', accountType: 'STUDENT', type: 'BONUS', amount: 800, balanceAfter: 2250, memo: '모둠 발표 우수 보너스', createdAt: daysAgoIso(3) },
      { id: 'tx_5', classId, studentId: 'stu_1', accountType: 'STUDENT', type: 'STORE_BUY', amount: -400, balanceAfter: 1850, memo: '상점 구매: 칭찬 간식 쿠폰', createdAt: daysAgoIso(2) },
      { id: 'tx_6', classId, studentId: null, accountType: 'TREASURY', type: 'TAX_INCOME', amount: 300, balanceAfter: 1450, memo: '주급 소득세 원천징수 (6명)', createdAt: daysAgoIso(7) },
      { id: 'tx_7', classId, studentId: null, accountType: 'TREASURY', type: 'TREASURY_SPEND', amount: -350, balanceAfter: 1100, memo: '학급 보드게임 비품 구매', createdAt: daysAgoIso(4) },
    ];

    const jobApplications = [
      { id: 'app_1', classId, studentId: 'stu_6', jobId: 'job_1', reason: '교실 정리를 꼼꼼히 잘할 수 있습니다!', status: 'PENDING', createdAt: daysAgoIso(1) },
    ];

    return {
      version: 1,
      activeClassId: classId,
      classes: [
        {
          id: classId,
          name: '5학년 2반',
          code: 'CLASS52',
          teacherName: '김선생님',
          teacherPin: '1234',
          currencyName: '미소',
          initialBalance: 1500,
          incomeTaxRate: 10, // %
          salesTaxRate: 5,   // %
          allowTransfers: true,
          dailyTransferLimit: 1000,
          treasuryBalance: 1100,
          createdAt: daysAgoIso(14),
        },
      ],
      students,
      jobs,
      jobApplications,
      savingsProducts,
      savingsSubscriptions,
      storeItems,
      coupons,
      stocks,
      holdings,
      news,
      ledger,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const demo = createDemoData();
        saveState(demo);
        return demo;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.classes) || parsed.classes.length === 0) {
        const demo = createDemoData();
        saveState(demo);
        return demo;
      }
      return parsed;
    } catch (e) {
      const demo = createDemoData();
      saveState(demo);
      return demo;
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function resetToDemo() {
    const demo = createDemoData();
    saveState(demo);
    return demo;
  }

  function formatMoney(amount, currencyName) {
    const num = Number(amount || 0);
    return `${num.toLocaleString('ko-KR')} ${currencyName || '미소'}`;
  }

  function formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd} ${hh}:${min}`;
  }

  function formatShortDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  window.AppStore = {
    uid,
    nowIso,
    daysLaterIso,
    loadState,
    saveState,
    resetToDemo,
    formatMoney,
    formatDate,
    formatShortDate,
  };
})();
