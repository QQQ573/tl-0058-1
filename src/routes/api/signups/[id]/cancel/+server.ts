import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';
import { sendCancellationNotice, sendWaitlistPromotion } from '$lib/email';

export const POST: RequestHandler = async ({ params }) => {
	const signupId = params.id;

	const signup = await prisma.signup.findUnique({
		where: { id: signupId },
		include: {
			user: true,
			shift: {
				include: {
					store: true,
					signups: {
						where: { status: 'WAITLIST' },
						orderBy: { waitlistPosition: 'asc' },
						include: { user: true }
					}
				}
			}
		}
	});

	if (!signup) {
		throw error(404, '报名记录不存在');
	}

	if (signup.status === 'CANCELLED') {
		throw error(400, '该报名已取消');
	}

	await prisma.$transaction(async (tx) => {
		await tx.signup.update({
			where: { id: signupId },
			data: { status: 'CANCELLED', waitlistPosition: null }
		});

		await sendCancellationNotice(signup.user.email, {
			storeName: signup.shift.store.name,
			skillType: signup.shift.skillType,
			startTime: signup.shift.startTime,
			endTime: signup.shift.endTime
		});

		if (signup.status === 'CONFIRMED') {
			const waitlistSignups = signup.shift.signups;
			if (waitlistSignups.length > 0) {
				const promoted = waitlistSignups[0];

				await tx.signup.update({
					where: { id: promoted.id },
					data: { status: 'CONFIRMED', waitlistPosition: null }
				});

				for (let i = 1; i < waitlistSignups.length; i++) {
					await tx.signup.update({
						where: { id: waitlistSignups[i].id },
						data: { waitlistPosition: i }
					});
				}

				await sendWaitlistPromotion(promoted.user.email, {
					storeName: signup.shift.store.name,
					skillType: signup.shift.skillType,
					startTime: signup.shift.startTime,
					endTime: signup.shift.endTime
				});
			} else {
				await tx.shift.update({
					where: { id: signup.shiftId },
					data: { status: 'OPEN' }
				});
			}
		} else {
			for (let i = 1; i < signup.shift.signups.length; i++) {
				const current = signup.shift.signups[i];
				if (current.waitlistPosition && current.waitlistPosition > (signup.waitlistPosition || 0)) {
					await tx.signup.update({
						where: { id: current.id },
						data: { waitlistPosition: current.waitlistPosition - 1 }
					});
				}
			}
		}
	});

	return json({ success: true, message: '取消成功' });
};
