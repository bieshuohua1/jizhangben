/* ============================================================
   记账本 - 应用逻辑
   存储: localStorage (浏览器本地存储)
   备份: JSON / CSV 文件导出
   ============================================================ */

const STORAGE_KEY = 'jizhangben_data';

// ---- 分类定义 ----
const CATEGORIES = {
    income: [
        { name: '工资', icon: '💼', color: '#00c853' },
        { name: '奖金', icon: '🎁', color: '#00e676' },
        { name: '投资', icon: '📈', color: '#2979ff' },
        { name: '兼职', icon: '💻', color: '#7c4dff' },
        { name: '退款', icon: '↩️', color: '#00bcd4' },
        { name: '红包', icon: '🧧', color: '#ff6d00' },
        { name: '其它收入', icon: '💵', color: '#4caf50' },
    ],
    expense: [
        { name: '餐饮', icon: '🍜', color: '#ff6d00' },
        { name: '购物', icon: '🛒', color: '#ff1744' },
        { name: '交通', icon: '🚇', color: '#2979ff' },
        { name: '住房', icon: '🏠', color: '#7c4dff' },
        { name: '娱乐', icon: '🎮', color: '#d500f9' },
        { name: '医疗', icon: '🏥', color: '#ff3d00' },
        { name: '教育', icon: '📚', color: '#ff9100' },
        { name: '通讯', icon: '📱', color: '#00bcd4' },
        { name: '水电', icon: '💡', color: '#ffab00' },
        { name: '日用', icon: '🧴', color: '#8d6e63' },
        { name: '社交', icon: '🎉', color: '#e91e63' },
        { name: '宠物', icon: '🐱', color: '#ff6e40' },
        { name: '其它支出', icon: '💸', color: '#546e7a' },
    ]
};

// ---- 工具函数 ----
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }
function fmt(money) { return (money >= 0 ? '¥' : '-¥') + Math.abs(money).toFixed(2); }

// ---- 数据层 ----
let transactions = [];
let editingId = null;       // 正在编辑的记录 ID
let confirmCallback = null; // 确认弹窗回调

