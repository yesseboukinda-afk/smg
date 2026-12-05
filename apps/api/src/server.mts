import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { RoleCode as RoleCodeType } from './generated/prisma/enums.cjs';
import { PrismaPg } from '@prisma/adapter-pg';

type GeneratedClientModule = typeof import('./generated/prisma/client.cjs');
type RuntimeClientModule = {
  PrismaClient?: GeneratedClientModule['PrismaClient'];
  default?: { PrismaClient?: GeneratedClientModule['PrismaClient'] };
};
const generatedClientModule: RuntimeClientModule = await import('./generated/prisma/client.cjs');
const PrismaClient = generatedClientModule.PrismaClient ?? generatedClientModule.default?.PrismaClient;
if (!PrismaClient) throw new Error('Generated Prisma client does not expose PrismaClient');

type GeneratedEnumsModule = typeof import('./generated/prisma/enums.cjs');
type RuntimeEnumsModule = {
  RoleCode?: GeneratedEnumsModule['RoleCode'];
  default?: { RoleCode?: GeneratedEnumsModule['RoleCode'] };
};
const generatedEnumsModule: RuntimeEnumsModule = await import('./generated/prisma/enums.cjs');
function requireGeneratedExport<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`Generated Prisma module does not expose ${name}`);
  return value;
}
const RoleCode = requireGeneratedExport(
  generatedEnumsModule.RoleCode ?? generatedEnumsModule.default?.RoleCode,
  'RoleCode'
);

const app = express();
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') && !databaseUrl?.startsWith('postgres://')) {
  throw new Error('DATABASE_URL must be a PostgreSQL connection string from Supabase');
}
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl })
});
const port = Number(process.env.PORT ?? 4000);
const accessSecret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-in-production';
const refreshSecret = process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-in-production';

app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

type AuthUser = { sub: string; tenantId: string; role: RoleCodeType };
type SessionUser = {
  id: string;
  name: string;
  email: string;
  tenantId: string;
  roleCode: RoleCodeType;
  tenant?: { name: string; setupCompleted: boolean; setupSkipped: boolean };
};
type DynamicField = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'boolean' | 'select' | 'phone' | 'email';
  required: boolean;
  options?: string[];
};

const moduleRoleSchema = z.enum(['OWNER', 'MANAGER', 'EMPLOYEE', 'CLIENT_FINAL']);
type ModuleRole = z.infer<typeof moduleRoleSchema>;

type WorkflowStatus = { key: string; label: string };
type WorkflowTransition = { from: string; to: string; roles: ModuleRole[] };
type ModuleWorkflow = {
  statuses: WorkflowStatus[];
  transitions: WorkflowTransition[];
  recordPermissions: {
    create: ModuleRole[];
    update: ModuleRole[];
    delete: ModuleRole[];
  };
  notifications: { onCreate: boolean; onStatusChange: boolean };
};

const defaultStatuses: WorkflowStatus[] = [
  { key: 'NOUVEAU', label: 'Nouveau' },
  { key: 'EN_COURS', label: 'En cours' },
  { key: 'TERMINE', label: 'Terminé' }
];
const defaultRecordRoles: ModuleRole[] = ['OWNER', 'MANAGER', 'EMPLOYEE'];
const defaultModulePermissions: ModuleWorkflow['recordPermissions'] = {
  create: defaultRecordRoles,
  update: defaultRecordRoles,
  delete: ['OWNER', 'MANAGER']
};
const defaultNotifications = { onCreate: true, onStatusChange: true };

const moduleWorkflowSchema = z.object({
  statuses: z.array(z.object({
    key: z.string().regex(/^[A-Z][A-Z0-9_]{1,39}$/),
    label: z.string().trim().min(1).max(60)
  })).min(1).max(20).optional(),
  transitions: z.array(z.object({
    from: z.string(),
    to: z.string(),
    roles: z.array(moduleRoleSchema).max(4)
  })).max(380).optional(),
  recordPermissions: z.object({
    create: z.array(moduleRoleSchema).max(4),
    update: z.array(moduleRoleSchema).max(4),
    delete: z.array(moduleRoleSchema).max(4)
  }).optional(),
  notifications: z.object({
    onCreate: z.boolean(),
    onStatusChange: z.boolean()
  }).optional()
}).superRefine((workflow, context) => {
  const statuses = workflow.statuses ?? defaultStatuses;
  const transitions = workflow.transitions ?? defaultTransitions(statuses);
  const statusKeys = new Set<string>();
  for (const [index, status] of statuses.entries()) {
    if (statusKeys.has(status.key)) {
      context.addIssue({ code: 'custom', message: 'Identifiant d’étape dupliqué', path: ['statuses', index, 'key'] });
    }
    statusKeys.add(status.key);
  }
  const transitionKeys = new Set<string>();
  for (const [index, transition] of transitions.entries()) {
    const key = `${transition.from}:${transition.to}`;
    if (!statusKeys.has(transition.from) || !statusKeys.has(transition.to) || transition.from === transition.to) {
      context.addIssue({ code: 'custom', message: 'Transition entre étapes invalide', path: ['transitions', index] });
    }
    if (transitionKeys.has(key)) {
      context.addIssue({ code: 'custom', message: 'Transition dupliquée', path: ['transitions', index] });
    }
    transitionKeys.add(key);
  }
});

