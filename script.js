let bookings = JSON.parse(localStorage.getItem('homestay_v7_data')) || [];
const roomsCount = 10;
let quickViewOffset = 0; // 0 là hiện tại, +1 là 7 ngày tiếp theo...

const save = () => localStorage.setItem('homestay_v7_data', JSON.stringify(bookings));
const formatVND = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';

// --- INIT ---
const roomSelect = document.getElementById('bk-room-id');
for(let i=1; i<=roomsCount; i++) roomSelect.innerHTML += `<option value="R${i}">Phòng R${i}</option>`;

function switchTab(tab) {
    ['sec-booking', 'sec-rooms', 'sec-reports'].forEach(s => document.getElementById(s).classList.add('hidden'));
    ['btn-booking', 'btn-rooms', 'btn-reports'].forEach(b => document.getElementById(b).className = 'flex-1 py-4 text-center text-slate-500');
    document.getElementById(`sec-${tab}`).classList.remove('hidden');
    document.getElementById(`btn-${tab}`).className = 'flex-1 py-4 text-center tab-active';
    if(tab === 'rooms') renderRooms();
    if(tab === 'reports') renderReports();
}

// --- SECTION 1: QUICK VIEW LOGIC ---
function changeQuickView(dir) {
    quickViewOffset += dir;
    // Giới hạn trong vòng 6 tháng (~24 lần bấm 7 ngày)
    if(quickViewOffset < 0) quickViewOffset = 0;
    if(quickViewOffset > 24) quickViewOffset = 24;
    renderQuickView();
}

function renderQuickView() {
    const tbody = document.getElementById('rpt-quick-view');
    const label = document.getElementById('quick-view-label');
    tbody.innerHTML = '';

    const start = new Date();
    start.setDate(start.getDate() + (quickViewOffset * 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    label.innerText = quickViewOffset === 0 ? "7 ngày tới" : `Tuần +${quickViewOffset}`;

    bookings.filter(b => {
        const d = new Date(b.checkIn);
        return d >= start && d < end;
    }).forEach(b => {
        tbody.innerHTML += `<tr><td class="p-4 font-bold text-indigo-600">${b.name}</td><td>${b.roomId}</td><td>${b.checkIn}</td><td>${b.source}</td><td class="font-bold">${formatVND(b.totalPrice)}</td></tr>`;
    });
}

// --- SECTION 2, 3, 4: REPORT RENDER ---
let sourceChart = null;

function renderReports() {
    renderQuickView(); // Section 1
    
    const statFilter = document.getElementById('stat-filter').value;
    const detailFilter = document.getElementById('detail-filter').value;
    const today = new Date(); today.setHours(0,0,0,0);

    // Section 2 Logic
    let revenue = 0, guestCount = 0, nights = 0;
    let sources = { "Facebook": 0, "Zalo": 0, "Booking.com": 0, "Khách quen": 0 };

    bookings.filter(b => isDateInPeriod(b.checkIn, statFilter)).forEach(b => {
        revenue += b.totalPrice;
        guestCount++;
        sources[b.source]++;
        nights += Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);
    });

    document.getElementById('stat-revenue').innerText = formatVND(revenue);
    document.getElementById('stat-guest-count').innerText = guestCount;
    const totalPossible = (statFilter === 'month' ? 30 : statFilter === 'week' ? 7 : 1) * roomsCount;
    document.getElementById('stat-occupancy').innerText = Math.round((nights/totalPossible)*100) + "%";
    updateChart(sources);

    // Section 3: Warning
    const warnContainer = document.getElementById('warning-container');
    const warnList = document.getElementById('warning-list');
    warnList.innerHTML = '';
    const next3 = new Date(today); next3.setDate(today.getDate() + 3);

    const warningBookings = bookings.filter(b => {
        const d = new Date(b.checkIn);
        return d >= today && d <= next3;
    });

    if(warningBookings.length > 0) {
        warnContainer.classList.remove('hidden');
        warningBookings.forEach(b => {
            warnList.innerHTML += `<div class="bg-white p-3 rounded-xl border-l-4 border-red-500 shadow-sm text-xs font-bold text-red-700 underline">${b.checkIn}: ${b.name} (${b.roomId})</div>`;
        });
    } else { warnContainer.classList.add('hidden'); }

    // Section 4: Detail
    const detailBody = document.getElementById('rpt-detail-body');
    detailBody.innerHTML = '';
    bookings.filter(b => isDateInPeriod(b.checkIn, detailFilter)).forEach(b => {
        const n = Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000);
        detailBody.innerHTML += `<tr><td class="p-4 font-bold">${b.name}</td><td>${b.phone}</td><td>${b.roomId}</td><td>${b.checkIn}</td><td>${b.checkOut}</td><td>${n} đêm</td><td class="font-bold text-blue-600">${formatVND(b.totalPrice)}</td></tr>`;
    });
}

