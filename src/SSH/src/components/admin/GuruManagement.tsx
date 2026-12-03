import React, { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  PencilIcon,
  PhotoIcon,
  PlusIcon,
  TrashIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import type { GuruCredential, GuruProfile, User } from '../../types'
import MediaSelector from '../MediaSelector'
import {
  createGuru,
  deleteGuru,
  getAllGurus,
  slugifyGuruName,
  syncTeachersToGurus,
  updateGuru,
} from '../../lib/api/gurus'
import { getAllTeachers } from '../../lib/api/users'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Badge } from '../ui/Badge'

export default function GuruManagement() {
  const [gurus, setGurus] = useState<GuruProfile[]>([])
  const [teachers, setTeachers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showMediaSelector, setShowMediaSelector] = useState(false)
  const [editing, setEditing] = useState<GuruProfile | null>(null)
  const [saving, setSaving] = useState(false)

  const [profileId, setProfileId] = useState('')
  const [fullName, setFullName] = useState('')
  const [slug, setSlug] = useState('')
  const [email, setEmail] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [bio, setBio] = useState('')
  const [specialtiesText, setSpecialtiesText] = useState('')
  const [achievementsText, setAchievementsText] = useState('')
  const [extracurricularText, setExtracurricularText] = useState('')
  const [credentialsText, setCredentialsText] = useState('')
  const [sortOrder, setSortOrder] = useState(0)
  const [isActive, setIsActive] = useState(true)

  const loadGurus = useCallback(async () => {
    setLoading(true)
    let list = await getAllGurus()
    const teacherList = await getAllTeachers()
    // Auto-sync/repair if teachers are missing or any row still has a UUID slug
    const needsSync =
      teacherList.some((t) => !list.some((g) => g.profile_id === t.id)) ||
      list.some((g) => /^guru-[0-9a-f]{32}$/i.test(g.slug))
    if (needsSync) {
      await syncTeachersToGurus()
      list = await getAllGurus()
    }
    setGurus(list)
    setTeachers(teacherList)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadGurus()
  }, [loadGurus])

  const openCreate = () => {
    setEditing(null)
    setProfileId('')
    setFullName('')
    setSlug('')
    setEmail('')
    setPhotoUrl('')
    setBio('')
    setSpecialtiesText('')
    setAchievementsText('')
    setExtracurricularText('')
    setCredentialsText('')
    setSortOrder(gurus.length)
    setIsActive(true)
    setShowModal(true)
  }

  const openEdit = (g: GuruProfile) => {
    setEditing(g)
    setProfileId(g.profile_id || '')
    setFullName(g.full_name)
    setSlug(g.slug)
    setEmail(g.email || '')
    setPhotoUrl(g.photo_url || '')
    setBio(g.bio || '')
    setSpecialtiesText((g.teaching_specialties || []).join(', '))
    setAchievementsText((g.achievements || []).join('\n'))
    setExtracurricularText((g.extracurricular || []).join('\n'))
    setCredentialsText(
      (g.credentials || [])
        .map((c) => `${c.title} | ${c.institution}${c.year ? ` | ${c.year}` : ''}`)
        .join('\n'),
    )
    setSortOrder(g.sort_order ?? 0)
    setIsActive(g.is_active)
    setShowModal(true)
  }

  const parseCredentials = (raw: string): GuruCredential[] =>
    raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [title = '', institution = '', year = ''] = line.split('|').map((p) => p.trim())
        return { title, institution, ...(year ? { year } : {}) }
      })

  const parseLines = (raw: string): string[] =>
    raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

  const handleSelectTeacherProfile = (selectedId: string) => {
    setProfileId(selectedId)
    const found = teachers.find((t) => t.id === selectedId)
    if (found) {
      const name = found.full_name || ''
      if (name) {
        setFullName(name)
        if (!slug) setSlug(slugifyGuruName(name))
      }
      if (found.email) setEmail(found.email)
      if (found.avatar_url) setPhotoUrl(found.avatar_url)
      if (found.bio && !bio) setBio(found.bio)
      if (found.specialization && !specialtiesText) setSpecialtiesText(found.specialization)
    }
  }

  const handleSyncTeachers = async () => {
    setSyncing(true)
    const res = await syncTeachersToGurus()
    setSyncing(false)
    toast.success(
      res.syncedCount > 0
        ? `Synced ${res.syncedCount} teacher(s) from Profiles into Guru Directory`
        : 'All existing teachers are already synced in Guru Directory',
    )
    await loadGurus()
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !bio.trim()) {
      toast.error('Full name and bio are required.')
      return
    }
    setSaving(true)
    const payload = {
      profile_id: profileId || null,
      full_name: fullName.trim(),
      slug: slug.trim() || slugifyGuruName(fullName),
      email: email.trim() || null,
      photo_url: photoUrl.trim() || null,
      bio: bio.trim(),
      teaching_specialties: specialtiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      achievements: parseLines(achievementsText),
      extracurricular: parseLines(extracurricularText),
      credentials: parseCredentials(credentialsText),
      sort_order: Number(sortOrder) || 0,
      is_active: isActive,
    }

    const res = editing ? await updateGuru(editing.id, payload) : await createGuru(payload)
    setSaving(false)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success(editing ? 'Guru profile updated' : 'Guru profile created')
    setShowModal(false)
    await loadGurus()
  }

  const handleDelete = async (id: string) => {
    const res = await deleteGuru(id)
    if (res.error) {
      toast.error(res.error)
      return
    }
    toast.success('Guru deleted')
    await loadGurus()
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(gurus, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'gurus-directory.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <UserGroupIcon className="h-7 w-7 text-orange-600" />
            Public Guru Directory Management
          </h1>
          <p className="text-sm text-gray-600">
            Manage public Guru profiles displayed at /ssh-app/gurus and /ssh-app/teachers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleSyncTeachers} disabled={syncing}>
            <ArrowPathIcon className={`h-4 w-4 mr-1 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Teachers'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportJson}>
            <ArrowDownTrayIcon className="h-4 w-4 mr-1" />
            Export JSON
          </Button>
          <Button size="sm" onClick={openCreate}>
            <PlusIcon className="h-4 w-4 mr-1" />
            Add Guru
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Loading Guru profiles...</div>
      ) : gurus.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-gray-500">
            No Guru profiles added yet. Click &ldquo;Add Guru&rdquo; to publish your first profile.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {gurus.map((g) => (
            <Card key={g.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{g.full_name}</CardTitle>
                    <p className="text-xs text-gray-500">/{g.slug}</p>
                  </div>
                  <Badge variant={g.is_active ? 'success' : 'secondary'}>
                    {g.is_active ? 'Active' : 'Hidden'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-gray-600 line-clamp-2">{g.bio}</p>
                <div className="flex flex-wrap gap-1">
                  {(g.teaching_specialties || []).map((s) => (
                    <Badge key={s} variant="secondary" className="text-[11px]">
                      {s}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-2 border-t text-xs text-gray-500">
                  <span>Order: {g.sort_order}</span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(g)}>
                      <PencilIcon className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(g.id)}
                      className="text-red-600 border-red-200 hover:bg-red-50"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <h2 className="text-lg font-bold text-gray-900 mb-4">
              {editing ? 'Edit Guru Profile' : 'Add Guru Profile'}
            </h2>
            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Link Existing Teacher Profile (from Profiles)
                </label>
                <select
                  value={profileId}
                  onChange={(e) => handleSelectTeacherProfile(e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                >
                  <option value="">-- Select Teacher (or enter manually) --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name || t.email} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">URL Slug</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated-from-name"
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Photo (Media Library)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="Select from Media Library or paste URL"
                      className="flex-1 border border-gray-300 rounded-md px-3 py-1.5"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowMediaSelector(true)}
                      className="shrink-0"
                    >
                      <PhotoIcon className="h-4 w-4 mr-1" />
                      Media Library
                    </Button>
                  </div>
                  {photoUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      <img
                        src={photoUrl}
                        alt="Guru preview"
                        className="h-12 w-12 rounded-full object-cover border border-gray-200"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoUrl('')}
                        className="text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Remove photo
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">Bio (150–200 words) *</label>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Teaching Specialties (comma-separated)
                </label>
                <input
                  type="text"
                  value={specialtiesText}
                  onChange={(e) => setSpecialtiesText(e.target.value)}
                  placeholder="Sanskrit, Bhagavad Gita, Yoga Philosophy"
                  className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Credentials (one per line: Title | Institution | Year)
                </label>
                <textarea
                  rows={2}
                  value={credentialsText}
                  onChange={(e) => setCredentialsText(e.target.value)}
                  placeholder="Acharya in Sanskrit | Rashtriya Sanskrit Sansthan | 2018"
                  className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Key Achievements (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={achievementsText}
                    onChange={(e) => setAchievementsText(e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Extracurricular &amp; Seva (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={extracurricularText}
                    onChange={(e) => setExtracurricularText(e.target.value)}
                    className="w-full border border-gray-300 rounded-md px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Sort Order</label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value))}
                    className="w-24 border border-gray-300 rounded-md px-3 py-1.5"
                  />
                </div>
                <label className="inline-flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Visible on public directory</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Guru' : 'Create Guru'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showMediaSelector && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">
                Select or Upload Guru Photo
              </h3>
              <button
                type="button"
                onClick={() => setShowMediaSelector(false)}
                className="text-gray-500 hover:text-gray-700 font-bold text-2xl cursor-pointer"
                aria-label="Close media selector"
              >
                ×
              </button>
            </div>
            <div className="px-4 py-3 overflow-y-auto flex-1">
              <MediaSelector
                accept={['image/*']}
                maxSelection={1}
                showUpload={true}
                onSelect={(selectedMedia) => {
                  const fileUrl = selectedMedia?.[0]?.file_url
                  if (fileUrl) setPhotoUrl(fileUrl)
                  setShowMediaSelector(false)
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
