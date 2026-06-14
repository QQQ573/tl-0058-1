export const SKILL_LABELS: Record<string, string> = {
	FRYER: '炸炉手',
	CASHIER: '收银员',
	CLEANER: '清洁工'
};

export const SKILL_OPTIONS = [
	{ value: 'FRYER', label: '炸炉手' },
	{ value: 'CASHIER', label: '收银员' },
	{ value: 'CLEANER', label: '清洁工' }
] as const;
