// 数据存储（使用localStorage模拟数据库）
const DB = {
    // 初始化默认数据
    init() {
        if (!localStorage.getItem('lottery_system_initialized')) {
            this.set('admins', [
                { id: 1, username: 'admin', password: 'admin123', role: 'super_admin' }
            ]);
            this.set('users', []);
            this.set('partitions', []);
            this.set('settings', {
                minNumber: 1,
                maxNumber: 200,
                isLotteryOpen: false,
                usedNumbers: []
            });
            this.set('lotteryRecords', []);
            localStorage.setItem('lottery_system_initialized', 'true');
        }
    },

    get(key) {
        const data = localStorage.getItem(`lottery_${key}`);
        return data ? JSON.parse(data) : null;
    },

    set(key, value) {
        localStorage.setItem(`lottery_${key}`, JSON.stringify(value));
    }
};

// 当前用户状态
let currentUser = null;
let currentAdmin = null;

// 页面初始化
document.addEventListener('DOMContentLoaded', () => {
    DB.init();
    generateQRCode();
    updatePartitionSelect();
    loadAnnouncement();
    setupCharCount();
});

// 生成二维码
function generateQRCode() {
    const currentURL = window.location.href;
    const registerURL = currentURL.split('?')[0] + '?action=register';
    
    const qrcode = document.getElementById('qrcode');
    if (qrcode) {
        qrcode.innerHTML = '';
        new QRCode(qrcode, {
            text: registerURL,
            width: 200,
            height: 200,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });
    }
}

// 检查URL参数
function checkURLParams() {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    
    if (action === 'register') {
        showPage('page-register');
        // 清除URL参数
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

// 检查URL参数
window.addEventListener('load', checkURLParams);

// 页面导航
function showPage(pageId) {
    // 隐藏所有页面
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });

    // 显示目标页面
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.classList.add('active');
    }

    // 根据页面类型执行特定操作
    if (pageId === 'page-admin') {
        loadAdminDashboard();
    } else if (pageId === 'page-manage-admins') {
        loadAdminList();
    } else if (pageId === 'page-manage-partitions') {
        loadPartitionList();
    } else if (pageId === 'page-settings') {
        loadSettings();
    } else if (pageId === 'page-partition-lottery') {
        loadPartitionLotterySettings();
    } else if (pageId === 'page-announcement') {
        loadAnnouncementSettings();
    }
}

// 用户注册
function handleRegister(event) {
    event.preventDefault();

    const name = document.getElementById('userName').value.trim();
    const phone = document.getElementById('userPhone').value.trim();
    const partition = document.getElementById('userPartition').value;
    const verifyCode = document.getElementById('verifyCode').value.trim();

    if (!name || !phone || !partition) {
        alert('请填写完整信息');
        return;
    }

    // 验证验证码
    const verifyCodes = DB.get('verifyCodes') || {};
    const savedCode = verifyCodes[phone];

    if (!savedCode) {
        alert('请先获取验证码');
        return;
    }

    if (savedCode.code !== verifyCode) {
        alert('验证码错误');
        return;
    }

    // 检查验证码是否过期（5分钟）
    if (Date.now() - savedCode.time > 5 * 60 * 1000) {
        alert('验证码已过期，请重新获取');
        return;
    }

    // 检查是否已注册
    const users = DB.get('users') || [];
    if (users.find(u => u.phone === phone)) {
        alert('该手机号已注册');
        return;
    }

    // 创建新用户
    const newUser = {
        id: Date.now(),
        name,
        phone,
        partition,
        status: 'pending', // pending, approved, rejected
        lotteryNumber: null,
        registerTime: new Date().toISOString()
    };

    users.push(newUser);
    DB.set('users', users);

    // 清除验证码
    delete verifyCodes[phone];
    DB.set('verifyCodes', verifyCodes);

    // 保存当前用户
    currentUser = newUser;
    localStorage.setItem('current_user_id', newUser.id);

    showPage('page-waiting');
}

