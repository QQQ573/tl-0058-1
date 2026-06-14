<script>
	import { onMount } from 'svelte';
	import { SKILL_LABELS } from '$lib/types';

	let currentMonth = new Date();
	let shifts = [];
	let selectedShift = null;
	let userId = '';
	let userEmail = '';
	let currentUser = null;
	let loadingUser = false;
	let signupLoading = false;
	let message = '';
	let messageType = 'success';

	const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

	$: firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
	$: lastDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
	$: startPadding = firstDay.getDay();
	$: totalDays = lastDay.getDate();

	$: calendarDays = getCalendarDays();

	function getCalendarDays() {
		const days = [];
		const prevMonthLastDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 0).getDate();

		for (let i = startPadding - 1; i >= 0; i--) {
			const day = prevMonthLastDay - i;
			const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, day);
			days.push({ date, day, otherMonth: true });
		}

		for (let day = 1; day <= totalDays; day++) {
			const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
			days.push({ date, day, otherMonth: false });
		}

		const remaining = 42 - days.length;
		for (let day = 1; day <= remaining; day++) {
			const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, day);
			days.push({ date, day, otherMonth: true });
		}

		return days;
	}

	function prevMonth() {
		currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
	}

	function nextMonth() {
		currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
	}

	function getShiftsForDay(date) {
		const startOfDay = new Date(date);
		startOfDay.setHours(0, 0, 0, 0);
		const endOfDay = new Date(date);
		endOfDay.setHours(23, 59, 59, 999);

		return shifts.filter((s) => {
			const shiftStart = new Date(s.startTime);
			return shiftStart >= startOfDay && shiftStart <= endOfDay;
		});
	}

	function getConfirmedCount(shift) {
		return shift.signups.filter((s) => s.status === 'CONFIRMED').length;
	}

	function getWaitlistCount(shift) {
		return shift.signups.filter((s) => s.status === 'WAITLIST').length;
	}

	function getShiftClass(shift) {
		const confirmed = getConfirmedCount(shift);
		if (confirmed >= shift.capacity) return 'full';
		if (getWaitlistCount(shift) > 0) return 'waitlist';
		return '';
	}

	function formatTime(dateStr) {
		const d = new Date(dateStr);
		return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
	}

	function formatDate(dateStr) {
		const d = new Date(dateStr);
		return d.toLocaleDateString('zh-CN', {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			weekday: 'short'
		});
	}

	function isToday(date) {
		const today = new Date();
		return (
			date.getFullYear() === today.getFullYear() &&
			date.getMonth() === today.getMonth() &&
			date.getDate() === today.getDate()
		);
	}

	function getUserSignupStatus(shift) {
		if (!currentUser) return null;
		return shift.signups.find((s) => s.userId === currentUser.id && s.status !== 'CANCELLED');
	}

	async function loadShifts() {
		try {
			const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1).toISOString();
			const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 2, 1).toISOString();
			const res = await fetch(`/api/shifts?start=${start}&end=${end}`);
			shifts = await res.json();
		} catch (e) {
			console.error('加载班次失败', e);
		}
	}

	async function loadUser() {
		if (!userEmail && !userId) {
			currentUser = null;
			return;
		}
		loadingUser = true;
		try {
			if (userEmail) {
				const res = await fetch(`/api/users/${encodeURIComponent(userEmail)}`);
				if (res.ok) {
					currentUser = await res.json();
					userId = currentUser.id;
					message = '';
				} else {
					currentUser = null;
					message = '未找到该邮箱对应的用户，请先注册';
					messageType = 'error';
				}
			}
		} catch (e) {
			message = '加载用户信息失败';
			messageType = 'error';
		} finally {
			loadingUser = false;
		}
	}

	async function handleSignup(shift) {
		if (!currentUser) {
			message = '请先在上方输入邮箱选择用户';
			messageType = 'error';
			return;
		}

		signupLoading = true;
		message = '';

		try {
			const res = await fetch('/api/signups', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId: currentUser.id, shiftId: shift.id })
			});

			const data = await res.json();

			if (res.ok) {
				message = data.message;
				messageType = 'success';
				await loadShifts();
				await loadUser();
				if (selectedShift) {
					const updated = shifts.find((s) => s.id === selectedShift.id);
					selectedShift = updated;
				}
			} else {
				message = data.message || '报名失败';
				messageType = 'error';
			}
		} catch (e) {
			message = '网络错误，请重试';
			messageType = 'error';
		} finally {
			signupLoading = false;
		}
	}

	async function handleCancel(signupId) {
		if (!confirm('确定要取消此报名吗？')) return;

		signupLoading = true;
		message = '';

		try {
			const res = await fetch(`/api/signups/${signupId}/cancel`, {
				method: 'POST'
			});

			const data = await res.json();

			if (res.ok) {
				message = data.message;
				messageType = 'success';
				await loadShifts();
				await loadUser();
				if (selectedShift) {
					const updated = shifts.find((s) => s.id === selectedShift.id);
					selectedShift = updated;
				}
			} else {
				message = data.message || '取消失败';
				messageType = 'error';
			}
		} catch (e) {
			message = '网络错误，请重试';
			messageType = 'error';
		} finally {
			signupLoading = false;
		}
	}

	function openShiftDetail(shift) {
		selectedShift = shift;
	}

	function closeShiftDetail() {
		selectedShift = null;
	}

	onMount(async () => {
		await loadShifts();
	});

	$: if (currentMonth) {
		loadShifts();
	}
