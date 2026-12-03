import { describe, it, expect } from 'vitest'
import { getDashboardPathForRole, getRoleLabel, ALL_ASSIGNABLE_ROLES } from '../api/userRoles'

describe('userRoles helpers', () => {
  it('maps every assignable role including teacher_admin to its dashboard path', () => {
    expect(getDashboardPathForRole('student')).toBe('/dashboard/student')
    expect(getDashboardPathForRole('parent')).toBe('/dashboard/parent')
    expect(getDashboardPathForRole('teacher')).toBe('/dashboard/teacher')
    expect(getDashboardPathForRole('teacher_admin')).toBe('/dashboard/teacher_admin')
    expect(getDashboardPathForRole('business_admin')).toBe('/admin/dashboard')
    expect(getDashboardPathForRole('admin')).toBe('/admin/dashboard')
    expect(getDashboardPathForRole('super_admin')).toBe('/admin/dashboard')
  })

  it('returns human-readable labels for all assignable roles', () => {
    expect(getRoleLabel('teacher_admin')).toBe('Teacher Admin')
    expect(getRoleLabel('teacher')).toBe('Teacher (Guru)')
    expect(getRoleLabel('business_admin')).toBe('Business Admin')
    expect(ALL_ASSIGNABLE_ROLES.map((r) => r.value)).toContain('teacher_admin')
  })
})
