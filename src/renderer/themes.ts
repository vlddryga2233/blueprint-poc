import type { NodeType, GroupType, Tier } from '../schema/index.js';

// ─── Theme shape ─────────────────────────────────────────────────────────────

export interface NodeStyle {
  fill: string;
  stroke: string;
  icon: string;
  textColor?: string;
}

export interface GroupStyle {
  fill: string;
  stroke: string;
  textColor?: string;
}

export interface CloudPanelStyle {
  fill: string;
  stroke: string;
  label: string;
}

export interface ZoneStyle {
  fill: string;
  label: string;
  stripe: string;
}

export interface Theme {
  name: string;
  /** Canvas background */
  background: string;
  /** Default edge stroke color */
  edgeColor: string;
  /** Default edge label color */
  edgeLabelColor: string;
  /** Default node label color */
  nodeLabelColor: string;
  /** Font for node/edge labels */
  labelFont: string;
  /** Font for group / zone header labels */
  headerFont: string;
  nodes: Record<NodeType, NodeStyle>;
  groups: Record<GroupType, GroupStyle>;
  cloudPanels: Record<string, CloudPanelStyle>;
  zones: Record<Tier, ZoneStyle>;
}

// ─── Light (default) ─────────────────────────────────────────────────────────

export const lightTheme: Theme = {
  name: 'light',
  background: '#FFFFFF',
  edgeColor: '#6B7280',
  edgeLabelColor: '#6B7280',
  nodeLabelColor: '#1F2937',
  labelFont: 'sans-serif',
  headerFont: 'monospace',
  nodes: {
    service:      { fill: '#DBEAFE', stroke: '#3B82F6', icon: '⬡' },
    database:     { fill: '#D1FAE5', stroke: '#10B981', icon: '🗄' },
    queue:        { fill: '#FEF3C7', stroke: '#F59E0B', icon: '⇶' },
    gateway:      { fill: '#EDE9FE', stroke: '#8B5CF6', icon: '⬡' },
    loadbalancer: { fill: '#FCE7F3', stroke: '#EC4899', icon: '⚖' },
    storage:      { fill: '#E0F2FE', stroke: '#0EA5E9', icon: '🗂' },
    function:     { fill: '#FFF7ED', stroke: '#F97316', icon: 'λ' },
    generic:      { fill: '#F3F4F6', stroke: '#6B7280', icon: '□' },
  },
  groups: {
    gcp:             { fill: '#E8F4FD', stroke: '#4285F4' },
    gcp_project:     { fill: '#F1F8FF', stroke: '#1A73E8' },
    aws:             { fill: '#FFF3E0', stroke: '#FF9900' },
    aws_account:     { fill: '#FFF8F0', stroke: '#EC7211' },
    external_system: { fill: '#FFF9C4', stroke: '#F9A825' },
    vpc:             { fill: '#FEF9C3', stroke: '#CA8A04' },
    subnet:          { fill: '#F0FDF4', stroke: '#16A34A' },
    namespace:       { fill: '#EFF6FF', stroke: '#2563EB' },
    region:          { fill: '#FDF4FF', stroke: '#9333EA' },
    zone:            { fill: '#FFF7ED', stroke: '#EA580C' },
    generic:         { fill: '#F9FAFB', stroke: '#9CA3AF' },
  },
  cloudPanels: {
    gcp: { fill: '#EAF3FE', stroke: '#4285F4', label: '#1A56D4' },
    aws: { fill: '#FFF3E0', stroke: '#FF9900', label: '#B45309' },
  },
  zones: {
    external: { fill: '#FFFBEB', label: '#92400E', stripe: '#FDE68A' },
    cloud:    { fill: '#EFF6FF', label: '#1E40AF', stripe: '#BFDBFE' },
    internal: { fill: '#F0FDF4', label: '#14532D', stripe: '#BBF7D0' },
  },
};

// ─── Dark ────────────────────────────────────────────────────────────────────

