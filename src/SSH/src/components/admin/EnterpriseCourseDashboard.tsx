import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AcademicCapIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DocumentArrowDownIcon,
  MagnifyingGlassIcon,
  QueueListIcon,
  UsersIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { getEnterpriseCourseSummaries } from '../../lib/api/courseExecutive'
import { getReceiptTemplates } from '../../lib/api/receipts'
import {
  computeCourseOverviewTotals,
  downloadEnterpriseCourseOverviewPDF,
} from '../../lib/pdf/courseOverviewPdf'
import type { EnterpriseCourseSummary, ReceiptTemplate } from '../../types/finance'

const EnterpriseCourseDashboard: React.FC = () => {
  const [courses, setCourses] = useState<EnterpriseCourseSummary[]>([])
  const [templates, setTemplates] = useState<ReceiptTemplate[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [exportingPdf, setExportingPdf] = useState(false)
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'snapshot' | 'detailed'>('snapshot')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      getEnterpriseCourseSummaries(),
      getReceiptTemplates().catch(() => [] as ReceiptTemplate[]),
    ])
      .then(([data, tpls]) => {
        if (!active) return
        setCourses(data)
        setTemplates(tpls)
        const preferred = tpls.find((t) => t.is_active) || tpls[0]
        if (preferred) setSelectedTemplateId(preferred.id)
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : 'Failed to load course executive view')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase()
    return courses.filter((c) => {
      if (statusFilter === 'active' && !c.is_active) return false
      if (statusFilter === 'inactive' && c.is_active) return false
      if (!q) return true
      return (
        c.title.toLowerCase().includes(q) ||
        c.course_number.toLowerCase().includes(q) ||
        c.gurukul_name.toLowerCase().includes(q)
      )
    })
  }, [courses, search, statusFilter])

  const totals = useMemo(() => computeCourseOverviewTotals(filteredCourses), [filteredCourses])

  const selectedTemplate = useMemo(
    () =>
      templates.find((t) => t.id === selectedTemplateId) ||
      templates.find((t) => t.is_active) ||
      templates[0] ||
      null,
    [templates, selectedTemplateId],
  )

  const handleExportPdf = async () => {
    if (exportingPdf) return
    setExportingPdf(true)
    try {
      await downloadEnterpriseCourseOverviewPDF(
        filteredCourses,
        {
          viewMode,
          statusFilter,
          searchQuery: search,
        },
        selectedTemplate,
      )
      toast.success('Course overview PDF exported')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export PDF')
    } finally {
      setExportingPdf(false)
    }
  }

  const exportCsv = () => {
    const headers = [
      'Course Number',
      'Course Title',
      'Gurukul',
      'Level',
      'Active Batches',
      'Total Batches',
      'Approved Enrollments',
      'Total Capacity',
      'Capacity Utilization %',
      'Completed Classes',
      'Total Classes',
      'Attendance Rate %',
    ]
    const rows = filteredCourses.map((c) => [
      c.course_number,
      `"${c.title.replace(/"/g, '""')}"`,
      `"${c.gurukul_name.replace(/"/g, '""')}"`,
      c.level,
      c.active_batches,
      c.total_batches,
      c.approved_enrollments,
      c.total_capacity,
      c.capacity_utilization,
      c.completed_classes,
      c.total_classes,
      c.attendance_rate,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `eyogi-enterprise-courses-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Enterprise course snapshot exported')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Enterprise Course Executive Dashboard
          </h1>
          <p className="text-sm text-gray-600">
            Single-snapshot &amp; detailed drill-down across all courses, batches, enrollments,
            classes, and student attendance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('snapshot')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                viewMode === 'snapshot'
                  ? 'bg-white text-orange-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Executive Snapshot
            </button>
            <button
              type="button"
              onClick={() => setViewMode('detailed')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                viewMode === 'detailed'
                  ? 'bg-white text-orange-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Detailed Batch &amp; Student View
            </button>
          </div>
          {templates.length > 0 && (
            <select
              aria-label="Receipt PDF branding template"
              value={selectedTemplate?.id || ''}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs bg-white text-gray-700"
              title="Receipt Management PDF Template"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  Template: {tpl.name}
                  {tpl.is_active ? ' (Active)' : ''}
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <DocumentArrowDownIcon className="h-4 w-4 mr-1.5" />
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={handleExportPdf}
            disabled={loading || exportingPdf || filteredCourses.length === 0}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            <DocumentArrowDownIcon className="h-4 w-4 mr-1.5" />
            {exportingPdf ? 'Generating PDF...' : 'Export PDF'}
          </Button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <AcademicCapIcon className="h-4 w-4 text-orange-600" />
            <span>Courses</span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{totals.totalCourses}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <QueueListIcon className="h-4 w-4 text-indigo-600" />
            <span>Batches</span>
          </div>
          <p className="text-2xl font-extrabold text-indigo-600 mt-1">
            {totals.activeBatches} / {totals.totalBatches}
          </p>
          <p className="text-[11px] text-gray-500">Active / Total</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <UsersIcon className="h-4 w-4 text-emerald-600" />
            <span>Enrollments</span>
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{totals.totalEnrollments}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <CalendarDaysIcon className="h-4 w-4 text-blue-600" />
            <span>Classes</span>
          </div>
          <p className="text-2xl font-extrabold text-blue-600 mt-1">
            {totals.completedClasses} / {totals.totalClasses}
          </p>
          <p className="text-[11px] text-gray-500">Completed / Scheduled</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <CheckCircleIcon className="h-4 w-4 text-amber-600" />
            <span>Attendance</span>
          </div>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">
            {totals.overallAttendance}%
          </p>
          <p className="text-[11px] text-gray-500">Overall across courses</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by course title, code, or Gurukul..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <select
          aria-label="Filter by course status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Courses</option>
          <option value="active">Active Courses Only</option>
          <option value="inactive">Inactive Courses Only</option>
        </select>
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-gray-500">
          Aggregating enterprise course metrics...
        </div>
      ) : viewMode === 'snapshot' ? (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Course</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600">Gurukul</th>
                  <th className="px-4 py-3 text-center font-semibold text-gray-600">Batches</th>
                  <th className="px-4 py-3 text-center font-semibold text-gray-600">Enrollments</th>
                  <th className="px-4 py-3 text-center font-semibold text-gray-600">Classes</th>
                  <th className="px-4 py-3 text-center font-semibold text-gray-600">Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredCourses.map((c) => {
                  const isExpanded = expandedCourseId === c.course_id
                  return (
                    <React.Fragment key={c.course_id}>
                      <tr
                        className="hover:bg-orange-50/40 cursor-pointer"
                        onClick={() =>
                          setExpandedCourseId(isExpanded ? null : c.course_id)
                        }
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDownIcon className="h-4 w-4 text-gray-400 shrink-0" />
                            ) : (
                              <ChevronRightIcon className="h-4 w-4 text-gray-400 shrink-0" />
                            )}
                            <div>
                              <div className="font-bold text-gray-900">{c.title}</div>
                              <div className="text-xs text-gray-500">
                                {c.course_number} • <span className="capitalize">{c.level}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{c.gurukul_name}</td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-semibold text-indigo-700">{c.active_batches}</span>
                          <span className="text-gray-400"> / {c.total_batches}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="font-semibold text-gray-900">
                            {c.approved_enrollments}
                            {c.total_capacity > 0 && (
                              <span className="text-gray-400 font-normal">
                                {' '}
                                / {c.total_capacity}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            {c.capacity_utilization}% utilized
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-semibold text-gray-900">{c.completed_classes}</span>
                          <span className="text-gray-400"> / {c.total_classes}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge
                            className={
                              c.attendance_rate >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.attendance_rate >= 50
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-gray-100 text-gray-600'
                            }
                          >
                            {c.attendance_rate}%
                          </Badge>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-gray-50">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="text-xs font-semibold text-gray-700 mb-2">
                              Batch Breakdown ({c.batches.length})
                            </div>
                            {c.batches.length === 0 ? (
                              <p className="text-xs text-gray-500">
                                No batches assigned to this course yet.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {c.batches.map((b) => (
                                  <div
                                    key={b.batch_id}
                                    className="bg-white rounded-lg border border-gray-200 p-3 text-xs space-y-1"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-gray-900">{b.batch_name}</span>
                                      <Badge variant="outline">{b.status}</Badge>
                                    </div>
                                    <div className="text-gray-500">
                                      Enrolled: {b.enrolled_count} / {b.max_students}
                                    </div>
                                    <div className="text-gray-500">
                                      Classes: {b.classes_completed} / {b.classes_total}
                                    </div>
                                    <div className="text-gray-600 font-medium">
                                      Attendance: {b.attendance_rate}% ({b.attendance_present}/
                                      {b.attendance_marked})
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredCourses.map((c) => (
            <div
              key={c.course_id}
              className="bg-white rounded-xl border border-gray-200 p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{c.title}</h3>
                  <p className="text-xs text-gray-500">
                    {c.course_number} • {c.gurukul_name} •{' '}
                    <span className="capitalize">{c.level}</span> •{' '}
                    <span className="capitalize">{c.delivery_method}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge className="bg-indigo-100 text-indigo-800">
                    {c.active_batches}/{c.total_batches} Batches
                  </Badge>
                  <Badge className="bg-emerald-100 text-emerald-800">
                    {c.approved_enrollments} Enrollments
                  </Badge>
                  <Badge className="bg-blue-100 text-blue-800">
                    {c.completed_classes}/{c.total_classes} Classes
                  </Badge>
                  <Badge className="bg-amber-100 text-amber-800">
                    {c.attendance_rate}% Attendance
                  </Badge>
                </div>
              </div>

              {c.batches.length === 0 ? (
                <p className="text-xs text-gray-500">No batches assigned to this course yet.</p>
              ) : (
                <div className="space-y-4">
                  {c.batches.map((b) => (
                    <div
                      key={b.batch_id}
                      className="rounded-lg border border-gray-200 bg-gray-50/70 p-4 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-gray-900">{b.batch_name}</span>
                          <Badge variant="outline">{b.status}</Badge>
                        </div>
                        <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                          <span>
                            Dates: {b.start_date || '—'} to {b.end_date || '—'}
                          </span>
                          <span>
                            Students: <strong>{b.enrolled_count}</strong>/{b.max_students}
                          </span>
                          <span>
                            Classes: <strong>{b.classes_completed}</strong>/{b.classes_total}
                          </span>
                          <span>
                            Attendance: <strong>{b.attendance_rate}%</strong> ({b.attendance_present}/
                            {b.attendance_marked})
                          </span>
                        </div>
                      </div>

                      {b.students.length === 0 ? (
                        <p className="text-xs text-gray-500 italic">
                          No students assigned to this batch.
                        </p>
                      ) : (
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                          <table className="min-w-full divide-y divide-gray-200 text-xs">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="px-3 py-2 text-left font-semibold text-gray-600">
                                  Student Name
                                </th>
                                <th className="px-3 py-2 text-left font-semibold text-gray-600">
                                  Age
                                </th>
                                <th className="px-3 py-2 text-left font-semibold text-gray-600">
                                  Location
                                </th>
                                <th className="px-3 py-2 text-right font-semibold text-gray-600">
                                  Attendance
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {b.students.map((st) => (
                                <tr key={st.student_id} className="hover:bg-gray-50">
                                  <td className="px-3 py-2 font-medium text-gray-900">
                                    {st.full_name}
                                  </td>
                                  <td className="px-3 py-2 text-gray-700">
                                    {st.age !== null ? `${st.age} yrs` : '—'}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600">{st.location}</td>
                                  <td className="px-3 py-2 text-right">
                                    {st.attendance_marked > 0 ? (
                                      <Badge
                                        className={
                                          st.attendance_rate >= 80
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : st.attendance_rate >= 50
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-red-100 text-red-800'
                                        }
                                      >
                                        {st.attendance_rate}% ({st.attendance_present}/
                                        {st.attendance_marked})
                                      </Badge>
                                    ) : (
                                      <span className="text-gray-400">No records</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default EnterpriseCourseDashboard