function loadData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        transactions = raw ? JSON.parse(raw) : [];
    } catch {
        transactions = [];
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

function getMonthLabel(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

// ---- 交易 CRUD ----
function addTransaction(t) {
    transactions.push({
        id: generateId(),
        type: t.type,          // 'income' | 'expense'
        category: t.category,
        amount: Math.round(parseFloat(t.amount) * 100) / 100,
        date: t.date,
        note: t.note || '',
        createdAt: Date.now(),
    });
    saveData();
}

function updateTransaction(id, t) {
    const idx = transactions.findIndex(tx => tx.id === id);
    if (idx === -1) return false;
    transactions[idx].type = t.type;
    transactions[idx].category = t.category;
    transactions[idx].amount = Math.round(parseFloat(t.amount) * 100) / 100;
    transactions[idx].date = t.date;
    transactions[idx].note = t.note || '';
    saveData();
    return true;
}

function deleteTransaction(id) {
    transactions = transactions.filter(tx => tx.id !== id);
    saveData();
}

// ---- 查询 ----
function getTransactionsByMonth(month) {
    return transactions.filter(tx => getMonthLabel(tx.date) === month);
}

function getAllMonths() {
    const set = new Set();
    transactions.forEach(tx => set.add(getMonthLabel(tx.date)));
    return [...set].sort().reverse();
}

function getMonthSummary(month) {
    const txs = getTransactionsByMonth(month);
    const income = txs.filter(tx => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0);
    const expense = txs.filter(tx => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0);
    return { income, expense, balance: income - expense };
}

function getCategoryBreakdown(month, type) {
    const txs = getTransactionsByMonth(month).filter(tx => tx.type === type);
    const map = {};
    let total = 0;
    txs.forEach(tx => {
        map[tx.category] = (map[tx.category] || 0) + tx.amount;
        total += tx.amount;
    });
    const cats = CATEGORIES[type];
    return cats
        .map(c => ({ ...c, amount: map[c.name] || 0, percent: total ? ((map[c.name] || 0) / total * 100) : 0 }))
        .filter(c => c.amount > 0)
        .sort((a, b) => b.amount - a.amount);
}

// ---- 当前月份 ----
let currentMonth = todayStr().slice(0, 7);

// ============================================================
// 渲染
// ============================================================

function renderAll() {
    renderSummaryCards();
    renderTransactionList();
    renderFilterMonth();
    renderOverview();
}

function renderSummaryCards() {
    const s = getMonthSummary(currentMonth);
    $('#monthIncome').textContent = fmt(s.income);
    $('#monthExpense').textContent = fmt(s.expense);
    $('#monthBalance').textContent = fmt(s.balance);
    $('#currentMonth').textContent = currentMonth.replace('-', '年') + '月';
}

// ---- 账单列表 ----
function renderTransactionList() {
    const container = $('#transactionList');
    const typeFilter = $('#filterType').value;
    const catFilter = $('#filterCategory').value;
    const searchFilter = $('#filterSearch').value.toLowerCase();

    let txs = getTransactionsByMonth(currentMonth);

    // 筛选
    if (typeFilter !== 'all') txs = txs.filter(tx => tx.type === typeFilter);
    if (catFilter !== 'all') txs = txs.filter(tx => tx.category === catFilter);
    if (searchFilter) txs = txs.filter(tx => tx.note.toLowerCase().includes(searchFilter));

    // 按日期降序
    txs.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
    });

    if (txs.length === 0) {
        container.innerHTML = '<div class="empty-state">暂无账单记录 📝</div>';
        return;
    }

    container.innerHTML = txs.map(tx => {
        const cat = CATEGORIES[tx.type].find(c => c.name === tx.category);
        const icon = cat ? cat.icon : '❓';
        const txnColor = cat ? cat.color : '#999';
        const isIncome = tx.type === 'income';
        const sign = isIncome ? '' : '-';
        return `
            <div class="txn-item">
                <div class="txn-icon" style="background:${txnColor}15;color:${txnColor}">${icon}</div>
                <div class="txn-info">
                    <div class="txn-category">${tx.category}</div>
                    <div class="txn-meta">
                        <span>${tx.date}</span>
                        ${tx.note ? '<span>' + escHtml(tx.note) + '</span>' : ''}
                    </div>
                </div>
                <div class="txn-amount ${tx.type}">${sign}¥${tx.amount.toFixed(2)}</div>
                <div class="txn-actions">
                    <button class="btn-sm" data-edit="${tx.id}">编辑</button>
                    <button class="btn-sm danger" data-del="${tx.id}">删除</button>
                </div>
            </div>
        `;
    }).join('');

    // 绑定编辑/删除事件
    container.querySelectorAll('[data-edit]').forEach(btn => {
        btn.addEventListener('click', () => openEditModal(btn.dataset.edit));
    });
    container.querySelectorAll('[data-del]').forEach(btn => {
        btn.addEventListener('click', () => confirmDelete(btn.dataset.del));
    });
}

function escHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
}

// ---- 筛选下拉 ----
function renderFilterMonth() {
    const sel = $('#filterMonth');
    const months = getAllMonths();
    sel.innerHTML = '<option value="all">全部月份</option>' +
        months.map(m => {
            const label = m.replace('-', '年') + '月';
            const selected = m === currentMonth ? ' selected' : '';
            return `<option value="${m}"${selected}>${label}</option>`;
        }).join('');
}

function updateCategoryFilter() {
    const typeFilter = $('#filterType').value;
    const sel = $('#filterCategory');
    sel.innerHTML = '<option value="all">全部分类</option>' +
        (typeFilter === 'all'
            ? [...CATEGORIES.income, ...CATEGORIES.expense]
            : CATEGORIES[typeFilter]
        ).map(c => `<option value="${c.name}">${c.icon} ${c.name}</option>`).join('');
}

function updateModalCategories(type) {
    const sel = $('#inputCategory');
    sel.innerHTML = CATEGORIES[type].map(c =>
        `<option value="${c.name}">${c.icon} ${c.name}</option>`
    ).join('');
}

// ---- 统计页 ----
function renderOverview() {
    drawTrendChart();
    drawCategoryChart();
    renderCategoryBreakdown();
}

