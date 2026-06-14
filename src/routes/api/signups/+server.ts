import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import { findConflictingSignups, checkAvailabilityOverlap } from '$lib/conflict';
import { sendSignupConfirmation } from '$lib/email';
import type { SkillType, SignupStatus } from '@prisma/client';

export const POST: RequestHandler = async ({ request }) => {
	const { userId, shiftId } = await request.json();

	if (!userId || !shiftId) {
		throw error(400, '缺少必要参数');
	}

	const user = await prisma.user.findUnique({
		where: { id: userId },
		include: { skills: true, availabilities: true, signups: { include: { shift: true } } }
	});

	if (!user) {
		throw error(404, '用户不存在');
	}

	const shift = await prisma.shift.findUnique({
		where: { id: shiftId },
		include: { store: true, signups: true }
	});

	if (!shift) {
		throw error(404, '班次不存在');
	}

	const userHasSkill = user.skills.some((s) => s.type === shift.skillType);
	if (!userHasSkill) {
		throw error(400, `您没有${shift.skillType === 'FRYER' ? '炸炉手' : shift.skillType === 'CASHIER' ? '收银员' : '清洁工'}技能资质`);
	}

	const isAvailable = checkAvailabilityOverlap(
		user.availabilities.map((a) => ({ startTime: a.startTime, endTime: a.endTime })),
		{ startTime: shift.startTime, endTime: shift.endTime }
	);
	if (!isAvailable) {
		throw error(400, '该时段不在您的可用时间范围内');
	}

	const existingSignup = await prisma.signup.findUnique({
		where: { userId_shiftId: { userId, shiftId } }
	});

	if (existingSignup && existingSignup.status !== 'CANCELLED') {
		throw error(400, '您已报名该班次');
	}

	const userSignupsWithShifts = await prisma.signup.findMany({
		where: { userId, status: { not: 'CANCELLED' as SignupStatus } },
		include: { shift: true }
	});

	const conflicts = findConflictingSignups(
		userSignupsWithShifts,
		{ startTime: shift.startTime, endTime: shift.endTime },
		shiftId
	);

	if (conflicts.length > 0) {
		const conflictInfo = conflicts
			.map((c) => `${c.shift.startTime.toLocaleString('zh-CN')} - ${c.shift.endTime.toLocaleTimeString('zh-CN')}`)
			.join('、');
		throw error(400, `时段冲突，您已报名以下时段：${conflictInfo}`);
	}

	const confirmedCount = shift.signups.filter((s) => s.status === 'CONFIRMED').length;
	const waitlistCount = shift.signups.filter((s) => s.status === 'WAITLIST').length;

	let result;

	if (confirmedCount < shift.capacity) {
		result = await prisma.$transaction(async (tx) => {
			const signup = await tx.signup.upsert({
				where: { userId_shiftId: { userId, shiftId } },
				update: { status: 'CONFIRMED', waitlistPosition: null },
				create: { userId, shiftId, status: 'CONFIRMED', waitlistPosition: null }
			});

			const newConfirmedCount = confirmedCount + 1;
			if (newConfirmedCount >= shift.capacity) {
				await tx.shift.update({
					where: { id: shiftId },
					data: { status: 'FULL' }
				});
			}

			return signup;
		});

		await sendSignupConfirmation(
			user.email,
			{
				storeName: shift.store.name,
				skillType: shift.skillType,
				startTime: shift.startTime,
				endTime: shift.endTime
			},
			false
		);

		return json({
			success: true,
			status: 'CONFIRMED',
			message: '报名成功！'
		});
	} else {
		const nextWaitlistPosition = waitlistCount + 1;

		result = await prisma.signup.upsert({
			where: { userId_shiftId: { userId, shiftId } },
			update: { status: 'WAITLIST', waitlistPosition: nextWaitlistPosition },
			create: { userId, shiftId, status: 'WAITLIST', waitlistPosition: nextWaitlistPosition }
		});

		await sendSignupConfirmation(
			user.email,
			{
				storeName: shift.store.name,
				skillType: shift.skillType,
				startTime: shift.startTime,
				endTime: shift.endTime
			},
			true,
			nextWaitlistPosition
		);

		return json({
			success: true,
			status: 'WAITLIST',
			waitlistPosition: nextWaitlistPosition,
			message: `已加入候补队列，当前第 ${nextWaitlistPosition} 位`
		});
	}
};