function isDateInPeriod(dateStr, period) {
    const d = new Date(dateStr);
    const now = new Date();
    if(period === 'day') return d.toDateString() === now.toDateString();
    if(period === 'week') {
        const weekStart = new Date(now.setDate(now.getDate() - now.getDay()));
        return d >= weekStart;
    }
    return d.getMonth() === new Date().getMonth() && d.getFullYear() === new Date().getFullYear();
}

// Các hàm bổ trợ (autoCalculatePrice, addBooking, renderRooms...) giữ nguyên từ bản trước
function autoCalculatePrice() {
    const cin = document.getElementById('bk-in').value;
    const cout = document.getElementById('bk-out').value;
    const priceInput = document.getElementById('bk-price');
    if(cin && cout && !priceInput.value) {
        let total = 0; let curr = new Date(cin);
        while(curr < new Date(cout)) {
            const day = curr.getDay();
            total += (day === 5 || day === 6) ? 1500000 : 1200000;
            curr.setDate(curr.getDate() + 1);
        }
        priceInput.placeholder = `Tạm tính: ${formatVND(total)}`;
    }
}

function addBooking() {
    const name = document.getElementById('bk-name').value;
    const cin = document.getElementById('bk-in').value;
    const cout = document.getElementById('bk-out').value;
    if(!name || !cin || !cout) return alert("Vui lòng nhập đủ thông tin!");

    let finalPrice = parseInt(document.getElementById('bk-price').value);
    if(!finalPrice) {
        finalPrice = 0; let curr = new Date(cin);
        while(curr < new Date(cout)) {
            const day = curr.getDay();
            finalPrice += (day === 5 || day === 6) ? 1500000 : 1200000;
            curr.setDate(curr.getDate() + 1);
        }
    }

    bookings.push({
        name, phone: document.getElementById('bk-phone').value,
        roomId: document.getElementById('bk-room-id').value,
        checkIn: cin, checkOut: cout, source: document.getElementById('bk-source').value,
        totalPrice: finalPrice, id: Date.now()
    });
    save(); switchTab('rooms');
}

function renderRooms() {
    const grid = document.getElementById('room-grid');
    const now = new Date(); const todayStr = now.toISOString().split('T')[0];
    grid.innerHTML = '';
    for(let i=1; i<=roomsCount; i++) {
        const rid = `R${i}`;
        const active = bookings.find(b => rid === b.roomId && now >= new Date(b.checkIn) && now < new Date(b.checkOut));
        const config = active ? { s: 'Đang ở', c: 'border-red-500 bg-red-50', g: active.name } : { s: 'Trống', c: 'border-emerald-500 bg-white', g: '---' };
        grid.innerHTML += `<div class="room-card border-t-8 p-4 ${config.c}"><span class="text-2xl font-black">${rid}</span><p class="text-[10px] uppercase mt-2 font-bold text-slate-400">Khách</p><p class="font-bold truncate">${config.g}</p><p class="text-[10px] mt-auto italic text-slate-400">${config.s}</p></div>`;
    }
}

function updateChart(data) {
    if(sourceChart) sourceChart.destroy();
    sourceChart = new Chart(document.getElementById('sourceChart'), {
        type: 'doughnut',
        data: {
            labels: Object.keys(data),
            datasets: [{ data: Object.values(data), backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444'] }]
        },
        options: { cutout: '70%', plugins: { legend: { position: 'bottom' } } }
    });
}

setInterval(() => document.getElementById('current-time').innerText = new Date().toLocaleString('vi-VN'), 1000);
switchTab('booking');