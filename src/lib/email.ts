import { createTransport } from 'nodemailer';
import { MAILHOG_HOST, MAILHOG_PORT, MAIL_FROM } from '$env/static/private';

const transporter = createTransport({
	host: MAILHOG_HOST,
	port: parseInt(MAILHOG_PORT),
	secure: false
});

export async function sendSignupConfirmation(email: string, shift: {
	storeName: string;
	skillType: string;
	startTime: Date;
	endTime: Date;
}, isWaitlist: boolean, waitlistPosition?: number) {
	const subject = isWaitlist
		? `【候补通知】${shift.storeName} ${formatSkill(shift.skillType)}`
		: `【报名成功】${shift.storeName} ${formatSkill(shift.skillType)}`;

	const text = isWaitlist
		? `您已成功加入候补队列，候补位置：第 ${waitlistPosition} 位。\n\n班次信息：\n门店：${shift.storeName}\n岗位：${formatSkill(shift.skillType)}\n时间：${formatDateTime(shift.startTime)} - ${formatTime(shift.endTime)}\n\n如有空位将按顺序递补，届时会另行通知。`
		: `您已成功报名！\n\n班次信息：\n门店：${shift.storeName}\n岗位：${formatSkill(shift.skillType)}\n时间：${formatDateTime(shift.startTime)} - ${formatTime(shift.endTime)}\n\n请准时到岗。`;

	await transporter.sendMail({
		from: MAIL_FROM,
		to: email,
		subject,
		text
	});
}

export async function sendWaitlistPromotion(email: string, shift: {
	storeName: string;
	skillType: string;
	startTime: Date;
	endTime: Date;
}) {
	const subject = `【递补成功】${shift.storeName} ${formatSkill(shift.skillType)}`;
	const text = `恭喜！您已从候补队列递补成功。\n\n班次信息：\n门店：${shift.storeName}\n岗位：${formatSkill(shift.skillType)}\n时间：${formatDateTime(shift.startTime)} - ${formatTime(shift.endTime)}\n\n请准时到岗。`;

	await transporter.sendMail({
		from: MAIL_FROM,
		to: email,
		subject,
		text
	});
}

export async function sendCancellationNotice(email: string, shift: {
	storeName: string;
	skillType: string;
	startTime: Date;
	endTime: Date;
}) {
	const subject = `【取消成功】${shift.storeName} ${formatSkill(shift.skillType)}`;
	const text = `您已成功取消以下班次报名：\n\n门店：${shift.storeName}\n岗位：${formatSkill(shift.skillType)}\n时间：${formatDateTime(shift.startTime)} - ${formatTime(shift.endTime)}`;

	await transporter.sendMail({
		from: MAIL_FROM,
		to: email,
		subject,
		text
	});
}

function formatSkill(skill: string): string {
	const map: Record<string, string> = {
		FRYER: '炸炉手',
		CASHIER: '收银员',
		CLEANER: '清洁工'
	};
	return map[skill] || skill;
}

function formatDateTime(date: Date): string {
	return date.toLocaleString('zh-CN', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	});
}

function formatTime(date: Date): string {
	return date.toLocaleTimeString('zh-CN', {
		hour: '2-digit',
		minute: '2-digit'
	});
}
