// Global handlers the screens attach to `window` so that inline
// onclick="window.lms…()" attributes in rendered HTML templates can reach them.
import type { LMSApp } from '../app';
import type { ScreenRenderer } from './app';
import type { NotificationPrefs } from './models';

declare global {
  interface Window {
    appInstance?: LMSApp;
    closeLmsModal: () => void;

    // Screen re-renderers exposed for cross-screen refreshes
    renderAchievementsScreen: ScreenRenderer;
    renderAiBuddyScreen: ScreenRenderer;
    renderProfileScreen: ScreenRenderer;

    // 10 Achievements & certificates
    lmsViewCertificateModal: (certId: string) => void;
    lmsVerifyCertificate: (code: string) => void;
    lmsDownloadCertificate: (certId: string) => void;
    lmsAchievementsSetTab: (tabName: string) => void;
    lmsOpenBadgeDetails: (badgeId: string) => void;
    lmsAchievementsBackToList: () => void;
    lmsAchievementsSetClass: (className: string) => void;

    // 11 AI Study Buddy
    lmsAiSetView: (viewName: string) => void;
    lmsAiAskDoubt: (doubtText: string) => void;
    lmsAiToggleLike: (idx: number, isLiked: boolean) => void;
    lmsAiSaveAnswer: (idx: number) => void;
    lmsAiShareAnswer: (idx: number) => void;
    lmsAiAskAnother: () => void;
    lmsAiChangeSubject: (subj: string) => void;
    lmsAiChangeChapter: (ch: string) => void;
    lmsAiGenerateSummary: () => void;
    lmsAiCreateQuiz: () => void;
    lmsAiTogglePlanDay: (dayNum: number) => void;
    lmsAiOpenReviseModal: (topicType: string) => void;

    // 08 Assignments
    lmsOpenAssignment: (id: string) => void;
    lmsStartAssignment: () => void;
    lmsAssignmentOpenSubmitModal: () => void;
    lmsAssignmentCloseSubmitModal: () => void;
    lmsAssignmentConfirmSubmit: () => void;
    lmsAssignmentBackToList: () => void;
    lmsAssignmentBackToDetails: () => void;
    lmsAssignmentViewGraded: (id: string) => void;
    lmsAssignmentViewSubmission: () => void;

    // 07 Challenges
    lmsAttemptChallenge: (id: string) => void;
    lmsStartChallenge: () => void;
    lmsBackToChallenges: () => void;
    lmsGoLeaderboard: () => void;

    // 13 Profile & settings
    lmsProfileSetView: (viewName: string) => void;
    lmsProfileSetTheme: (themeName: string) => void;
    lmsProfileToggleWifi: (val: boolean) => void;
    lmsProfileToggle2FA: (val: boolean) => void;
    lmsProfileToggleNotification: (key: keyof NotificationPrefs, val: boolean) => void;
    lmsOpenLogoutModal: () => void;
    lmsConfirmLogout: () => void;

    // 09 Progress
    lmsProgressSetTab: (tab: string) => void;
    lmsProgressSelectSubject: (subjId: string) => void;
    lmsProgressOpenChapter: (subjId: string, chId: string) => void;
    lmsProgressSetReportsSubTab: (subTab: string) => void;
    lmsProgressExportPDF: () => void;

    // 06 Quizzes
    lmsStartQuiz: (quizId: string) => void;
    lmsQuizGoInstructions: () => void;
    lmsQuizStartNow: () => void;
    lmsQuizOpenSubmitModal: () => void;
    lmsQuizCloseSubmitModal: () => void;
    lmsQuizConfirmSubmit: () => void;
    lmsQuizBackToList: () => void;
    lmsQuizBackToDetails: () => void;
    lmsQuizRestart: () => void;
    lmsQuizViewResult: (quizId: string) => void;
  }
}

export {};