function drawTrendChart() {
    const canvas = $('#trendChart');
    const ctx = canvas.getContext('2d');

    // 取最近 6 个月
    const months = [];
    const [y, m] = currentMonth.split('-').map(Number);
    for (let i = 5; i >= 0; i--) {
        let my = y, mm = m - i;
        if (mm <= 0) { mm += 12; my--; }
        months.push(my + '-' + String(mm).padStart(2, '0'));
    }

    const incomeData = months.map(m => getMonthSummary(m).income);
    const expenseData = months.map(m => getMonthSummary(m).expense);
    const maxVal = Math.max(...incomeData, ...expenseData, 1);

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width - 40;
    const h = 200;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.scale(dpr, dpr);

    const pad = { top: 20, right: 20, bottom: 30, left: 50 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.strokeStyle = '#e8ecf1';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = pad.top + (ph / 4) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = '#999';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('¥' + Math.round(maxVal * (1 - i / 4)), pad.left - 6, y + 3);
    }

    // 折线
    const stepX = pw / (months.length - 1 || 1);
    drawLine(ctx, incomeData, stepX, pad, ph, maxVal, '#00c853');
    drawLine(ctx, expenseData, stepX, pad, ph, maxVal, '#ff1744');

    // X 轴标签
    ctx.fillStyle = '#999';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    months.forEach((m, i) => {
        const short = m.slice(2).replace('-', '.');
        ctx.fillText(short, pad.left + stepX * i, h - pad.bottom + 16);
    });

    // 图例
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00c853';
    ctx.fillRect(pad.left, 4, 10, 10);
    ctx.fillStyle = '#333';
    ctx.fillText('收入', pad.left + 14, 13);

    ctx.fillStyle = '#ff1744';
    ctx.fillRect(pad.left + 60, 4, 10, 10);
    ctx.fillStyle = '#333';
    ctx.fillText('支出', pad.left + 74, 13);
}