// 发送验证码
function sendVerifyCode() {
    const phone = document.getElementById('userPhone').value.trim();

    if (!phone) {
        alert('请输入手机号');
        return;
    }

    // 验证手机号格式
    if (!/^1[3-9]\d{9}$/.test(phone)) {
        alert('请输入正确的手机号');
        return;
    }

    // 模拟发送验证码（实际项目中应该调用短信接口）
    const verifyCode = Math.floor(100000 + Math.random() * 900000).toString();
    const verifyCodes = DB.get('verifyCodes') || {};

    verifyCodes[phone] = {
        code: verifyCode,
        time: Date.now()
    };

    DB.set('verifyCodes', verifyCodes);

    // 模拟发送短信（实际项目中应该调用短信接口）
    console.log(`验证码已发送: ${verifyCode}`);
    alert(`验证码已发送（模拟短信）: ${verifyCode}`);

    // 禁用按钮并开始倒计时
    const sendBtn = document.getElementById('sendCodeBtn');
    sendBtn.disabled = true;
    let countdown = 60;

    const timer = setInterval(() => {
        sendBtn.textContent = `${countdown}秒后重发`;
        countdown--;

        if (countdown < 0) {
            clearInterval(timer);
            sendBtn.disabled = false;
            sendBtn.textContent = '获取验证码';
        }
    }, 1000);
}

// 管理员登录
function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    
    const admins = DB.get('admins') || [];
    const admin = admins.find(a => a.username === username && a.password === password);
    
    if (admin) {
        currentAdmin = admin;
        localStorage.setItem('current_admin', JSON.stringify(admin));
        showPage('page-admin');
    } else {
        alert('用户名或密码错误');
    }
}

// 退出登录
function logout() {
    currentAdmin = null;
    currentUser = null;
    localStorage.removeItem('current_admin');
    localStorage.removeItem('current_user_id');
    showPage('page-home');
}

// 加载管理员仪表板
function loadAdminDashboard() {
    if (!currentAdmin) {
        showPage('page-login');
        return;
    }

    // 显示管理员信息
    const adminInfo = document.getElementById('adminInfo');
    adminInfo.textContent = `${getRoleName(currentAdmin.role)}: ${currentAdmin.username}`;

    // 显示总管理员菜单
    const superAdminMenu = document.getElementById('superAdminMenu');
    if (currentAdmin.role === 'super_admin') {
        superAdminMenu.classList.remove('hidden');
    } else {
        superAdminMenu.classList.add('hidden');
    }

    // 更新抽签按钮状态
    updateLotteryToggleButton();

    // 加载待审核用户
    loadPendingUsers();

    // 加载抽签记录
    loadLotteryRecords();
}

// 更新抽签按钮状态
function updateLotteryToggleButton() {
    const settings = DB.get('settings');
    const btn = document.getElementById('toggleLotteryBtn');
    
    if (settings.isLotteryOpen) {
        btn.textContent = '关闭抽签';
        btn.style.background = '#dc3545';
    } else {
        btn.textContent = '开启抽签';
        btn.style.background = '#28a745';
    }
}

// 切换抽签状态
function toggleLottery() {
    const settings = DB.get('settings');
    settings.isLotteryOpen = !settings.isLotteryOpen;
    DB.set('settings', settings);
    
    updateLotteryToggleButton();
    updateLotteryStatus();
    
    alert(settings.isLotteryOpen ? '抽签已开启' : '抽签已关闭');
}

// 加载待审核用户
function loadPendingUsers() {
    const users = DB.get('users') || [];
    const pendingUsers = users.filter(u => u.status === 'pending');
    const container = document.getElementById('pendingUsers');
    
    if (pendingUsers.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666;">暂无待审核用户</p>';
        return;
    }

    container.innerHTML = '<div class="user-list">' + pendingUsers.map(user => `
        <div class="user-item">
            <div class="user-info">
                <h4>${user.name}</h4>
                <p>手机号: ${user.phone}</p>
                <p>分区: ${user.partition}</p>
                <p>注册时间: ${new Date(user.registerTime).toLocaleString()}</p>
            </div>
            <div class="user-actions">
                <button onclick="approveUser(${user.id})" class="btn btn-approve">通过</button>
                <button onclick="rejectUser(${user.id})" class="btn btn-reject">拒绝</button>
            </div>
        </div>
    `).join('') + '</div>';
}

