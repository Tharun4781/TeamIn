import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  FileCheck2,
  Megaphone,
  ClipboardList,
  Award,
  HelpCircle,
  Users,
} from 'lucide-react';
import type { AppNotification } from '../types';

interface NotificationBellProps {
  currentUserId: string;
  notifications: AppNotification[];
  onMarkRead: (notificationId?: string) => Promise<void>;
  onSelectNotification?: (notif: AppNotification) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  currentUserId,
  notifications,
  onMarkRead,
  onSelectNotification,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.readBy.includes(currentUserId)).length;

  const renderIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'submission':
        return <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />;
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />;
      case 'grade_returned':
        return <Award className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />;
      case 'team_consent':
        return <Users className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />;
      case 'question':
        return <HelpCircle className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />;
      default:
        return <ClipboardList className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />;
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void onMarkRead(undefined)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-900 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No notifications yet.
              </div>
            ) : (
              notifications.slice(0, 30).map((n) => {
                const isUnread = !n.readBy.includes(currentUserId);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (isUnread) void onMarkRead(n.id);
                      onSelectNotification?.(n);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-4 py-3 flex items-start gap-2.5 transition-colors hover:bg-slate-50 ${
                      isUnread ? 'bg-blue-50/40' : 'bg-white'
                    }`}
                  >
                    {renderIcon(n.type)}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {n.title}
                        </span>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-blue-700 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
