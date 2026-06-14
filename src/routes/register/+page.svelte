<script>
	import { SKILL_OPTIONS, SKILL_LABELS } from '$lib/types';

	let email = '';
	let name = '';
	let selectedSkills = new Set();
	let availabilities = [{ startTime: '', endTime: '' }];
	let message = '';
	let messageType = 'success';
	let loading = false;
	let savedUser = null;

	function toggleSkill(skill) {
		const next = new Set(selectedSkills);
		if (next.has(skill)) {
			next.delete(skill);
		} else {
			next.add(skill);
		}
		selectedSkills = next;
	}

	function addAvailability() {
		availabilities = [...availabilities, { startTime: '', endTime: '' }];
	}

	function removeAvailability(index) {
		if (availabilities.length > 1) {
			availabilities = availabilities.filter((_, i) => i !== index);
		}
	}

	function updateAvailability(index, field, value) {
		availabilities = availabilities.map((a, i) =>
			i === index ? { ...a, [field]: value } : a
		);
	}

	async function handleSubmit() {
		if (!email || !name) {
			message = '请填写邮箱和姓名';
			messageType = 'error';
			return;
		}

		if (selectedSkills.size === 0) {
			message = '请至少选择一项技能';
			messageType = 'error';
			return;
		}

		const validAvails = availabilities.filter((a) => a.startTime && a.endTime);
		if (validAvails.length === 0) {
			message = '请至少设置一段可用时间';
			messageType = 'error';
			return;
		}

		loading = true;
		message = '';

		try {
			const res = await fetch('/api/users', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					email,
					name,
					skills: Array.from(selectedSkills),
					availabilities: validAvails
				})
			});

			const data = await res.json();

			if (res.ok) {
				savedUser = data.user;
				message = '注册成功！您现在可以在月历视图中报名班次';
				messageType = 'success';
			} else {
				message = data.message || '注册失败';
				messageType = 'error';
			}
		} catch (e) {
			message = '网络错误，请重试';
			messageType = 'error';
		} finally {
			loading = false;
		}
	}
</script>

<div class="card">
	<h2 class="card-title">学生注册 / 信息更新</h2>

	{#if message}
		<div class="alert {messageType === 'success' ? 'alert-success' : 'alert-error'}">{message}</div>
	{/if}

	<form on:submit|preventDefault={handleSubmit}>
		<div class="row">
			<div class="form-group">
				<label>邮箱 *</label>
				<input type="email" bind:value={email} placeholder="example@student.edu" required />
			</div>
			<div class="form-group">
				<label>姓名 *</label>
				<input type="text" bind:value={name} placeholder="张三" required />
			</div>
		</div>

		<div class="form-group">
			<label>技能资质 *</label>
			<div class="checkbox-group">
				{#each SKILL_OPTIONS as option}
					<label class="checkbox-item {selectedSkills.has(option.value) ? 'checked' : ''}">
						<input
							type="checkbox"
							checked={selectedSkills.has(option.value)}
							on:change={() => toggleSkill(option.value)}
						/>
						{option.label}
					</label>
				{/each}
			</div>
		</div>

		<div class="form-group">
			<label>可用时段 *</label>
			{#each availabilities as avail, index}
				<div class="availability-item">
					<div class="form-group">
						<label>开始时间</label>
						<input
							type="datetime-local"
							value={avail.startTime}
							on:change={(e) => updateAvailability(index, 'startTime', e.target.value)}
						/>
					</div>
					<div class="form-group">
						<label>结束时间</label>
						<input
							type="datetime-local"
							value={avail.endTime}
							on:change={(e) => updateAvailability(index, 'endTime', e.target.value)}
						/>
					</div>
					<button
						type="button"
						class="btn btn-danger btn-sm"
						on:click={() => removeAvailability(index)}
						disabled={availabilities.length <= 1}
					>
						删除
					</button>
				</div>
			{/each}
			<button type="button" class="btn btn-secondary btn-sm" on:click={addAvailability}>
				+ 添加时段
			</button>
		</div>

		<button type="submit" class="btn btn-primary" disabled={loading}>
			{loading ? '保存中...' : '保存信息'}
		</button>
	</form>

	{#if savedUser}
		<div class="divider" />
		<h3 class="section-title">已保存信息</h3>
		<p><strong>姓名：</strong>{savedUser.name}</p>
		<p><strong>邮箱：</strong>{savedUser.email}</p>
		<p>
			<strong>技能：</strong>
			{#each savedUser.skills as s}
				<span class="skill-tag skill-{s.type}">{SKILL_LABELS[s.type]}</span>
			{/each}
		</p>
		<p style="margin-top:8px;"><strong>用户ID（报名时请记住）：</strong><code>{savedUser.id}</code></p>
	{/if}
</div>
