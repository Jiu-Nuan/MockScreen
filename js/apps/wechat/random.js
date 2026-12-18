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
    pick([...container.querySelectorAll('.quick-buttons button[data-target="helpLinkText"]')], rng)?.click();
    if (field('notificationToggle')) field('notificationToggle').checked = rng() < 0.35;
    radio('shake-banner');
    radio('bill-service-choice');
}