function defaultTransitions(statuses: WorkflowStatus[]): WorkflowTransition[] {
  return statuses.flatMap((from) => statuses
    .filter((to) => to.key !== from.key)
    .map((to) => ({ from: from.key, to: to.key, roles: defaultRecordRoles })));
}

function resolveModuleWorkflow(value: unknown): ModuleWorkflow {
  const parsed = moduleWorkflowSchema.safeParse(value ?? {});
  if (!parsed.success) throw new Error('La configuration du workflow de ce module est invalide');
  return {
    statuses: parsed.data.statuses ?? defaultStatuses,
    transitions: parsed.data.transitions ?? defaultTransitions(parsed.data.statuses ?? defaultStatuses),
    recordPermissions: parsed.data.recordPermissions ?? defaultModulePermissions,
    notifications: parsed.data.notifications ?? defaultNotifications
  };
}

const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),
  label: z.string().min(1).max(60),
  type: z.enum(['text', 'textarea', 'number', 'date', 'boolean', 'select', 'phone', 'email']),
  required: z.boolean().default(false),
  options: z.array(z.string().min(1).max(60)).max(30).optional()
}).refine((field) => field.type !== 'select' || (field.options?.length ?? 0) > 0, {
  message: 'Ajoutez au moins une option pour une liste déroulante'
});

const createModuleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
  icon: z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,30}$/).default('PanelsTopLeft'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#009E60'),
  fields: z.array(fieldSchema).min(1).max(40),
  workflow: moduleWorkflowSchema.optional()
}).superRefine((value, context) => {
  const keys = value.fields.map((field) => field.key);
  if (new Set(keys).size !== keys.length) {
    context.addIssue({ code: 'custom', message: 'Chaque champ doit avoir un identifiant unique', path: ['fields'] });
  }
});

const aiChatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(4000)
  })).min(1).max(20)
});

const ollamaChatResponseSchema = z.object({
  message: z.object({
    content: z.string().trim().min(1)
  })
});

function signAccess(user: AuthUser) {
  return jwt.sign(user, accessSecret, { expiresIn: '15m' });
}

function isUniqueConstraintError(error: unknown): error is Error & { code: 'P2002'; meta?: { target?: unknown } } {
  return error instanceof Error && 'code' in error && error.code === 'P2002';
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authorization = req.headers.authorization;
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : req.cookies?.access_token;
  if (!token) return res.status(401).json({ message: 'Authentification requise' });
  try {
    res.locals.user = jwt.verify(token, accessSecret) as AuthUser;
    return next();
  } catch {
    return res.status(401).json({ message: 'Session expirée' });
  }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'SMG API' }));

const loginSchema = z.object({
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
  password: z.string().min(8)
});

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(72)
});

const tenantSetupSchema = z.object({
  businessName: z.string().trim().min(2).max(100)
});

function tenantSlug(name: string, suffix: string) {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'espace';
  return `${base}-${suffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-8)}`;
}

async function establishSession(user: SessionUser, res: express.Response) {
  const payload: AuthUser = { sub: user.id, tenantId: user.tenantId, role: user.roleCode };
  const accessToken = signAccess(payload);
  const refreshToken = jwt.sign(payload, refreshSecret, { expiresIn: '7d' });
  const refreshHash = await bcrypt.hash(refreshToken, 10);
  await prisma.user.update({ where: { id: user.id }, data: { refreshHash } });
  res.cookie('access_token', accessToken, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 15 * 60 * 1000 });
  res.cookie('refresh_token', refreshToken, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 });
  return res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.roleCode,
      tenantId: user.tenantId,
      tenant: user.tenant
        ? {
          name: user.tenant.name,
          setupCompleted: user.tenant.setupCompleted,
          setupSkipped: user.tenant.setupSkipped
        }
        : undefined
    }
  });
}

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Informations invalides', errors: parsed.error.flatten() });
  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    include: { tenant: { select: { name: true, setupCompleted: true, setupSkipped: true } } }
  });
  if (!user || !user.active || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return res.status(401).json({ message: 'Adresse e-mail ou mot de passe incorrect' });
  }
  return establishSession(user, res);
});

