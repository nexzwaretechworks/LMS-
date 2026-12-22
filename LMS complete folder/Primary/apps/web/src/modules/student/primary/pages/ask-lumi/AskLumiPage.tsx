import { Navigate, Route, Routes } from 'react-router-dom';
import { LumiChat } from './LumiChat';
import { LumiHelp, LumiHistoryScreen, LumiHub, LumiInsightsScreen, LumiNotesScreen, LumiPlanScreen, LumiPracticeScreen } from './LumiScreens';

/** /student/primary/ask-lumi/*: the demo's nine "AI Study Buddy" screens as Ask Lumi routes. */
export default function AskLumiPage() {
  return (
    <section className="app-view active" id="view-ai-buddy">
      <Routes>
        <Route index element={<LumiHub />} />
        <Route path="help" element={<LumiHelp />} />
        <Route path="chat" element={<LumiChat />} />
        <Route path="chat/:conversationId" element={<LumiChat />} />
        <Route path="practice" element={<LumiPracticeScreen />} />
        <Route path="notes" element={<LumiNotesScreen />} />
        <Route path="plan" element={<LumiPlanScreen />} />
        <Route path="history" element={<LumiHistoryScreen />} />
        <Route path="insights" element={<LumiInsightsScreen />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </section>
  );
}
