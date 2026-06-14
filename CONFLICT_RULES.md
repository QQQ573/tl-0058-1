# 报名冲突检测规则

本文档详细说明兼职排班系统的报名冲突检测逻辑与候补队列管理规则。

---

## 一、时段重叠检测算法

### 1.1 核心判断逻辑

两个时段 A（startA, endA）和 B（startB, endB）发生重叠，当且仅当：

```
startA < endB AND startB < endA
```

即：A 的开始在 B 结束之前，且 B 的开始在 A 结束之前。

| 场景 | 时段 A | 时段 B | 是否重叠 |
|------|--------|--------|----------|
| 完全包含 | 10:00–16:00 | 11:00–15:00 | ✅ 是 |
| 部分重叠 | 11:00–15:00 | 14:00–18:00 | ✅ 是 |
| 端点相接 | 11:00–15:00 | 15:00–19:00 | ❌ 否 |
| 完全分离 | 11:00–15:00 | 16:00–20:00 | ❌ 否 |

> **注意**：端点相接（一个时段的结束等于另一个时段的开始）不算重叠，允许同一学生连续接两班。

### 1.2 实现代码

位置：[src/lib/conflict.ts](file:///c:/Users/benzhi/Desktop/solo0613/项目/tl-0058-1/src/lib/conflict.ts)

```typescript
export function hasTimeOverlap(a: TimeSlot, b: TimeSlot): boolean {
    const aStart = a.startTime.getTime();
    const aEnd = a.endTime.getTime();
    const bStart = b.startTime.getTime();
    const bEnd = b.endTime.getTime();
    return aStart < bEnd && bStart < aEnd;
}
```

---

## 二、报名前置校验

在执行时段冲突检测之前，系统依次进行以下校验：

| 序号 | 校验项 | 说明 | 失败提示 |
|------|--------|------|----------|
| 1 | 用户存在 | userId 对应用户必须存在 | 用户不存在 |
| 2 | 班次存在 | shiftId 对应班次必须存在 | 班次不存在 |
| 3 | 技能匹配 | 用户必须具备班次所需的技能 | 您没有 X 技能资质 |
| 4 | 可用时段覆盖 | 班次时段必须完全落入用户设置的某一可用时段内 | 该时段不在您的可用时间范围内 |
| 5 | 未重复报名 | 用户尚未对该班次报名（非取消状态） | 您已报名该班次 |
| 6 | **时段不冲突** | 与用户已有报名（非取消状态）无重叠 | 时段冲突，您已报名以下时段：... |

校验顺序自上而下，任一失败立即终止并返回错误。

### 2.1 可用时段覆盖规则

用户设置的可用时段必须 **完全包含** 班次时段：

```
可用时段: 09:00 ---------- 18:00
班次时段:     11:00 -- 15:00    ✅ 允许报名

可用时段:       12:00 ---- 18:00
班次时段:     11:00 -- 15:00    ❌ 不允许（开始时间超出）
```

---

## 三、候补队列规则

### 3.1 进入候补

当班次已确认报名数 `>=` 招聘名额时，后续报名自动进入候补队列：

- `waitlistPosition` = 当前候补人数 + 1
- `status = 'WAITLIST'`
- 发送候补通知邮件（含当前候补位置）

### 3.2 候补递补

当某个已确认（CONFIRMED）的报名被取消时：

1. 取出候补队列中 `waitlistPosition` 最小的成员
2. 将其状态更新为 `CONFIRMED`，`waitlistPosition` 置空
3. 其余候补中 `waitlistPosition` 依次减 1
4. 向递补成功的用户发送递补通知邮件
5. 若取消后无候补人员，班次状态从 `FULL` 改回 `OPEN`

```
取消前：  [A(CONFIRMED), B(CONFIRMED)]  候补: [C(#1), D(#2), E(#3)]  容量: 2
取消 A：  [B(CONFIRMED), C(CONFIRMED)]  候补: [D(#1), E(#2)]          容量: 2
```

### 3.3 候补主动退出

候补用户主动取消报名时：

- 将其状态改为 `CANCELLED`
- 排在其后的候补成员 `waitlistPosition` 统一减 1
- 不触发递补（因为没占用正式名额）

---

## 四、并发保障

所有涉及名额变更的操作均使用 Prisma 事务（`$transaction`）保证原子性：

- 报名：检查名额 → 创建/更新报名 → 必要时更新班次状态（FULL）
- 取消：取消报名 → 递补候补（如有）→ 更新候补位置 → 更新班次状态

位置：
- 报名逻辑：[src/routes/api/signups/+server.ts](file:///c:/Users/benzhi/Desktop/solo0613/项目/tl-0058-1/src/routes/api/signups/+server.ts)
- 取消逻辑：[src/routes/api/signups/[id]/cancel/+server.ts](file:///c:/Users/benzhi/Desktop/solo0613/项目/tl-0058-1/src/routes/api/signups/%5Bid%5D/cancel/+server.ts)

> **注意**：当前实现未加数据库级行锁，高并发下仍有极小概率出现超额报名。生产环境建议在 Shift 表上加乐观锁字段（version）或使用 `SELECT ... FOR UPDATE`。

---

## 五、数据库索引优化

位置：[prisma/schema.prisma](file:///c:/Users/benzhi/Desktop/solo0613/项目/tl-0058-1/prisma/schema.prisma)

| 索引 | 作用 |
|------|------|
| `Shift(startTime, endTime)` | 加速按月查询班次 |
| `Signup(shiftId, status, waitlistPosition)` | 加速查询某班次的已确认/候补名单 |
| `Signup(userId_shiftId) UNIQUE` | 防止同一用户重复报名同一班次 |
| `Skill(userId, type) UNIQUE` | 防止同一技能重复添加 |

---

## 六、邮件通知触发时机

| 事件 | 邮件类型 | 接收人 | 关键内容 |
|------|----------|--------|----------|
| 报名成功（有空位） | 报名成功 | 报名用户 | 门店、岗位、时段 |
| 报名进入候补 | 候补通知 | 报名用户 | 候补位置、门店、岗位、时段 |
| 取消报名 | 取消成功 | 取消用户 | 已取消班次的门店、岗位、时段 |
| 候补递补成功 | 递补成功 | 被递补用户 | 门店、岗位、时段 |

邮件服务实现：[src/lib/email.ts](file:///c:/Users/benzhi/Desktop/solo0613/项目/tl-0058-1/src/lib/email.ts)

开发环境通过 Mailhog 捕获邮件，访问 `http://localhost:8025` 查看。