function drawLine(ctx, data, stepX, pad, ph, maxVal, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    data.forEach((v, i) => {
        const x = pad.left + stepX * i;
        const y = pad.top + ph - (v / maxVal) * ph;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();

    // 数据点
    ctx.fillStyle = color;
    data.forEach((v, i) => {
        const x = pad.left + stepX * i;
        const y = pad.top + ph - (v / maxVal) * ph;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawCategoryChart() {
    const canvas = $('#categoryChart');
    const ctx = canvas.getContext('2d');

    const breakdown = getCategoryBreakdown(currentMonth, 'expense');
    if (breakdown.length === 0) {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = 200 * dpr;
        canvas.height = 200 * dpr;
        canvas.style.width = '200px';
        canvas.style.height = '200px';
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#999';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('暂无支出数据', 100, 100);
        return;
    }

    const dpr = window.devicePixelRatio || 1;
    const size = 200;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);

    const cx = size / 2, cy = size / 2, r = 80;
    ctx.clearRect(0, 0, size, size);

    let angle = -Math.PI / 2;
    breakdown.forEach(cat => {
        const slice = (cat.percent / 100) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + slice);
        ctx.closePath();
        ctx.fillStyle = cat.color;
        ctx.fill();
        angle += slice;
    });

    // 中间文字
    const total = breakdown.reduce((s, c) => s + c.amount, 0);
    ctx.fillStyle = '#333';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('总支出', cx, cy - 6);
    ctx.fillText('¥' + total.toFixed(0), cx, cy + 16);
}

function renderCategoryBreakdown() {
    const container = $('#categoryBreakdown');
    const breakdown = getCategoryBreakdown(currentMonth, 'expense');

    if (breakdown.length === 0) {
        container.innerHTML = '<div style="text-align:center;color:#999;padding:20px;">本月暂无支出</div>';
        return;
    }

    container.innerHTML = breakdown.map(c => `
        <div class="cat-row">
            <div class="cat-row-left">
                <span class="cat-color" style="background:${c.color}"></span>
                <span class="cat-name">${c.icon} ${c.name}</span>
            </div>
            <div>
                <span class="cat-amount" style="color:${c.color}">¥${c.amount.toFixed(2)}</span>
                <span class="cat-percent">${c.percent.toFixed(1)}%</span>
            </div>
        </div>
    `).join('');
}

// ============================================================
// 弹窗
// ============================================================

function openAddModal() {
    editingId = null;
    $('#modalTitle').textContent = '记一笔';
    $('#editId').value = '';
    setModalType('expense');
    $('#inputAmount').value = '';
    $('#inputDate').value = todayStr();
    $('#inputNote').value = '';
    $('#modalOverlay').classList.remove('hidden');
}

function openEditModal(id) {
    const tx = transactions.find(tx => tx.id === id);
    if (!tx) return;
    editingId = id;
    $('#modalTitle').textContent = '编辑账单';
    $('#editId').value = id;
    setModalType(tx.type);
    $('#inputAmount').value = tx.amount;
    $('#inputCategory').value = tx.category;
    $('#inputDate').value = tx.date;
    $('#inputNote').value = tx.note;
    $('#modalOverlay').classList.remove('hidden');
}

function closeModal() {
    $('#modalOverlay').classList.add('hidden');
    editingId = null;
}

function setModalType(type) {
    $$('.type-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.type === type);
    });
    updateModalCategories(type);
}

function confirmDelete(id) {
    const tx = transactions.find(tx => tx.id === id);
    if (!tx) return;
    $('#confirmTitle').textContent = '删除确认';
    $('#confirmMsg').textContent = `确定删除 "${tx.category} ¥${tx.amount.toFixed(2)}" 这条记录吗？`;
    $('#confirmOverlay').classList.remove('hidden');
    confirmCallback = () => {
        deleteTransaction(id);
        renderAll();
    };
}

// ============================================================
// 备份文件存储路径
// ============================================================
const APP_FOLDER = (function() {
    // 尝试推断应用文件夹路径（仅本地 file:// 协议下生效）
    if (window.location.protocol === 'file:') {
        const path = decodeURIComponent(window.location.href.replace('file:///', ''));
        const folder = path.replace(/\/index\.html$/, '').replace(/\//g, '\\');
        return folder;
    }
    return '未知 (非本地文件打开)';
})();

// ============================================================
// 导出 / 导入
// ============================================================

async function exportJSON() {
    const filename = '记账本备份_' + todayStr() + '.json';
    const content = JSON.stringify(transactions, null, 2);
    await saveToFile(filename, content, 'application/json');
}

async function exportCSV() {
    const header = '类型,分类,金额,日期,备注';
    const rows = transactions.map(tx => {
        const type = tx.type === 'income' ? '收入' : '支出';
        return [type, tx.category, tx.amount.toFixed(2), tx.date, `"${tx.note}"`].join(',');
    });
    const csv = '﻿' + header + '\n' + rows.join('\n');  // BOM for Excel
    const filename = '记账本导出_' + todayStr() + '.csv';
    await saveToFile(filename, csv, 'text/csv;charset=utf-8');
}

// 使用 File System Access API 保存文件（支持选择文件夹）
async function saveToFile(filename, content, mime) {
    try {
        // 优先使用 showSaveFilePicker（现代浏览器）
        const handle = await window.showSaveFilePicker({
            suggestedName: filename,
            types: [{
                description: mime === 'application/json' ? 'JSON 备份文件' : 'CSV 表格文件',
                accept: { [mime]: ['.' + filename.split('.').pop()] }
            }]
        });
        const writable = await handle.createWritable();
        await writable.write(new Blob([content], { type: mime }));
        await writable.close();
        alert('✅ 备份已保存！');
    } catch (e) {
        if (e.name === 'AbortError') return; // 用户取消

        // 降级：使用传统 download 方式
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

function importJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);
            if (!Array.isArray(data)) throw new Error('格式不正确');
            // 验证每条记录
            data.forEach(tx => {
                if (!tx.type || !tx.category || !tx.amount || !tx.date) {
                    throw new Error('数据格式不完整');
                }
            });
            // 合并（去重 id）
            const existingIds = new Set(transactions.map(tx => tx.id));
            const newTxs = data.filter(tx => !existingIds.has(tx.id));
            transactions = [...transactions, ...newTxs];
            saveData();
            renderAll();
            alert(`导入成功！新增 ${newTxs.length} 条记录`);
        } catch (e) {
            alert('导入失败：' + e.message);
        }
    };
    reader.readAsText(file);
}

// ============================================================
// 事件绑定
// ============================================================

// 标签页切换
$$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const name = tab.dataset.tab;
        $$('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        $$('.tab-content').forEach(c => c.classList.remove('active'));
        $('#tab-' + name).classList.add('active');
        if (name === 'overview') renderOverview();
    });
});

// 记一笔按钮
$('#btnAdd').addEventListener('click', openAddModal);