// 通过用户审核
function approveUser(userId) {
    const users = DB.get('users') || [];
    const userIndex = users.findIndex(u => u.id === userId);
    
    if (userIndex !== -1) {
        users[userIndex].status = 'approved';
        DB.set('users', users);
        
        // 如果当前用户是被审核的用户，跳转到抽签页面
        const currentUserId = parseInt(localStorage.getItem('current_user_id'));
        if (currentUserId === userId) {
            currentUser = users[userIndex];
            loadLotteryPage();
        }
        
        loadPendingUsers();
    }
}

// 拒绝用户审核
function rejectUser(userId) {
    const users = DB.get('users') || [];
    const userIndex = users.findIndex(u => u.id === userId);
    
    if (userIndex !== -1) {
        users[userIndex].status = 'rejected';
        DB.set('users', users);
        
        // 如果当前用户是被审核的用户，更新等待界面
        const currentUserId = parseInt(localStorage.getItem('current_user_id'));
        if (currentUserId === userId) {
            document.getElementById('waitingText').textContent = '您的申请未通过审核';
        }
        
        loadPendingUsers();
    }
}

// 加载抽签记录
function loadLotteryRecords() {
    const records = DB.get('lotteryRecords') || [];
    const container = document.getElementById('lotteryRecords');
    
    if (records.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666;">暂无抽签记录</p>';
        return;
    }

    container.innerHTML = '<div class="record-list">' + records.reverse().map((record, index) => `
        <div class="record-item">
            <div class="record-info">
                <p><strong>${record.userName}</strong> (${record.userPartition})</p>
                <p>抽签号码: <strong>${record.lotteryNumber}</strong></p>
                <p>抽签时间: ${new Date(record.lotteryTime).toLocaleString()}</p>
            </div>
        </div>
    `).join('') + '</div>';
}

// 加载抽签页面
function loadLotteryPage() {
    if (!currentUser || currentUser.status !== 'approved') {
        showPage('page-waiting');
        return;
    }

    const settings = DB.get('settings');
    const partitions = DB.get('partitions') || [];
    const partition = partitions.find(p => p.id === parseInt(currentUser.partition));
    const partitionName = partition ? partition.name : '未指定分区';

    // 获取分区设置
    const partitionId = currentUser.partition;
    const partitionSettings = settings.partitionSettings || {};
    const currentPartitionSettings = partitionSettings[partitionId];

    let minNumber = settings.minNumber;
    let maxNumber = settings.maxNumber;

    if (currentPartitionSettings) {
        minNumber = currentPartitionSettings.minNumber || settings.minNumber;
        maxNumber = currentPartitionSettings.maxNumber || settings.maxNumber;
    }

    updateLotteryStatus();

    document.getElementById('lotteryRange').textContent = `数字范围: ${minNumber}-${maxNumber}`;
    document.getElementById('lotteryPartition').textContent = `当前分区: ${partitionName}`;

    // 检查用户是否已经抽签
    if (currentUser.lotteryNumber) {
        document.getElementById('lotteryNumber').textContent = currentUser.lotteryNumber;
        document.getElementById('lotteryResult').innerHTML = `
            <h3>抽签完成</h3>
            <p>您的抽签号码是: <strong>${currentUser.lotteryNumber}</strong></p>
        `;
        document.getElementById('drawBtn').disabled = true;
    }

    showPage('page-lottery');
}

// 更新抽签状态显示
function updateLotteryStatus() {
    const settings = DB.get('settings');
    const statusEl = document.getElementById('lotteryStatus');
    const drawBtn = document.getElementById('drawBtn');
    
    if (settings.isLotteryOpen) {
        statusEl.textContent = '抽签已开启';
        statusEl.style.color = '#28a745';
        if (currentUser && currentUser.status === 'approved' && !currentUser.lotteryNumber) {
            drawBtn.disabled = false;
        }
    } else {
        statusEl.textContent = '抽签已关闭';
        statusEl.style.color = '#dc3545';
        drawBtn.disabled = true;
    }
}