app.post('/api/auth/register', async (req, res) => {
  const parsed = registrationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Vérifiez les informations saisies', errors: parsed.error.flatten() });

  const existingUser = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (existingUser) return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  try {
    const user = await prisma.$transaction(async (transaction) => {
      const tenant = await transaction.tenant.create({
        data: {
          name: 'Espace à configurer',
          slug: tenantSlug('espace', randomUUID()),
          setupCompleted: false
        }
      });
      const branch = await transaction.branch.create({
        data: { tenantId: tenant.id, name: 'Agence principale' }
      });
      return transaction.user.create({
        data: {
          tenantId: tenant.id,
          branchId: branch.id,
          roleCode: RoleCode.OWNER,
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash
        },
        include: { tenant: { select: { name: true, setupCompleted: true, setupSkipped: true } } }
      });
    });

    res.status(201);
    return establishSession(user, res);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const target = error.meta?.target;
      const emailConflict = Array.isArray(target)
        ? target.includes('email')
        : typeof target === 'string' && target.toLowerCase().includes('email');
      if (emailConflict) return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée' });
    }
    throw error;
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('access_token');
  res.clearCookie('refresh_token');
  res.json({ ok: true });
});

app.post('/api/auth/refresh', async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (!token) return res.status(401).json({ message: 'Session expirée' });
  try {
    const payload = jwt.verify(token, refreshSecret) as AuthUser;
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.refreshHash || !(await bcrypt.compare(token, user.refreshHash))) return res.status(401).json({ message: 'Session invalide' });
    const nextPayload: AuthUser = { sub: user.id, tenantId: user.tenantId, role: user.roleCode };
    const accessToken = signAccess(nextPayload);
    res.cookie('access_token', accessToken, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 15 * 60 * 1000 });
    return res.json({ ok: true });
  } catch {
    return res.status(401).json({ message: 'Session expirée' });
  }
});

app.get('/api/me', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const record = await prisma.user.findUnique({ where: { id: user.sub }, include: { tenant: true, branch: true } });
  if (!record) return res.status(404).json({ message: 'Utilisateur introuvable' });
  res.json({ id: record.id, name: record.name, email: record.email, role: record.roleCode, tenant: record.tenant, branch: record.branch });
});

app.patch('/api/tenant/setup', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  if (user.role !== RoleCode.OWNER) return res.status(403).json({ message: 'Action réservée au propriétaire' });

  const parsed = tenantSetupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Vérifiez le nom de votre activité', errors: parsed.error.flatten() });

  const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { id: true } });
  if (!tenant) return res.status(404).json({ message: 'Espace introuvable' });

  const updatedTenant = await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      name: parsed.data.businessName,
      slug: tenantSlug(parsed.data.businessName, tenant.id),
      setupCompleted: true,
      setupSkipped: false
    },
    select: { name: true, setupCompleted: true, setupSkipped: true }
  });
  return res.json({ tenant: updatedTenant });
});

app.patch('/api/tenant/setup/skip', requireAuth, async (_req, res) => {
  const user = res.locals.user as AuthUser;
  if (user.role !== RoleCode.OWNER) return res.status(403).json({ message: 'Action réservée au propriétaire' });

  const tenant = await prisma.tenant.update({
    where: { id: user.tenantId },
    data: { setupSkipped: true },
    select: { name: true, setupCompleted: true, setupSkipped: true }
  });
  return res.json({ tenant });
});

