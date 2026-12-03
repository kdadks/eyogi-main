import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AcademicCapIcon,
  SparklesIcon,
  TrophyIcon,
  UserGroupIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type { GuruProfile } from '../types'
import { generateGuruStructuredData, getPublicGurus } from '../lib/api/gurus'
import { Badge } from '../components/ui/Badge'

type ModalTab = 'overview' | 'credentials' | 'achievements' | 'involvement'

export default function GurusPage() {
  const { slug } = useParams<{ slug?: string }>()
  const navigate = useNavigate()
  const [gurus, setGurus] = useState<GuruProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('all')
  const [modalTab, setModalTab] = useState<ModalTab>('overview')

  useEffect(() => {
    let active = true
    getPublicGurus()
      .then((list) => {
        if (active) setGurus(list)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const specialties = useMemo(() => {
    const set = new Set<string>()
    gurus.forEach((g) => (g.teaching_specialties || []).forEach((s) => set.add(s)))
    return Array.from(set).sort()
  }, [gurus])

  const filteredGurus = useMemo(() => {
    if (selectedSpecialty === 'all') return gurus
    return gurus.filter((g) => (g.teaching_specialties || []).includes(selectedSpecialty))
  }, [gurus, selectedSpecialty])

  const activeGuru = useMemo(
    () => (slug ? gurus.find((g) => g.slug === slug) || null : null),
    [gurus, slug],
  )

  useEffect(() => {
    document.title = activeGuru
      ? `${activeGuru.full_name} — Gurus & Teachers | eYogi`
      : 'Gurus & Teachers | eYogi'

    const scriptId = 'guru-jsonld-schema'
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null
    if (activeGuru) {
      if (!scriptEl) {
        scriptEl = document.createElement('script')
        scriptEl.id = scriptId
        scriptEl.type = 'application/ld+json'
        document.head.appendChild(scriptEl)
      }
      scriptEl.textContent = JSON.stringify(generateGuruStructuredData(activeGuru))
    } else if (scriptEl) {
      scriptEl.remove()
    }
    return () => {
      document.getElementById(scriptId)?.remove()
    }
  }, [activeGuru])

  const openGuruModal = (guru: GuruProfile) => {
    setModalTab('overview')
    navigate(`/gurus/${guru.slug}`)
  }

  const closeGuruModal = () => {
    navigate('/gurus')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50 py-12 px-4 sm:px-6 lg:px-8">

      <div className="max-w-7xl mx-auto space-y-8">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-semibold">
            <SparklesIcon className="h-4 w-4" />
            Our Acharya &amp; Guru Directory
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
            Meet Our Gurus &amp; Teachers
          </h1>
          <p className="text-gray-600 text-base">
            Explore the educators, scholars, and mentors guiding students across Vedic studies,
            Sanskrit, yoga, and Sanatan Dharma.
          </p>
        </div>

        {/* Specialty Filter Tags */}
        {specialties.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSpecialty('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedSpecialty === 'all'
                  ? 'bg-orange-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-orange-50'
              }`}
            >
              All Specialties
            </button>
            {specialties.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => setSelectedSpecialty(spec)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  selectedSpecialty === spec
                    ? 'bg-orange-600 text-white'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-orange-50'
                }`}
              >
                {spec}
              </button>
            ))}
          </div>
        )}

        {/* Tile Grid */}
        {loading ? (
          <div className="text-center py-16 text-gray-500">Loading Guru directory...</div>
        ) : filteredGurus.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-gray-500">
            No Gurus are currently listed for this filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredGurus.map((guru) => (
              <button
                key={guru.id}
                type="button"
                onClick={() => openGuruModal(guru)}
                className="group text-left bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-lg hover:border-orange-300 transition-all cursor-pointer flex flex-col"
              >
                <div className="aspect-square w-full bg-gradient-to-br from-orange-100 to-amber-100 overflow-hidden flex items-center justify-center">
                  {guru.photo_url ? (
                    <img
                      src={guru.photo_url}
                      alt={`${guru.full_name} portrait`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <span className="text-4xl font-bold text-orange-700">
                      {guru.full_name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 group-hover:text-orange-700 transition-colors">
                      {guru.full_name}
                    </h2>
                    <p className="text-xs text-gray-600 line-clamp-2 mt-1">{guru.bio}</p>
                  </div>
                  {guru.teaching_specialties?.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-2">
                      {guru.teaching_specialties.slice(0, 3).map((spec) => (
                        <Badge key={spec} variant="secondary" className="text-[11px]">
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* URL-Synced Guru Detail Modal (/gurus/:slug) */}
      {activeGuru && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeGuru.full_name}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between p-6 border-b border-gray-100">
              <div className="flex items-center gap-4">
                {activeGuru.photo_url ? (
                  <img
                    src={activeGuru.photo_url}
                    alt={`${activeGuru.full_name} portrait`}
                    className="w-16 h-16 rounded-full object-cover border-2 border-orange-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-orange-100 text-orange-700 font-bold text-xl flex items-center justify-center">
                    {activeGuru.full_name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">{activeGuru.full_name}</h2>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {(activeGuru.teaching_specialties || []).map((spec) => (
                      <Badge key={spec} variant="secondary" className="text-xs">
                        {spec}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={closeGuruModal}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                aria-label="Close Guru profile"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex border-b border-gray-100 px-6 gap-4 text-sm overflow-x-auto">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'credentials', label: 'Credentials' },
                  { id: 'achievements', label: 'Achievements' },
                  { id: 'involvement', label: 'Involvement' },
                ] as Array<{ id: ModalTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalTab(tab.id)}
                  className={`py-3 border-b-2 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    modalTab === tab.id
                      ? 'border-orange-600 text-orange-700'
                      : 'border-transparent text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-6 space-y-4 text-sm text-gray-700">
              {modalTab === 'overview' && (
                <p className="leading-relaxed whitespace-pre-line">{activeGuru.bio}</p>
              )}

              {modalTab === 'credentials' && (
                <div className="space-y-3">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <AcademicCapIcon className="h-5 w-5 text-orange-600" />
                    Certifications, Degrees &amp; Licenses
                  </h3>
                  {activeGuru.credentials?.length ? (
                    <ul className="space-y-2 list-disc pl-5">
                      {activeGuru.credentials.map((cred, idx) => (
                        <li key={idx}>
                          <span className="font-medium text-gray-900">{cred.title}</span> —{' '}
                          {cred.institution}
                          {cred.year ? ` (${cred.year})` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-gray-500">No credentials listed yet.</p>
                  )}
                </div>
              )}

              {modalTab === 'achievements' && (
                <div className="space-y-3">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <TrophyIcon className="h-5 w-5 text-orange-600" />
                    Key Achievements
                  </h3>
                  {activeGuru.achievements?.length ? (
                    <ul className="space-y-2 list-disc pl-5">
                      {activeGuru.achievements.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-gray-500">No achievements listed yet.</p>
                  )}
                </div>
              )}

              {modalTab === 'involvement' && (
                <div className="space-y-3">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <UserGroupIcon className="h-5 w-5 text-orange-600" />
                    Extracurricular &amp; Community Seva
                  </h3>
                  {activeGuru.extracurricular?.length ? (
                    <ul className="space-y-2 list-disc pl-5">
                      {activeGuru.extracurricular.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-gray-500">No extracurricular involvement listed yet.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
