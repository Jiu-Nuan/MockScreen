export function money(n) {
    return (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function amountText(t) {
    return { expense: '-', income: '+', neutral: '' }[t.direction] + money(t.amountCents);
}