app.get('/api/modules/catalogue', requireAuth, async (_req, res) => {
  const user = res.locals.user as AuthUser;
  const modules = await prisma.moduleDefinition.findMany({
    where: {
      status: 'PUBLISHED',
      OR: user.role === RoleCode.SUPER_ADMIN
        ? [{ scope: 'GLOBAL' }, { scope: 'TENANT' }]
        : [{ scope: 'GLOBAL' }, { scope: 'TENANT', tenantId: user.tenantId }]
    },
    include: {
      subscriptions: {
        where: { tenantId: user.tenantId, userId: user.sub },
        select: { active: true }
      }
    },
    orderBy: { name: 'asc' }
  });
  res.json({ data: modules.map((module) => {
    const definition = module.definition as { description?: string; fields?: DynamicField[] };
    const workflow = resolveModuleWorkflow(definition);
    const canManage = isModuleAdmin(user, module);
    const parsedRole = moduleRoleSchema.safeParse(user.role);
    const role = parsedRole.success ? parsedRole.data : null;
    const hasSubscription = module.subscriptions[0]?.active ?? false;
    const active = hasSubscription || (user.role === RoleCode.SUPER_ADMIN && canAccessModuleData(user, module));
    return {
      slug: module.slug,
      name: module.name,
      icon: module.icon,
      color: module.color,
      active,
      canManage,
      canSubscribe: user.role !== RoleCode.SUPER_ADMIN && !canManage,
      canOpen: active || canManage,
      canCreate: canManage || (role !== null && workflow.recordPermissions.create.includes(role)),
      canUpdate: canManage || (role !== null && workflow.recordPermissions.update.includes(role)),
      canDelete: canManage || (role !== null && workflow.recordPermissions.delete.includes(role)),
      statuses: workflow.statuses,
      transitions: canManage
        ? workflow.transitions
        : role === null ? [] : workflow.transitions.filter((transition) => transition.roles.includes(role)),
      canChangeStatus: canManage || (role !== null && workflow.transitions.some((transition) =>
        transition.roles.includes(role)
      )
      ),
      notifications: workflow.notifications,
      scope: module.scope,
      description: definition.description ?? '',
      fields: definition.fields ?? []
    };
  }) });
});

app.post('/api/modules', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const parsed = createModuleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Vérifiez les informations du module', errors: parsed.error.flatten() });

  const tenant = await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { slug: true } });
  if (!tenant) return res.status(404).json({ message: 'Compte introuvable' });
  const baseSlug = parsed.data.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const slug = `${baseSlug}-${tenant.slug.slice(0, 20)}-${user.tenantId.slice(-6)}-${randomUUID().slice(0, 8)}`;
  const workflow = resolveModuleWorkflow(parsed.data.workflow);
  const definition = {
    description: parsed.data.description,
    fields: parsed.data.fields,
    ...workflow,
    entities: [{ slug: 'main', name: parsed.data.name }],
    version: 1
  };
  const module = await prisma.moduleDefinition.create({
    data: {
      slug,
      name: parsed.data.name,
      icon: parsed.data.icon,
      color: parsed.data.color,
      scope: 'TENANT',
      tenantId: user.tenantId,
      createdById: user.sub,
      adminUserId: user.sub,
      status: 'PUBLISHED',
      definition,
      versions: { create: { version: 1, definition, publishedAt: new Date() } },
      subscriptions: { create: { tenantId: user.tenantId, userId: user.sub, active: true } }
    }
  });
  await prisma.auditLog.create({
    data: { tenantId: user.tenantId, userId: user.sub, action: 'CREATE_MODULE', entity: 'module', entityId: module.id, ipAddress: req.ip }
  });
  res.status(201).json({
    slug: module.slug,
    name: module.name,
    icon: module.icon,
    color: module.color,
    active: true,
    canManage: true,
    canSubscribe: false,
    canOpen: true,
    canCreate: true,
    canUpdate: true,
    canDelete: true,
    canChangeStatus: true,
    statuses: workflow.statuses,
    transitions: workflow.transitions,
    notifications: workflow.notifications,
    scope: module.scope,
    description: parsed.data.description,
    fields: parsed.data.fields
  });
});

function validateDynamicRecord(fields: DynamicField[], data: unknown): string[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['Les données du formulaire sont invalides'];
  const values = data as Record<string, unknown>;
  const errors: string[] = [];
  const allowed = new Set(fields.map((field) => field.key));
  if (Object.keys(values).some((key) => !allowed.has(key))) errors.push('Le formulaire contient un champ non autorisé');
  for (const field of fields) {
    const value = values[field.key];
    if ((value === undefined || value === null || value === '') && field.required) {
      errors.push(`Le champ « ${field.label} » est obligatoire`);
      continue;
    }
    if (value === undefined || value === null || value === '') continue;
    if (field.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) errors.push(`« ${field.label} » doit être un nombre`);
    if (field.type === 'boolean' && typeof value !== 'boolean') errors.push(`« ${field.label} » doit être un choix oui/non`);
    if (['text', 'textarea', 'date', 'select', 'phone', 'email'].includes(field.type) && typeof value !== 'string') errors.push(`« ${field.label} » doit être du texte`);
    if (field.type === 'select' && field.options && typeof value === 'string' && !field.options.includes(value)) errors.push(`Choix invalide pour « ${field.label} »`);
    if (field.type === 'email' && typeof value === 'string' && !z.string().email().safeParse(value).success) errors.push(`Adresse e-mail invalide pour « ${field.label} »`);
    if (field.type === 'phone' && typeof value === 'string' && !/^(?:\+241|241|0)[0-9]{7,8}$/.test(value)) errors.push(`Numéro gabonais invalide pour « ${field.label} »`);
  }
  return errors;
}

