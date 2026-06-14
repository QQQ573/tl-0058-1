import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { SkillType } from '@prisma/client';

export const POST: RequestHandler = async ({ request }) => {
	const { email, name, skills, availabilities } = await request.json();

	if (!email || !name) {
		throw error(400, '邮箱和姓名为必填项');
	}

	try {
		const user = await prisma.$transaction(async (tx) => {
			const u = await tx.user.upsert({
				where: { email },
				update: { name },
				create: { email, name }
			});

			await tx.skill.deleteMany({ where: { userId: u.id } });
			if (skills && skills.length > 0) {
				await tx.skill.createMany({
					data: skills.map((type: SkillType) => ({ userId: u.id, type }))
				});
			}

			await tx.availability.deleteMany({ where: { userId: u.id } });
			if (availabilities && availabilities.length > 0) {
				await tx.availability.createMany({
					data: availabilities.map((a: { startTime: string; endTime: string }) => ({
						userId: u.id,
						startTime: new Date(a.startTime),
						endTime: new Date(a.endTime)
					}))
				});
			}

			return u;
		});

		const result = await prisma.user.findUnique({
			where: { id: user.id },
			include: { skills: true, availabilities: true }
		});

		return json({ success: true, user: result });
	} catch (e) {
		console.error(e);
		throw error(500, '保存失败');
	}
};