// 执行抽签
function drawLottery() {
    const settings = DB.get('settings');

    if (!settings.isLotteryOpen) {
        alert('抽签尚未开启');
        return;
    }

    if (!currentUser || currentUser.status !== 'approved') {
        alert('您还未通过审核');
        return;
    }

    if (currentUser.lotteryNumber) {
        alert('您已经抽过签了');
        return;
    }

    // 获取分区设置
    const partitionId = currentUser.partition;
    const partitionSettings = settings.partitionSettings || {};
    const currentPartitionSettings = partitionSettings[partitionId];

    // 使用分区设置或全局设置
    let minNumber = settings.minNumber;
    let maxNumber = settings.maxNumber;
    let partitionUsedNumbers = [];

    if (currentPartitionSettings) {
        minNumber = currentPartitionSettings.minNumber || settings.minNumber;
        maxNumber = currentPartitionSettings.maxNumber || settings.maxNumber;
        partitionUsedNumbers = currentPartitionSettings.usedNumbers || [];
    }

    // 计算可用号码（基于分区）
    const availableNumbers = [];

    for (let i = minNumber; i <= maxNumber; i++) {
        if (!partitionUsedNumbers.includes(i)) {
            availableNumbers.push(i);
        }
    }

    if (availableNumbers.length === 0) {
        alert('该分区的所有号码都已抽完');
        return;
    }

    // 随机抽取一个号码
    const lotteryNumber = availableNumbers[Math.floor(Math.random() * availableNumbers.length)];

    // 更新分区已用号码
    if (currentPartitionSettings) {
        currentPartitionSettings.usedNumbers.push(lotteryNumber);
    } else {
        partitionSettings[partitionId] = {
            minNumber,
            maxNumber,
            usedNumbers: [lotteryNumber]
        };
    }

    settings.partitionSettings = partitionSettings;
    DB.set('settings', settings);

    // 更新用户数据
    const users = DB.get('users') || [];
    const userIndex = users.findIndex(u => u.id === currentUser.id);

    if (userIndex !== -1) {
        users[userIndex].lotteryNumber = lotteryNumber;
        users[userIndex].lotteryTime = new Date().toISOString();
        DB.set('users', users);

        currentUser = users[userIndex];
        localStorage.setItem('current_user_id', currentUser.id);
    }

    // 记录抽签记录
    const records = DB.get('lotteryRecords') || [];
    const partitions = DB.get('partitions') || [];
    const partition = partitions.find(p => p.id === parseInt(partitionId));
    const partitionName = partition ? partition.name : '未指定分区';

    records.push({
        id: Date.now(),
        userId: currentUser.id,
        userName: currentUser.name,
        userPhone: currentUser.phone,
        userPartition: partitionName,
        lotteryNumber: lotteryNumber,
        lotteryTime: new Date().toISOString()
    });
    DB.set('lotteryRecords', records);

    // 更新UI
    document.getElementById('lotteryNumber').textContent = lotteryNumber;
    document.getElementById('lotteryResult').innerHTML = `
        <h3>抽签完成</h3>
        <p>您的抽签号码是: <strong>${lotteryNumber}</strong></p>
    `;
    document.getElementById('drawBtn').disabled = true;
}

// 加载设置
function loadSettings() {
    const settings = DB.get('settings');
    document.getElementById('minNumber').value = settings.minNumber;
    document.getElementById('maxNumber').value = settings.maxNumber;
}

