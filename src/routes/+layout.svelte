<script>
	import '../routes/styles.css';
	import { page } from '$app/stores';

	const navLinks = [
		{ href: '/', label: '月历视图' },
		{ href: '/register', label: '学生注册' },
		{ href: '/admin', label: '管理员发布班次' }
	];
</script>

<header class="header">
	<div class="header-inner">
		<h1>🍗 兼职排班系统</h1>
		<nav class="nav">
			{#each navLinks as link}
				<a href={link.href} class:active={$page.url.pathname === link.href}>{link.label}</a>
			{/each}
		</nav>
	</div>
</header>

<main class="container">
	<slot />
</main>