async function findPublishedModule(user: AuthUser, slug: string) {
  return prisma.moduleDefinition.findFirst({
    where: {
      slug,
      status: 'PUBLISHED',
      OR: user.role === RoleCode.SUPER_ADMIN
        ? [{ scope: 'GLOBAL' }, { scope: 'TENANT' }]
        : [{ scope: 'GLOBAL' }, { scope: 'TENANT', tenantId: user.tenantId }]
    }
  });
}

function isModuleAdmin(user: AuthUser, module: { adminUserId: string | null }) {
  return user.role === RoleCode.SUPER_ADMIN || module.adminUserId === user.sub;
}

function canAccessModuleData(user: AuthUser, module: { scope: string; tenantId: string | null }) {
  return module.scope === 'GLOBAL' || module.tenantId === user.tenantId;
}

async function hasModuleAccess(user: AuthUser, module: { id: string; adminUserId: string | null }) {
  if (user.role === RoleCode.SUPER_ADMIN || isModuleAdmin(user, module)) return true;
  const subscription = await prisma.userModuleSubscription.findUnique({
    where: {
      tenantId_userId_moduleId: {
        tenantId: user.tenantId,
        userId: user.sub,
        moduleId: module.id
      }
    },
    select: { active: true }
  });
  return subscription?.active === true;
}

function canManageModuleRecords(
  user: AuthUser,
  module: { adminUserId: string | null; definition: unknown },
  operation: keyof ModuleWorkflow['recordPermissions']
) {
  if (isModuleAdmin(user, module)) return true;
  const role = moduleRoleSchema.safeParse(user.role);
  if (!role.success) return false;
  const definition = module.definition as { [key: string]: unknown };
  const workflow = resolveModuleWorkflow(definition);
  return workflow.recordPermissions[operation].includes(role.data);
}

function canTransitionModuleRecord(
  user: AuthUser,
  module: { adminUserId: string | null; definition: unknown },
  from: string,
  to: string
) {
  if (isModuleAdmin(user, module)) return true;
  const role = moduleRoleSchema.safeParse(user.role);
  if (!role.success) return false;
  const workflow = resolveModuleWorkflow(module.definition);
  return workflow.transitions.some((transition) =>
    transition.from === from && transition.to === to && transition.roles.includes(role.data)
  );
}

app.post('/api/modules/:slug/access-requests', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (isModuleAdmin(user, module)) return res.status(400).json({ message: 'Vous administrez déjà ce module.' });

  const existing = await prisma.moduleAccessRequest.findUnique({
    where: {
      tenantId_userId_moduleId: {
        tenantId: user.tenantId,
        userId: user.sub,
        moduleId: module.id
      }
    }
  });
  if (existing?.status === 'APPROVED') {
    return res.status(409).json({ message: 'Votre accès à ce module est déjà approuvé.' });
  }
  if (existing?.status === 'PENDING') return res.json({ status: existing.status });

  const accessRequest = existing
    ? await prisma.moduleAccessRequest.update({
      where: { id: existing.id },
      data: { status: 'PENDING', requestedAt: new Date(), reviewedAt: null, reviewedById: null }
    })
    : await prisma.moduleAccessRequest.create({
      data: { tenantId: user.tenantId, userId: user.sub, moduleId: module.id }
    });
  await prisma.auditLog.create({
    data: {
      tenantId: user.tenantId,
      userId: user.sub,
      action: 'REQUEST_MODULE_ACCESS',
      entity: 'module_access_request',
      entityId: accessRequest.id,
      ipAddress: req.ip
    }
  });
  return res.status(201).json({ status: accessRequest.status });
});

app.get('/api/modules/:slug/access-requests', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!isModuleAdmin(user, module)) return res.status(403).json({ message: 'Action réservée à l’administrateur du module.' });

  const accessRequests = await prisma.moduleAccessRequest.findMany({
    where: { tenantId: user.tenantId, moduleId: module.id },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { requestedAt: 'desc' }
  });
  return res.json({ data: accessRequests });
});

