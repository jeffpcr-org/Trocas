import { Tabs } from 'expo-router';
import { Icon } from '@/components/ui';
import { useUnreadCount } from '@/features/notifications';
import { useMe } from '@/features/session';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { strings } from '@/i18n';
import { sidebarWidth, useTheme } from '@/theme';

/**
 * The destinations: the board, the resident's exchanges, their alerts, the condominium's notices and
 * the profile —
 * plus the manager's panel, which only a manager is offered.
 *
 * `href: null` removes a tab from the bar *and* from the router, so a resident has no route to the
 * panel to deep-link into. That is a courtesy and not a control: the API answers `403` to a resident
 * on every manager route regardless of what the app shows.
 *
 * The icons are the line icons of the approved prototype, drawn as SVG. The label is always shown
 * beside the icon, so the icon never has to carry the meaning alone.
 *
 * On a desktop-sized window the bar moves from the bottom to a rail on the left: a thumb reaches the
 * bottom of a phone, a mouse reaches a sidebar, and it leaves the full height for the content. The
 * destinations are the same; only where they sit changes.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const me = useMe();
  const { atLeast } = useBreakpoint();
  const isManager = me.data?.role === 'manager';
  // F09: the unread count rides on the Alertas tab, on the phone's bar and on the desktop rail alike.
  const unread = useUnreadCount().data ?? 0;
  const sidebar = atLeast('expanded');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: sidebar ? 'left' : 'bottom',
        tabBarVariant: sidebar ? 'material' : 'uikit',
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          ...(sidebar
            ? // The navigator gives the rail a `minWidth` of its own (a share of the window, 360 on a
              // laptop), and a `minWidth` beats `width`, so both ends are pinned.
              {
                borderRightColor: theme.colors.border,
                width: sidebarWidth,
                minWidth: sidebarWidth,
                maxWidth: sidebarWidth,
              }
            : { borderTopColor: theme.colors.border }),
        },
        tabBarLabelStyle: { fontSize: sidebar ? 14 : 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="board"
        options={{
          title: strings.tabs.board,
          tabBarIcon: ({ color }) => <Icon name="grid" color={color} />,
        }}
      />
      <Tabs.Screen
        name="exchanges"
        options={{
          title: strings.tabs.exchanges,
          tabBarIcon: ({ color }) => <Icon name="swap" color={color} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: strings.tabs.notifications,
          tabBarBadge: unread > 0 ? (unread > 9 ? '9+' : unread) : undefined,
          tabBarIcon: ({ color }) => <Icon name="bell" color={color} />,
        }}
      />
      <Tabs.Screen
        name="notices"
        options={{
          title: strings.tabs.notices,
          tabBarIcon: ({ color }) => <Icon name="mega" color={color} />,
        }}
      />
      <Tabs.Screen
        name="panel"
        options={{
          title: strings.tabs.panel,
          href: isManager ? undefined : null,
          tabBarIcon: ({ color }) => <Icon name="panel" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: strings.tabs.profile,
          tabBarIcon: ({ color }) => <Icon name="user" color={color} />,
        }}
      />
    </Tabs>
  );
}
