import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import type { SkillType } from '@prisma/client';

export const GET: RequestHandler = async ({ url }) => {
	const start = url.searchParams.get('start');
	const end = url.searchParams.get('end');

	const where: any = {};
	if (start || end) {
		where.OR = [];
		if (start) {
			where.OR.push({ startTime: { gte: new Date(start) } });
		}
		if (end) {
			where.OR.push({ endTime: { lte: new Date(end) } });
		}
	}

	const shifts = await prisma.shift.findMany({
		where,
		include: {
			store: true,
			signups: {
				include: { user: true },
				orderBy: [{ status: 'asc' }, { waitlistPosition: 'asc' }]
			}
		},
		orderBy: [{ startTime: 'asc' }]
	});

	return json(shifts);
};

export const POST: RequestHandler = async ({ request }) => {
	const { storeName, location, skillType, startTime, endTime, capacity } = await request.json();

	if (!storeName || !skillType || !startTime || !endTime || !capacity) {
		throw error(400, '缺少必要参数');
	}

	if (capacity < 1) {
		throw error(400, '名额必须大于 0');
	}

	const start = new Date(startTime);
	const end = new Date(endTime);

	if (start >= end) {
		throw error(400, '结束时间必须晚于开始时间');
	}

	try {
		const shift = await prisma.$transaction(async (tx) => {
			let store = await tx.store.findFirst({
				where: { name: storeName, location: location || '' }
			});

			if (!store) {
				store = await tx.store.create({
					data: { name: storeName, location: location || '' }
				});
			}

			return tx.shift.create({
				data: {
					storeId: store.id,
					skillType: skillType as SkillType,
					startTime: start,
					endTime: end,
					capacity
				},
				include: { store: true }
			});
		});

		return json({ success: true, shift });
	} catch (e) {
		console.error(e);
		throw error(500, '创建班次失败');
	}
};