</script>

<div class="user-selector card">
	<div class="form-group" style="margin: 0; flex: 1; min-width: 250px;">
		<label>登录（输入注册邮箱查看并报名班次）</label>
		<input
			type="email"
			bind:value={userEmail}
			placeholder="your@email.com"
			on:keydown={(e) => e.key === 'Enter' && loadUser()}
		/>
	</div>
	<button class="btn btn-primary" on:click={loadUser} disabled={loadingUser || !userEmail}>
		{loadingUser ? '加载中...' : '选择用户'}
	</button>
	{#if currentUser}
		<span style="font-weight: 600;">
			👤 {currentUser.name}
			{#each currentUser.skills as s}
				<span class="skill-tag skill-{s.type}">{SKILL_LABELS[s.type]}</span>
			{/each}
		</span>
	{/if}
</div>

{#if message}
	<div class="alert {messageType === 'success' ? 'alert-success' : 'alert-error'}">{message}</div>
{/if}

<div class="stats-grid">
	<div class="stat-card">
		<div class="stat-label">本月班次总数</div>
		<div class="stat-value primary">{shifts.length}</div>
	</div>
	<div class="stat-card">
		<div class="stat-label">剩余名额</div>
		<div class="stat-value">
			{shifts.reduce((sum, s) => sum + Math.max(0, s.capacity - getConfirmedCount(s)), 0)}
		</div>
	</div>
	<div class="stat-card">
		<div class="stat-label">候补中</div>
		<div class="stat-value">{shifts.reduce((sum, s) => sum + getWaitlistCount(s), 0)}</div>
	</div>
</div>

<div class="card">
	<div class="calendar-header">
		<div class="btn-group">
			<button class="btn btn-secondary" on:click={prevMonth}>← 上月</button>
			<button class="btn btn-secondary" on:click={() => (currentMonth = new Date())}>今天</button>
			<button class="btn btn-secondary" on:click={nextMonth}>下月 →</button>
		</div>
		<h2 style="font-size: 22px; font-weight: 700;">
			{currentMonth.getFullYear()}年 {currentMonth.getMonth() + 1}月
		</h2>
	</div>

	<div class="calendar-grid">
		{#each weekdays as day}
			<div class="calendar-weekday">{day}</div>
		{/each}

		{#each calendarDays as calDay}
			<div
				class="calendar-day {calDay.otherMonth ? 'other-month' : ''} {isToday(calDay.date) ? 'today' : ''}"
			>
				<div class="calendar-day-number">{calDay.day}</div>
				{#each getShiftsForDay(calDay.date) as shift}
					<div
						class="shift-card {getShiftClass(shift)}"
						on:click={() => openShiftDetail(shift)}
					>
						<div class="shift-card-info">
							<span>{formatTime(shift.startTime)} {SKILL_LABELS[shift.skillType]}</span>
							<span>{getConfirmedCount(shift)}/{shift.capacity}</span>
						</div>
						<div style="font-size: 10px; opacity: 0.9;">{shift.store.name}</div>
						{#if getWaitlistCount(shift) > 0}
							<div style="font-size: 10px; opacity: 0.9;">候补: {getWaitlistCount(shift)}</div>
						{/if}
					</div>
				{/each}
			</div>
		{/each}
	</div>
</div>

{#if selectedShift}
	<div class="shift-detail-modal" on:click|self={closeShiftDetail}>
		<div class="shift-detail-content">
			<div class="shift-detail-header">
				<div>
					<h2 style="font-size: 20px; font-weight: 700; margin-bottom: 4px;">
						{selectedShift.store.name}
					</h2>
					<p style="color: var(--gray-500);">
						<span class="skill-tag skill-{selectedShift.skillType}">
							{SKILL_LABELS[selectedShift.skillType]}
						</span>
						{formatDate(selectedShift.startTime)} {formatTime(selectedShift.startTime)} -
						{formatTime(selectedShift.endTime)}
					</p>
				</div>
				<button class="btn btn-secondary btn-sm" on:click={closeShiftDetail}>✕ 关闭</button>
			</div>

			<div class="shift-detail-body">
				<div class="stats-grid" style="grid-template-columns: repeat(3, 1fr);">
					<div class="stat-card">
						<div class="stat-label">招聘名额</div>
						<div class="stat-value primary">{selectedShift.capacity}</div>
					</div>
					<div class="stat-card">
						<div class="stat-label">已确认</div>
						<div class="stat-value" style="color: var(--success);">
							{getConfirmedCount(selectedShift)}
						</div>
					</div>
					<div class="stat-card">
						<div class="stat-label">候补中</div>
						<div class="stat-value" style="color: var(--warning);">
							{getWaitlistCount(selectedShift)}
						</div>
					</div>
				</div>

				{@const userSignup = getUserSignupStatus(selectedShift)}
				{#if userSignup}
					<div class="alert alert-info">
						您的状态：
						{#if userSignup.status === 'CONFIRMED'}
							<span class="badge badge-success">已确认报名</span>
						{:else if userSignup.status === 'WAITLIST'}
							<span class="badge badge-warning">
								候补第 {userSignup.waitlistPosition} 位
							</span>
						{/if}
						<div style="margin-top: 12px;">
							<button
								class="btn btn-danger btn-sm"
								on:click={() => handleCancel(userSignup.id)}
								disabled={signupLoading}
							>
								取消报名
							</button>
						</div>
					</div>
				{:else}
					<button
						class="btn btn-primary"
						on:click={() => handleSignup(selectedShift)}
						disabled={signupLoading || !currentUser}
						style="margin-bottom: 16px;"
					>
						{signupLoading ? '报名中...' : '立即报名'}
					</button>
					{#if !currentUser}
						<p style="color: var(--gray-500); font-size: 13px;">
							请先在页面上方输入邮箱登录
						</p>
					{/if}
				{/if}

				<h3 class="section-title">✅ 已确认名单</h3>
				<div class="signup-list">
					{#each selectedShift.signups.filter((s) => s.status === 'CONFIRMED') as signup}
						<div class="signup-item">
							<div class="signup-info">
								<span class="signup-name">{signup.user.name}</span>
								<span class="signup-email">{signup.user.email}</span>
							</div>
							<span class="badge badge-success">已确认</span>
						</div>
					{:else}
						<div class="empty-state" style="padding: 20px;">暂无已确认人员</div>
					{/each}
				</div>

				<h3 class="section-title">⏳ 候补队列</h3>
				<div class="signup-list">
					{#each selectedShift.signups
						.filter((s) => s.status === 'WAITLIST')
						.sort((a, b) => a.waitlistPosition - b.waitlistPosition) as signup}
						<div class="signup-item">
							<div class="signup-info">
								<span class="signup-name">{signup.user.name}</span>
								<span class="signup-email">{signup.user.email}</span>
							</div>
							<span class="waitlist-badge">第 {signup.waitlistPosition} 位</span>
						</div>
					{:else}
						<div class="empty-state" style="padding: 20px;">暂无候补人员</div>
					{/each}
				</div>
			</div>
		</div>
	</div>
{/if}
