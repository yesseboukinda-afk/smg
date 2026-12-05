export type ModuleField = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'boolean' | 'select' | 'phone' | 'email';
  required: boolean;
  options?: string[];
};

export type ModuleRole = 'OWNER' | 'MANAGER' | 'EMPLOYEE' | 'CLIENT_FINAL';
export type WorkflowStatus = { key: string; label: string };
export type WorkflowTransition = { from: string; to: string; roles: ModuleRole[] };
export type WorkflowPermissions = { create: ModuleRole[]; update: ModuleRole[]; delete: ModuleRole[] };
export type ModuleNotifications = { onCreate: boolean; onStatusChange: boolean };

export type ModuleItem = {
  slug: string;
  name: string;
  icon: string | null;
  color: string | null;
  active: boolean;
  canManage: boolean;
  canSubscribe: boolean;
  canOpen: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canChangeStatus: boolean;
  statuses: WorkflowStatus[];
  transitions: WorkflowTransition[];
  notifications: ModuleNotifications;
  description: string;
  fields: ModuleField[];
};

export type ModuleCreateInput = {
  name: string;
  description: string;
  color: string;
  fields: ModuleField[];
  workflow: {
    statuses: WorkflowStatus[];
    transitions: WorkflowTransition[];
    recordPermissions: WorkflowPermissions;
    notifications: ModuleNotifications;
  };
};

export type ModuleRecord = {
  id: string;
  data: Record<string, unknown>;
  status: string;
  createdAt: string;
};

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  moduleName: string | null;
  readAt: string | null;
  createdAt: string;
};
