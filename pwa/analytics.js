/* Modular Analytics, Deltas, Forecasting, Day-Grouping, Advanced Filtering & UTF-8 BOM CSV Export */
window.SmartAnalytics = (() => {
  const { SHORT_MONTHS, MONTHS_RO, getCategory } = window.SmartTheme;

  function inMonth(ts, y, m) {
    const d = new Date(Number(ts));
    return d.getFullYear() === y && d.getMonth() === m;
  }

  function daysInMonthOf(y, m) {
    return new Date(y, m + 1, 0).getDate();
  }

  function elapsedAndTotalDays(y, m) {
    const now = new Date();
    const total = daysInMonthOf(y, m);
    if (now.getFullYear() === y && now.getMonth() === m) {
      const elapsed = Math.max(1, now.getDate());
      const remaining = Math.max(1, total - now.getDate() + 1);
      return { elapsed, remaining, total, isCurrentMonth: true };
    }
    const isPast = y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth());
    return { elapsed: isPast ? total : 1, remaining: total, total, isCurrentMonth: false };
  }

  function pctDelta(current, previous) {
    const cur = Number(current) || 0;
    const prev = Number(previous) || 0;
    if (prev <= 0.005) return cur > 0.005 ? null : 0;
    return Math.round(((cur - prev) / prev) * 100);
  }

  function filterByScope(transactions, scope) {
    if (scope === 'MEAL_VOUCHERS') return transactions.filter((t) => t.wallet === 'MEAL_VOUCHERS');
    if (scope === 'COMBINED') return transactions.slice();
    return transactions.filter((t) => (t.wallet || 'MAIN') === 'MAIN');
  }

  function computeCategoryStats(txs, prevTxs) {
    const byCat = {};
    const prevByCat = {};
    txs.filter((t) => t.type === 'EXPENSE').forEach((t) => {
      byCat[t.category] = (byCat[t.category] || 0) + Number(t.amount);
    });
    prevTxs.filter((t) => t.type === 'EXPENSE').forEach((t) => {
      prevByCat[t.category] = (prevByCat[t.category] || 0) + Number(t.amount);
    });
    const totalExp = Object.values(byCat).reduce((s, v) => s + v, 0);
    const list = Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .map(([id, amount]) => {
        const cat = getCategory(id, 'EXPENSE');
        const prevAmount = prevByCat[id] || 0;
        return {
          id,
          label: cat.label,
          emoji: cat.emoji,
          color: cat.color,
          amount,
          prevAmount,
          deltaPct: pctDelta(amount, prevAmount),
          pct: totalExp > 0 ? amount / totalExp : 0,
        };
      });
    return { byCat, prevByCat, totalExp, list };
  }

  function computePeriodReport(transactions, year, monthIndex, scope = 'MAIN', monthlyBudget = 0) {
    const scoped = filterByScope(transactions, scope);
    const curTx = scoped
      .filter((t) => inMonth(t.timestamp, year, monthIndex))
      .sort((a, b) => b.timestamp - a.timestamp);
    const prevDate = new Date(year, monthIndex - 1, 1);
    const prevTx = scoped.filter((t) => inMonth(t.timestamp, prevDate.getFullYear(), prevDate.getMonth()));

    const income = curTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const expenses = curTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
    const balance = income - expenses;
    const prevIncome = prevTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const prevExpenses = prevTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
    const prevBalance = prevIncome - prevExpenses;

    const savingsRate = income > 0 ? Math.max(-100, Math.min(100, Math.round((balance / income) * 100))) : 0;
    const prevSavingsRate = prevIncome > 0 ? Math.max(-100, Math.min(100, Math.round((prevBalance / prevIncome) * 100))) : 0;

    const { elapsed, remaining, total, isCurrentMonth } = elapsedAndTotalDays(year, monthIndex);
    const avgDailyExpense = expenses / elapsed;
    const prevAvgDailyExpense = prevExpenses / daysInMonthOf(prevDate.getFullYear(), prevDate.getMonth());
    const projectedExpenses = isCurrentMonth ? avgDailyExpense * total : expenses;
    const projectedBalance = income - projectedExpenses;
    const dailyAllowance = monthlyBudget > 0 ? Math.max(0, monthlyBudget - expenses) / remaining : 0;

    const { byCat, prevByCat, list: topCategories } = computeCategoryStats(curTx, prevTx);
    const topExpenses = curTx
      .filter((t) => t.type === 'EXPENSE')
      .sort((a, b) => Number(b.amount) - Number(a.amount))
      .slice(0, 3);

    const monthlyComparisons = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(year, monthIndex - offset, 1);
      const txs = scoped.filter((t) => inMonth(t.timestamp, d.getFullYear(), d.getMonth()));
      const inc = txs.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
      const exp = txs.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
      monthlyComparisons.push({
        year: d.getFullYear(),
        monthIndex: d.getMonth(),
        label: SHORT_MONTHS[d.getMonth()],
        fullLabel: `${MONTHS_RO[d.getMonth()]} ${d.getFullYear()}`,
        income: inc,
        expense: exp,
        net: inc - exp,
        savingsRate: inc > 0 ? Math.max(-100, Math.min(100, Math.round(((inc - exp) / inc) * 100))) : 0,
      });
    }

    // Biggest category increase for smart AI prompt chips
    const biggestIncrease = topCategories
      .filter((c) => c.deltaPct !== null && c.deltaPct > 10 && c.amount >= 50)
      .sort((a, b) => b.deltaPct - a.deltaPct)[0] || null;

    return {
      scope,
      monthLabel: `${MONTHS_RO[monthIndex]} ${year}`,
      prevMonthLabel: `${MONTHS_RO[prevDate.getMonth()]}`,
      monthTx: curTx,
      income,
      expenses,
      balance,
      savingsRate,
      prevIncome,
      prevExpenses,
      prevBalance,
      prevSavingsRate,
      deltas: {
        incomePct: pctDelta(income, prevIncome),
        incomeAbs: income - prevIncome,
        expensePct: pctDelta(expenses, prevExpenses),
        expenseAbs: expenses - prevExpenses,
        balanceAbs: balance - prevBalance,
        savingsRatePts: savingsRate - prevSavingsRate,
        dailyPct: pctDelta(avgDailyExpense, prevAvgDailyExpense),
      },
      elapsedDays: elapsed,
      remainingDays: remaining,
      totalDays: total,
      isCurrentMonth,
      avgDailyExpense,
      prevAvgDailyExpense,
      projectedExpenses,
      projectedBalance,
      dailyAllowance,
      byCat,
      prevByCat,
      topCategories,
      topExpenses,
      monthlyComparisons,
      biggestIncrease,
    };
  }

  function computeVoucherPacing(voucherAllTx, year, monthIndex, prefs) {
    const balance = voucherAllTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0)
      - voucherAllTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
    const monthTx = voucherAllTx
      .filter((t) => inMonth(t.timestamp, year, monthIndex))
      .sort((a, b) => b.timestamp - a.timestamp);
    const monthIncome = monthTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const monthExpenses = monthTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);

    const loadDay = Math.max(1, Math.min(31, Math.round(Number(prefs.voucherLoadDay) || 10)));
    const monthlyTarget = Math.max(0, Number(prefs.voucherMonthlyTarget) || 0);
    const defaultValue = Math.max(1, Number(prefs.voucherDefaultValue) || 40);
    const defaultDays = Math.max(1, Math.min(31, Math.round(Number(prefs.voucherDefaultDays) || 21)));

    const now = new Date();
    let nextLoad = new Date(now.getFullYear(), now.getMonth(), Math.min(loadDay, daysInMonthOf(now.getFullYear(), now.getMonth())), 9, 0, 0, 0);
    if (nextLoad.getTime() <= now.getTime() - 43200000) {
      const nm = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      nextLoad = new Date(nm.getFullYear(), nm.getMonth(), Math.min(loadDay, daysInMonthOf(nm.getFullYear(), nm.getMonth())), 9, 0, 0, 0);
    }
    const daysUntilLoad = Math.max(1, Math.ceil((nextLoad.getTime() - now.getTime()) / 86400000));
    const safeDailyVoucher = balance > 0 ? balance / daysUntilLoad : 0;

    const basePool = monthlyTarget > 0 ? monthlyTarget : (monthIncome > 0 ? monthIncome : defaultValue * defaultDays);
    const spentPct = basePool > 0 ? Math.min(100, Math.round((monthExpenses / basePool) * 100)) : 0;
    const lowBalanceAlert = balance > 0 && balance < defaultValue * 3;
    const loadSoonAlert = daysUntilLoad <= 3;

    return {
      balance,
      monthTx,
      monthIncome,
      monthExpenses,
      loadDay,
      daysUntilLoad,
      nextLoadTimestamp: nextLoad.getTime(),
      safeDailyVoucher,
      monthlyTarget,
      basePool,
      spentPct,
      defaultValue,
      defaultDays,
      lowBalanceAlert,
      loadSoonAlert,
    };
  }

  function formatDayHeader(ts) {
    const d = new Date(Number(ts));
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Astăzi';
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Ieri';
    return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }

  function dayKey(ts) {
    const d = new Date(Number(ts));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function groupTransactionsByDay(list) {
    const map = new Map();
    for (const t of list) {
      const key = dayKey(t.timestamp);
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: formatDayHeader(t.timestamp),
          items: [],
          income: 0,
          expense: 0,
          net: 0,
        });
      }
      const g = map.get(key);
      g.items.push(t);
      const amt = Number(t.amount) || 0;
      if (t.type === 'INCOME') g.income += amt;
      else g.expense += amt;
      g.net = g.income - g.expense;
    }
    return Array.from(map.values());
  }

  function filterAndSortTransactions(transactions, filters, activeMonth) {
    const q = String(filters.search || '').trim().toLowerCase();
    const minAmt = filters.minAmount !== '' && filters.minAmount !== null && filters.minAmount !== undefined
      ? Number(filters.minAmount)
      : null;
    const maxAmt = filters.maxAmount !== '' && filters.maxAmount !== null && filters.maxAmount !== undefined
      ? Number(filters.maxAmount)
      : null;
    const nowMs = Date.now();
    const fromMs = filters.dateFrom ? new Date(`${filters.dateFrom}T00:00:00`).getTime() : null;
    const toMs = filters.dateTo ? new Date(`${filters.dateTo}T23:59:59`).getTime() : null;

    const filtered = transactions.filter((t) => {
      if (filters.wallet !== 'ALL' && (t.wallet || 'MAIN') !== filters.wallet) return false;
      if (filters.type !== 'ALL' && t.type !== filters.type) return false;
      if (filters.category && t.category !== filters.category) return false;
      const amt = Number(t.amount) || 0;
      if (minAmt !== null && Number.isFinite(minAmt) && amt < minAmt) return false;
      if (maxAmt !== null && Number.isFinite(maxAmt) && amt > maxAmt) return false;

      if (filters.dateRange === 'MONTH' && activeMonth) {
        if (!inMonth(t.timestamp, activeMonth.year, activeMonth.index)) return false;
      } else if (filters.dateRange === '30D') {
        if (t.timestamp < nowMs - 30 * 86400000) return false;
      } else if (filters.dateRange === 'CUSTOM') {
        if (fromMs && t.timestamp < fromMs) return false;
        if (toMs && t.timestamp > toMs) return false;
      }

      if (q) {
        const cat = getCategory(t.category, t.type);
        const hay = `${t.title || ''} ${t.note || ''} ${cat.label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortBy = filters.sort || 'NEWEST';
    filtered.sort((a, b) => {
      if (sortBy === 'OLDEST') return a.timestamp - b.timestamp;
      if (sortBy === 'AMOUNT_DESC') return Number(b.amount) - Number(a.amount);
      if (sortBy === 'AMOUNT_ASC') return Number(a.amount) - Number(b.amount);
      return b.timestamp - a.timestamp;
    });
    return filtered;
  }

  function csvCell(val) {
    const s = String(val ?? '').replace(/"/g, '""');
    return /[",\r\n;]/.test(s) ? `"${s}"` : s;
  }

  function buildCsvReport(transactions, currency) {
    const header = ['Data', 'Ora', 'Tip', 'Portofel', 'Categorie', 'Descriere', 'Suma', 'Moneda', 'Recurenta', 'Notita'];
    const lines = [header.join(';')];
    transactions.forEach((t) => {
      const d = new Date(Number(t.timestamp));
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const cat = getCategory(t.category, t.type);
      const signed = t.type === 'INCOME' ? Number(t.amount) : -Number(t.amount);
      lines.push([
        dateStr,
        timeStr,
        t.type === 'INCOME' ? 'Venit' : 'Cheltuiala',
        t.wallet === 'MEAL_VOUCHERS' ? 'Bonuri de masă' : 'Principal',
        cat.label,
        t.title || '',
        signed.toFixed(2).replace('.', ','),
        currency || 'RON',
        t.isRecurring ? 'Da' : 'Nu',
        t.note || '',
      ].map(csvCell).join(';'));
    });
    // UTF-8 BOM guarantees proper Romanian diacritics in Excel / Google Sheets
    return `\uFEFF${lines.join('\r\n')}`;
  }

  async function downloadOrShareCsv(csvText, filename) {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    try {
      const file = new File([blob], filename, { type: 'text/csv' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Raport Smart Money' });
        return 'shared';
      }
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  return {
    inMonth,
    pctDelta,
    computePeriodReport,
    computeVoucherPacing,
    groupTransactionsByDay,
    filterAndSortTransactions,
    buildCsvReport,
    downloadOrShareCsv,
  };
})();
