/***********************************************************************************
 * This file is part of Visual Define-XML Editor. A program which allows to review  *
 * and edit XML files created using the CDISC Define-XML standard.                  *
 * Copyright (C) 2026 Visual Define-XML Editor contributors                         *
 *                                                                                  *
 * Visual Define-XML Editor is free software: you can redistribute it and/or modify *
 * it under the terms of version 3 of the GNU Affero General Public License         *
 *                                                                                  *
 * Visual Define-XML Editor is distributed in the hope that it will be useful,      *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY   *
 * or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License   *
 * version 3 (http://www.gnu.org/licenses/agpl-3.0.txt) for more details.           *
 ***********************************************************************************/

// @ts-check
// Dragging an item of a list with the pointer or with the keyboard. React renders nothing while an item is
// dragged: only the styles of the items which make room are changed, and those of the dragged copy
import { closestIndex, edgeSpeed, keyboardScroll, shift } from 'utils/dragGeometry.js';

// A click does not start a drag
const DISTANCE = 4;
const TRANSITION = 'transform 200ms ease';
const DROP = { duration: 250, easing: 'ease' };

/**
 * @typedef {object} Host
 * @property {(index: number) => string} name of the item
 * @property {(from: number, to: number) => void} move the item, after it has been dropped elsewhere
 * @property {(text: string) => void} announce to screen readers
 * @property {(index: number, box: DOMRect, keyboard: boolean) => HTMLElement} showCopy of the dragged item
 * @property {() => void} hideCopy
 */

const translate = (x, y) => `translate3d(${x}px, ${y}px, 0)`;

/** The boxes which scroll the element, the nearest first. Nothing behind a fixed box scrolls it */
const scrollersOf = element => {
    const result = [];
    let node = element;
    while (node instanceof HTMLElement) {
        const style = getComputedStyle(node);
        if (node === document.scrollingElement) {
            result.push(node);
            break;
        }
        if (node !== element && /(auto|scroll|overlay)/.test(style.overflow + style.overflowX + style.overflowY)) {
            result.push(node);
        }
        if (style.position === 'fixed') break;
        node = node.parentElement;
    }
    return result;
};

const boxOf = scroller => (scroller === document.scrollingElement
    ? { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }
    : scroller.getBoundingClientRect());