// 保存设置
function saveSettings(event) {
    event.preventDefault();
    
    const minNumber = parseInt(document.getElementById('minNumber').value);
    const maxNumber = parseInt(document.getElementById('maxNumber').value);
    
    if (minNumber >= maxNumber) {
        alert('最小数字必须小于最大数字');
        return;
    }

    if (minNumber < 1 || maxNumber > 200) {
        alert('数字范围必须在1-200之间');
        return;
    }

    const settings = DB.get('settings');
    settings.minNumber = minNumber;
    settings.maxNumber = maxNumber;
    DB.set('settings', settings);

    alert('设置已保存');
    showPage('page-admin');
}

// 更新分区选择下拉框
function updatePartitionSelect() {
    const partitions = DB.get('partitions') || [];
    const select = document.getElementById('userPartition');
    
    if (select) {
        select.innerHTML = '<option value="">请选择分区</option>' +
            partitions.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    }
}

// 加载分区列表
function loadPartitionList() {
    const partitions = DB.get('partitions') || [];
    const container = document.getElementById('partitionList');
    
    if (partitions.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666;">暂无分区</p>';
        return;
    }

    container.innerHTML = partitions.map(p => `
        <div class="list-item">
            <div class="list-info">
                <h4>${p.name}</h4>
                <p>创建时间: ${new Date(p.createTime).toLocaleString()}</p>
            </div>
            <button onclick="deletePartition(${p.id})" class="btn btn-delete">删除</button>
        </div>
    `).join('');
}

// 添加分区
function addPartition() {
    const name = document.getElementById('newPartitionName').value.trim();
    
    if (!name) {
        alert('请输入分区名称');
        return;
    }

    const partitions = DB.get('partitions') || [];
    
    if (partitions.find(p => p.name === name)) {
        alert('该分区名称已存在');
        return;
    }

    partitions.push({
        id: Date.now(),
        name,
        createTime: new Date().toISOString()
    });
    
    DB.set('partitions', partitions);
    
    document.getElementById('newPartitionName').value = '';
    loadPartitionList();
    updatePartitionSelect();
    
    alert('分区添加成功');
}

// 删除分区
function deletePartition(partitionId) {
    if (!confirm('确定要删除该分区吗？')) {
        return;
    }

    let partitions = DB.get('partitions') || [];
    partitions = partitions.filter(p => p.id !== partitionId);
    DB.set('partitions', partitions);
    
    loadPartitionList();
    updatePartitionSelect();
}

// 加载管理员列表
function loadAdminList() {
    const admins = DB.get('admins') || [];
    const container = document.getElementById('adminList');
    
    if (admins.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666;">暂无管理员</p>';
        return;
    }

    container.innerHTML = admins.map(a => `
        <div class="list-item">
            <div class="list-info">
                <h4>${a.username} <span class="badge badge-${a.role === 'super_admin' ? 'super-admin' : (a.role === 'sub_admin' ? 'sub-admin' : 'judge')}">${getRoleName(a.role)}</span></h4>
                <p>角色: ${getRoleName(a.role)}</p>
            </div>
            ${a.role !== 'super_admin' ? `<button onclick="deleteAdmin(${a.id})" class="btn btn-delete">删除</button>` : ''}
        </div>
    `).join('');
}

// 获取角色名称
function getRoleName(role) {
    const roleNames = {
        'super_admin': '总管理员',
        'sub_admin': '子管理员',
        'judge': '裁判员'
    };
    return roleNames[role] || role;
}

// 添加管理员
function addAdmin() {
    const username = document.getElementById('newAdminUsername').value.trim();
    const password = document.getElementById('newAdminPassword').value.trim();
    const role = document.getElementById('newAdminRole').value;
    
    if (!username || !password) {
        alert('请填写完整的用户名和密码');
        return;
    }

    const admins = DB.get('admins') || [];
    
    if (admins.find(a => a.username === username)) {
        alert('该用户名已存在');
        return;
    }

    admins.push({
        id: Date.now(),
        username,
        password,
        role,
        createTime: new Date().toISOString()
    });
    
    DB.set('admins', admins);
    
    document.getElementById('newAdminUsername').value = '';
    document.getElementById('newAdminPassword').value = '';
    
    loadAdminList();
    alert('管理员添加成功');
}

