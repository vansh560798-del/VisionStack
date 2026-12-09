import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Restaurant,
  RestaurantMember,
  StaffAssignment,
  Subscription,
} from '../../types';
import { PLAN_CATALOG } from '../../lib/demoData';
import {
  addWaiterAssignment,
  deleteRestaurant,
  removeWaiterAssignment,
  updateRestaurant,
} from '../../lib/firestoreService';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

interface SettingsTabProps {
  restaurant: Restaurant;
  subscription: Subscription | null;
  members: RestaurantMember[];
  staffAssignments: StaffAssignment[];
  onStaffAssignmentsChange: (next: StaffAssignment[]) => void;
  onRestaurantChange: (next: Restaurant) => void;
  onRestaurantDeleted: (deletedId: string) => void;
}

export function SettingsTab({
  restaurant,
  subscription,
  members,
  staffAssignments,
  onStaffAssignmentsChange,
  onRestaurantChange,
  onRestaurantDeleted,
}: SettingsTabProps) {
  const toast = useToast();
  const [toggling, setToggling] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Waiter invitation state
  const [waiterName, setWaiterName] = useState('');
  const [waiterEmail, setWaiterEmail] = useState('');
  const [addingWaiter, setAddingWaiter] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [copiedWaiterLink, setCopiedWaiterLink] = useState(false);

  const plan = PLAN_CATALOG[subscription?.plan ?? 'starter'];
  const waiterLoginUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/login?role=waiter`
      : '/login?role=waiter';

  const handleCopyWaiterPortalLink = async () => {
    try {
      await navigator.clipboard.writeText(waiterLoginUrl);
      setCopiedWaiterLink(true);
      window.setTimeout(() => setCopiedWaiterLink(false), 1800);
      toast.success('Waiter login link copied.');
    } catch {
      toast.error('Could not copy link.');
    }
  };

  const handleAddWaiter = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingWaiter(true);
    try {
      const created = await addWaiterAssignment({
        restaurant,
        ownerId: restaurant.ownerId,
        staffName: waiterName,
        staffEmail: waiterEmail,
      });
      onStaffAssignmentsChange([created, ...staffAssignments]);
      setWaiterName('');
      setWaiterEmail('');
      toast.success(`Added ${created.staffName} (${created.staffEmail}) to Waiter Console.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not add waiter.';
      toast.error(msg);
    } finally {
      setAddingWaiter(false);
    }
  };

  const handleRemoveWaiter = async (assignment: StaffAssignment) => {
    setRemovingId(assignment.id);
    try {
      const matchedMember = members.find(
        (m) =>
          m.role === 'staff' &&
          (m.assignmentId === assignment.id ||
            m.email.toLowerCase() === assignment.staffEmail.toLowerCase())
      );
      await removeWaiterAssignment(assignment, matchedMember?.uid);
      onStaffAssignmentsChange(staffAssignments.filter((a) => a.id !== assignment.id));
      toast.success(`Removed waiter access for ${assignment.staffName}.`);
    } catch {
      toast.error('Could not remove waiter access.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleToggleActive = async () => {
    setToggling(true);
    try {
      const nextActive = !restaurant.isActive;
      await updateRestaurant(
        restaurant.id,
        { isActive: nextActive },
        restaurant.slug,
        restaurant.ownerId
      );
      onRestaurantChange({ ...restaurant, isActive: nextActive });
      toast.success(nextActive ? 'Restaurant page is now live.' : 'Restaurant page paused.');
    } catch {
      toast.error('Could not update page status.');
    } finally {
      setToggling(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteRestaurant(restaurant.id, restaurant.slug);
      toast.success(`Deleted "${restaurant.name}".`);
      setConfirmDelete(false);
      onRestaurantDeleted(restaurant.id);
    } catch {
      toast.error('Failed to delete restaurant.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial italic text-3xl font-semibold tracking-tight text-[#29251d]">
          Settings &amp; Waiter Access
        </h1>
        <p className="text-sm text-[#5c4f3d] mt-1">
          Manage floor waiter accounts, page visibility, subscription plan, and venue lifecycle.
        </p>
      </div>

      {/* Waiters & Floor Staff Console Access */}
      <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#3d3123]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#a96346]" />
              <h2 className="font-editorial italic text-xl font-semibold text-[#29251d]">
                Waiters &amp; Floor Staff
              </h2>
            </div>
            <p className="text-xs text-[#5c4f3d] mt-0.5">
              Waiters get a focused floor console (/waiter) for calls, kitchen orders, table status,
              and payment verification—without access to owner billing, menu edits, or settings.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyWaiterPortalLink()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#3d3123]/20 bg-[#eadfc7]/70 text-xs font-medium text-[#29251d] hover:bg-[#eadfc7] cursor-pointer whitespace-nowrap"
            >
              {copiedWaiterLink ? (
                <Check className="w-3.5 h-3.5 text-[#5f684f]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedWaiterLink ? 'Copied Login Link' : 'Copy Waiter Link'}</span>
            </button>
            <Link
              to="/waiter"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#29251d] text-[#eadfc7] text-xs font-semibold hover:bg-[#3a382b] whitespace-nowrap"
            >
              <span>Open Waiter View</span>
              <ExternalLink className="w-3 h-3 text-[#c3a47b]" />
            </Link>
          </div>
        </div>

        {/* Invite Form */}
        <form
          onSubmit={handleAddWaiter}
          className="p-5 bg-[#f5eedc]/65 border-b border-[#3d3123]/12 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-[#29251d] mb-1">
              Waiter name
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={waiterName}
              onChange={(e) => setWaiterName(e.target.value)}
              placeholder="e.g. Rohan Sharma"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#3d3123]/20 bg-white text-[#29251d] focus:outline-none focus:border-[#5f684f]"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-[#29251d] mb-1">
              Waiter Google email
            </label>
            <input
              type="email"
              required
              maxLength={254}
              value={waiterEmail}
              onChange={(e) => setWaiterEmail(e.target.value)}
              placeholder="waiter@gmail.com"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#3d3123]/20 bg-white text-[#29251d] focus:outline-none focus:border-[#5f684f]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={addingWaiter}
              className="w-full py-2 px-4 rounded-xl bg-[#5f684f] text-[#faf4e8] text-sm font-semibold hover:bg-[#4e5640] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{addingWaiter ? 'Adding...' : 'Add Waiter'}</span>
            </button>
          </div>
        </form>

        {/* Assigned Waiters List */}
        <div className="divide-y divide-[#3d3123]/10">
          {staffAssignments.length === 0 ? (
            <div className="px-6 py-7 text-center text-xs text-[#6c5e4a]">
              No waiters added yet. Add a waiter&rsquo;s Google email above and share the Waiter
              Link so they can sign in straight to their floor console.
            </div>
          ) : (
            staffAssignments.map((staff) => (
              <div
                key={staff.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#29251d] truncate">{staff.staffName}</p>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                        staff.staffUid
                          ? 'bg-[#5f684f]/12 text-[#3f4634] border-[#5f684f]/30'
                          : 'bg-[#eadfc7] text-[#6c5e4a] border-[#3d3123]/15'
                      }`}
                    >
                      {staff.staffUid ? 'Active on Waiter Console' : 'Invited · Awaiting Sign-In'}
                    </span>
                  </div>
                  <p className="text-xs text-[#5c4f3d] truncate mt-0.5">{staff.staffEmail}</p>
                </div>

                <button
                  type="button"
                  disabled={removingId === staff.id}
                  onClick={() => void handleRemoveWaiter(staff)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#a96346]/30 text-xs font-medium text-[#8b4528] hover:bg-[#a96346]/10 disabled:opacity-50 self-start sm:self-auto cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{removingId === staff.id ? 'Removing...' : 'Revoke'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Subscription Plan */}
      <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6c5e4a]">Current subscription</p>
          <h2 className="font-editorial italic text-xl font-semibold text-[#29251d] mt-0.5">
            {plan.name} ·{' '}
            <span className="font-mono not-italic tabular-nums">
              ₹{(subscription?.monthlyPrice ?? plan.price).toLocaleString('en-IN')}/mo
            </span>
          </h2>
          <p className="text-xs text-[#5c4f3d] mt-1">
            Status:{' '}
            <span className="capitalize font-semibold text-[#29251d]">
              {subscription?.status ?? 'trial'}
            </span>{' '}
            · Up to{' '}
            <span className="font-mono tabular-nums">
              {subscription?.nfcCardLimit ?? plan.nfcCardLimit}
            </span>{' '}
            NFC/QR cards
          </p>
        </div>
        <p className="text-xs text-[#6c5e4a] max-w-xs">
          Plan upgrades and card quota adjustments are managed by your platform administrator.
        </p>
      </section>

      {/* Owner & Team Members */}
      <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#3d3123]/12">
          <h2 className="font-editorial italic text-lg font-semibold text-[#29251d]">
            Venue Owner &amp; Active Records
          </h2>
          <p className="text-xs text-[#5c4f3d]">Authorized accounts for {restaurant.name}</p>
        </div>
        <div className="divide-y divide-[#3d3123]/10">
          {members.length === 0 ? (
            <div className="px-6 py-4 text-sm text-[#5c4f3d]">
              Owner: {restaurant.ownerEmail || 'Current authenticated user'}
            </div>
          ) : (
            members.map((m) => (
              <div key={m.id} className="px-6 py-3.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-[#29251d]">{m.name}</p>
                  <p className="text-xs text-[#5c4f3d]">{m.email}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-md border border-[#3d3123]/15 bg-[#eadfc7]/55 text-xs font-medium capitalize text-[#43392b]">
                  {m.role === 'staff' ? 'Waiter' : m.role}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Page Status */}
      <section className="bg-[#faf4e8] border border-[#3d3123]/15 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial italic text-lg font-semibold text-[#29251d]">
            Public page visibility
          </h2>
          <p className="text-xs text-[#5c4f3d] mt-0.5">
            {restaurant.isActive
              ? 'Your NFC hub is currently live and accessible to guests.'
              : 'Your NFC hub is paused. Guests tapping cards will see a maintenance notice.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleActive}
          disabled={toggling}
          className="px-4 py-2 rounded-xl border border-[#3d3123]/20 bg-[#eadfc7]/60 text-sm font-medium text-[#29251d] hover:bg-[#eadfc7] whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          {toggling
            ? 'Updating...'
            : restaurant.isActive
            ? 'Pause public page'
            : 'Activate public page'}
        </button>
      </section>

      {/* Danger Zone */}
      <section className="bg-[#faf4e8] border border-[#a96346]/35 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial italic text-lg font-semibold text-[#7a2e16]">
            Delete restaurant hub
          </h2>
          <p className="text-xs text-[#8b4528] mt-0.5">
            Permanently remove this restaurant profile and release the{' '}
            <span className="font-mono">/r/{restaurant.slug}</span> slug.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#a96346] text-[#faf4e8] text-sm font-semibold hover:bg-[#8f4e34] whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete restaurant</span>
        </button>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete restaurant permanently?"
        description={`This will remove "${restaurant.name}" and stop "/r/${restaurant.slug}" from serving your links and menu. This action cannot be undone.`}
        confirmLabel="Yes, delete restaurant"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
