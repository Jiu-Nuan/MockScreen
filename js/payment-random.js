import { pick } from './statusbar-presets.js';

// 业务数据来自共享生成器，这里只更新 Web 专属的图标和互动控件。
export function randomizePaymentFields(container, controls, rng = Math.random) {
    const field = (id) => container.querySelector(`.control[data-id="${id}"]`);
    const radio = (name) =>
        pick([...container.querySelectorAll(`input[type=radio][name="${name}"]`)], rng)?.click();
    if (!field('merchantIcon')?.files.length) {
        container
            .querySelector(`.merchant-icon-option[data-asset-key="${controls.merchantIconSelection}"]`)
            ?.click();
    }
    pick([...container.querySelectorAll('.quick-buttons button[data-target="helpLinkText"]')], rng)?.click();
    if (field('notificationToggle')) field('notificationToggle').checked = rng() < 0.35;
    for (const name of [
        'shake-banner',
        'bill-service-choice',
        'paymentRewardChoiceRadios',
        'billManagementChoiceRadios',
    ])
        radio(name);
    const rewards = [...container.querySelectorAll('.reward-checkbox')];
    const first = pick(rewards, rng);
    const second =
        rng() < 0.55
            ? pick(
                  rewards.filter((item) => item !== first),
                  rng,
              )
            : undefined;
    rewards.forEach((item) => {
        if (item.checked !== (item === first || item === second)) item.click();
    });
}