// 删除管理员
function deleteAdmin(adminId) {
    if (!confirm('确定要删除该管理员吗？')) {
        return;
    }

    let admins = DB.get('admins') || [];
    admins = admins.filter(a => a.id !== adminId);
    DB.set('admins', admins);

    loadAdminList();
}

// 修改密码
function handleChangePassword(event) {
    event.preventDefault();

    const oldPassword = document.getElementById('oldPassword').value.trim();
    const newPassword = document.getElementById('newPassword').value.trim();
    const confirmPassword = document.getElementById('confirmPassword').value.trim();

    if (!currentAdmin) {
        alert('请先登录');
        return;
    }

    // 验证原密码
    const admins = DB.get('admins') || [];
    const adminIndex = admins.findIndex(a => a.id === currentAdmin.id);

    if (adminIndex === -1) {
        alert('管理员信息不存在');
        return;
    }

    if (admins[adminIndex].password !== oldPassword) {
        alert('原密码错误');
        return;
    }

    // 验证新密码
    if (newPassword.length < 6) {
        alert('新密码长度不能少于6位');
        return;
    }

    if (newPassword !== confirmPassword) {
        alert('两次输入的密码不一致');
        return;
    }

    // 更新密码
    admins[adminIndex].password = newPassword;
    DB.set('admins', admins);

    // 更新当前管理员信息
    currentAdmin.password = newPassword;
    localStorage.setItem('current_admin', JSON.stringify(currentAdmin));

    // 清空表单
    document.getElementById('oldPassword').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('confirmPassword').value = '';

    alert('密码修改成功');
    showPage('page-admin');
}

// 加载分区抽签设置
function loadPartitionLotterySettings() {
    if (!currentAdmin) {
        showPage('page-login');
        return;
    }

    const partitions = DB.get('partitions') || [];
    const settings = DB.get('settings');
    const partitionSettings = settings.partitionSettings || {};

    const container = document.getElementById('partitionLotterySettings');

    if (partitions.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666;">暂无分区，请先创建分区</p>';
        return;
    }

    container.innerHTML = partitions.map(p => {
        const currentSettings = partitionSettings[p.id] || {};
        const minNumber = currentSettings.minNumber || settings.minNumber;
        const maxNumber = currentSettings.maxNumber || settings.maxNumber;

        return `
            <div class="partition-lottery-item" id="partition-${p.id}">
                <h4>${p.name}</h4>
                <div class="partition-lottery-controls">
                    <div class="form-group">
                        <label>最小数字</label>
                        <input type="number" id="min-${p.id}" value="${minNumber}" min="1" max="200">
                    </div>
                    <div class="form-group">
                        <label>最大数字</label>
                        <input type="number" id="max-${p.id}" value="${maxNumber}" min="1" max="200">
                    </div>
                </div>
                <div class="form-group">
                    <label>独立抽签范围</label>
                    <label style="display: block; margin-top: 5px;">
                        <input type="checkbox" id="independent-${p.id}" ${currentSettings.independent ? 'checked' : ''}>
                        为此分区启用独立抽签范围
                    </label>
                </div>
                <div style="margin-top: 15px;">
                    <button onclick="savePartitionLotterySettings(${p.id})" class="btn btn-primary">保存设置</button>
                    <button onclick="resetPartitionLotterySettings(${p.id})" class="btn btn-secondary">重置为全局设置</button>
                </div>
            </div>
        `;
    }).join('');
}

// 保存分区抽签设置
function savePartitionLotterySettings(partitionId) {
    const partitions = DB.get('partitions') || [];
    const partition = partitions.find(p => p.id === partitionId);

    if (!partition) {
        alert('分区不存在');
        return;
    }

    const minNumber = parseInt(document.getElementById(`min-${partitionId}`).value);
    const maxNumber = parseInt(document.getElementById(`max-${partitionId}`).value);
    const independent = document.getElementById(`independent-${partitionId}`).checked;

    if (minNumber >= maxNumber) {
        alert('最小数字必须小于最大数字');
        return;
    }

    if (minNumber < 1 || maxNumber > 200) {
        alert('数字范围必须在1-200之间');
        return;
    }

    const settings = DB.get('settings');
    const partitionSettings = settings.partitionSettings || {};

    if (independent) {
        partitionSettings[partitionId] = {
            minNumber,
            maxNumber,
            independent: true,
            usedNumbers: []
        };
    } else {
        delete partitionSettings[partitionId];
    }

    settings.partitionSettings = partitionSettings;
    DB.set('settings', settings);

    alert('分区抽签设置已保存');
}

