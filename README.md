# 校园生活 API 测试服务

一个基于 Node.js、Express 和 CORS 的校园生活 API 演示服务，可在本地运行，也可部署为 Render Web Service，并支持 HBuilderX 5+ App 通过 HTTP/JSON 调用。

> **演示项目说明：** 用户、Token 和报修记录均保存在进程内存中，服务重启后会重置；示例密码以明文保存在内存中。本项目仅供联调测试，不适用于生产环境。生产使用前应接入持久化数据库、密码哈希、HTTPS、限流和正式身份认证。

## 文件结构

```text
apidelu/
├── server.js       # Express API 服务与虚拟校园数据
├── package.json    # 项目元数据、启动命令和依赖
├── README.md       # 项目说明和接口测试指南
└── .gitignore      # 忽略依赖、本地配置和日志
```

## 环境与本地启动

需要 Node.js 18 或更高版本及 npm。

```bash
npm install
npm start
```

默认监听 `0.0.0.0:3000`；部署平台提供 `PORT` 时会自动使用该端口。服务启动后可访问 `http://localhost:3000/health`。

演示账号：账号 `20260001`，密码 `123456`。

## API 基本约定

- 本地 API 根地址：`http://localhost:3000`。
- 请求和响应均使用 JSON；POST 请求请设置 `Content-Type: application/json`。
- 成功响应包含 `code`、`message` 和（适用时）`data`；错误响应包含 `code` 和 `message`。
- 业务状态码与 HTTP 状态码一致：成功通常为 200，注册/报修创建成功为 201；参数错误 400，未登录或凭证错误 401，账号冲突 409，接口不存在 404，服务器错误 500。

| 方法 | 路径 | 登录 | 请求参数 / 说明 |
| --- | --- | --- | --- |
| GET | `/health` | 否 | 健康检查 |
| POST | `/api/login` | 否 | JSON：`username`、`password` |
| POST | `/api/register` | 否 | JSON：`username`、`password`、`name` |
| GET | `/api/notices` | 否 | 获取虚拟校园公告 |
| GET | `/api/news` | 否 | 获取虚拟校园新闻 |
| GET | `/api/activities` | 否 | 获取虚拟校园活动 |
| GET | `/api/student/timetable` | 是 | 获取当前演示学生课程表 |
| GET | `/api/student/grades` | 是 | 获取当前演示学生成绩 |
| POST | `/api/repair` | 是 | JSON：`title`、`description`、`location` |

### 登录与 Token

登录请求：

```http
POST /api/login
Content-Type: application/json
```

```json
{
  "username": "20260001",
  "password": "123456"
}
```

成功时返回学生信息和随机生成的 Token，例如：

```json
{
  "code": 200,
  "message": "登录成功",
  "token": "登录时返回的随机字符串",
  "data": { "studentId": "20260001", "name": "张三" }
}
```

调用课程表、成绩和报修接口时，在请求头中传递登录结果中的 Token：

```http
Authorization: Bearer 登录时返回的Token
```

Token 仅存储在当前服务进程内存中，服务重启或重新部署后失效。缺失或无效 Token 返回 HTTP 401。

### 注册

```http
POST /api/register
Content-Type: application/json
```

```json
{
  "username": "20260002",
  "password": "abcdef",
  "name": "李四"
}
```

`username` 长度为 4-32，`password` 长度为 6-128，`name` 不超过 50 个字符。账号已存在时返回 HTTP 409。注册账号保存在内存中，服务重启后清除。

### 报修

```http
POST /api/repair
Authorization: Bearer 登录时返回的Token
Content-Type: application/json
```

```json
{
  "title": "宿舍灯具损坏",
  "description": "寝室顶灯无法点亮",
  "location": "学生公寓 3 号楼 205"
}
```

成功返回 HTTP 201 和新建报修单。报修数据仅用于当前进程的联调演示，不会持久化。

## HBuilderX 5+ App 调用示例

在 App 端使用 `uni.request`（请将 `apiBase` 替换成实际服务地址）：

