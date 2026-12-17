// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { generateGuruStructuredData, slugifyGuruName } from '../api/gurus'
import {
  calculateQuizPercentage,
  createQuizWithQuestions,
  getPublishedQuizzesForStudents,
  gradeQuizAttempt,
  publishQuizToBatch,
  publishQuizWithNotifications,
} from '../api/quizzes'
import { getTeacherAvailability } from '../api/schedules'
import QuizRunnerPage from '../../pages/QuizRunnerPage'

const mockFrom = vi.fn()
const mockSendEmail = vi.fn().mockResolvedValue(true)

vi.mock('../supabase', () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}))

vi.mock('../email-service', () => ({
  sendEmailViaAPI: (...args: unknown[]) => mockSendEmail(...args),
}))

vi.mock('../../contexts/WebsiteAuthContext', () => ({
  useWebsiteAuth: () => ({
    user: { id: 'stu-1', role: 'student', full_name: 'Riya Sharma' },
  }),
}))

vi.mock('../../contexts/MultiRoleContext', () => ({
  useOptionalMultiRole: () => null,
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

  it('Module 9: returns decrypted teacher name & teacher_code on availability slots (never UUID fallback)', async () => {
    mockFrom
      .mockReturnValueOnce({
        select: () => ({
          order: () => ({
            order: () => ({
              order: () => ({
                order: async () => ({
                  data: [
                    {
                      id: 'slot-1',
                      teacher_id: '550e8400-e29b-41d4-a716-446655440000',
                      is_recurring: true,
                      day_of_week: 2,
                      start_time: '18:00:00',
                      end_time: '19:30:00',
                      is_available: true,
                      teacher: null,
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          in: async () => ({
            data: [
              {
                id: '550e8400-e29b-41d4-a716-446655440000',
                full_name: 'Acharya Dev',
                email: 'dev@eyogi.ie',
                teacher_code: 'TCH-2026-004',
              },
            ],
            error: null,
          }),
        }),
      })

    const slots = await getTeacherAvailability()
    expect(slots).toHaveLength(1)
    expect(slots[0].teacher).toMatchObject({
      full_name: 'Acharya Dev',
      teacher_code: 'TCH-2026-004',
    })
  })

  it('Module 7 Industry-Grade: supports standalone quizzes, parent email deep links, wrong-answer correct key & QuizRunnerPage graded review', async () => {
    // 1. Standalone quiz creation (not tied to any course)
    mockFrom
      .mockReturnValueOnce({
        insert: () => ({
          select: () => ({
            single: async () => ({
              data: {
                id: 'quiz-standalone-1',
                course_id: null,
                is_standalone: true,
                teacher_id: 'teacher-1',
                title: 'Sanatana Dharma Basics',
                passing_score: 70,
                status: 'Draft',
              },
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        insert: async () => ({ error: null }),
      })

    const created = await createQuizWithQuestions({
      course_id: null,
      is_standalone: true,
      teacher_id: 'teacher-1',
      title: 'Sanatana Dharma Basics',
      questions: [
        {
          question_text: 'Who composed the Mahabharata?',
          question_type: 'mcq',
          options: ['Vyasa', 'Valmiki'],
          correct_answer: 'Vyasa',
          points: 2,
        },
      ],
    })
    expect(created.data?.id).toBe('quiz-standalone-1')

    // 2. Publish with Parent Email Deep Link Dispatch
    const standaloneQuizRow = {
      id: 'quiz-standalone-1',
      course_id: null,
      is_standalone: true,
      target_audience: 'all_students',
      target_student_ids: [],
      teacher_id: 'teacher-1',
      title: 'Sanatana Dharma Basics',
      passing_score: 70,
      status: 'Published',
      questions: [
        {
          id: 'q-1',
          quiz_id: 'quiz-standalone-1',
          question_text: 'Who composed the Mahabharata?',
          question_type: 'mcq',
          options: ['Vyasa', 'Valmiki'],
          correct_answer: 'Vyasa',
          points: 2,
          sort_order: 0,
        },
      ],
    }

    mockFrom.mockImplementation((table: string) => {
      if (table === 'quizzes') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: standaloneQuizRow, error: null }),
            }),
            order: () => ({
              eq: async () => ({ data: [standaloneQuizRow], error: null }),
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({ data: standaloneQuizRow, error: null }),
              }),
            }),
          }),
        }
      }
      if (table === 'profiles') {
        return {
          select: (cols: string) => {
            if (cols === 'id') {
              return {
                eq: () => ({
                  eq: async () => ({ data: [{ id: 'stu-1' }], error: null }),
                }),
              }
            }
            return {
              in: async (_col: string, ids: string[]) => ({
                data: ids.includes('parent-1')
                  ? [{ id: 'parent-1', full_name: 'Meera Sharma', email: 'parent@example.ie' }]
                  : [
                      {
                        id: 'stu-1',
                        full_name: 'Riya Sharma',
                        email: 'riya@example.ie',
                        parent_id: 'parent-1',
                        parent_guardian_email: 'parent@example.ie',
                      },
                    ],
                error: null,
              }),
            }
          },
        }
      }
      if (table === 'parent_child_relationships') {
        return { select: () => ({ in: async () => ({ data: [], error: null }) }) }
      }
      if (table === 'quiz_attempts') {
        return {
          select: () => ({
            order: () => ({
              eq: () => ({
                eq: async () => ({
                  data: [
                    {
                      id: 'att-graded',
                      quiz_id: 'quiz-standalone-1',
                      student_id: 'stu-1',
                      status: 'Graded',
                      score: 0,
                      passed: false,
                      teacher_feedback: 'Review scriptural authors.',
                      answers: [
                        {
                          question_id: 'q-1',
                          answer: 'Valmiki',
                          isCorrect: false,
                          correct_answer: 'Vyasa',
                          teacher_comment: 'Valmiki wrote the Ramayana.',
                        },
                      ],
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        }
      }
      return {}
    })

    const pubRes = await publishQuizWithNotifications({
      quizId: 'quiz-standalone-1',
      targetAudience: 'all_students',
      notifyParents: true,
      baseUrl: 'https://www.eyogigurukul.com/ssh-app',
    })
    expect(pubRes.sentCount).toBeGreaterThanOrEqual(1)
    expect(mockSendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'parent@example.ie',
        htmlBody: expect.stringContaining('https://www.eyogigurukul.com/ssh-app/quizzes/quiz-standalone-1?studentId=stu-1'),
      }),
    )

    // 3. Visible in Student/Parent Portal even when not tied to a course
    const visible = await getPublishedQuizzesForStudents({
      studentIds: ['stu-1'],
      allowedCourseIds: new Set(),
      allowedBatchIds: new Set(),
    })
    expect(visible.map((q) => q.id)).toContain('quiz-standalone-1')

    // 4. Student opens deep link & sees marking + teacher-supplied correct answer
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/quizzes/quiz-standalone-1?studentId=stu-1'] },
          React.createElement(
            Routes,
            null,
            React.createElement(Route, {
              path: '/quizzes/:quizId',
              element: React.createElement(QuizRunnerPage),
            }),
          ),
        ),
      )
    })

    expect(container.textContent).toContain('Sanatana Dharma Basics')
    expect(container.textContent).toContain('Incorrect')
    expect(container.textContent).toContain('Correct Answer: Vyasa')
    expect(container.textContent).toContain('Valmiki wrote the Ramayana.')

    act(() => {
      root.unmount()
    })
    container.remove()
  })
})
