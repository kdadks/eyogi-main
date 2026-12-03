import { describe, expect, it } from 'vitest'
import { DEFAULT_FEATURE_CATALOG, isFeatureActive } from '../featureFlags'

describe('Module 12: featureFlags', () => {
  it('evaluates enabled feature with no visible_from as active', () => {
    expect(isFeatureActive({ is_enabled: true, visible_from: null })).toBe(true)
  })

  it('evaluates disabled feature as inactive', () => {
    expect(isFeatureActive({ is_enabled: false, visible_from: null })).toBe(false)
  })

  it('evaluates feature with future visible_from as inactive until go-live time', () => {
    const now = new Date('2026-12-03T10:00:00Z')
    expect(
      isFeatureActive({ is_enabled: true, visible_from: '2026-12-04T10:00:00Z' }, now),
    ).toBe(false)
    expect(
      isFeatureActive({ is_enabled: true, visible_from: '2026-12-02T10:00:00Z' }, now),
    ).toBe(true)
  })

  it('includes live_course_schedule toggleable for public and all authenticated roles', () => {
    const liveSchedule = DEFAULT_FEATURE_CATALOG.find(
      (f) => f.feature_key === 'live_course_schedule',
    )
    expect(liveSchedule).toBeDefined()
    expect(liveSchedule?.defaultRoles).toContain('public')
    expect(liveSchedule?.defaultRoles).toContain('student')
    expect(liveSchedule?.defaultRoles).toContain('parent')
    expect(liveSchedule?.defaultRoles).toContain('teacher')
    expect(liveSchedule?.defaultRoles).toContain('teacher_admin')
    expect(liveSchedule?.defaultRoles).toContain('business_admin')
    expect(liveSchedule?.defaultRoles).toContain('admin')
  })
})
