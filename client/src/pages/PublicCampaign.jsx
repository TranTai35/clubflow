import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../auth.jsx';
import { useResource, useTitle } from '../lib/hooks.js';
import { Loadable } from '../components/State.jsx';
import CampaignView from '../components/CampaignView.jsx';

// C1 — the published campaign, for visitors and applicants.
export default function PublicCampaign() {
  useTitle('Chiến dịch tuyển thành viên');
  const { user } = useAuth();
  const res = useResource('/api/campaign');
  const canApply = !user || user.role === 'applicant';

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Tuyển thành viên</p>
        <h1>Chiến dịch tuyển thành viên</h1>
        <p className="lead">
          {canApply
            ? 'Đọc thông tin chiến dịch và các vị trí, rồi ứng tuyển một hoặc nhiều vị trí.'
            : 'Đây là chiến dịch như sinh viên nhìn thấy.'}
        </p>
        {!user ? (
          <p className="note">Bạn có thể xem chiến dịch mà không cần tài khoản. Để ứng tuyển, bạn cần đăng nhập.</p>
        ) : null}
        {user && !canApply ? (
          <p>
            <Link className="button-link secondary" to={homeFor(user.role)}>
              Về trang chính của bạn
            </Link>
          </p>
        ) : null}
      </header>
      <Loadable res={res} what="chiến dịch">
        {({ campaign }) => (
          <>
            {campaign.phase !== 'open' && canApply ? (
              <p className="notice" role="status">
                Chiến dịch đã đóng nhận hồ sơ. Hồ sơ mới sẽ bị từ chối.
              </p>
            ) : null}
            <CampaignView campaign={campaign} level={2} showApply={canApply} />
          </>
        )}
      </Loadable>
    </div>
  );
}
