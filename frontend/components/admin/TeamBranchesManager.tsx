'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, RefreshCw, Shield, UserPlus, Users } from 'lucide-react';
import { api, type BusinessRole } from '@/lib/api';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button, FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { notify } from '@/components/ui/notify';

export interface BranchItem {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface MemberItem {
  id: string;
  userId: string;
  role: BusinessRole;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'REMOVED';
  user?: { id: string; name: string; email: string };
  name?: string;
  email?: string;
}

export interface AssignmentItem {
  id: string;
  branchId: string;
  businessMemberId: string;
  status: 'ACTIVE' | 'ENDED';
  activeFrom: string;
  activeTo: string | null;
  branch?: { id: string; name: string; code: string };
  businessMember?: {
    id: string;
    role: BusinessRole;
    user?: { name: string; email: string };
  };
}

type TabKey = 'branches' | 'members' | 'assignments';

export default function TeamBranchesManager() {
  const { businessId, isAdmin, me, loading: authLoading } = useDashboard();
  const [tab, setTab] = useState<TabKey>('branches');

  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Branch modal state
  const [branchModal, setBranchModal] = useState<{ open: boolean; editing: BranchItem | null }>({
    open: false,
    editing: null,
  });
  const [branchForm, setBranchForm] = useState({ name: '', code: '', address: '', phone: '' });
  const [saving, setSaving] = useState(false);

  // Admin invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');

  // Assignment modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ branchId: '', businessMemberId: '' });

  // Suspend modal
  const [suspendTarget, setSuspendTarget] = useState<MemberItem | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  const loadBranches = useCallback(async () => {
    if (!businessId) return;
    const list = await api<BranchItem[]>(`/businesses/${businessId}/branches`);
    setBranches(list);
    if (list.length > 0 && !selectedBranchId) {
      setSelectedBranchId(list[0].id);
    }
  }, [businessId, selectedBranchId]);

  const loadMembers = useCallback(async () => {
    if (!businessId || !isAdmin) return;
    const list = await api<MemberItem[]>(`/businesses/${businessId}/members`);
    setMembers(list);
  }, [businessId, isAdmin]);

  const loadAssignments = useCallback(async () => {
    if (!businessId || !selectedBranchId) return;
    const list = await api<AssignmentItem[]>(
      `/businesses/${businessId}/branches/${selectedBranchId}/assignments`,
    );
    setAssignments(list);
  }, [businessId, selectedBranchId]);

  const refreshAll = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    try {
      await Promise.all([loadBranches(), loadMembers()]);
    } catch (err) {
      notify.error('Failed to load organization data', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId, loadBranches, loadMembers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshAll]);

  useEffect(() => {
    if (!selectedBranchId) return;
    const timer = setTimeout(() => {
      loadAssignments().catch((err) =>
        notify.error('Could not load assignments', (err as Error).message),
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedBranchId, loadAssignments]);

  const openCreateBranch = () => {
    setBranchForm({ name: '', code: '', address: '', phone: '' });
    setBranchModal({ open: true, editing: null });
  };

  const openEditBranch = (b: BranchItem) => {
    setBranchForm({
      name: b.name,
      code: b.code,
      address: b.address ?? '',
      phone: b.phone ?? '',
    });
    setBranchModal({ open: true, editing: b });
  };

  const submitBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId) return;
    setSaving(true);
    try {
      const payload = {
        name: branchForm.name.trim(),
        code: branchForm.code.trim(),
        address: branchForm.address.trim() || null,
        phone: branchForm.phone.trim() || null,
      };
      if (branchModal.editing) {
        await api(`/businesses/${businessId}/branches/${branchModal.editing.id}`, 'PATCH', payload);
        notify.success('Branch updated');
      } else {
        await api(`/businesses/${businessId}/branches`, 'POST', payload);
        notify.success('Branch created');
      }
      setBranchModal({ open: false, editing: null });
      await loadBranches();
    } catch (err) {
      notify.error('Branch save failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleBranchStatus = async (b: BranchItem) => {
    if (!businessId) return;
    const action = b.status === 'ACTIVE' ? 'deactivate' : 'reactivate';
    try {
      await api(`/businesses/${businessId}/branches/${b.id}/${action}`, 'POST');
      notify.success(`Branch ${action}d`);
      await loadBranches();
    } catch (err) {
      notify.error('Action failed', (err as Error).message);
    }
  };

  const submitInviteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId) return;
    setSaving(true);
    try {
      await api(`/businesses/${businessId}/admins`, 'POST', { email: inviteEmail.trim() });
      notify.success('Admin added to business');
      setInviteEmail('');
      setInviteOpen(false);
      await loadMembers();
    } catch (err) {
      notify.error('Failed to add admin', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const submitSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || !suspendTarget) return;
    setSaving(true);
    try {
      const path =
        suspendTarget.role === 'ADMIN'
          ? `/businesses/${businessId}/admins/${suspendTarget.id}/suspend`
          : `/businesses/${businessId}/members/${suspendTarget.id}/suspend`;
      await api(path, 'POST', { reason: suspendReason.trim() });
      notify.success('Member suspended');
      setSuspendTarget(null);
      setSuspendReason('');
      await loadMembers();
    } catch (err) {
      notify.error('Suspend failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const reactivateMember = async (m: MemberItem) => {
    if (!businessId) return;
    try {
      const path =
        m.role === 'ADMIN'
          ? `/businesses/${businessId}/admins/${m.id}/reactivate`
          : `/businesses/${businessId}/members/${m.id}/reactivate`;
      await api(path, 'POST', m.role === 'ADMIN' ? undefined : {});
      notify.success('Member reactivated');
      await loadMembers();
    } catch (err) {
      notify.error('Reactivate failed', (err as Error).message);
    }
  };

  const submitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || !assignForm.branchId || !assignForm.businessMemberId) return;
    setSaving(true);
    try {
      await api(`/businesses/${businessId}/branches/${assignForm.branchId}/assignments`, 'POST', {
        businessMemberId: assignForm.businessMemberId,
      });
      notify.success('Member assigned to branch');
      setAssignOpen(false);
      setSelectedBranchId(assignForm.branchId);
      await loadAssignments();
    } catch (err) {
      notify.error('Assignment failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const endAssignment = async (assignmentId: string) => {
    if (!businessId) return;
    try {
      await api(`/businesses/${businessId}/branch-assignments/${assignmentId}/end`, 'POST');
      notify.success('Assignment ended');
      await loadAssignments();
    } catch (err) {
      notify.error('Failed to end assignment', (err as Error).message);
    }
  };

  if (authLoading) {
    return <div className="p-8 text-sm text-muted">Loading workspace...</div>;
  }

  if (!businessId) {
    return (
      <div className="bg-white rounded-2xl border border-line p-8 text-center">
        <p className="font-semibold text-ink">No active business workspace</p>
        <p className="text-sm text-muted mt-1">
          Sign in with an Admin or Manager account to manage branches and team assignments.
        </p>
      </div>
    );
  }

  const branchColumns: Column<BranchItem>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (b) => <span className="font-mono text-xs font-semibold bg-well px-2 py-1 rounded">{b.code}</span>,
    },
    {
      key: 'name',
      header: 'Branch Name',
      render: (b) => (
        <div>
          <p className="font-medium text-ink">{b.name}</p>
          {b.address ? <p className="text-xs text-muted">{b.address}</p> : null}
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (b) => <span className="text-muted">{b.phone ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => <StatusBadge label={b.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (b) => (
        <div className="inline-flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelectedBranchId(b.id);
              setTab('assignments');
            }}
          >
            Assignments
          </Button>
          {isAdmin ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => openEditBranch(b)}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => toggleBranchStatus(b)}>
                {b.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  const memberColumns: Column<MemberItem>[] = [
    {
      key: 'name',
      header: 'Member',
      render: (m) => (
        <div>
          <p className="font-medium text-ink">{m.user?.name ?? m.name ?? 'Member'}</p>
          <p className="text-xs text-muted">{m.user?.email ?? m.email ?? m.userId}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (m) => <StatusBadge label={m.role} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => <StatusBadge label={m.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (m) => {
        const isSelf = me?.userId === m.userId;
        return (
          <div className="inline-flex items-center gap-2">
            {m.role !== 'ADMIN' ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setAssignForm({ branchId: selectedBranchId || branches[0]?.id || '', businessMemberId: m.id });
                  setAssignOpen(true);
                }}
              >
                Assign Branch
              </Button>
            ) : null}
            {m.status === 'ACTIVE' ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={isSelf}
                title={isSelf ? 'You cannot suspend yourself' : undefined}
                onClick={() => setSuspendTarget(m)}
              >
                Suspend
              </Button>
            ) : m.status === 'SUSPENDED' ? (
              <Button size="sm" variant="secondary" onClick={() => reactivateMember(m)}>
                Reactivate
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const assignmentColumns: Column<AssignmentItem>[] = [
    {
      key: 'member',
      header: 'Member',
      render: (a) => (
        <div>
          <p className="font-medium text-ink">
            {a.businessMember?.user?.name ?? a.businessMemberId}
          </p>
          {a.businessMember?.user?.email ? (
            <p className="text-xs text-muted">{a.businessMember.user.email}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (a) =>
        a.businessMember?.role ? <StatusBadge label={a.businessMember.role} /> : '—',
    },
    {
      key: 'effective',
      header: 'Effective Window',
      render: (a) => (
        <span className="text-xs text-muted">
          From {new Date(a.activeFrom).toLocaleDateString()}
          {a.activeTo ? ` to ${new Date(a.activeTo).toLocaleDateString()}` : ' (Ongoing)'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge label={a.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) =>
        isAdmin && a.status === 'ACTIVE' ? (
          <Button size="sm" variant="ghost" onClick={() => endAssignment(a.id)}>
            End Assignment
          </Button>
        ) : (
          <span className="text-xs text-muted">—</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Organization"
        title="Branches & Team"
        description="Manage store branches, Admin/Manager/Staff memberships, and branch assignments."
        actions={
          <>
            <Button variant="secondary" onClick={refreshAll} disabled={loading}>
              <RefreshCw size={15} />
              Refresh
            </Button>
            {isAdmin ? (
              <>
                <Button variant="secondary" onClick={() => setInviteOpen(true)}>
                  <Shield size={15} />
                  Add Admin
                </Button>
                <Button onClick={openCreateBranch}>
                  <Plus size={15} />
                  New Branch
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-line pb-4" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'branches'}
          onClick={() => setTab('branches')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'branches' ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-well'
          }`}
        >
          <Building2 size={15} />
          Branches ({branches.length})
        </button>
        {isAdmin ? (
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'members'}
            onClick={() => setTab('members')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'members' ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-well'
            }`}
          >
            <Users size={15} />
            Members ({members.length})
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'assignments'}
          onClick={() => setTab('assignments')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'assignments' ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-well'
          }`}
        >
          <UserPlus size={15} />
          Branch Assignments
        </button>
      </div>

      {tab === 'branches' ? (
        <DataTable
          columns={branchColumns}
          data={branches}
          rowKey={(b) => b.id}
          loading={loading}
          emptyTitle="No branches yet"
          emptyDescription="Create your first branch to start assigning staff and tracking stock."
        />
      ) : null}

      {tab === 'members' && isAdmin ? (
        <DataTable
          columns={memberColumns}
          data={members}
          rowKey={(m) => m.id}
          loading={loading}
          emptyTitle="No members found"
        />
      ) : null}

      {tab === 'assignments' ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-white p-4 rounded-2xl border border-line">
            <div className="w-full sm:w-72">
              <FormField label="Select Branch" htmlFor="branch-select">
                <Select
                  id="branch-select"
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
            {isAdmin ? (
              <Button
                onClick={() => {
                  setAssignForm({
                    branchId: selectedBranchId || branches[0]?.id || '',
                    businessMemberId: '',
                  });
                  setAssignOpen(true);
                }}
                disabled={branches.length === 0 || members.length === 0}
              >
                <UserPlus size={15} />
                Assign Member
              </Button>
            ) : null}
          </div>

          <DataTable
            columns={assignmentColumns}
            data={assignments}
            rowKey={(a) => a.id}
            loading={loading}
            emptyTitle="No assignments for this branch"
            emptyDescription="Assign Managers or Staff to this branch to grant branch-scoped access."
          />
        </div>
      ) : null}

      {/* Create / Edit Branch Modal */}
      <Modal
        open={branchModal.open}
        onOpenChange={(open) => setBranchModal((s) => ({ ...s, open }))}
        title={branchModal.editing ? 'Edit Branch' : 'Create Branch'}
        description="Branch codes must be unique within your business."
      >
        <form onSubmit={submitBranch} className="space-y-4">
          <FormField label="Branch Name" htmlFor="branch-name" required>
            <Input
              id="branch-name"
              required
              value={branchForm.name}
              onChange={(e) => setBranchForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Gulshan Flagship"
            />
          </FormField>
          <FormField label="Branch Code" htmlFor="branch-code" required hint="Letters, numbers, hyphens or underscores">
            <Input
              id="branch-code"
              required
              value={branchForm.code}
              onChange={(e) => setBranchForm((f) => ({ ...f, code: e.target.value }))}
              placeholder="DHK-01"
            />
          </FormField>
          <FormField label="Address" htmlFor="branch-address">
            <Input
              id="branch-address"
              value={branchForm.address}
              onChange={(e) => setBranchForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Road 11, Banani, Dhaka"
            />
          </FormField>
          <FormField label="Phone" htmlFor="branch-phone">
            <Input
              id="branch-phone"
              value={branchForm.phone}
              onChange={(e) => setBranchForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+880 1700-000000"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBranchModal({ open: false, editing: null })}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : branchModal.editing ? 'Save Changes' : 'Create Branch'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Admin Modal */}
      <Modal
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Add Admin"
        description="All active Admins share equal governance authority."
      >
        <form onSubmit={submitInviteAdmin} className="space-y-4">
          <FormField label="User Email" htmlFor="admin-email" required>
            <Input
              id="admin-email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@stockflow.app"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Adding...' : 'Add Admin'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Member to Branch Modal */}
      <Modal
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Assign Member to Branch"
        description="Staff and Managers can be assigned to multiple branches."
      >
        <form onSubmit={submitAssignment} className="space-y-4">
          <FormField label="Branch" htmlFor="assign-branch" required>
            <Select
              id="assign-branch"
              required
              value={assignForm.branchId}
              onChange={(e) => setAssignForm((f) => ({ ...f, branchId: e.target.value }))}
            >
              <option value="">Select branch...</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Member" htmlFor="assign-member" required>
            <Select
              id="assign-member"
              required
              value={assignForm.businessMemberId}
              onChange={(e) => setAssignForm((f) => ({ ...f, businessMemberId: e.target.value }))}
            >
              <option value="">Select member...</option>
              {members
                .filter((m) => m.role !== 'ADMIN' && m.status === 'ACTIVE')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.user?.name ?? m.email ?? m.id} ({m.role})
                  </option>
                ))}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Assigning...' : 'Assign'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Suspend Member Modal */}
      <Modal
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => {
          if (!open) setSuspendTarget(null);
        }}
        title="Suspend Member"
        description={`Provide a reason for suspending ${suspendTarget?.user?.name ?? 'this member'}.`}
      >
        <form onSubmit={submitSuspend} className="space-y-4">
          <FormField label="Reason" htmlFor="suspend-reason" required>
            <Textarea
              id="suspend-reason"
              required
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Explain the reason for suspension..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSuspendTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={saving}>
              {saving ? 'Suspending...' : 'Confirm Suspend'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
