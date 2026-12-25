'use strict';

const crypto = require('node:crypto');
const express = require('express');
const cors = require('cors');

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  preflightContinue: false,
  optionsSuccessStatus: 204,
}));
app.use(express.json({ limit: '1mb' }));

// Demo data and accounts are stored in memory and reset whenever the process restarts.
const users = new Map([
  ['20260001', { studentId: '20260001', name: '张三', password: '123456' }],
]);
const tokens = new Map();
const repairs = [];

const notices = [
  { id: 'notice-001', title: '校园网络维护通知', content: '本周六 00:00-02:00 校园网络将进行维护。', publishedAt: '2026-09-10T09:00:00+08:00' },
  { id: 'notice-002', title: '图书馆开放时间调整', content: '期末周图书馆延长开放至 23:00。', publishedAt: '2026-09-08T10:30:00+08:00' },
];
const news = [
  { id: 'news-001', title: '迎新志愿服务活动顺利举行', summary: '志愿者协助新生完成报到与校园导览。', publishedAt: '2026-09-06T15:00:00+08:00' },
  { id: 'news-002', title: '学校举办秋季校园文化节', summary: '师生共同参与丰富多彩的校园文化活动。', publishedAt: '2026-09-03T11:00:00+08:00' },
];
const activities = [
  { id: 'activity-001', name: '校园迎新音乐会', location: '中心广场', startsAt: '2026-09-20T19:00:00+08:00', status: '报名中' },
  { id: 'activity-002', name: '秋季校园跑', location: '田径场', startsAt: '2026-09-25T08:00:00+08:00', status: '即将开始' },
];
const timetable = [
  { weekday: '周一', period: '第1-2节', course: '高等数学', teacher: '王老师', location: '教学楼 A101' },
  { weekday: '周二', period: '第3-4节', course: '大学英语', teacher: '李老师', location: '教学楼 B203' },
  { weekday: '周三', period: '第1-2节', course: '程序设计基础', teacher: '陈老师', location: '实验楼 302' },
  { weekday: '周五', period: '第5-6节', course: '大学物理', teacher: '赵老师', location: '教学楼 C105' },
];
const grades = [
  { course: '高等数学', term: '2025-2026-1', score: 88, credits: 5 },
  { course: '大学英语', term: '2025-2026-1', score: 92, credits: 3 },
  { course: '程序设计基础', term: '2025-2026-1', score: 95, credits: 4 },
];

function sendError(res, status, message) {
  return res.status(status).json({ code: status, message });
}

function requireFields(body, fields) {
  return body !== null && typeof body === 'object' && !Array.isArray(body)
    && fields.every((field) => typeof body[field] === 'string' && body[field].trim().length > 0);
}

function authenticate(req, res, next) {
  const authorization = req.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const user = match ? tokens.get(match[1]) : null;

  if (!user) {
    return sendError(res, 401, '登录凭证缺失或无效');
  }
  req.user = user;
  return next();
}

app.get('/health', (req, res) => {
  res.status(200).json({ code: 200, message: '服务正常', status: 'ok' });
});

app.post('/api/login', (req, res) => {
  if (!requireFields(req.body, ['username', 'password'])) {
    return sendError(res, 400, 'username 和 password 均为必填字符串');
  }

  const account = users.get(req.body.username.trim());
  if (!account || account.password !== req.body.password) {
    return sendError(res, 401, '账号或密码错误');
  }

  const token = crypto.randomBytes(32).toString('hex');
  tokens.set(token, account.studentId);
  return res.status(200).json({
    code: 200,
    message: '登录成功',
    token,
    data: { studentId: account.studentId, name: account.name },
  });
});

app.post('/api/register', (req, res) => {
  if (!requireFields(req.body, ['username', 'password', 'name'])) {
    return sendError(res, 400, 'username、password 和 name 均为必填字符串');
  }

  const studentId = req.body.username.trim();
  const password = req.body.password;
  const name = req.body.name.trim();
  if (studentId.length < 4 || studentId.length > 32) {
    return sendError(res, 400, 'username 长度必须为 4 到 32 个字符');
  }
  if (password.length < 6 || password.length > 128) {
    return sendError(res, 400, 'password 长度必须为 6 到 128 个字符');
  }
  if (name.length > 50) {
    return sendError(res, 400, 'name 不能超过 50 个字符');
  }
  if (users.has(studentId)) {
    return sendError(res, 409, '该账号已注册');
  }

  users.set(studentId, { studentId, name, password });
  return res.status(201).json({
    code: 201,
    message: '注册成功',
    data: { studentId, name },
  });
});

app.get('/api/notices', (req, res) => {
  res.status(200).json({ code: 200, message: '获取成功', data: notices });
});

app.get('/api/news', (req, res) => {
  res.status(200).json({ code: 200, message: '获取成功', data: news });
});

app.get('/api/activities', (req, res) => {
  res.status(200).json({ code: 200, message: '获取成功', data: activities });
});

app.get('/api/student/timetable', authenticate, (req, res) => {
  res.status(200).json({ code: 200, message: '获取成功', data: timetable });
});

app.get('/api/student/grades', authenticate, (req, res) => {
  res.status(200).json({ code: 200, message: '获取成功', data: grades });
});

app.post('/api/repair', authenticate, (req, res) => {
  if (!requireFields(req.body, ['title', 'description', 'location'])) {
    return sendError(res, 400, 'title、description 和 location 均为必填字符串');
  }

  const repair = {
    id: crypto.randomUUID(),
    studentId: req.user,
    title: req.body.title.trim(),
    description: req.body.description.trim(),
    location: req.body.location.trim(),
    status: '已提交',
    createdAt: new Date().toISOString(),
  };
  repairs.push(repair);
  return res.status(201).json({ code: 201, message: '报修提交成功', data: repair });
});

app.use((req, res) => sendError(res, 404, '接口不存在'));

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err instanceof SyntaxError && err.status === 400 && Object.prototype.hasOwnProperty.call(err, 'body')) {
    return sendError(res, 400, '请求 JSON 格式无效');
  }
  console.error(err);
  return sendError(res, 500, '服务器内部错误');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`校园生活 API 服务已启动，监听 0.0.0.0:${port}`);
});
