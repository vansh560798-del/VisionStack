import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Layers,
  LayoutGrid,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  DiningTable,
  LinkClickEvent,
  NfcCard,
  PageViewEvent,
  Restaurant,
  TableServiceStatus,
} from '../../types';
import {
  createBulkDiningTables,
  createDiningTable,
  deleteDiningTable,
  updateDiningTable,
} from '../../lib/firestoreService';
import {
  downloadDataUrl,
  generateQrDataUrl,
  getPublicRestaurantUrl,
  getTodayDateKey,
  isValidCardCode,
  slugify,
} from '../../lib/validation';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

interface TableManagementTabProps {
  restaurant: Restaurant;
  tables: DiningTable[];
  nfcCards: NfcCard[];
  pageViews: PageViewEvent[];
  linkClicks: LinkClickEvent[];
  onTablesChange: (next: DiningTable[]) => void;
  onRefreshLive: () => Promise<void>;
}

const STATUS_META: Record<
  TableServiceStatus,
  { label: string; badgeClass: string; borderAccent: string }
> = {
  available: {
    label: 'Available',
    badgeClass: 'bg-emerald-50 text-[#0F6E52] border-emerald-200',
    borderAccent: 'border-neutral-200',
  },
  occupied: {
    label: 'Seated',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    borderAccent: 'border-blue-200/80',
  },
  needs_service: {
    label: 'Needs Service',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    borderAccent: 'border-amber-300',
  },
  reserved: {
    label: 'Reserved',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    borderAccent: 'border-purple-200/80',
  },
  cleaning: {
    label: 'Clearing',
    badgeClass: 'bg-neutral-100 text-neutral-700 border-neutral-300',
    borderAccent: 'border-neutral-200',
  },
};

function formatRelativeScan(date?: Date): string {
  if (!date) return 'No scans yet';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString();
}

