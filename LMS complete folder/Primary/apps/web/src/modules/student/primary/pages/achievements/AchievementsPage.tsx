import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AchievementBadge,
  AchievementBadges,
  AchievementCategories,
  AchievementCertificates,
  AchievementHub,
  AchievementLeaderboard,
  AchievementPoints,
  AchievementRewards,
  AchievementSummary,
} from './AchievementScreens';

/** /student/primary/achievements/*: the demo's nine achievement screens as routes. */
export default function AchievementsPage() {
  return (
    <section className="app-view active" id="view-achievements">
      <Routes>
        <Route index element={<AchievementHub />} />
        <Route path="categories" element={<AchievementCategories />} />
        <Route path="badges" element={<AchievementBadges />} />
        <Route path="badges/:badgeId" element={<AchievementBadge />} />
        <Route path="points" element={<AchievementPoints />} />
        <Route path="certificates" element={<AchievementCertificates />} />
        <Route path="leaderboard" element={<AchievementLeaderboard />} />
        <Route path="rewards" element={<AchievementRewards />} />
        <Route path="summary" element={<AchievementSummary />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </section>
  );
}
