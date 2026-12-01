import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../auth.jsx';
import { useResource, useTitle } from '../lib/hooks.js';
import { Loadable } from '../components/State.jsx';
import CampaignView from '../components/CampaignView.jsx';

// C1 — the published campaign, for visitors and applicants.
export default function PublicCampaign() {
  useTitle('Recruitment campaign');
  const { user } = useAuth();
  const res = useResource('/api/campaign');
  const canApply = !user || user.role === 'applicant';

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Recruitment</p>
        <h1>Recruitment campaign</h1>
        <p className="lead">
          {canApply
            ? 'Read about the campaign and its positions, then apply for one or more of them.'
            : 'This is the campaign as students see it.'}
        </p>
        {!user ? (
          <p className="note">
            You can read the campaign without an account. Applying asks you to sign in.
          </p>
        ) : null}
        {user && !canApply ? (
          <p>
            <Link className="button-link secondary" to={homeFor(user.role)}>
              Back to your home page
            </Link>
          </p>
        ) : null}
      </header>
      <Loadable res={res} what="the campaign">
        {({ campaign }) => (
          <>
            {campaign.phase !== 'open' && canApply ? (
              <p className="notice" role="status">
                Applications for this campaign are closed. A new application will be refused.
              </p>
            ) : null}
            <CampaignView campaign={campaign} level={2} showApply={canApply} />
          </>
        )}
      </Loadable>
    </div>
  );
}
