export function randomize(container, controls) {
    const file = container.querySelector('.control[data-id="merchantIcon"]');
    if (!file?.files.length)
        container
            .querySelector(`.merchant-icon-option[data-asset-key="${controls.merchantIconSelection}"]`)
            ?.click();
}
