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
import React, { memo, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import classNames from 'utils/classNames.js';
import {
    closestCenter,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import { moveItem } from 'utils/reorder.js';

// A click does not start a drag
const pointerOptions = { activationConstraint: { distance: 4 } };
const keyboardOptions = { coordinateGetter: sortableKeyboardCoordinates };
const verticalOnly = [({ transform }) => ({ ...transform, x: 0 })];
const itemStyle = { userSelect: 'none', touchAction: 'none' };

// Every item is rendered again on each movement while dragging, so the costly part of an item is
// only rendered when it changes: a study has lists of thousands of variables
const Item = memo(function Item(props) {
    const { setNodeRef, attributes, listeners, id, onFocus, name, className, transform, transition, hidden } = props;
    // the copy which is dragged takes the place of a hidden item
    const style = { ...itemStyle, transform, transition, opacity: hidden ? 0 : undefined };

    return (
        <ListItem
            ref={setNodeRef}
            className={classNames('sortableItem', className)}
            style={style}
            onFocus={() => onFocus(id)}
            {...attributes}
            {...listeners}
        >
            <ListItemText>{name}</ListItemText>
        </ListItem>
    );
});

Item.propTypes = {
    setNodeRef: PropTypes.func.isRequired,
    attributes: PropTypes.object.isRequired,
    listeners: PropTypes.object,
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    onFocus: PropTypes.func.isRequired,
    name: PropTypes.node,
    className: PropTypes.string,
    transform: PropTypes.string,
    transition: PropTypes.string,
    hidden: PropTypes.bool.isRequired,
};

// they stay list items: buttons would get the pointer cursor
const tabStop = { role: 'listitem', tabIndex: 0 };
const skipped = { role: 'listitem', tabIndex: -1 };

const SortableItem = ({ id, isTabStop, onFocus, name, className }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id,
        attributes: isTabStop ? tabStop : skipped,
    });

    return (
        <Item
            setNodeRef={setNodeRef}
            attributes={attributes}
            listeners={listeners}
            id={id}
            onFocus={onFocus}
            name={name}
            className={className}
            transform={transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined}
            transition={transition}
            hidden={isDragging}
        />
    );
};

SortableItem.propTypes = {
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    isTabStop: PropTypes.bool.isRequired,
    onFocus: PropTypes.func.isRequired,
    name: PropTypes.node,
    className: PropTypes.string,
};

// The dialog around the list stops the propagation of Escape, so that it would not reach the drag:
// hand it to the document, where the drag listens, and keep it from the dialog
const cancelDrag = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));

const cancelOnEscape = event => {
    if (event.key === 'Escape' && event.target !== document) {
        event.preventDefault();
        event.stopPropagation();
        cancelDrag();
    }
};

// Items outside of the dragged range do not move. The usual strategy would still measure each of them,
// which makes long lists slow
const sortingStrategy = args => {
    const { index, activeIndex, overIndex } = args;
    const outside = index < Math.min(activeIndex, overIndex) || index > Math.max(activeIndex, overIndex);
    return outside ? null : verticalListSortingStrategy(args);
};

// What screen readers say; the default texts have the OIDs
const announcements = items => {
    const name = ({ id }) => items.find(item => item.oid === id)?.name;
    const position = ({ id }) => `${items.findIndex(item => item.oid === id) + 1} of ${items.length}`;
    return {
        onDragStart: ({ active }) => `Picked up ${name(active)}.`,
        onDragOver: ({ active, over }) => (over ? `${name(active)} is at ${position(over)}.` : undefined),
        onDragEnd: ({ active, over }) => (over ? `${name(active)} was dropped at ${position(over)}.` : undefined),
        onDragCancel: ({ active }) => `Moving ${name(active)} was cancelled.`,
    };
};

const SortableList = ({ items, onChange, vertical, className, itemClass }) => {
    const [activeId, setActiveId] = useState(null);
    const sensors = useSensors(useSensor(PointerSensor, pointerOptions), useSensor(KeyboardSensor, keyboardOptions));
    const ids = useMemo(() => items.map(item => item.oid), [items]);
    const active = items.find(item => item.oid === activeId);
    const dragging = activeId !== null;
    const [focusedId, setFocusedId] = useState(null);
    const tabStopId = ids.includes(focusedId) ? focusedId : ids[0];

    const moveFocus = event => {
        // while dragging, the arrows move the item
        if (dragging) return;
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

    useEffect(() => {
        if (!dragging) return undefined;
        window.addEventListener('keydown', cancelOnEscape, true);
        return () => {
            window.removeEventListener('keydown', cancelOnEscape, true);
            // for a dialog which is closed during a drag; nothing listens after a drop
            cancelDrag();
        };
    }, [dragging]);

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);
        const newItems = over ? moveItem(items, active.id, over.id) : items;
        if (newItems !== items) {
            onChange(newItems);
        }
    };

    return (
        <DndContext
            sensors={sensors}
            accessibility={{ announcements: announcements(items) }}
            collisionDetection={closestCenter}
            modifiers={vertical ? verticalOnly : undefined}
            onDragStart={({ active }) => setActiveId(active.id)}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setActiveId(null)}
        >
            <SortableContext items={ids} strategy={sortingStrategy}>
                <List className={className} onKeyDown={moveFocus}>
                    {items.map(item => (
                        <SortableItem
                            key={item.oid}
                            id={item.oid}
                            isTabStop={item.oid === tabStopId}
                            onFocus={setFocusedId}
                            name={item.name}
                            className={itemClass}
                        />
                    ))}
                </List>
            </SortableContext>
            {createPortal(
                // above the dialog, and not cut off by the scrolled list
                <DragOverlay zIndex={3000}>
                    {active !== undefined && (
                        <ListItem component='div' className={itemClass} style={itemStyle}>
                            <ListItemText>{active.name}</ListItemText>
                        </ListItem>
                    )}
                </DragOverlay>,
                document.body
            )}
        </DndContext>
    );
};

SortableList.propTypes = {
    items: PropTypes.array.isRequired,
    onChange: PropTypes.func.isRequired,
    vertical: PropTypes.bool,
    className: PropTypes.string,
    itemClass: PropTypes.string,
};

export default SortableList;