// 弹窗关闭
$('#modalClose').addEventListener('click', closeModal);
$('#modalOverlay').addEventListener('click', (e) => {
    if (e.target === $('#modalOverlay')) closeModal();
});

// 类型切换
$$('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => setModalType(btn.dataset.type));
});

// 保存
$('#btnSave').addEventListener('click', () => {
    const type = document.querySelector('.type-btn.active').dataset.type;
    const amount = $('#inputAmount').value;
    const category = $('#inputCategory').value;
    const date = $('#inputDate').value;
    const note = $('#inputNote').value.trim();

    if (!amount || parseFloat(amount) <= 0) {
        alert('请输入有效的金额');
        return;
    }
    if (!date) {
        alert('请选择日期');
        return;
    }

    const data = { type, category, amount, date, note };

    if (editingId) {
        updateTransaction(editingId, data);
    } else {
        addTransaction(data);
    }

    // 如果账单日期在当月，更新 currentMonth
    if (date.slice(0, 7) !== currentMonth) {
        currentMonth = date.slice(0, 7);
    }

    closeModal();
    renderAll();
});

// 筛选器
$('#filterType').addEventListener('change', () => {
    updateCategoryFilter();
    renderTransactionList();
});

$('#filterCategory').addEventListener('change', renderTransactionList);
$('#filterSearch').addEventListener('input', renderTransactionList);

$('#filterMonth').addEventListener('change', () => {
    const val = $('#filterMonth').value;
    if (val !== 'all') {
        currentMonth = val;
        renderAll();
    }
});

// 确认弹窗
$('#confirmClose').addEventListener('click', () => {
    $('#confirmOverlay').classList.add('hidden');
    confirmCallback = null;
});
$('#confirmOverlay').addEventListener('click', (e) => {
    if (e.target === $('#confirmOverlay')) $('#confirmOverlay').classList.add('hidden');
});
$('#btnCancel').addEventListener('click', () => {
    $('#confirmOverlay').classList.add('hidden');
    confirmCallback = null;
});
$('#btnConfirm').addEventListener('click', () => {
    if (confirmCallback) confirmCallback();
    $('#confirmOverlay').classList.add('hidden');
    confirmCallback = null;
});

// 导出
$('#btnExport').addEventListener('click', exportJSON);
$('#btnExportCSV').addEventListener('click', exportCSV);

// 复制路径
$('#btnCopyPath').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(APP_FOLDER);
        alert('✅ 路径已复制！导出备份时粘贴到文件保存对话框即可。');
    } catch {
        const el = document.createElement('textarea');
        el.value = APP_FOLDER;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        alert('✅ 路径已复制！');
    }
});

// 导入
$('#btnImport').addEventListener('click', () => $('#fileImport').click());
$('#fileImport').addEventListener('change', (e) => {
    if (e.target.files[0]) importJSON(e.target.files[0]);
    e.target.value = '';
});

// 清除数据
$('#btnClear').addEventListener('click', () => {
    $('#confirmTitle').textContent = '⚠️ 清除全部数据';
    $('#confirmMsg').textContent = '此操作将删除所有记账数据，不可恢复！建议先导出备份。确定继续？';
    $('#confirmOverlay').classList.remove('hidden');
    confirmCallback = () => {
        transactions = [];
        saveData();
        renderAll();
        alert('所有数据已清除');
    };
});

// 键盘快捷键
document.addEventListener('keydown', (e) => {
    // Ctrl+N 或 N 键快速记账
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        if (!$('#modalOverlay').classList.contains('hidden')) return;
        openAddModal();
    }
    // Escape 关闭弹窗
    if (e.key === 'Escape') {
        if (!$('#modalOverlay').classList.contains('hidden')) closeModal();
        if (!$('#confirmOverlay').classList.contains('hidden')) {
            $('#confirmOverlay').classList.add('hidden');
            confirmCallback = null;
        }
    }
});

// ---- 初始化 ----
function init() {
    loadData();
    renderAll();
    updateCategoryFilter();
    updateModalCategories('expense');

    // 显示应用文件夹路径
    $('#appFolderPath').textContent = APP_FOLDER || '未知 (请通过 file:// 协议打开 index.html)';

    // 如果有历史数据，默认显示最新月份
    const months = getAllMonths();
    if (months.length > 0) {
        currentMonth = months[0];
        renderAll();
    }
}

init();