export const darkTheme: Theme = {
  name: 'dark',
  background: '#0F172A',
  edgeColor: '#94A3B8',
  edgeLabelColor: '#94A3B8',
  nodeLabelColor: '#E2E8F0',
  labelFont: 'sans-serif',
  headerFont: 'monospace',
  nodes: {
    service:      { fill: '#1E3A5F', stroke: '#60A5FA', icon: '⬡', textColor: '#BAE6FD' },
    database:     { fill: '#14402E', stroke: '#34D399', icon: '🗄', textColor: '#A7F3D0' },
    queue:        { fill: '#3D2E00', stroke: '#FBBF24', icon: '⇶', textColor: '#FDE68A' },
    gateway:      { fill: '#2E1B5F', stroke: '#A78BFA', icon: '⬡', textColor: '#DDD6FE' },
    loadbalancer: { fill: '#3D1030', stroke: '#F472B6', icon: '⚖', textColor: '#FBCFE8' },
    storage:      { fill: '#0C2D44', stroke: '#38BDF8', icon: '🗂', textColor: '#BAE6FD' },
    function:     { fill: '#3D1F00', stroke: '#FB923C', icon: 'λ', textColor: '#FFEDD5' },
    generic:      { fill: '#1E293B', stroke: '#64748B', icon: '□', textColor: '#CBD5E1' },
  },
  groups: {
    gcp:             { fill: '#0F2340', stroke: '#4285F4', textColor: '#93C5FD' },
    gcp_project:     { fill: '#0A1A33', stroke: '#1A73E8', textColor: '#93C5FD' },
    aws:             { fill: '#2A1A00', stroke: '#FF9900', textColor: '#FCD34D' },
    aws_account:     { fill: '#1F1200', stroke: '#EC7211', textColor: '#FCD34D' },
    external_system: { fill: '#1F1A00', stroke: '#EAB308', textColor: '#FDE68A' },
    vpc:             { fill: '#1C1A00', stroke: '#CA8A04', textColor: '#FDE68A' },
    subnet:          { fill: '#0A1F12', stroke: '#16A34A', textColor: '#86EFAC' },
    namespace:       { fill: '#0A1333', stroke: '#2563EB', textColor: '#93C5FD' },
    region:          { fill: '#1A0A33', stroke: '#9333EA', textColor: '#D8B4FE' },
    zone:            { fill: '#1F0F00', stroke: '#EA580C', textColor: '#FDBA74' },
    generic:         { fill: '#1E293B', stroke: '#475569', textColor: '#94A3B8' },
  },
  cloudPanels: {
    gcp: { fill: '#0D1B33', stroke: '#4285F4', label: '#93C5FD' },
    aws: { fill: '#1A0F00', stroke: '#FF9900', label: '#FCD34D' },
  },
  zones: {
    external: { fill: '#1A1400', label: '#FCD34D', stripe: '#92400E' },
    cloud:    { fill: '#0A1020', label: '#93C5FD', stripe: '#1E3A5F' },
    internal: { fill: '#0A1A10', label: '#86EFAC', stripe: '#14532D' },
  },
};

// ─── Blueprint ───────────────────────────────────────────────────────────────

export const blueprintTheme: Theme = {
  name: 'blueprint',
  background: '#0A1628',
  edgeColor: '#67E8F9',
  edgeLabelColor: '#A5F3FC',
  nodeLabelColor: '#E0F7FA',
  labelFont: 'Courier New, monospace',
  headerFont: 'Courier New, monospace',
  nodes: {
    service:      { fill: '#0C2340', stroke: '#22D3EE', icon: '□', textColor: '#A5F3FC' },
    database:     { fill: '#0C2340', stroke: '#22D3EE', icon: '▣', textColor: '#A5F3FC' },
    queue:        { fill: '#0C2340', stroke: '#22D3EE', icon: '▤', textColor: '#A5F3FC' },
    gateway:      { fill: '#0C2340', stroke: '#F0ABFC', icon: '◈', textColor: '#F5D0FE' },
    loadbalancer: { fill: '#0C2340', stroke: '#67E8F9', icon: '⚖', textColor: '#A5F3FC' },
    storage:      { fill: '#0C2340', stroke: '#22D3EE', icon: '▦', textColor: '#A5F3FC' },
    function:     { fill: '#0C2340', stroke: '#86EFAC', icon: 'λ', textColor: '#BBF7D0' },
    generic:      { fill: '#0C2340', stroke: '#67E8F9', icon: '□', textColor: '#A5F3FC' },
  },
  groups: {
    gcp:             { fill: 'transparent', stroke: '#4285F4', textColor: '#93C5FD' },
    gcp_project:     { fill: 'transparent', stroke: '#22D3EE', textColor: '#A5F3FC' },
    aws:             { fill: 'transparent', stroke: '#FF9900', textColor: '#FCD34D' },
    aws_account:     { fill: 'transparent', stroke: '#FB923C', textColor: '#FFEDD5' },
    external_system: { fill: 'transparent', stroke: '#67E8F9', textColor: '#A5F3FC' },
    vpc:             { fill: 'transparent', stroke: '#86EFAC', textColor: '#BBF7D0' },
    subnet:          { fill: 'transparent', stroke: '#22D3EE', textColor: '#A5F3FC' },
    namespace:       { fill: 'transparent', stroke: '#67E8F9', textColor: '#A5F3FC' },
    region:          { fill: 'transparent', stroke: '#F0ABFC', textColor: '#F5D0FE' },
    zone:            { fill: 'transparent', stroke: '#FB923C', textColor: '#FFEDD5' },
    generic:         { fill: 'transparent', stroke: '#67E8F9', textColor: '#A5F3FC' },
  },
  cloudPanels: {
    gcp: { fill: '#071020', stroke: '#4285F4', label: '#93C5FD' },
    aws: { fill: '#071020', stroke: '#FF9900', label: '#FCD34D' },
  },
  zones: {
    external: { fill: '#07101A', label: '#67E8F9', stripe: '#164E63' },
    cloud:    { fill: '#050E1A', label: '#93C5FD', stripe: '#1E3A5F' },
    internal: { fill: '#071014', label: '#86EFAC', stripe: '#14532D' },
  },
};

// ─── Registry ────────────────────────────────────────────────────────────────

export const BUILT_IN_THEMES: Record<string, Theme> = {
  light:     lightTheme,
  dark:      darkTheme,
  blueprint: blueprintTheme,
};

export type ThemeName = 'light' | 'dark' | 'blueprint';

/** Resolve a theme name or a custom theme object to a Theme. */
export function resolveTheme(theme?: ThemeName | Theme): Theme {
  if (!theme) return lightTheme;
  if (typeof theme === 'string') return BUILT_IN_THEMES[theme] ?? lightTheme;
  return theme;
}