app.patch('/api/modules/:slug/access-requests/:requestId', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const parsed = z.object({ status: z.enum(['APPROVED', 'REJECTED']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Statut de décision invalide.' });

  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const requestId = Array.isArray(req.params.requestId) ? req.params.requestId[0] : req.params.requestId;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!isModuleAdmin(user, module)) return res.status(403).json({ message: 'Action réservée à l’administrateur du module.' });

  const accessRequest = await prisma.moduleAccessRequest.findFirst({
    where: { id: requestId, tenantId: user.tenantId, moduleId: module.id },
    select: { id: true, status: true }
  });
  if (!accessRequest) return res.status(404).json({ message: 'Demande introuvable' });
  if (accessRequest.status !== 'PENDING') {
    return res.status(409).json({ message: 'Cette demande a déjà été traitée.' });
  }

  const updated = await prisma.moduleAccessRequest.updateMany({
    where: { id: accessRequest.id, status: 'PENDING' },
    data: { status: parsed.data.status, reviewedAt: new Date(), reviewedById: user.sub }
  });
  if (updated.count !== 1) return res.status(409).json({ message: 'Cette demande a déjà été traitée.' });

  await prisma.auditLog.create({
    data: {
      tenantId: user.tenantId,
      userId: user.sub,
      action: parsed.data.status === 'APPROVED' ? 'APPROVE_MODULE_ACCESS' : 'REJECT_MODULE_ACCESS',
      entity: 'module_access_request',
      entityId: accessRequest.id,
      ipAddress: req.ip
    }
  });
  return res.json({ id: accessRequest.id, status: parsed.data.status });
});

async function notifyModuleSubscribers(
  tenantId: string,
  actorId: string,
  module: { id: string },
  title: string,
  message: string
) {
  const subscriptions = await prisma.userModuleSubscription.findMany({
    where: { tenantId, moduleId: module.id, active: true },
    select: { userId: true }
  });
  const recipients = new Set(subscriptions.map((subscription) => subscription.userId));
  recipients.delete(actorId);
  if (recipients.size === 0) return;

  await prisma.notification.createMany({
    data: [...recipients].map((userId) => ({
      tenantId,
      userId,
      moduleId: module.id,
      title,
      message
    }))
  });
}

app.get('/api/modules/:slug/records', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!canAccessModuleData(user, module)) {
    return res.status(403).json({ message: 'Les données de cet espace restent privées à ses utilisateurs.' });
  }
  if (!await hasModuleAccess(user, module)) {
    return res.status(403).json({ message: 'Ajoutez ce module à votre espace pour y accéder.' });
  }
  const records = await prisma.moduleRecord.findMany({
    where: { tenantId: user.tenantId, moduleId: module.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 100
  });
  res.json({ data: records });
});

app.post('/api/modules/:slug/records', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!canAccessModuleData(user, module)) {
    return res.status(403).json({ message: 'Les données de cet espace restent privées à ses utilisateurs.' });
  }
  if (!await hasModuleAccess(user, module)) {
    return res.status(403).json({ message: 'Ajoutez ce module à votre espace pour y accéder.' });
  }
  if (!canManageModuleRecords(user, module, 'create')) {
    return res.status(403).json({ message: 'Vous ne pouvez pas ajouter d’éléments dans ce module.' });
  }
  const definition = module.definition as { fields?: DynamicField[] };
  const fields = definition.fields ?? [];
  const errors = validateDynamicRecord(fields, req.body?.data);
  if (errors.length) return res.status(400).json({ message: errors.join('. ') });
  const workflow = resolveModuleWorkflow(definition);
  const record = await prisma.moduleRecord.create({
    data: { tenantId: user.tenantId, moduleId: module.id, data: req.body.data, status: workflow.statuses[0].key }
  });
  await prisma.auditLog.create({
    data: { tenantId: user.tenantId, userId: user.sub, action: 'CREATE_MODULE_RECORD', entity: 'module_record', entityId: record.id, ipAddress: req.ip }
  });
  if (workflow.notifications.onCreate) {
    await notifyModuleSubscribers(user.tenantId, user.sub, module, module.name, 'Un nouvel élément a été ajouté.');
  }
  res.status(201).json(record);
});

