export function after({ b, display, annotations }) {
    if (!['transfer_in', 'redpacket_received'].includes(b.eventKind) || !display.status) return;
    const method = b.destination;
    const [id] = annotations.fieldLinks.status;
    annotations.fieldLinks.paymentMethod = [id];
    display.paymentMethod = method;
    annotations.entities.push({
        type: 'PAYMENT_METHOD',
        lineId: id,
        start: 3,
        end: 3 + [...method].length,
        text: method,
    });
}
