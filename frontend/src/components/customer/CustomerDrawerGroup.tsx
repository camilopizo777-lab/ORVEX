import React from 'react';
import type { CustomerSection } from '../../types';

interface CustomerDrawerGroupProps {
    label: string;
    items: { id: CustomerSection; label: string; icon: React.ReactNode }[];
    active: CustomerSection;
    onSelect: (section: CustomerSection) => void;
}

export function CustomerDrawerGroup({
    label,
    items,
    active,
    onSelect,
}: CustomerDrawerGroupProps) {
    return (
        <div className="admin-drawer-group">
            <span className="admin-drawer-group-label">{label}</span>
            {items.map(item => (
                <button
                    type="button"
                    key={item.id}
                    className={`admin-drawer-link ${active === item.id ? 'is-active' : ''}`}
                    onClick={() => onSelect(item.id)}
                >
                    {item.icon}
                    <span>{item.label}</span>
                </button>
            ))}
        </div>
    );
}