app.patch('/api/modules/:slug/records/:recordId', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const recordId = Array.isArray(req.params.recordId) ? req.params.recordId[0] : req.params.recordId;
  const parsed = z.object({
    data: z.record(z.string(), z.unknown()).optional(),
    status: z.string().regex(/^[A-Z][A-Z0-9_]{1,39}$/).optional()
  }).strict().safeParse(req.body);
  if (!parsed.success || (parsed.data.data === undefined && parsed.data.status === undefined)) {
    return res.status(400).json({ message: 'Aucune modification valide à enregistrer.' });
  }

  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!canAccessModuleData(user, module)) {
    return res.status(403).json({ message: 'Les données de cet espace restent privées à ses utilisateurs.' });
  }
  if (!await hasModuleAccess(user, module)) {
    return res.status(403).json({ message: 'Ajoutez ce module à votre espace pour y accéder.' });
  }

  if (parsed.data.data !== undefined) {
    if (!canManageModuleRecords(user, module, 'update')) {
      return res.status(403).json({ message: 'Vous ne pouvez pas modifier les éléments de ce module.' });
    }
    const errors = validateDynamicRecord(
      (module.definition as { fields?: DynamicField[] }).fields ?? [],
      parsed.data.data
    );
    if (errors.length) return res.status(400).json({ message: errors.join('. ') });
  }

  const existing = await prisma.moduleRecord.findFirst({
    where: { id: recordId, tenantId: user.tenantId, moduleId: module.id, deletedAt: null },
    select: { id: true, status: true }
  });
  if (!existing) return res.status(404).json({ message: 'Enregistrement introuvable' });

  const workflow = resolveModuleWorkflow(module.definition);
  const nextStatus = parsed.data.status;
  if (nextStatus && nextStatus !== existing.status) {
    if (!workflow.statuses.some((status) => status.key === nextStatus)) {
      return res.status(400).json({ message: 'Cette étape n’existe pas dans le workflow du module.' });
    }
    if (!canTransitionModuleRecord(user, module, existing.status, nextStatus)) {
      return res.status(403).json({ message: 'Votre rôle ne peut pas effectuer cette transition.' });
    }
  }

  const record = await prisma.moduleRecord.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.data === undefined ? {} : { data: req.body.data }),
      ...(nextStatus === undefined ? {} : { status: nextStatus })
    }
  });
  await prisma.auditLog.create({
    data: {
      tenantId: user.tenantId,
      userId: user.sub,
      action: nextStatus && nextStatus !== existing.status ? 'CHANGE_MODULE_RECORD_STATUS' : 'UPDATE_MODULE_RECORD',
      entity: 'module_record',
      entityId: record.id,
      ipAddress: req.ip
    }
  });
  if (nextStatus && nextStatus !== existing.status && workflow.notifications.onStatusChange) {
    const targetLabel = workflow.statuses.find((status) => status.key === nextStatus)?.label ?? nextStatus;
    await notifyModuleSubscribers(
      user.tenantId,
      user.sub,
      module,
      module.name,
      `Un élément est passé à l’étape « ${targetLabel} ».`
    );
  }
  return res.json(record);
});

app.delete('/api/modules/:slug/records/:recordId', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const recordId = Array.isArray(req.params.recordId) ? req.params.recordId[0] : req.params.recordId;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!canAccessModuleData(user, module)) {
    return res.status(403).json({ message: 'Les données de cet espace restent privées à ses utilisateurs.' });
  }
  if (!await hasModuleAccess(user, module)) {
    return res.status(403).json({ message: 'Ajoutez ce module à votre espace pour y accéder.' });
  }
  if (!canManageModuleRecords(user, module, 'delete')) {
    return res.status(403).json({ message: 'Vous ne pouvez pas supprimer les éléments de ce module.' });
  }

  const existing = await prisma.moduleRecord.findFirst({
    where: { id: recordId, tenantId: user.tenantId, moduleId: module.id, deletedAt: null },
    select: { id: true }
  });
  if (!existing) return res.status(404).json({ message: 'Enregistrement introuvable' });

  await prisma.moduleRecord.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() }
  });
  await prisma.auditLog.create({
    data: { tenantId: user.tenantId, userId: user.sub, action: 'DELETE_MODULE_RECORD', entity: 'module_record', entityId: existing.id, ipAddress: req.ip }
  });
  return res.json({ ok: true });
});

