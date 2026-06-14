import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';

export const GET: RequestHandler = async ({ params }) => {
	const user = await prisma.user.findUnique({
		where: { email: params.email },
		include: {
			skills: true,
			availabilities: true,
			signups: {
				include: {
					shift: { include: { store: true } }
				},
				orderBy: { createdAt: 'desc' }
			}
		}
	});

	if (!user) {
		throw error(404, '用户不存在');
	}

	return json(user);
};