export function TableManagementTab({
  restaurant,
  tables,
  nfcCards,
  pageViews,
  linkClicks,
  onTablesChange,
  onRefreshLive,
}: TableManagementTabProps) {
  const toast = useToast();
  const todayKey = getTodayDateKey();

  const [filterMode, setFilterMode] = useState<'active' | 'all' | TableServiceStatus>('active');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Live service polling
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());

  // QR preview modal
  const [qrModalTable, setQrModalTable] = useState<DiningTable | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [useBrandColor, setUseBrandColor] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add/Edit single table modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<{
    id?: string;
    tableNumber: string;
    label: string;
    code: string;
    zone: string;
    seats: number;
    status: TableServiceStatus;
    isActive: boolean;
    notes: string;
  }>({
    tableNumber: '',
    label: '',
    code: '',
    zone: 'Main Dining Room',
    seats: 4,
    status: 'available',
    isActive: true,
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Batch generator modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchForm, setBatchForm] = useState({
    prefix: 'Table',
    startNumber: 1,
    count: 6,
    zone: 'Main Dining Room',
    seats: 4,
  });
  const [batchSaving, setBatchSaving] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<DiningTable | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Live 15s polling when autoRefresh is enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void onRefreshLive().then(() => setLastSyncedAt(new Date()));
    }, 15000);
    return () => window.clearInterval(id);
  }, [autoRefresh, onRefreshLive]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshLive();
      setLastSyncedAt(new Date());
      toast.success('Live table status updated.');
    } catch {
      toast.error('Could not refresh live service status.');
    } finally {
      setRefreshing(false);
    }
  };

  // Generate QR preview whenever qrModalTable or color toggle changes
  useEffect(() => {
    if (!qrModalTable) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    const url = getPublicRestaurantUrl(restaurant.slug, {
      source: 'qr',
      cardCode: qrModalTable.code,
    });
    generateQrDataUrl(url, {
      width: 640,
      dark: useBrandColor ? restaurant.theme.primaryColor : '#111315',
      light: '#FFFFFF',
    })
      .then((res) => {
        if (active) setQrDataUrl(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [qrModalTable, restaurant.slug, restaurant.theme.primaryColor, useBrandColor]);

  // Telemetry per table code from pageViews & linkClicks
  const telemetryByCode = useMemo(() => {
    const map: Record<
      string,
      {
        totalScans: number;
        todayScans: number;
        lastScanAt?: Date;
        lastActionTitle?: string;
        isGuestRecent: boolean;
      }
    > = {};

    const nowMs = Date.now();
    const THIRTY_MIN = 30 * 60 * 1000;

    pageViews.forEach((pv) => {
      if (!pv.cardCode) return;
      const entry = map[pv.cardCode] ?? {
        totalScans: 0,
        todayScans: 0,
        isGuestRecent: false,
      };
      entry.totalScans += 1;
      if (pv.dateKey === todayKey) entry.todayScans += 1;
      if (pv.createdAt && (!entry.lastScanAt || pv.createdAt > entry.lastScanAt)) {
        entry.lastScanAt = pv.createdAt;
      }
      if (pv.createdAt && nowMs - pv.createdAt.getTime() <= THIRTY_MIN) {
        entry.isGuestRecent = true;
      }
      map[pv.cardCode] = entry;
    });

    linkClicks.forEach((lc) => {
      if (!lc.cardCode) return;
      const entry = map[lc.cardCode] ?? {
        totalScans: 0,
        todayScans: 0,
        isGuestRecent: false,
      };
      if (!entry.lastActionTitle) {
        entry.lastActionTitle = lc.linkTitle;
      }
      map[lc.cardCode] = entry;
    });

    return map;
  }, [pageViews, linkClicks, todayKey]);

  const zones = useMemo(() => {
    const set = new Set<string>();
    tables.forEach((t) => {
      if (t.zone) set.add(t.zone);
    });
    return [...set].sort();
  }, [tables]);

  const serviceSummary = useMemo(() => {
    const activeTables = tables.filter((t) => t.isActive);
    const totalSeats = activeTables.reduce((sum, t) => sum + (t.seats || 0), 0);
    const occupied = activeTables.filter((t) => t.status === 'occupied').length;
    const needsService = activeTables.filter((t) => t.status === 'needs_service').length;
    const available = activeTables.filter((t) => t.status === 'available').length;
    const liveGuestTables = activeTables.filter(
      (t) => telemetryByCode[t.code]?.isGuestRecent
    ).length;
    const todayScans = tables.reduce(
      (sum, t) => sum + (telemetryByCode[t.code]?.todayScans || 0),
      0
    );
    return {
      activeCount: activeTables.length,
      totalCount: tables.length,
      totalSeats,
      occupied,
      needsService,
      available,
      liveGuestTables,
      todayScans,
    };
  }, [tables, telemetryByCode]);

  const filteredTables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tables.filter((t) => {
      if (filterMode === 'active' && !t.isActive) return false;
      if (
        filterMode !== 'active' &&
        filterMode !== 'all' &&
        (t.status !== filterMode || !t.isActive)
      ) {
        return false;
      }
      if (zoneFilter !== 'all' && (t.zone || '') !== zoneFilter) return false;
      if (q) {
        const hay = `${t.label} ${t.tableNumber} ${t.code} ${t.zone || ''} ${
          t.notes || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tables, filterMode, zoneFilter, search]);

  const openNewTable = () => {
    const nextNum = String(tables.length + 1).padStart(2, '0');
    setForm({
      tableNumber: nextNum,
      label: `Table ${nextNum}`,
      code: `table-${nextNum}`,
      zone: zones[0] || 'Main Dining Room',
      seats: 4,
      status: 'available',
      isActive: true,
      notes: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditTable = (t: DiningTable) => {
    setForm({
      id: t.id,
      tableNumber: t.tableNumber,
      label: t.label,
      code: t.code,
      zone: t.zone || '',
      seats: t.seats,
      status: t.status,
      isActive: t.isActive,
      notes: t.notes || '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const tableNumber = form.tableNumber.trim();
    const label = form.label.trim();
    const code = slugify(form.code || `table-${tableNumber}`);
    if (!tableNumber || !label) {
      setFormError('Table number and display label are required.');
      return;
    }
    if (!isValidCardCode(code)) {
      setFormError('Tracking code must be 2–40 characters (letters, numbers, hyphens).');
      return;
    }
    const duplicate = tables.find((t) => t.code === code && t.id !== form.id);
    if (duplicate) {
      setFormError(`Tracking code "${code}" is already used by "${duplicate.label}".`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tableNumber,
        label,
        code,
        zone: form.zone.trim(),
        seats: Math.max(1, Math.min(50, Number(form.seats) || 4)),
        status: form.status,
        isActive: form.isActive,
        notes: form.notes.trim(),
      };
      if (form.id) {
        await updateDiningTable(restaurant.id, form.id, payload);
        onTablesChange(
          tables
            .map((t) => (t.id === form.id ? { ...t, ...payload, updatedAt: new Date() } : t))
            .sort((a, b) => a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true }))
        );
        toast.success(`${label} updated.`);
      } else {
        const created = await createDiningTable(restaurant.id, payload);
        onTablesChange(
          [...tables, created].sort((a, b) =>
            a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true })
          )
        );
        toast.success(`${label} added.`);
      }
      setModalOpen(false);
    } catch {
      setFormError('Failed to save table.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (table: DiningTable, nextStatus: TableServiceStatus) => {
    const prev = table.status;
    onTablesChange(tables.map((t) => (t.id === table.id ? { ...t, status: nextStatus } : t)));
    try {
      await updateDiningTable(restaurant.id, table.id, { status: nextStatus });
      toast.success(`${table.label} marked as ${STATUS_META[nextStatus].label}.`);
    } catch {
      onTablesChange(tables.map((t) => (t.id === table.id ? { ...t, status: prev } : t)));
      toast.error('Could not update table service status.');
    }
  };

  const handleToggleActive = async (table: DiningTable) => {
    const next = !table.isActive;
    onTablesChange(tables.map((t) => (t.id === table.id ? { ...t, isActive: next } : t)));
    try {
      await updateDiningTable(restaurant.id, table.id, { isActive: next });
      toast.success(next ? `${table.label} activated.` : `${table.label} paused.`);
    } catch {
      onTablesChange(tables.map((t) => (t.id === table.id ? { ...t, isActive: !next } : t)));
      toast.error('Could not update table status.');
    }
  };

  const handleBatchCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchError(null);
    const prefix = batchForm.prefix.trim() || 'Table';
    const start = Math.max(1, Math.min(999, Number(batchForm.startNumber) || 1));
    const count = Math.max(1, Math.min(25, Number(batchForm.count) || 1));
    const seats = Math.max(1, Math.min(50, Number(batchForm.seats) || 4));
    const existingCodes = new Set(tables.map((t) => t.code));

    const toCreate: Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>[] = [];
    for (let i = 0; i < count; i += 1) {
      const n = start + i;
      const padded = String(n).padStart(2, '0');
      const code = slugify(`${prefix}-${padded}`);
      if (!existingCodes.has(code) && isValidCardCode(code)) {
        existingCodes.add(code);
        toCreate.push({
          tableNumber: padded,
          label: `${prefix} ${padded}`,
          code,
          zone: batchForm.zone.trim() || 'Main Dining Room',
          seats,
          status: 'available',
          isActive: true,
          notes: '',
        });
      }
    }

    if (toCreate.length === 0) {
      setBatchError('All generated table codes already exist. Pick a different starting number.');
      return;
    }

    setBatchSaving(true);
    try {
      const created = await createBulkDiningTables(restaurant.id, toCreate);
      onTablesChange(
        [...tables, ...created].sort((a, b) =>
          a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true })
        )
      );
      setBatchOpen(false);
      toast.success(`Generated ${created.length} tables with QR codes ready.`);
    } catch {
      setBatchError('Failed to generate tables.');
    } finally {
      setBatchSaving(false);
    }
  };

  const handleImportFromNfcCards = async () => {
    const existingCodes = new Set(tables.map((t) => t.code));
    const candidates = nfcCards.filter((c) => !existingCodes.has(c.code));
    if (candidates.length === 0) {
      toast.error('All NFC/QR cards are already represented as tables.');
      return;
    }
    const items: Omit<DiningTable, 'id' | 'createdAt' | 'updatedAt'>[] = candidates.map(
      (c, idx) => ({
        tableNumber: String(tables.length + idx + 1).padStart(2, '0'),
        label: c.label,
        code: c.code,
        zone: c.locationTag || 'Main Dining Room',
        seats: 4,
        status: 'available',
        isActive: c.isActive,
        notes: '',
      })
    );
    try {
      const created = await createBulkDiningTables(restaurant.id, items);
      onTablesChange(
        [...tables, ...created].sort((a, b) =>
          a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true })
        )
      );
      toast.success(`Imported ${created.length} tables from your NFC/QR cards.`);
    } catch {
      toast.error('Could not import tables.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDiningTable(restaurant.id, deleteTarget.id);
      onTablesChange(tables.filter((t) => t.id !== deleteTarget.id));
      toast.success(`Removed ${deleteTarget.label}.`);
      setDeleteTarget(null);
    } catch {
      toast.error('Failed to remove table.');
    } finally {
      setDeleting(false);
    }
  };

  const copyTableUrl = async (table: DiningTable) => {
    const url = getPublicRestaurantUrl(restaurant.slug, {
      source: 'qr',
      cardCode: table.code,
    });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(table.id);
      window.setTimeout(() => setCopiedId(null), 1800);
      toast.success(`Copied ${table.label} QR URL.`);
    } catch {
      toast.error('Could not copy URL.');
    }
  };

  const downloadDirectTableQr = async (table: DiningTable) => {
    const url = getPublicRestaurantUrl(restaurant.slug, {
      source: 'qr',
      cardCode: table.code,
    });
    try {
      const png = await generateQrDataUrl(url, {
        width: 640,
        dark: useBrandColor ? restaurant.theme.primaryColor : '#111315',
      });
      downloadDataUrl(png, `${restaurant.slug}-${table.code}-qr.png`);
      toast.success(`Downloaded QR for ${table.label}.`);
    } catch {
      toast.error('Could not generate QR PNG.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Live Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-[#111315]">Table Management</h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                restaurant.isActive
                  ? 'bg-emerald-50 text-[#0F6E52] border-emerald-200'
                  : 'bg-neutral-100 text-neutral-600 border-neutral-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  restaurant.isActive ? 'bg-[#0F6E52]' : 'bg-neutral-400'
                }`}
              />
              {restaurant.isActive ? 'Live Service Active' : 'Hub Paused'}
            </span>
          </div>
          <p className="text-sm text-neutral-500 mt-0.5">
            Monitor active tables, generate per-table QR codes, and track live guest scans · Synced{' '}
            {lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              autoRefresh
                ? 'border-emerald-200 bg-emerald-50/70 text-[#0F6E52]'
                : 'border-neutral-200 bg-white text-neutral-600'
            }`}
            title="Toggle automatic 15-second live service polling"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Auto-sync: {autoRefresh ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBatchError(null);
              setBatchOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Batch Generate</span>
          </button>

          <button
            type="button"
            onClick={openNewTable}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-medium hover:bg-[#0B5640] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Table</span>
          </button>
        </div>
      </div>

      {/* Live Service Status KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="truncate">Active Tables</span>
            <LayoutGrid className="w-4 h-4 text-[#0F6E52] shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#111315]">
            {serviceSummary.activeCount}
            <span className="text-sm font-normal text-neutral-400">
              /{serviceSummary.totalCount}
            </span>
          </p>
          <p className="text-[11px] text-neutral-500 mt-1 truncate">
            {serviceSummary.totalSeats} total seats · {serviceSummary.available} available
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="truncate">Seated / Occupied</span>
            <Users className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#111315]">
            {serviceSummary.occupied}
          </p>
          <p className="text-[11px] text-neutral-500 mt-1 truncate">
            {serviceSummary.activeCount > 0
              ? `${Math.round((serviceSummary.occupied / serviceSummary.activeCount) * 100)}% floor occupancy`
              : 'No active tables'}
          </p>
        </div>

        <div
          className={`bg-white border rounded-xl p-4 ${
            serviceSummary.needsService > 0 ? 'border-amber-300 bg-amber-50/40' : 'border-neutral-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="truncate">Needs Service</span>
            <AlertCircle
              className={`w-4 h-4 shrink-0 ${
                serviceSummary.needsService > 0 ? 'text-amber-600' : 'text-neutral-400'
              }`}
            />
          </div>
          <p
            className={`mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums ${
              serviceSummary.needsService > 0 ? 'text-amber-800' : 'text-[#111315]'
            }`}
          >
            {serviceSummary.needsService}
          </p>
          <p className="text-[11px] text-neutral-500 mt-1 truncate">
            {serviceSummary.needsService > 0
              ? 'Check flagged tables below'
              : 'All tables served'}
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
            <span className="truncate">Live Guest Scans</span>
            <QrCode className="w-4 h-4 text-[#0F6E52] shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#111315]">
            {serviceSummary.todayScans}
          </p>
          <p className="text-[11px] text-neutral-500 mt-1 truncate">
            {serviceSummary.liveGuestTables} table{serviceSummary.liveGuestTables === 1 ? '' : 's'}{' '}
            scanned in last 30m
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-neutral-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto no-scrollbar">
          {(
            [
              ['active', `Active (${serviceSummary.activeCount})`],
              ['all', `All (${serviceSummary.totalCount})`],
              ['needs_service', `Needs Service (${serviceSummary.needsService})`],
              ['occupied', `Seated (${serviceSummary.occupied})`],
              ['available', `Available (${serviceSummary.available})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterMode(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === key
                  ? 'bg-white text-[#111315] shadow-xs'
                  : 'text-neutral-600 hover:text-[#111315]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {zones.length > 0 && (
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-lg border border-neutral-200 bg-neutral-50 focus:outline-none focus:border-[#0F6E52]"
              aria-label="Filter by zone"
            >
              <option value="all">All Zones</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          )}
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search table or zone..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
            />
          </div>
        </div>
      </div>

      {/* Floor Grid / Active Tables */}
      {tables.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#0F6E52]/10 text-[#0F6E52] flex items-center justify-center mx-auto mb-3">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-[#111315]">No dining tables configured yet</h2>
          <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto leading-relaxed">
            Create numbered tables to generate scannable table-specific QR codes and monitor live
            service status across your floor.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setBatchOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-xs font-medium hover:bg-[#0B5640] cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Generate Tables 01–06</span>
            </button>
            {nfcCards.length > 0 && (
              <button
                type="button"
                onClick={() => void handleImportFromNfcCards()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-[#111315] hover:bg-neutral-50 cursor-pointer"
              >
                <span>Import from {nfcCards.length} NFC/QR cards</span>
              </button>
            )}
          </div>
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#111315]">No tables match this filter</p>
          <p className="text-xs text-neutral-500 mt-1">
            Try switching to “All” tables or clearing your search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTables.map((table) => {
            const meta = STATUS_META[table.status];
            const tel = telemetryByCode[table.code];
            const tablePath = `/r/${encodeURIComponent(restaurant.slug)}?src=qr&card=${encodeURIComponent(
              table.code
            )}`;

            return (
              <div
                key={table.id}
                className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors ${
                  table.isActive ? meta.borderAccent : 'border-neutral-200 opacity-70'
                }`}
              >
                {/* Top Identity & Active Switch */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-neutral-100 text-[11px] font-mono font-semibold text-[#111315]">
                          #{table.tableNumber}
                        </span>
                        <h3 className="font-semibold text-[#111315] truncate">{table.label}</h3>
                      </div>
                      <p className="text-xs text-neutral-500 mt-1 truncate">
                        {table.zone || 'Main Floor'} · {table.seats} seats ·{' '}
                        <span className="font-mono">{table.code}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleToggleActive(table)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium border shrink-0 cursor-pointer transition-colors ${
                        table.isActive
                          ? 'border-emerald-200 bg-emerald-50/70 text-[#0F6E52] hover:bg-emerald-100/60'
                          : 'border-neutral-200 bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70'
                      }`}
                      title={table.isActive ? 'Pause table' : 'Activate table'}
                    >
                      {table.isActive ? 'Active' : 'Paused'}
                    </button>
                  </div>

                  {/* Live Service Status Control */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>

                    <select
                      value={table.status}
                      onChange={(e) =>
                        void handleQuickStatus(table, e.target.value as TableServiceStatus)
                      }
                      aria-label={`Service status for ${table.label}`}
                      className="px-2.5 py-1 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52] cursor-pointer"
                    >
                      <option value="available">Available</option>
                      <option value="occupied">Seated</option>
                      <option value="needs_service">Needs Service</option>
                      <option value="reserved">Reserved</option>
                      <option value="cleaning">Clearing</option>
                    </select>
                  </div>

                  {table.notes && (
                    <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200/70 rounded-lg px-2.5 py-1.5 line-clamp-2">
                      {table.notes}
                    </p>
                  )}

                  {/* Live Scan Activity */}
                  <div className="rounded-lg bg-neutral-50 border border-neutral-200/70 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="text-[11px] text-neutral-500">Live scan status</p>
                      <p className="font-medium text-[#111315] truncate">
                        {tel?.isGuestRecent ? (
                          <span className="text-[#0F6E52]">
                            Guest active · {formatRelativeScan(tel.lastScanAt)}
                          </span>
                        ) : (
                          formatRelativeScan(tel?.lastScanAt)
                        )}
                      </p>
                      {tel?.lastActionTitle && (
                        <p className="text-[11px] text-neutral-500 truncate">
                          Last tap: {tel.lastActionTitle}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-semibold tabular-nums text-[#111315]">
                        {tel?.todayScans ?? 0} today
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-neutral-400">
                        {tel?.totalScans ?? 0} total
                      </p>
                    </div>
                  </div>
                </div>

                {/* Action Footer: Generate QR, Copy, Test, Edit, Delete */}
                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setQrModalTable(table)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111315] text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Table QR</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void copyTableUrl(table)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100 cursor-pointer"
                      title="Copy table URL"
                    >
                      {copiedId === table.id ? (
                        <Check className="w-3.5 h-3.5 text-[#0F6E52]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadDirectTableQr(table)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100 cursor-pointer"
                      title="Download QR PNG"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      to={tablePath}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100"
                      title="Open live table hub"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditTable(table)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-[#111315] hover:bg-neutral-100 cursor-pointer"
                      title="Edit table"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(table)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Remove table"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Per-Table QR Code Studio Modal */}
      {qrModalTable && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setQrModalTable(null)}
        >
          <div
            className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4 no-print">
              <div>
                <h2 className="text-lg font-semibold text-[#111315]">
                  {qrModalTable.label} QR Code
                </h2>
                <p className="text-xs text-neutral-500">
                  Tracks table scans automatically under code{' '}
                  <span className="font-mono">{qrModalTable.code}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalTable(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
                aria-label="Close QR modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Printable Table Tent Card */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                {restaurant.name}
              </p>
              <p className="text-xl font-bold text-[#111315] mt-1">
                {qrModalTable.label}
                {qrModalTable.zone ? (
                  <span className="block text-xs font-normal text-neutral-500 mt-0.5">
                    {qrModalTable.zone}
                  </span>
                ) : null}
              </p>

              <div className="mt-4 inline-flex p-3 rounded-2xl bg-white border border-neutral-200 shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`${qrModalTable.label} QR code`}
                    className="w-48 h-48 rounded-lg"
                  />
                ) : (
                  <div className="w-48 h-48 bg-neutral-200 animate-pulse rounded-lg" />
                )}
              </div>

              <p className="mt-3 text-xs font-medium text-neutral-700">
                Scan to view menu, order &amp; pay
              </p>
              <p className="mt-1 text-[11px] font-mono text-neutral-400 truncate">
                /r/{restaurant.slug}?src=qr&amp;card={qrModalTable.code}
              </p>
            </div>

            <label className="mt-4 flex items-center gap-2 text-xs text-neutral-600 cursor-pointer no-print">
              <input
                type="checkbox"
                checked={useBrandColor}
                onChange={(e) => setUseBrandColor(e.target.checked)}
                className="rounded border-neutral-300"
              />
              <span>Tint QR with primary brand color</span>
            </label>

            <div className="mt-4 grid grid-cols-2 gap-2.5 no-print">
              <button
                type="button"
                onClick={() =>
                  qrDataUrl &&
                  downloadDataUrl(qrDataUrl, `${restaurant.slug}-${qrModalTable.code}-qr.png`)
                }
                className="py-2.5 px-3 rounded-xl bg-[#0F6E52] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#0B5640] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-[#111315] inline-flex items-center justify-center gap-1.5 hover:bg-neutral-50 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Tent Card</span>
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 no-print">
              <button
                type="button"
                onClick={() => void copyTableUrl(qrModalTable)}
                className="flex-1 py-2 px-3 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy URL</span>
              </button>
              <Link
                to={`/r/${encodeURIComponent(restaurant.slug)}?src=qr&card=${encodeURIComponent(
                  qrModalTable.code
                )}`}
                className="flex-1 py-2 px-3 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50 inline-flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Test Live</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Table Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#111315]">
                {form.id ? `Edit ${form.label}` : 'Add dining table'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTable} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">Table #</label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={form.tableNumber}
                    onChange={(e) => setForm((p) => ({ ...p, tableNumber: e.target.value }))}
                    placeholder="05"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#111315] mb-1">
                    Display label
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={form.label}
                    onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                    placeholder="Table 05"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">
                    QR Tracking Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                    placeholder="table-05"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">Seats</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={form.seats}
                    onChange={(e) => setForm((p) => ({ ...p, seats: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">
                    Floor Zone
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.zone}
                    onChange={(e) => setForm((p) => ({ ...p, zone: e.target.value }))}
                    placeholder="Main Dining Room"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">
                    Service Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as TableServiceStatus }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#0F6E52]"
                  >
                    <option value="available">Available</option>
                    <option value="occupied">Seated</option>
                    <option value="needs_service">Needs Service</option>
                    <option value="reserved">Reserved</option>
                    <option value="cleaning">Clearing</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111315] mb-1">
                  Service Note (optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="VIP reservation at 7:30 PM, high chair needed..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="rounded border-neutral-300"
                />
                <span>Table active in live service</span>
              </label>

              {formError && <p className="text-xs text-red-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640]"
                >
                  {saving ? 'Saving...' : form.id ? 'Save table' : 'Create table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Generate Tables Modal */}
      {batchOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-[#111315]">Batch generate tables</h2>
              <button
                type="button"
                onClick={() => setBatchOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBatchCreate} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-[#111315] mb-1">Prefix</label>
                  <input
                    type="text"
                    maxLength={24}
                    value={batchForm.prefix}
                    onChange={(e) => setBatchForm((p) => ({ ...p, prefix: e.target.value }))}
                    placeholder="Table"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">Start #</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={batchForm.startNumber}
                    onChange={(e) =>
                      setBatchForm((p) => ({ ...p, startNumber: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">Count</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={batchForm.count}
                    onChange={(e) => setBatchForm((p) => ({ ...p, count: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">Zone</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={batchForm.zone}
                    onChange={(e) => setBatchForm((p) => ({ ...p, zone: e.target.value }))}
                    placeholder="Outdoor Patio"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111315] mb-1">
                    Seats per table
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={batchForm.seats}
                    onChange={(e) => setBatchForm((p) => ({ ...p, seats: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-neutral-200 focus:outline-none focus:border-[#0F6E52]"
                  />
                </div>
              </div>

              {batchError && <p className="text-xs text-red-600">{batchError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBatchOpen(false)}
                  className="px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={batchSaving}
                  className="px-4 py-2 rounded-lg bg-[#0F6E52] text-white text-sm font-medium hover:bg-[#0B5640] disabled:opacity-60"
                >
                  {batchSaving ? 'Generating...' : `Generate ${batchForm.count} tables`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove dining table?"
        description={`Removing "${deleteTarget?.label ?? ''}" deletes it from Table Management. Guests scanning its existing QR code will still open your restaurant hub.`}
        confirmLabel="Remove table"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
