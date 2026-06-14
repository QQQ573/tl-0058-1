import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import prisma from '$lib/prisma';

export const GET: RequestHandler = async () => {
	const stores = await prisma.store.findMany({
		orderBy: { name: 'asc' }
	});
	return json(stores);
};