app.patch('/api/modules/:slug/activate', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!canAccessModuleData(user, module)) {
    return res.status(403).json({ message: 'Vous ne pouvez pas vous abonner à un module privé d’un autre espace.' });
  }
  const subscription = await prisma.userModuleSubscription.upsert({
    where: { tenantId_userId_moduleId: { tenantId: user.tenantId, userId: user.sub, moduleId: module.id } },
    update: { active: true, subscribedAt: new Date(), unsubscribedAt: null },
    create: { tenantId: user.tenantId, userId: user.sub, moduleId: module.id, active: true }
  });
  await prisma.auditLog.create({ data: { tenantId: user.tenantId, userId: user.sub, action: 'SUBSCRIBE_MODULE', entity: 'module', entityId: module.id, ipAddress: req.ip } });
  res.json({ slug: module.slug, active: subscription.active });
});

app.patch('/api/modules/:slug/deactivate', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
  const module = await findPublishedModule(user, slug);
  if (!module) return res.status(404).json({ message: 'Module introuvable' });
  if (!canAccessModuleData(user, module)) {
    return res.status(403).json({ message: 'Vous ne pouvez pas vous désabonner d’un module privé d’un autre espace.' });
  }
  await prisma.userModuleSubscription.upsert({
    where: { tenantId_userId_moduleId: { tenantId: user.tenantId, userId: user.sub, moduleId: module.id } },
    update: { active: false, unsubscribedAt: new Date() },
    create: {
      tenantId: user.tenantId,
      userId: user.sub,
      moduleId: module.id,
      active: false,
      unsubscribedAt: new Date()
    }
  });
  await prisma.auditLog.create({ data: { tenantId: user.tenantId, userId: user.sub, action: 'UNSUBSCRIBE_MODULE', entity: 'module', entityId: module.id, ipAddress: req.ip } });
  res.json({ slug: module.slug, active: false });
});

app.get('/api/notifications', requireAuth, async (_req, res) => {
  const user = res.locals.user as AuthUser;
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { tenantId: user.tenantId, userId: user.sub },
      include: { module: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50
    }),
    prisma.notification.count({
      where: { tenantId: user.tenantId, userId: user.sub, readAt: null }
    })
  ]);
  res.json({
    data: notifications.map(({ module, ...notification }) => ({
      ...notification,
      moduleName: module?.name ?? null
    })),
    unreadCount
  });
});

app.patch('/api/notifications/:notificationId/read', requireAuth, async (req, res) => {
  const user = res.locals.user as AuthUser;
  const notificationId = Array.isArray(req.params.notificationId)
    ? req.params.notificationId[0]
    : req.params.notificationId;
  const notification = await prisma.notification.findFirst({
    where: { id: notificationId, tenantId: user.tenantId, userId: user.sub },
    select: { id: true, readAt: true }
  });
  if (!notification) return res.status(404).json({ message: 'Notification introuvable' });
  if (notification.readAt === null) {
    await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
  }
  res.json({ id: notification.id, read: true });
});

app.get('/api/dashboard', requireAuth, async (_req, res) => {
  res.json({
    encaissementsDuJour: 0,
    creances: 0,
    alertesStock: 0,
    rendezVousDuJour: 0
  });
});

app.post('/api/ai/chat', requireAuth, async (req, res) => {
  const parsed = aiChatSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Conversation invalide.' });
  }

  const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11435').replace(/\/+$/, '');
  const model = process.env.OLLAMA_MODEL ?? 'qwen3:8b';
  let response: Response;

  try {
    response = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          {
            role: 'system',
            content: 'Tu es l’assistant de SMG, une plateforme de gestion pour les entreprises au Gabon. Réponds en français, clairement et de façon utile. Tu peux expliquer comment utiliser les modules et donner des conseils généraux, mais tu n’as pas accès aux données privées de l’entreprise ni à son compte.'
          },
          ...parsed.data.messages
        ]
      })
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'TimeoutError') {
      return res.status(504).json({ message: 'La réponse de l’assistant a dépassé le délai autorisé. Réessaie avec une demande plus courte.' });
    }
    return res.status(503).json({ message: 'Le service IA local est indisponible. Vérifie que Ollama est démarré.' });
  }

  if (!response.ok) {
    return res.status(502).json({ message: `Ollama a refusé la demande (HTTP ${response.status}). Vérifie que le modèle « ${model} » est installé.` });
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    return res.status(502).json({ message: 'Le service IA a renvoyé une réponse illisible.' });
  }

  const parsedResponse = ollamaChatResponseSchema.safeParse(result);
  if (!parsedResponse.success) {
    return res.status(502).json({ message: 'Le service IA a renvoyé une réponse vide ou invalide.' });
  }

  return res.json({ message: parsedResponse.data.message.content });
});

app.listen(port, () => console.log(`SMG API disponible sur http://localhost:${port}`));
