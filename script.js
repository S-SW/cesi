const API_BASE = "/api/user";

const form = document.getElementById("userForm");
const message = document.getElementById("message");
const userList = document.getElementById("userList");
const refreshBtn = document.getElementById("refreshBtn");

// 显示消息
function showMessage(text, type = "success") {
    message.textContent = text;
    message.className = `message ${type}`;
    // 5秒后自动隐藏
    clearTimeout(message._timer);
    message._timer = setTimeout(() => {
        message.className = "message";
    }, 5000);
}

// 获取所有用户
async function fetchUsers() {
    try {
        const res = await fetch(API_BASE);
        if (!res.ok) throw new Error("获取用户列表失败");
        const data = await res.json();
        renderUsers(data);
    } catch (err) {
        showMessage(err.message, "error");
    }
}

// 渲染用户列表
function renderUsers(users) {
    if (!users || users.length === 0) {
        userList.innerHTML = '<p style="color: #999;">暂无用户数据，请添加</p>';
        return;
    }
    userList.innerHTML = users.map((u, index) => `
        <div class="user-item">
            <div class="user-info">
                <strong>${escapeHtml(u.name)}</strong>
                <span>📧 ${escapeHtml(u.email)}</span>
                ${u.phone ? `<span>📱 ${escapeHtml(u.phone)}</span>` : ''}
                ${u.department ? `<span>🏢 ${escapeHtml(u.department)}</span>` : ''}
            </div>
            <button class="user-delete" data-index="${index}" data-id="${escapeHtml(u.id || index)}">✕</button>
        </div>
    `).join('');

    // 绑定删除事件
    document.querySelectorAll('.user-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = btn.dataset.id;
            if (confirm('确定要删除该用户吗？')) {
                await deleteUser(id);
            }
        });
    });
}

// 简单的防 XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 提交用户
form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const department = document.getElementById("department").value.trim();

    if (!name || !email) {
        showMessage("姓名和邮箱为必填项", "error");
        return;
    }

    // 简单邮箱验证
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage("请输入有效的邮箱地址", "error");
        return;
    }

    const user = { name, email, phone, department };

    try {
        const res = await fetch(API_BASE, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(user),
        });

        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "提交失败");

        showMessage("✅ 用户添加成功！");
        form.reset();
        fetchUsers(); // 刷新列表
    } catch (err) {
        showMessage(err.message, "error");
    }
});

// 删除用户
async function deleteUser(id) {
    try {
        const res = await fetch(`${API_BASE}?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "删除失败");
        showMessage("已删除该用户");
        fetchUsers();
    } catch (err) {
        showMessage(err.message, "error");
    }
}

// 刷新
refreshBtn.addEventListener("click", fetchUsers);

// 初始加载
fetchUsers();