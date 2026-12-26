import { Router } from 'express';
import { db } from '../db/database.ts';
import {
  hashPassword,
  recordAudit,
  requireAuth,
  requirePermission,
  signAuthToken,
  toPublicUser,
  verifyPassword,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { ROLE_DEFINITIONS } from '../utils/rbac.ts';
import {
  CreateUserSchema,
  LoginSchema,
  RegisterSchema,
  SetupAdminSchema,
  UpdateUserRoleSchema,
} from '../utils/validation.ts';

const router = Router();

router.get('/setup-status', async (_req, res, next) => {
  try {
    const adminCount = await db.countAdmins();
    const envPasscodeSet = Boolean(process.env.ADMIN_SETUP_PASSWORD?.trim());
    res.json({
      requiresAdminSetup: adminCount === 0 && !envPasscodeSet,
      adminConfigured: adminCount > 0 || envPasscodeSet,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/setup-admin', async (req, res, next) => {
  try {
    const envPasscodeSet = Boolean(process.env.ADMIN_SETUP_PASSWORD?.trim());
    if (envPasscodeSet) {
      res.status(403).json({
        error: 'Initial admin setup is disabled because ADMIN_SETUP_PASSWORD is configured.',
      });
      return;
    }

    const adminCount = await db.countAdmins();
    if (adminCount > 0) {
      res.status(409).json({
        error: 'Administrator account has already been configured. Please sign in.',
      });
      return;
    }

    const parsed = SetupAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
      return;
    }

    const existing = await db.findUserByEmail(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await db.createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: 'admin',
      status: 'active',
    });

    await db.addAuditLog({
      actorName: user.name,
      actorEmail: user.email,
      actorRole: 'admin',
      action: 'admin.initialized',
      entityType: 'User',
      entityId: user.id,
      summary: 'Initialized primary administrator account',
    });

    const publicUser = toPublicUser(user);
    const token = signAuthToken(publicUser);
    res.status(201).json({ user: publicUser, token });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
      return;
    }

    const existing = await db.findUserByEmail(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await db.createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: 'customer',
      status: 'active',
      phone: parsed.data.phone || undefined,
    });

    await db.createCustomer({
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: parsed.data.phone || '',
      savedDesignIds: [],
    });

    const publicUser = toPublicUser(user);
    const token = signAuthToken(publicUser);
    res.status(201).json({ user: publicUser, token });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email or password.' });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    const envAdminPass = process.env.ADMIN_SETUP_PASSWORD?.trim();
    const envAdminEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@aurelia-atelier.example').toLowerCase();
    if (envAdminPass && email === envAdminEmail && password === envAdminPass) {
      let adminUser = await db.findUserByEmail(envAdminEmail);
      if (!adminUser) {
        const passwordHash = await hashPassword(envAdminPass);
        adminUser = await db.createUser({
          name: 'Store Administrator',
          email: envAdminEmail,
          passwordHash,
          role: 'admin',
          status: 'active',
        });
      }
      const publicUser = toPublicUser(adminUser);
      const token = signAuthToken(publicUser);
      res.json({ user: publicUser, token });
      return;
    }

    const user = await db.findUserByEmail(email);
    if (!user || user.status !== 'active') {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const publicUser = toPublicUser(user);
    const token = signAuthToken(publicUser);
    res.json({ user: publicUser, token });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.get('/roles', requireAuth, requirePermission('dashboard.view'), (_req, res) => {
  res.json({ roles: ROLE_DEFINITIONS });
});

router.get('/users', requireAuth, requirePermission('users.manage'), async (_req, res, next) => {
  try {
    const users = await db.listUsers();
    res.json({ users: users.map(toPublicUser) });
  } catch (err) {
    next(err);
  }
});

router.post('/users', requireAuth, requirePermission('users.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user details.' });
      return;
    }

    const existing = await db.findUserByEmail(parsed.data.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const created = await db.createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: parsed.data.role,
      status: 'active',
      phone: parsed.data.phone || undefined,
    });

    await recordAudit(
      req,
      'user.created',
      'User',
      `Created user ${created.email} with role ${created.role}`,
      created.id
    );
    res.status(201).json({ user: toPublicUser(created) });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/users/:id/role',
  requireAuth,
  requirePermission('users.manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = UpdateUserRoleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid role update.' });
        return;
      }

      const targetId = String(req.params.id);
      if (req.user?.id === targetId && parsed.data.status === 'inactive') {
        res.status(400).json({ error: 'You cannot deactivate your own active session account.' });
        return;
      }
      if (req.user?.id === targetId && parsed.data.role && parsed.data.role !== 'admin') {
        res.status(400).json({ error: 'You cannot remove your own administrator role.' });
        return;
      }

      const updated = await db.updateUserRole(targetId, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      await recordAudit(
        req,
        'user.updated',
        'User',
        `Updated ${updated.email} (role: ${updated.role}, status: ${updated.status})`,
        updated.id
      );
      res.json({ user: toPublicUser(updated) });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
