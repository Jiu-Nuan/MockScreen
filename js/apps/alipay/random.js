function pick(items, rng) {
    return items[Math.floor(rng() * items.length)];
}

export function randomize(container, controls, rng = Math.random) {
    const field = (id) => container.querySelector(`.control[data-id="${id}"]`);
    const radio = (name) =>
        pick([...container.querySelectorAll(`input[type=radio][name="${name}"]`)], rng)?.click();
    if (!field('merchantIcon')?.files.length)
        container
            .querySelector(`.merchant-icon-option[data-asset-key="${controls.merchantIconSelection}"]`)
            ?.click();
    radio('billManagementChoiceRadios');
    radio('paymentRewardChoiceRadios');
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
