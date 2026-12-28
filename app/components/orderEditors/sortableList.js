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

// The list of the order editors. Items are dragged with the mouse, or picked up with Space or Enter,
// moved with the arrows and dropped with Space or Enter; Escape cancels. The list is one stop of the
// Tab key: the arrows, Home and End move between its items
import React, { memo, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import classNames from 'utils/classNames.js';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import { createDragSort } from 'components/orderEditors/dragSort.js';
import { moveItem } from 'utils/reorder.js';

const itemStyle = { userSelect: 'none', touchAction: 'none' };

const instructions = `
    To pick up a draggable item, press the space bar.
    While dragging, use the arrow keys to move the item.
    Press space again to drop the item in its new position, or press escape to cancel.
  `;

const visuallyHidden = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    margin: -1,
    border: 0,
    padding: 0,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    clipPath: 'inset(100%)',
    whiteSpace: 'nowrap',
};

// The list is rendered again when the focus moves, so the costly part of an item is only rendered when it
// changes: a study has lists of thousands of variables. They stay list items: buttons would get the
// pointer cursor
const Item = memo(function Item({ id, onFocus, name, className, isTabStop, describedBy }) {
    return (
        <ListItem
            className={classNames('sortableItem', className)}
            style={itemStyle}
            onFocus={() => onFocus(id)}
            role='listitem'
            tabIndex={isTabStop ? 0 : -1}
            aria-disabled={false}
            aria-roledescription='sortable'
            aria-describedby={describedBy}
        >
            <ListItemText>{name}</ListItemText>
        </ListItem>
    );
});

// What screen readers say. On its own, so that the list is not rendered again for it
const Announcer = ({ ref }) => {
    const [text, setText] = useState('');
    useImperativeHandle(ref, () => ({ announce: setText }), []);
    return (
        <div style={visuallyHidden} role='status' aria-live='assertive' aria-atomic>
            {text}
        </div>
    );
};

// The copy of the dragged item: above the dialog, and not cut off by the scrolled list
const Copy = ({ ref, className }) => {
    const [copy, setCopy] = useState(null);
    const node = useRef(null);
    useImperativeHandle(ref, () => ({
        show (name, box, keyboard) {
            flushSync(() => setCopy({ name, box, keyboard }));
            return node.current;
        },
        hide: () => setCopy(null),
    }), []);
    if (copy === null) return null;
    const { top, left, width, height } = copy.box;
    return createPortal(
        <div
            ref={node}
            // the wheel reaches the list behind the copy
            style={{
                position: 'fixed',
                top,
                left,
                width,
                height,
                zIndex: 3000,
                touchAction: 'none',
                pointerEvents: 'none',
                transition: copy.keyboard ? 'transform 250ms ease' : undefined,
            }}
        >
            <ListItem component='div' className={className} style={itemStyle}>
                <ListItemText>{copy.name}</ListItemText>
            </ListItem>
        </div>,
        document.body
    );
};

const SortableList = ({ items, onChange, vertical, className, itemClass }) => {
    const [focusedId, setFocusedId] = useState(null);
    const tabStopId = items.some(item => item.oid === focusedId) ? focusedId : items[0]?.oid;
    const describedBy = useId();
    const announcer = useRef(null);
    const copy = useRef(null);
    const latest = useRef({ items, onChange });
    const [dragSort] = useState(() => createDragSort({
        name: index => latest.current.items[index].name,
        move: (from, to) => {
            const { items, onChange } = latest.current;
            onChange(moveItem(items, items[from].oid, items[to].oid));
        },
        announce: text => announcer.current?.announce(text),
        showCopy: (index, box, keyboard) => copy.current.show(latest.current.items[index].name, box, keyboard),
        hideCopy: () => copy.current?.hide(),
    }));

    useEffect(() => {
        const previous = latest.current.items;
        latest.current = { items, onChange };
        // a drag does not survive other items
        if (dragSort.isDragging() &&
            (previous.length !== items.length || previous.some((item, i) => item.oid !== items[i].oid))) {
            dragSort.cancel();
        }
    }, [items, onChange, dragSort]);

    useEffect(() => () => dragSort.dispose(), [dragSort]);

    // the item of an event and its position
    const itemOf = event => {
        const list = event.currentTarget;
        const element = event.target.closest('.sortableItem');
        return element?.parentElement === list ? [list, Array.prototype.indexOf.call(list.children, element), element] : null;
    };

    const handlePointerDown = event => {
        const found = itemOf(event);
        if (found) dragSort.pointerDown(event.nativeEvent, found[0], found[1], vertical);
    };

    const handleKeyDown = event => {
        // while dragging, the arrows move the item
        if (dragSort.isDragging()) return;
        const found = itemOf(event);
        if (found && event.target === found[2]) dragSort.keyDown(event.nativeEvent, found[0], found[1]);
        const next = {
            ArrowUp: event.target.previousElementSibling,
            ArrowDown: event.target.nextElementSibling,
            Home: event.currentTarget.firstElementChild,
            End: event.currentTarget.lastElementChild,
        }[event.key];
        if (next) {
            event.preventDefault();
            next.focus();
        }
    };

    return (
        <React.Fragment>
            <List className={className} onPointerDown={handlePointerDown} onKeyDown={handleKeyDown}>
                {items.map(item => (
                    <Item
                        key={item.oid}
                        id={item.oid}
                        isTabStop={item.oid === tabStopId}
                        onFocus={setFocusedId}
                        name={item.name}
                        className={itemClass}
                        describedBy={describedBy}
                    />
                ))}
            </List>
            <div id={describedBy} style={{ display: 'none' }}>{instructions}</div>
            <Announcer ref={announcer}/>
            <Copy ref={copy} className={itemClass}/>
        </React.Fragment>
    );
};

export default SortableList;
