import React from 'react';
import type { AdminSection } from '../../types';

interface AdminDrawerGroupProps {
    label: string;
    items: { id: AdminSection; label: string; icon: React.ReactNode; badge?: number }[];
    active: AdminSection;
    onSelect: (section: AdminSection) => void;
}

export function AdminDrawerGroup({
    label,
    items,
    active,
    onSelect,
}: AdminDrawerGroupProps) {
    return (
        <div className="admin-drawer-group">
            <span className="admin-drawer-group-label">{label}</span>
            {items.map(item => (
                <button
                    type="button"
                    key={item.id}
                    className={`admin-drawer-link ${active === item.id ? 'is-active' : ''}`}
                    onClick={() => onSelect(item.id)}
                    aria-current={active === item.id ? 'page' : undefined}
                >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge ? <b>{item.badge}</b> : null}
                </button>
            ))}
        </div>
    );
}
