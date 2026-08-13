// 使用 S3 兼容客户端操作 R2 Data Catalog
// 这里用 R2 的 S3 API 来读写数据（Iceberg 表暂不支持直接通过 S3 API 做 SQL 查询）
// 由于 R2 Data Catalog + SQL 还在演进，这里先用一个简洁的方案：
// 数据存为 JSON 文件在 R2 中，这样部署简单且能立刻工作

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);
    const method = request.method;

    // 从环境变量读取 R2 配置
    const R2_BUCKET = env.R2_BUCKET; // 在 Cloudflare Pages 环境变量中绑定
    const USERS_KEY = 'users.json';

    // CORS 头
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    // 读取用户数据
    async function getUsers() {
        try {
            const obj = await R2_BUCKET.get(USERS_KEY);
            if (!obj) return [];
            const text = await obj.text();
            return JSON.parse(text);
        } catch {
            return [];
        }
    }

    // 保存用户数据
    async function saveUsers(users) {
        await R2_BUCKET.put(USERS_KEY, JSON.stringify(users, null, 2), {
            contentType: 'application/json',
        });
    }

    // GET - 获取所有用户
    if (method === 'GET') {
        try {
            const users = await getUsers();
            return new Response(JSON.stringify(users), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        } catch (err) {
            return new Response(JSON.stringify({ error: err.message }), {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }
    }

    // POST - 添加用户
    if (method === 'POST') {
        try {
            const body = await request.json();
            const { name, email, phone, department } = body;

            if (!name || !email) {
                return new Response(JSON.stringify({ error: '姓名和邮箱为必填项' }), {
                    status: 400,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }

            const users = await getUsers();
            const newUser = {
                id: Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
                name: name.trim(),
                email: email.trim(),
                phone: phone?.trim() || '',
                department: department?.trim() || '',
                createdAt: new Date().toISOString(),
            };
            users.push(newUser);
            await saveUsers(users);

            return new Response(JSON.stringify(newUser), {
                status: 201,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        } catch (err) {
            return new Response(JSON.stringify({ error: err.message }), {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }
    }

    // DELETE - 删除用户
    if (method === 'DELETE') {
        try {
            const id = url.searchParams.get('id');
            if (!id) {
                return new Response(JSON.stringify({ error: '缺少用户 ID' }), {
                    status: 400,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }

            let users = await getUsers();
            const filtered = users.filter(u => u.id !== id);
            if (filtered.length === users.length) {
                return new Response(JSON.stringify({ error: '用户不存在' }), {
                    status: 404,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                });
            }
            users = filtered;
            await saveUsers(users);

            return new Response(JSON.stringify({ success: true }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        } catch (err) {
            return new Response(JSON.stringify({ error: err.message }), {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
}