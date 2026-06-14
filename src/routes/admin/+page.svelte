<script>
	import { SKILL_OPTIONS, SKILL_LABELS } from '$lib/types';

	let storeName = '';
	let location = '';
	let skillType = 'FRYER';
	let startTime = '';
	let endTime = '';
	let capacity = 2;
	let message = '';
	let messageType = 'success';
	let loading = false;

	async function handleSubmit() {
		if (!storeName || !startTime || !endTime || !capacity) {
			message = '请填写所有必填项';
			messageType = 'error';
			return;
		}

		loading = true;
		message = '';

		try {
			const res = await fetch('/api/shifts', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					storeName,
					location,
					skillType,
					startTime,
					endTime,
					capacity
				})
			});

			const data = await res.json();

			if (res.ok) {
				message = `班次发布成功！${data.shift.store.name} - ${SKILL_LABELS[data.shift.skillType]}`;
				messageType = 'success';
				storeName = '';
				location = '';
				startTime = '';
				endTime = '';
				capacity = 2;
			} else {
				message = data.message || '发布失败';
				messageType = 'error';
			}
		} catch (e) {
			message = '网络错误，请重试';
			messageType = 'error';
		} finally {
			loading = false;
		}
	}

	function setDefaultDate() {
		const now = new Date();
		now.setMinutes(0, 0, 0);
		const nextSaturday = new Date(now);
		const day = now.getDay();
		const diff = (6 - day + 7) % 7;
		nextSaturday.setDate(now.getDate() + (diff || 7));
		nextSaturday.setHours(11, 0, 0, 0);

		const end = new Date(nextSaturday);
		end.setHours(15, 0, 0, 0);

		startTime = formatLocal(nextSaturday);
		endTime = formatLocal(end);
	}

	function formatLocal(d) {
		const pad = (n) => n.toString().padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}
</script>

<div class="card">
	<h2 class="card-title">管理员发布班次</h2>

	{#if message}
		<div class="alert {messageType === 'success' ? 'alert-success' : 'alert-error'}">{message}</div>
	{/if}

	<div class="alert alert-info">
		示例：肯德基 XX 店周六 11–15 点需炸炉×2
	</div>

	<form on:submit|preventDefault={handleSubmit}>
		<div class="row">
			<div class="form-group">
				<label>门店名称 *</label>
				<input type="text" bind:value={storeName} placeholder="如：肯德基中关村店" />
			</div>
			<div class="form-group">
				<label>门店地址</label>
				<input type="text" bind:value={location} placeholder="可选" />
			</div>
		</div>

		<div class="row">
			<div class="form-group">
				<label>岗位类型 *</label>
				<select bind:value={skillType}>
					{#each SKILL_OPTIONS as option}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</div>
			<div class="form-group">
				<label>招聘名额 *</label>
				<input type="number" bind:value={capacity} min="1" />
			</div>
		</div>

		<div class="row">
			<div class="form-group">
				<label>开始时间 *</label>
				<input type="datetime-local" bind:value={startTime} />
			</div>
			<div class="form-group">
				<label>结束时间 *</label>
				<input type="datetime-local" bind:value={endTime} />
			</div>
		</div>

		<div class="btn-group">
			<button type="button" class="btn btn-secondary" on:click={setDefaultDate}>
				填入本周六 11-15 点
			</button>
			<button type="submit" class="btn btn-primary" disabled={loading}>
				{loading ? '发布中...' : '发布班次'}
			</button>
		</div>
	</form>
</div>
