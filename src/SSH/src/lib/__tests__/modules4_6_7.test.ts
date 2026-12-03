import { describe, it, expect, vi, beforeEach } from 'vitest'
import { generateGuruStructuredData, slugifyGuruName } from '../api/gurus'
import {
  calculateQuizPercentage,
  gradeQuizAttempt,
  publishQuizToBatch,
} from '../api/quizzes'

const mockFrom = vi.fn()

vi.mock('../supabase', () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}))

describe('Modules 4, 6 & 7', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('generates JSON-LD Person structured data for a Guru profile', () => {
    const ld = generateGuruStructuredData({
      id: 'g-1',
      slug: slugifyGuruName('Acharya Ramakrishna'),
      full_name: 'Acharya Ramakrishna',
      email: 'guru@eyogi.org',
      photo_url: 'https://example.com/guru.jpg',
      bio: 'Sanskrit & Vedanta scholar.',
      credentials: [{ title: 'Acharya', institution: 'Vedic Vidyapeeth', year: '2016' }],
      achievements: ['Gold Medalist'],
      teaching_specialties: ['Sanskrit', 'Bhagavad Gita'],
      extracurricular: ['Seva'],
      sort_order: 1,
      is_active: true,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    })

    expect(ld['@type']).toBe('Person')
    expect(ld.name).toBe('Acharya Ramakrishna')
    expect(ld.jobTitle).toBe('Sanskrit, Bhagavad Gita')
    expect(ld.alumniOf).toEqual([{ '@type': 'EducationalOrganization', name: 'Vedic Vidyapeeth' }])
  })

  it('blocks publishing a quiz to an inactive batch', async () => {
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: 'batch-1', is_active: false, status: 'archived' },
            error: null,
          }),
        }),
      }),
    })

    const res = await publishQuizToBatch('quiz-1', 'batch-1')
    expect(res.error).toBe('Quizzes can only be sent to active batches')
  })

  it('calculates quiz percentage and awards badge only when score > 80%', async () => {
    expect(
      calculateQuizPercentage([
        { question_id: '1', answer: 'A', isCorrect: true },
        { question_id: '2', answer: 'B', isCorrect: true },
        { question_id: '3', answer: 'C', isCorrect: true },
        { question_id: '4', answer: 'D', isCorrect: true },
        { question_id: '5', answer: 'E', isCorrect: false },
      ]),
    ).toBe(80)

    const insertBadgeMock = vi.fn().mockResolvedValue({ error: null })
    mockFrom.mockImplementation((table: string) => {
      if (table === 'quiz_attempts') {
        return {
          update: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: { student_id: 'stu-1', quiz_id: 'quiz-1' },
                  error: null,
                }),
              }),
            }),
          }),
        }
      }
      if (table === 'student_badges') {
        return { insert: insertBadgeMock }
      }
      return {}
    })

    // 5/5 = 100% (> 80%) -> awards badge
    const high = await gradeQuizAttempt({
      attemptId: 'att-1',
      gradedAnswers: [
        { question_id: '1', answer: 'A', isCorrect: true },
        { question_id: '2', answer: 'B', isCorrect: true },
      ],
    })
    expect(high.percentage).toBe(100)
    expect(high.badgeAwarded).toBe(true)
    expect(insertBadgeMock).toHaveBeenCalledTimes(1)

    // 4/5 = 80% (not strictly > 80%) -> no badge
    insertBadgeMock.mockClear()
    const exact80 = await gradeQuizAttempt({
      attemptId: 'att-2',
      gradedAnswers: [
        { question_id: '1', answer: 'A', isCorrect: true },
        { question_id: '2', answer: 'B', isCorrect: true },
        { question_id: '3', answer: 'C', isCorrect: true },
        { question_id: '4', answer: 'D', isCorrect: true },
        { question_id: '5', answer: 'E', isCorrect: false },
      ],
    })
    expect(exact80.percentage).toBe(80)
    expect(exact80.badgeAwarded).toBe(false)
    expect(insertBadgeMock).not.toHaveBeenCalled()
  })
})