/** @param {Host} host */
export const createDragSort = host => {
    /** The pointer is pressed, but has not moved far enough yet */
    let pressed = /** @type {any} */ (null);
    let drag = /** @type {any} */ (null);
    /** Ends the animation of the last drop */
    let settle = /** @type {null | (() => void)} */ (null);

    const listeners = [];
    const listen = (target, type, handler, options) => {
        target.addEventListener(type, handler, options);
        listeners.push(() => target.removeEventListener(type, handler, options));
    };
    const unlisten = () => listeners.splice(0).forEach(remove => remove());

    const scrolled = () => drag.scrollers.reduce(
        (sum, scroller, i) => sum + (drag.targets[i] ?? scroller.scrollTop) - drag.initial[i], 0
    );

    const place = (x, y) => {
        drag.x = x;
        drag.y = y;
        drag.copy.style.transform = translate(x, y);
    };

    const setOver = over => {
        const { from, spans, elements } = drag;
        const previous = drag.over;
        if (over === previous) return;
        drag.over = over;
        for (let i = Math.min(previous, over); i <= Math.max(previous, over); i++) {
            if (i !== from) {
                elements[i].style.transition = TRANSITION;
                const y = shift(spans, from, over, i);
                elements[i].style.transform = y ? translate(0, y) : '';
            }
        }
        elements[from].style.transform = translate(0, shift(spans, from, over, from));
        sayPosition();
    };

    const sayPosition = () => host.announce(`${host.name(drag.from)} is at ${drag.over + 1} of ${drag.elements.length}.`);

    // the item under the copy, after the copy or what is behind it has moved
    const follow = () => {
        const { spans, from } = drag;
        setOver(closestIndex(spans, spans[from].top + spans[from].height / 2 + drag.y + scrolled()));
    };

    const finish = drop => {
        unlisten();
        pressed = null;
        if (!drag) return;
        const { list, elements, from, over, copy, keyboard, pointerId, frame } = drag;
        drag = null;
        cancelAnimationFrame(frame);
        if (pointerId !== undefined && list.hasPointerCapture(pointerId)) list.releasePointerCapture(pointerId);
        const item = elements[from];
        const moved = drop && over !== from;

        // a dropped list is shown in its new order at once, after a cancel the items slide back
        elements.forEach(element => {
            if (element === item || element.style.transform || element.style.transition) {
                element.style.transition = drop || element === item ? '' : TRANSITION;
                element.style.transform = '';
            }
        });
        host.announce(drop
            ? `${host.name(from)} was dropped at ${over + 1} of ${elements.length}.`
            : `Moving ${host.name(from)} was cancelled.`);
        if (moved) host.move(from, over);

        let timer;
        let animation;
        let next = requestAnimationFrame(() => {
            // the list has been rendered in its new order by now
            if (keyboard && document.activeElement !== item) item.focus();
            const box = item.getBoundingClientRect();
            if (box.bottom <= 0 || box.top >= window.innerHeight) item.scrollIntoView({ block: 'center' });
            const target = item.getBoundingClientRect();
            const start = copy.getBoundingClientRect();
            const x = target.left - parseFloat(copy.style.left);
            const y = target.top - parseFloat(copy.style.top);
            const startTransform = translate(start.left - parseFloat(copy.style.left), start.top - parseFloat(copy.style.top));
            copy.style.transition = '';
            if (startTransform === translate(x, y)) {
                settle?.();
                return;
            }
            animation = copy.animate([{ transform: startTransform }, { transform: translate(x, y) }], { ...DROP, fill: 'forwards' });
            // not on the finish event, which does not come in a hidden window
            timer = setTimeout(() => settle?.(), DROP.duration);
        });
        settle = () => {
            settle = null;
            cancelAnimationFrame(next);
            clearTimeout(timer);
            animation?.cancel();
            item.style.opacity = '';
            elements.forEach(element => { element.style.transition = ''; });
            host.hideCopy();
        };
    };
    const cancel = () => finish(false);

    const start = (list, from, keyboard, pointer) => {
        settle?.();
        const elements = /** @type {HTMLElement[]} */ (Array.from(list.children));
        const item = elements[from];
        if (keyboard) {
            const box = item.getBoundingClientRect();
            if (box.bottom <= 0 || box.top >= window.innerHeight) item.scrollIntoView({ block: 'center' });
        }
        const spans = elements.map(element => {
            const { top, height } = element.getBoundingClientRect();
            return { top, height };
        });
        const scrollers = scrollersOf(item);
        drag = {
            list,
            elements,
            spans,
            scrollers,
            initial: scrollers.map(scroller => scroller.scrollTop),
            // where the arrows are scrolling to
            targets: [],
            from,
            over: from,
            keyboard,
            x: 0,
            y: 0,
            box: item.getBoundingClientRect(),
            copy: null,
            ...pointer,
        };
        drag.copy = host.showCopy(from, drag.box, keyboard);
        item.style.opacity = '0';
        sayPosition();
        if (!keyboard) autoScroll(performance.now());
        listen(window, 'resize', cancel);
        listen(window, 'blur', cancel);
        listen(document, 'visibilitychange', cancel);
    };

    // the list or a box around it scrolls while the pointer is near its ends
    const autoScroll = time => {
        drag.frame = requestAnimationFrame(now => {
            const steps = Math.min(now - time, 32) / 5;
            // the outermost box first
            for (let i = drag.scrollers.length - 1; i >= 0; i--) {
                const scroller = drag.scrollers[i];
                const box = boxOf(scroller);
                let x = edgeSpeed(drag.pointerX, box.left, box.width);
                let y = edgeSpeed(drag.pointerY, box.top, box.height);
                // only towards where the pointer has been moved, and as far as there is something to see
                if (!drag.intent[Math.sign(x) < 0 ? 'left' : 'right'] ||
                    (x < 0 ? scroller.scrollLeft <= 0 : scroller.scrollLeft >= scroller.scrollWidth - scroller.clientWidth)) x = 0;
                if (!drag.intent[Math.sign(y) < 0 ? 'up' : 'down'] ||
                    (y < 0 ? scroller.scrollTop <= 0 : scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 0.5)) y = 0;
                if (x || y) {
                    scroller.scrollBy({ left: x * steps, top: y * steps, behavior: 'instant' });
                    follow();
                    break;
                }
            }
            autoScroll(now);
        });
    };

    const track = event => {
        const { intent } = drag;
        intent.left ||= event.clientX < drag.pointerX;
        intent.right ||= event.clientX > drag.pointerX;
        intent.up ||= event.clientY < drag.pointerY;
        intent.down ||= event.clientY > drag.pointerY;
        drag.pointerX = event.clientX;
        drag.pointerY = event.clientY;
        place(drag.vertical ? 0 : event.clientX - drag.startX, event.clientY - drag.startY);
        follow();
    };

    const pointerMove = event => {
        if (pressed && event.pointerId === pressed.pointerId) {
            const { list, from, x, y, pointerId, vertical } = pressed;
            const dx = event.clientX - x;
            const dy = event.clientY - y;
            if (Math.hypot(dx, dy) <= DISTANCE) return;
            pressed = null;
            start(list, from, false, { pointerId, vertical, startX: x, startY: y, pointerX: x, pointerY: y, intent: {} });
            list.setPointerCapture(pointerId);
            listen(list, 'lostpointercapture', cancel);
            listen(document, 'scroll', follow, true);
            listen(window, 'keydown', keyWhileDragging, true);
            listen(window, 'contextmenu', preventDefault);
            listen(window, 'dragstart', preventDefault);
            const unselect = () => document.getSelection()?.removeAllRanges();
            unselect();
            listen(document, 'selectionchange', unselect);
            // the copy follows from the next movement on
            return;
        }
        if (drag && event.pointerId === drag.pointerId) {
            event.preventDefault();
            track(event);
        }
    };

    const pointerUp = event => {
        if (pressed && event.pointerId === pressed.pointerId) {
            finish(false);
        } else if (drag && event.pointerId === drag.pointerId) {
            follow();
            // the release is not a click
            const stop = click => click.stopPropagation();
            document.addEventListener('click', stop, true);
            setTimeout(() => document.removeEventListener('click', stop, true), 50);
            finish(true);
        }
    };

    const pointerCancel = event => {
        if (event.pointerId === (drag ?? pressed)?.pointerId) finish(false);
    };

    const preventDefault = event => event.preventDefault();

    // the next item up or down
    const step = direction => {
        const { from, spans, elements, scrollers, targets } = drag;
        const over = drag.over + direction;
        if (over < 0 || over >= elements.length) return;
        const landing = over > from ? spans[over].top + spans[over].height - spans[from].height : spans[over].top;
        const top = spans[from].top + drag.y;
        const newTop = landing - scrolled();
        let amount = 0;
        for (let i = 0; i < scrollers.length && !amount; i++) {
            const scroller = scrollers[i];
            const current = targets[i] ?? scroller.scrollTop;
            amount = keyboardScroll(top, newTop, boxOf(scroller), current, scroller.scrollHeight - scroller.clientHeight);
            if (amount) {
                targets[i] = current + amount;
                scroller.scrollTo({ top: targets[i], behavior: 'smooth' });
            }
        }
        place(0, newTop - amount - spans[from].top);
        setOver(over);
    };

    // Escape must not close the dialog around the list: it is taken before the dialog sees it
    const keyWhileDragging = event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            finish(false);
        } else if (drag.keyboard) {
            if (['Space', 'Enter', 'Tab'].includes(event.code)) {
                event.preventDefault();
                // the list would pick the item up again
                event.stopPropagation();
                finish(true);
            } else if (event.code.startsWith('Arrow')) {
                event.preventDefault();
                if (event.code === 'ArrowUp') step(-1);
                if (event.code === 'ArrowDown') step(1);
            }
        }
    };

    return {
        isDragging: () => drag !== null,
        cancel,
        /** Cancels and also ends the animation of a drop, for a list which is removed */
        dispose () {
            finish(false);
            settle?.();
        },
        pointerDown (event, list, from, vertical) {
            if (drag || !event.isPrimary || event.button !== 0) return;
            unlisten();
            pressed = { list, from, vertical, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
            listen(document, 'pointermove', pointerMove, { passive: false });
            listen(document, 'pointerup', pointerUp);
            listen(document, 'pointercancel', pointerCancel);
            listen(window, 'blur', cancel);
        },
        keyDown (event, list, from) {
            if (drag || !['Space', 'Enter'].includes(event.code)) return;
            event.preventDefault();
            finish(false);
            start(list, from, true);
            listen(window, 'keydown', keyWhileDragging, true);
            // the wheel moves the list behind the copy, which changes what the copy is over
            let wheeled = false;
            listen(document, 'wheel', () => { wheeled = true; drag.targets = []; }, { capture: true, passive: true });
            listen(document, 'scroll', () => wheeled && follow(), true);
        },
    };
};
