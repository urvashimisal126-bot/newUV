import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { SidebarShell } from './components/SidebarShell';
import { DashboardChatbot } from './components/DashboardChatbot';
import { AgingPage } from './components/pages/AgingPage';
import { BoroughComparisonPage } from './components/pages/BoroughComparisonPage';
import { ClassificationPage } from './components/pages/ClassificationPage';
import { DashboardPage } from './components/pages/DashboardPage';
import { EvidencePage } from './components/pages/EvidencePage';
import { HandoffReportPage } from './components/pages/HandoffReportPage';
import { PriorityReviewPage } from './components/pages/PriorityReviewPage';
import { UploadPage } from './components/pages/UploadPage';
import { ValidationPage } from './components/pages/ValidationPage';
import { WelcomePage } from './components/pages/WelcomePage';
import { DashboardSkeleton } from './components/ui/CivicUI';
import { ReviewProvider, useReview } from './context/ReviewContext';

function PageRouter() {
  const { activePage, toastMessage, toastTone, report, processingState } = useReview();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [activePage]);

  const showInitialSkeleton =
    !report &&
    (processingState === 'idle' || processingState === 'reading' || processingState === 'processing') &&
    activePage !== 'upload';

  return (
    <SidebarShell>
      {showInitialSkeleton ? (
        <DashboardSkeleton />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activePage === 'welcome' && <WelcomePage />}
            {activePage === 'upload' && <UploadPage />}
            {activePage === 'validation' && <ValidationPage />}
            {activePage === 'dashboard' && <DashboardPage />}
            {activePage === 'boroughs' && <BoroughComparisonPage />}
            {activePage === 'classification' && <ClassificationPage />}
            {activePage === 'aging' && <AgingPage />}
            {activePage === 'evidence' && <EvidencePage />}
            {activePage === 'priority' && <PriorityReviewPage />}
            {activePage === 'handoff' && <HandoffReportPage />}
          </motion.div>
        </AnimatePresence>
      )}

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium shadow-[0_8px_24px_rgba(16,27,53,0.18)] border ${
              toastTone === 'error'
                ? 'bg-red-700 text-white border-red-800'
                : 'bg-[#101B35] text-white border-white/10'
            }`}
          >
            {toastTone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-200 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
            )}
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <DashboardChatbot />
    </SidebarShell>
  );
}

export default function App() {
  return (
    <ReviewProvider>
      <PageRouter />
    </ReviewProvider>
  );
}
