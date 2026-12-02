import { Route, Routes } from 'react-router-dom';
import RequireRole from './components/RequireRole.jsx';
import Layout from './components/Layout.jsx';
import PublicCampaign from './pages/PublicCampaign.jsx';
import SignIn from './pages/SignIn.jsx';
import NotFound from './pages/NotFound.jsx';
import ApplyForm from './pages/applicant/ApplyForm.jsx';
import MyApplications from './pages/applicant/MyApplications.jsx';
import ApplicationDetail from './pages/applicant/ApplicationDetail.jsx';
import Notifications from './pages/applicant/Notifications.jsx';
import ExecHome from './pages/executive/ExecHome.jsx';
import CampaignEditor from './pages/executive/CampaignEditor.jsx';
import InterviewSetup from './pages/executive/InterviewSetup.jsx';
import ApplicationReview from './pages/executive/ApplicationReview.jsx';
import Scheduling from './pages/executive/Scheduling.jsx';
import Results from './pages/executive/Results.jsx';
import InterviewerHome from './pages/interviewer/InterviewerHome.jsx';
import InterviewDetail from './pages/interviewer/InterviewDetail.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* C1, C2 — public */}
        <Route path="/" element={<PublicCampaign />} />
        <Route path="/signin" element={<SignIn />} />

        {/* C5, C6, C11 — applicant */}
        <Route element={<RequireRole role="applicant" />}>
          <Route path="/apply/:positionId" element={<ApplyForm />} />
          <Route path="/my-applications" element={<MyApplications />} />
          <Route path="/applications/:id" element={<ApplicationDetail />} />
          <Route path="/notifications" element={<Notifications />} />
        </Route>

        {/* C3, C4, C7, C8, C9, C11 — executive */}
        <Route element={<RequireRole role="executive" />}>
          <Route path="/executive" element={<ExecHome />} />
          <Route path="/executive/campaign" element={<CampaignEditor />} />
          <Route path="/executive/setup" element={<InterviewSetup />} />
          <Route path="/executive/applications" element={<ApplicationReview />} />
          <Route path="/executive/schedule" element={<Scheduling />} />
          <Route path="/executive/results" element={<Results />} />
        </Route>

        {/* C10 — interviewer */}
        <Route element={<RequireRole role="interviewer" />}>
          <Route path="/interviewer" element={<InterviewerHome />} />
          <Route path="/interviewer/interviews/:applicationId" element={<InterviewDetail />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