```javascript
const apiBase = 'http://localhost:3000';

uni.request({
  url: `${apiBase}/api/login`,
  method: 'POST',
  header: { 'Content-Type': 'application/json' },
  data: { username: '20260001', password: '123456' },
  success: (res) => {
    if (res.statusCode === 200) {
      const token = res.data.token;
      uni.request({
        url: `${apiBase}/api/student/timetable`,
        method: 'GET',
        header: { Authorization: `Bearer ${token}` },
        success: (timetableRes) => console.log(timetableRes.data),
        fail: (error) => console.error('课程表请求失败', error),
      });
    } else {
      console.error('登录失败', res.data);
    }
  },
  fail: (error) => console.error('登录请求失败', error),
});
```

App 在真机上调试时，`localhost` 指向手机本身而不是开发电脑；请改用电脑在局域网中的可访问 IP，或使用已部署的 HTTPS 公网服务。浏览器/WebView 场景可由服务端 CORS 配置允许跨域；原生 App 请求仍需保证网络可达，并按平台要求配置合法域名和 ATS/明文 HTTP 策略。默认 `CORS_ORIGIN=*` 适用于测试；部署时可设置 `CORS_ORIGIN` 为允许的来源地址（多个来源请按项目需要调整配置）。

## 使用 curl 测试所有接口

先将 `BASE_URL` 设置为本地地址或部署后的真实服务地址：

```bash
BASE_URL=http://localhost:3000
```

健康检查与公开接口：

```bash
curl -i "$BASE_URL/health"
curl -i "$BASE_URL/api/notices"
curl -i "$BASE_URL/api/news"
curl -i "$BASE_URL/api/activities"
```

登录并保存 Token，然后访问需要认证的接口：

```bash
TOKEN=$(curl -s -X POST "$BASE_URL/api/login" \\
  -H 'Content-Type: application/json' \\
  -d '{"username":"20260001","password":"123456"}' | node -pe 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).token')

curl -i "$BASE_URL/api/student/timetable" -H "Authorization: Bearer $TOKEN"
curl -i "$BASE_URL/api/student/grades" -H "Authorization: Bearer $TOKEN"
curl -i -X POST "$BASE_URL/api/repair" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H 'Content-Type: application/json' \\
  -d '{"title":"宿舍灯具损坏","description":"寝室顶灯无法点亮","location":"学生公寓 3 号楼 205"}'
```

注册新账号：

```bash
curl -i -X POST "$BASE_URL/api/register" \\
  -H 'Content-Type: application/json' \\
  -d '{"username":"20260002","password":"abcdef","name":"李四"}'
```

认证接口不带 Token 可验证 401；重复注册可验证 409；错误 JSON 或缺少必填字段可验证 400。

## 部署到 Render

1. 将本仓库推送到 GitHub（本项目文件已在仓库 `wmx1l/apidelu` 的 `main` 分支）。
2. 登录 Render，选择 **New +** → **Web Service**，连接 GitHub 并选择 `wmx1l/apidelu` 仓库。
3. 选择 Node 环境，配置 **Build Command** 为 `npm install`，**Start Command** 为 `npm start`。Render 会注入 `PORT`，应用已监听该端口及 `0.0.0.0`，无需将端口写死，也无需添加静态站点配置。
4. 选择实例计划并点击 **Create Web Service**。等待 Render 构建和部署日志显示成功；若构建失败，先按日志修复后重新部署。
5. 部署成功后，在 Render 服务页面查找 **公网 URL / URL**（通常形如 `https://服务名.onrender.com`）。这才是实际公网 API 根地址；本 README 不预设或伪造某个部署 URL。
6. 将该地址与 `/health` 拼接并访问，例如 `https://你的实际服务名.onrender.com/health`。确认返回 `status: "ok"` 后，把公网根地址配置为 App 的 `apiBase`，并用上面的 curl 示例逐项测试。免费实例可能休眠，首次唤醒请求会稍慢。

可选地，在 Render 环境变量中设置 `CORS_ORIGIN` 为你的前端来源。请勿将演示账号用于真实校园数据或生产认证。
