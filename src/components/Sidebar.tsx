import React from 'react';
import type { User } from 'firebase/auth';
import {
  FilePlus2,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Settings,
  UserCircle,
  X,
} from 'lucide-react';

export type NavSection =
  | 'overview'
  | 'new-analysis'
  | 'my-projects'
  | 'saved-briefs'
  | 'settings'
  | 'profile';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  pendingInviteCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelectNav,
  user,
  onSignIn,
  onSignOut,
  pendingInviteCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: { id: NavSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      badge: pendingInviteCount > 0 ? pendingInviteCount : undefined,
    },
    {
      id: 'new-analysis',
      label: 'New Analysis',
      icon: <FilePlus2 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'my-projects',
      label: 'My Projects',
      icon: <FolderKanban className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'saved-briefs',
      label: 'Saved Briefs',
      icon: <FileText className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: <UserCircle className="w-4 h-4 shrink-0" />,
    },
  ];

  const initials = (user?.displayName || user?.email || 'G')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <aside className="w-60 h-full bg-[#F7F4EE] border-r border-[#E6E0D6] flex flex-col justify-between select-none">
      <div>
        <div className="h-14 px-4 border-b border-[#E6E0D6] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onSelectNav('overview');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#A45A3D] rounded"
          >
            <Menu className="w-4 h-4 text-[#78716C]" aria-hidden="true" />
            <span style={{ fontFamily: 'var(--font-display)' }}>BriefReady</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-[#78716C] hover:text-[#1C1917] rounded-md"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-2.5 space-y-0.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectNav(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#EAE3D8] text-[#1C1917]'
                    : 'text-[#57534E] hover:bg-[#EFEAE1] hover:text-[#1C1917]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={isActive ? 'text-[#A45A3D]' : 'text-[#78716C]'}>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#A45A3D]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3.5 border-t border-[#E6E0D6]">
        {user ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#E6E0D6] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#EAE3D8] border border-[#DFD7CA] flex items-center justify-center text-xs font-semibold text-[#44403C] shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C1917] truncate">
                  {user.displayName || 'Team Member'}
                </p>
                <p className="text-[11px] text-[#78716C] truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFEAE1] rounded-md transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[11px] text-[#78716C] leading-relaxed">
              Sign in to save briefs, track revisions, and collaborate with your team.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In with Google
            </button>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C1917]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
