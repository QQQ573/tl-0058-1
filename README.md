# 兼职排班系统

基于 SvelteKit + Prisma + PostgreSQL 构建的学生兼职排班管理系统，支持班次发布、报名冲突检测、候补队列、邮件通知等功能。

## 功能特性

- 学生注册：填写技能（炸炉手/收银员/清洁工）和可用时段
- 管理员发布班次：指定门店、岗位、时间段、招聘名额
- 自动冲突检测：拒绝时段重叠的报名
- 候补队列：满员后自动按顺序进入候补，有人取消自动递补
- 月历视图：直观展示每日班次、名额和候补状态
- 邮件通知：通过 Mailhog 发送报名成功、候补、递补、取消等邮件

## 技术栈

- **前端**: SvelteKit 2.x
- **后端**: SvelteKit Server Routes
- **数据库**: PostgreSQL 16
- **ORM**: Prisma 5.x
- **邮件**: Mailhog（开发测试用）
- **容器化**: Docker Compose

## 快速开始

### 1. 启动基础设施（PostgreSQL + Mailhog）

```bash
docker-compose up -d
```

这会启动：
- PostgreSQL: `localhost:5432`（用户名/密码: postgres/postgres）
- Mailhog Web UI: `http://localhost:8025`
- Mailhog SMTP: `localhost:1025`

### 2. 安装依赖

```bash
npm install
```

### 3. 初始化数据库

```bash
npx prisma generate
npx prisma migrate dev --name init
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问 `http://localhost:5173`

## 使用流程

### 1. 注册学生信息
进入「学生注册」页面：
- 填写邮箱和姓名
- 勾选拥有的技能
- 设置可用时段（可添加多个）
- 保存后记下用户ID

### 2. 发布班次
进入「管理员发布班次」页面：
- 填写门店名称（如：肯德基中关村店）
- 选择岗位类型和招聘名额
- 设置开始和结束时间
- 可点击"填入本周六 11-15 点"快速填充示例

### 3. 查看与报名
进入「月历视图」主页：
- 在顶部输入注册邮箱并点击"选择用户"登录
- 月历中每日显示班次卡片，标注名额 `已确认/总名额`
- 黄色表示有候补人员，灰色表示已招满
- 点击班次卡片查看详情并报名/取消

### 4. 查看邮件
打开 Mailhog Web UI `http://localhost:8025`，查看系统发送的各类通知邮件。

## 项目结构

```
.
├── prisma/
│   └── schema.prisma          # 数据库模型定义
├── src/
│   ├── lib/
│   │   ├── prisma.ts          # Prisma 客户端实例
│   │   ├── conflict.ts        # 时段冲突检测逻辑
│   │   ├── email.ts           # Mailhog 邮件发送
│   │   └── types.ts           # 常量与类型定义
│   ├── routes/
│   │   ├── +layout.svelte     # 全局布局
│   │   ├── +page.svelte       # 月历视图主页
│   │   ├── styles.css         # 全局样式
│   │   ├── register/          # 学生注册页
│   │   ├── admin/             # 管理员班次发布页
│   │   └── api/
│   │       ├── users/         # 用户 CRUD
│   │       ├── stores/        # 门店列表
│   │       ├── shifts/        # 班次 CRUD
│   │       └── signups/       # 报名与取消
│   └── app.html
├── docker-compose.yml
├── package.json
└── README.md
```

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/users` | 创建/更新用户（含技能和可用时段） |
| GET  | `/api/users/:email` | 获取用户详情 |
| GET  | `/api/stores` | 获取所有门店 |
| GET  | `/api/shifts` | 获取班次列表（支持 start/end 时间过滤） |
| POST | `/api/shifts` | 创建班次 |
| POST | `/api/signups` | 报名班次（自动冲突检测、候补） |
| POST | `/api/signups/:id/cancel` | 取消报名（触发候补递补） |

详细的冲突检测规则请参考 [CONFLICT_RULES.md](./CONFLICT_RULES.md)。
