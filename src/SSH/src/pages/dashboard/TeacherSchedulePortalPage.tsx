import React from 'react'
import { useWebsiteAuth } from '../../contexts/WebsiteAuthContext'
import { TeacherAvailabilityCalendar } from '../../components/teacher/TeacherAvailabilityCalendar'
import FeatureGate from '../../components/common/FeatureGate'

export const TeacherSchedulePortalPage: React.FC = () => {
  const { user } = useWebsiteAuth()

  if (!user?.id) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-gray-500">
        Please sign in as a teacher to view your schedule and availability.
      </div>
    )
  }

  return (
    <FeatureGate featureKey="teacher_availability">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <TeacherAvailabilityCalendar teacherId={user.id} />
      </div>
    </FeatureGate>
  )
}

export default TeacherSchedulePortalPage
