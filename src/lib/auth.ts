import { cookies } from 'next/headers'
import crypto from 'crypto'
import { db } from '@/lib/db'
import type { SafeUser } from '@/lib/types'
import type { Role } from '@prisma/client'

const SESSION_COOKIE = 'tgbd_session'
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7

function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const computed = crypto.scryptSync(password, salt, 64).toString('hex')
  return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(hash, 'hex'))
}

export function validatePassword(password: string): { ok: boolean; message?: string } {
  if (!password || password.length < 8) return { ok: false, message: 'Password must be at least 8 characters' }
  if (password.length > 128) return { ok: false, message: 'Password is too long' }
  if (!/[A-Z]/.test(password)) return { ok: false, message: 'Password must contain at least one uppercase letter' }
  if (!/[a-z]/.test(password)) return { ok: false, message: 'Password must contain at least one lowercase letter' }
  if (!/[0-9]/.test(password)) return { ok: false, message: 'Password must contain at least one number' }
  const weak = ['password', 'password1', 'Password1', '12345678', 'qwerty', 'abc123']
  if (weak.includes(password)) return { ok: false, message: 'This password is too common.' }
  return { ok: true }
}

export async function destroyAllUserSessions(userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } }).catch(() => {})
}

export async function createSession(userId: string, opts?: { ip?: string; userAgent?: string }): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await db.session.create({ data: { userId, token: hashToken(token), expiresAt, ip: opts?.ip, userAgent: opts?.userAgent } })
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', expires: expiresAt })
  return token
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (token) { await db.session.deleteMany({ where: { token: hashToken(token) } }).catch(() => {}) }
  cookieStore.delete(SESSION_COOKIE)
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null
  const session = await db.session.findUnique({ where: { token: hashToken(token) }, include: { user: true } })
  if (!session) return null
  if (session.expiresAt < new Date()) { await db.session.delete({ where: { id: session.id } }).catch(() => {}); return null }
  const u = session.user
  return { id: u.id, email: u.email, name: u.name, role: u.role, phone: u.phone, avatarUrl: u.avatarUrl, jobTitle: u.jobTitle, department: u.department, customerId: u.customerId, partnerId: u.partnerId, status: u.status }
}

const STAFF_ROLES: Role[] = ['SUPER_ADMIN', 'GENERAL_MANAGER', 'SALES_MANAGER', 'SALES_AGENT', 'FLIGHT_AGENT', 'VISA_OFFICER', 'TOUR_OPERATOR', 'ACCOUNTANT', 'CUSTOMER_SUPPORT']
export function isStaff(role: Role) { return STAFF_ROLES.includes(role) }
export function canAccessAdmin(role: Role) { return STAFF_ROLES.includes(role) }
export function requireRole(user: SafeUser | null, ...roles: Role[]) { if (!user || !roles.includes(user.role)) throw new Error('Forbidden') }

const SCOPE_MATRIX: Record<Role, string[]> = {
  SUPER_ADMIN: ['*'],
  GENERAL_MANAGER: ['leads', 'customers', 'bookings', 'quotations', 'visa', 'payments', 'expenses', 'suppliers', 'packages', 'content', 'blog', 'staff', 'reports', 'integrations', 'settings', 'audit', 'hajj-umrah'],
  SALES_MANAGER: ['leads', 'customers', 'bookings', 'quotations', 'packages', 'reports'],
  SALES_AGENT: ['leads', 'customers', 'bookings', 'quotations', 'packages'],
  FLIGHT_AGENT: ['leads', 'customers', 'bookings', 'suppliers'],
  VISA_OFFICER: ['leads', 'customers', 'visa', 'documents'],
  TOUR_OPERATOR: ['leads', 'customers', 'packages', 'bookings', 'suppliers'],
  ACCOUNTANT: ['payments', 'expenses', 'invoices', 'suppliers', 'reports'],
  CUSTOMER_SUPPORT: ['leads', 'customers', 'bookings', 'notifications'],
  B2B_PARTNER: ['partner-portal'],
  CUSTOMER: ['customer-portal'],
}
export function canAccessScope(role: Role, scope: string): boolean {
  const allowed = SCOPE_MATRIX[role] || []
  return allowed.includes('*') || allowed.includes(scope)
}
