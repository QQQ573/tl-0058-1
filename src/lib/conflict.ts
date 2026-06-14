import type { Shift, Signup } from '@prisma/client';

export interface TimeSlot {
	startTime: Date;
	endTime: Date;
}

export function hasTimeOverlap(a: TimeSlot, b: TimeSlot): boolean {
	const aStart = a.startTime.getTime();
	const aEnd = a.endTime.getTime();
	const bStart = b.startTime.getTime();
	const bEnd = b.endTime.getTime();

	return aStart < bEnd && bStart < aEnd;
}

export function findConflictingSignups(
	existingSignups: (Signup & { shift: Shift })[],
	targetSlot: TimeSlot,
	excludeShiftId?: string
): (Signup & { shift: Shift })[] {
	return existingSignups.filter((signup) => {
		if (excludeShiftId && signup.shiftId === excludeShiftId) return false;
		if (signup.status === 'CANCELLED') return false;
		return hasTimeOverlap(
			{ startTime: signup.shift.startTime, endTime: signup.shift.endTime },
			targetSlot
		);
	});
}

export function checkAvailabilityOverlap(
	availabilities: TimeSlot[],
	shiftSlot: TimeSlot
): boolean {
	return availabilities.some((avail) => {
		return (
			avail.startTime.getTime() <= shiftSlot.startTime.getTime() &&
			avail.endTime.getTime() >= shiftSlot.endTime.getTime()
		);
	});
}
