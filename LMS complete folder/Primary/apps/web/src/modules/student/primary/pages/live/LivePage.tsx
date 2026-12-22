import { Navigate, Route, Routes } from 'react-router-dom';
import { LiveHistory, LiveHub, LiveJoin, LiveNow, LiveRecording, LiveSessionPage, LiveUpcoming } from './LiveScreens';

/**
 * /student/primary/live/*: the demo's live-class screens as routes.
 * The demo's in-app classroom (screens 5 and 6: camera grid, screen-share, open class chat) is gone:
 * the class runs in the provider's room, opened in a new tab from the join API.
 */
export default function LivePage() {
  return (
    <section className="app-view active" id="view-live-classes">
      <Routes>
        <Route index element={<LiveHub />} />
        <Route path="now" element={<LiveNow />} />
        <Route path="upcoming" element={<LiveUpcoming />} />
        <Route path="classes" element={<LiveHistory />} />
        <Route path="recordings/:recordingId" element={<LiveRecording />} />
        <Route path=":sessionId" element={<LiveSessionPage />} />
        <Route path=":sessionId/join" element={<LiveJoin />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </section>
  );
}
