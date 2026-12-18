export function page({ b, controls, job }) {
    return { survey: controls.survey, pageIndex: job.pageIndex, pageCount: job.pageCount };
}

export function calibration({ b, themes, theme }) {
    return ['mixed', 'refund'].includes(b.listType) ||
        b.eventKind === 'preauth_release' ||
        b.eventKind === 'preauth_capture' ||
        (b.eventKind === 'refund' && b.expanded) ||
        b.ordersExpanded
        ? 'derived'
        : themes[theme];
}