// 重置分区抽签设置为全局设置
function resetPartitionLotterySettings(partitionId) {
    if (!confirm('确定要重置该分区的抽签设置为全局设置吗？')) {
        return;
    }

    const settings = DB.get('settings');
    const partitionSettings = settings.partitionSettings || {};

    delete partitionSettings[partitionId];
    settings.partitionSettings = partitionSettings;
    DB.set('settings', settings);

    loadPartitionLotterySettings();
    alert('分区抽签设置已重置');
}

// 加载公告
function loadAnnouncement() {
    const announcement = DB.get('announcement') || '';
    const announcementContent = document.getElementById('announcementContent');

    if (announcementContent) {
        announcementContent.textContent = announcement;
    }
}

// 加载公告设置
function loadAnnouncementSettings() {
    const announcement = DB.get('announcement') || '';
    const textarea = document.getElementById('announcementText');

    if (textarea) {
        textarea.value = announcement;
        updateCharCount();
    }
}

// 保存公告
function saveAnnouncement(event) {
    event.preventDefault();

    const announcement = document.getElementById('announcementText').value.trim();

    if (announcement.length > 2000) {
        alert('公告内容不能超过2000字');
        return;
    }

    DB.set('announcement', announcement);
    loadAnnouncement();

    alert('公告已保存');
}

// 清空公告
function clearAnnouncement() {
    if (!confirm('确定要清空公告吗？')) {
        return;
    }

    document.getElementById('announcementText').value = '';
    updateCharCount();
    DB.set('announcement', '');
    loadAnnouncement();
}

// 设置字数统计
function setupCharCount() {
    const textarea = document.getElementById('announcementText');
    if (textarea) {
        textarea.addEventListener('input', updateCharCount);
    }
}

// 更新字数统计
function updateCharCount() {
    const textarea = document.getElementById('announcementText');
    const charCount = document.getElementById('charCount');

    if (textarea && charCount) {
        const count = textarea.value.length;
        charCount.textContent = count;

        if (count > 2000) {
            charCount.style.color = '#dc3545';
        } else {
            charCount.style.color = '#666';
        }
    }
}

// 检查用户登录状态
function checkUserStatus() {
    const currentUserId = localStorage.getItem('current_user_id');
    const currentAdminData = localStorage.getItem('current_admin');
    
    if (currentAdminData) {
        currentAdmin = JSON.parse(currentAdminData);
        showPage('page-admin');
    } else if (currentUserId) {
        const users = DB.get('users') || [];
        const user = users.find(u => u.id === parseInt(currentUserId));
        
        if (user) {
            currentUser = user;
            
            if (user.status === 'approved') {
                loadLotteryPage();
            } else if (user.status === 'rejected') {
                document.getElementById('waitingText').textContent = '您的申请未通过审核';
                showPage('page-waiting');
            } else {
                showPage('page-waiting');
            }
        }
    }
}

// 页面加载时检查用户状态
window.addEventListener('load', checkUserStatus);

// 定期更新用户状态（每5秒）
setInterval(() => {
    if (currentUser && currentUser.status === 'pending') {
        const users = DB.get('users') || [];
        const updatedUser = users.find(u => u.id === currentUser.id);
        
        if (updatedUser && updatedUser.status !== currentUser.status) {
            currentUser = updatedUser;
            
            if (updatedUser.status === 'approved') {
                loadLotteryPage();
            } else if (updatedUser.status === 'rejected') {
                document.getElementById('waitingText').textContent = '您的申请未通过审核';
            }
        }
    }
}, 5000);